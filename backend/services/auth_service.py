from datetime import datetime, timezone, timedelta
from typing import Optional
import hashlib
import hmac
from zoneinfo import ZoneInfo
import uuid

_DHAKA_TZ = ZoneInfo("Asia/Dhaka")  # DSE timezone, fixed UTC+6 (no DST)

import bcrypt as _bcrypt
import jwt
from jwt import PyJWTError as JWTError

from backend.config import JWT_SECRET, JWT_ALGORITHM, JWT_EXPIRE_MINUTES
from backend.services.db_service import get_db
from backend.services import user_cache


# ---------------------------------------------------------------------------
# Password helpers
# ---------------------------------------------------------------------------

def hash_password(plain: str) -> str:
    return _bcrypt.hashpw(plain.encode(), _bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: Optional[str]) -> bool:
    # A Google-only account has no hash; bcrypt raises "Invalid salt" on an
    # empty or malformed one, which used to surface as a 500 on /login.
    if not hashed:
        return False
    try:
        return _bcrypt.checkpw(plain.encode(), hashed.encode())
    except ValueError:
        return False


# ---------------------------------------------------------------------------
# JWT helpers
# ---------------------------------------------------------------------------

def create_access_token(user_id: str, via: Optional[str] = None) -> str:
    """`via="google"` marks a session started with Google sign-in; renewals carry
    it forward. Only such sessions get admin powers (`entitlements.admin_session`)."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "typ": "access",
        "iat": now,
        "exp": now + timedelta(minutes=JWT_EXPIRE_MINUTES),
    }
    if via:
        payload["via"] = via
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_claims(token: str) -> Optional[dict]:
    """The claims of a valid login token, else None.

    Email-link tokens (unsubscribe, open pixel — `email_service.sign_email_token`)
    are signed with the same key but carry a `purpose` and no expiry; until
    2026-10-28 they were accepted here, so any email link was a login that
    never expired. Login tokens always have `exp`; tokens minted from that day
    also carry `typ: "access"` (older ones have no `typ` and stay valid until
    they expire)."""
    try:
        # leeway: PyJWT refuses an `iat` a few seconds ahead of this server's clock
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM], leeway=60)
    except JWTError:
        return None
    if payload.get("purpose") or "exp" not in payload or not payload.get("sub"):
        return None
    if payload.get("typ", "access") != "access":
        return None
    return payload


def decode_access_token(token: str) -> Optional[str]:
    claims = decode_access_claims(token)
    return claims.get("sub") if claims else None


# A token older than this is swapped for a fresh one on the reader's next page
# view (`/api/auth/ping`), so anyone who visits within the token's lifetime
# stays signed in. Until 2026-11-01 nothing renewed a token: every reader was
# signed out 7 days after signing in, however often they came (~25% of each
# day's visitors went through /login, some in the middle of a visit).
RENEW_AFTER = timedelta(days=1)


def should_renew(claims: dict, now: Optional[datetime] = None) -> bool:
    """True when this valid login token was issued more than RENEW_AFTER ago
    (or carries no readable issue time)."""
    now = now or datetime.now(timezone.utc)
    try:
        issued = datetime.fromtimestamp(float(claims["iat"]), tz=timezone.utc)
    except (KeyError, TypeError, ValueError, OverflowError):
        return True
    return now - issued >= RENEW_AFTER


def token_revoked(claims: dict, user: dict) -> bool:
    """True when the token was issued before the account's `tokens_valid_after`
    (set when a Google sign-in takes over an account whose password was never
    verified — see `link_google_to_user`)."""
    cutoff = user.get("tokens_valid_after")
    iat = claims.get("iat")
    if not isinstance(cutoff, datetime) or iat is None:
        return False
    if cutoff.tzinfo is None:
        cutoff = cutoff.replace(tzinfo=timezone.utc)
    try:
        issued = datetime.fromtimestamp(float(iat), tz=timezone.utc)
    except (TypeError, ValueError, OverflowError):
        return True
    # iat is whole seconds; the cutoff has microseconds.
    return issued < cutoff.replace(microsecond=0)


# ---------------------------------------------------------------------------
# Normalisation
# ---------------------------------------------------------------------------

def normalize_email(email: str) -> str:
    return email.strip().lower()


def normalize_phone(phone: str) -> str:
    phone = phone.strip()
    # Convert local BD format 01XXXXXXXXX → +880XXXXXXXXX
    if phone.startswith("01") and len(phone) == 11 and phone.isdigit():
        phone = "+880" + phone[1:]
    return phone


# ---------------------------------------------------------------------------
# User CRUD
# ---------------------------------------------------------------------------

def _users():
    return get_db()["users"]


def sanitize_user(doc: dict) -> dict:
    doc = dict(doc)
    doc.pop("_id", None)
    # A raw document says whether the account has a password; the session
    # read (`get_user_by_id`) leaves the hash out, so there `public_user` asks.
    if "password_hash" in doc:
        doc["has_password"] = bool(doc.get("password_hash"))
    doc.pop("password_hash", None)
    # Ensure email/phone always present as null if missing (sparse index omits them)
    doc.setdefault("email", None)
    doc.setdefault("phone", None)
    for key in (
        "created_at",
        "updated_at",
        "last_login_at",
        "last_seen_at",
        "watchlist_last_visit_at",
    ):
        if key in doc and isinstance(doc[key], datetime):
            doc[key] = doc[key].isoformat()
    return doc


# `get_user_by_id` backs `get_current_user`, so it runs on every signed-in
# request (incl. the per-navigation /api/auth/ping). Leave out the big blobs:
# `daily_picks` / `pick_feedback` are left on old docs by the retired picks
# engine (2026-10-28), and `last_recommendation` by TopStock AI's quiz (removed
# 2026-11-23); nothing reads them. `for_you_seen` / `for_you_hidden` belonged to the For
# you page (retired 2027-01-01).
_SESSION_PROJECTION = {
    "_id": 0,
    "password_hash": 0,
    "daily_picks": 0,
    "pick_feedback": 0,
    "last_recommendation": 0,
    "for_you_seen": 0,
    "for_you_hidden": 0,
}

# What the browser gets back from /me and the login endpoints (mirrors the
# frontend `AuthUser` type). The whole user document used to go out — cached
# picks, portfolio, prefs — and was re-downloaded on every full page load.
_PUBLIC_FIELDS = (
    "user_id", "email", "phone", "display_name", "picture_url", "watchlist",
    "created_at", "updated_at", "last_login_at", "last_seen_at",
    "watchlist_last_visit_at", "total_visits", "is_active",
)


def public_user(user: dict) -> dict:
    """The browser-facing slice of a sanitized user, plus `is_admin`."""
    from backend.services.entitlements import admin_session, plan_fields

    out = {k: user.get(k) for k in _PUBLIC_FIELDS}
    out["watchlist"] = out["watchlist"] or []
    out["total_visits"] = out["total_visits"] or 0
    out["is_admin"] = admin_session(user)
    # How the account signs in (the profile's Sign-in row). Left out only when
    # the database can't be read, and the profile then hides the row.
    out["google_linked"] = bool(user.get("google_id"))
    if "has_password" in user:
        out["has_password"] = bool(user["has_password"])
    elif user.get("user_id"):
        try:
            out["has_password"] = account_has_password(user["user_id"])
        except Exception:  # noqa: BLE001 — never fail /me over this flag
            pass
    # Plan: is_premium, premium_until, limits (entitlements.py).

    out.update(plan_fields(user))
    return out


def account_has_password(user_id: str) -> bool:
    return _users().count_documents(
        {"user_id": user_id, "password_hash": {"$type": "string", "$ne": ""}}, limit=1
    ) > 0


def get_user_by_id(user_id: str) -> Optional[dict]:
    doc = _users().find_one({"user_id": user_id}, _SESSION_PROJECTION)
    return sanitize_user(doc) if doc else None


def get_user_by_email(email: str) -> Optional[dict]:
    doc = _users().find_one({"email": normalize_email(email)})
    return doc  # raw — caller may need password_hash


def get_user_by_phone(phone: str) -> Optional[dict]:
    doc = _users().find_one({"phone": normalize_phone(phone)})
    return doc  # raw — caller may need password_hash


def find_user_by_email(email: str) -> Optional[dict]:
    return _users().find_one({"email": normalize_email(email)})


def find_user_by_google_id(google_id: str) -> Optional[dict]:
    return _users().find_one({"google_id": google_id})


def create_user(
    password_plain: str,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    display_name: Optional[str] = None,
) -> dict:
    if not email and not phone:
        raise ValueError("At least one of email or phone is required.")

    norm_email = normalize_email(email) if email else None
    norm_phone = normalize_phone(phone) if phone else None

    # Check for duplicates
    if norm_email and _users().find_one({"email": norm_email}):
        raise ValueError("email_taken")
    if norm_phone and _users().find_one({"phone": norm_phone}):
        raise ValueError("phone_taken")

    now = datetime.now(timezone.utc)
    doc: dict = {
        "user_id": str(uuid.uuid4()),
        "password_hash": hash_password(password_plain),
        "display_name": display_name.strip() if display_name else None,
        "watchlist": [],
        "created_at": now,
        "updated_at": now,
        "last_login_at": None,
        "is_active": True,
    }
    # Only set email/phone if present — sparse index skips missing fields,
    # but treats explicit null as a value (causing dup key on second null).
    if norm_email:
        doc["email"] = norm_email
    if norm_phone:
        doc["phone"] = norm_phone
    _users().insert_one(doc)
    return sanitize_user(doc)


def create_oauth_user(
    google_sub: str,
    email: str,
    display_name: Optional[str] = None,
    picture: Optional[str] = None,
) -> dict:
    norm_email = normalize_email(email)
    now = datetime.now(timezone.utc)
    doc: dict = {
        "user_id": str(uuid.uuid4()),
        "email": norm_email,
        "display_name": display_name.strip() if display_name else None,
        "watchlist": [],
        "created_at": now,
        "updated_at": now,
        "last_login_at": now,
        "is_active": True,
        "google_id": google_sub,
        "oauth_provider": "google",
        "email_verified": True,
        "picture_url": picture or None,
    }
    _users().insert_one(doc)
    return doc


def link_google_to_user(
    user_id: str,
    google_sub: str,
    picture: Optional[str] = None,
    drop_password: bool = False,
) -> dict:
    """Link a Google account to an existing account with the same email.

    `drop_password`: the account's email was never verified, so whoever set its
    password may not own the address (someone can register a stranger's email
    and wait). Google has now proved the owner, so that password is removed and
    every token issued before now stops working; the owner signs in with Google
    from here on."""
    now = datetime.now(timezone.utc)
    update = {
        "google_id": google_sub,
        "oauth_provider": "google",
        "email_verified": True,
        "updated_at": now,
        "last_login_at": now,
    }
    if picture:
        update["picture_url"] = picture
    op: dict = {"$set": update}
    if drop_password:
        update["tokens_valid_after"] = now
        op["$unset"] = {"password_hash": ""}
    _users().update_one({"user_id": user_id}, op)
    user_cache.invalidate_user(user_id)
    return _users().find_one({"user_id": user_id})


def create_or_link_google_user(
    google_sub: str,
    email: str,
    display_name: Optional[str] = None,
    picture: Optional[str] = None,
) -> dict:
    """Find by google_id, else find by email and link, else create new.

    Returns the raw user document. Raises ValueError("google_conflict") if the
    email is already linked to a different Google account.
    """
    existing = find_user_by_google_id(google_sub)
    if existing:
        _users().update_one(
            {"user_id": existing["user_id"]},
            {"$set": {"last_login_at": datetime.now(timezone.utc)}},
        )
        return existing

    by_email = find_user_by_email(email)
    if by_email:
        current_gid = by_email.get("google_id")
        if current_gid and current_gid != google_sub:
            raise ValueError("google_conflict")
        unverified_password = (
            bool(by_email.get("password_hash")) and by_email.get("email_verified") is not True
        )
        return link_google_to_user(
            by_email["user_id"], google_sub, picture, drop_password=unverified_password
        )

    return create_oauth_user(google_sub, email, display_name, picture)


def authenticate_user(
    password_plain: str,
    email: Optional[str] = None,
    phone: Optional[str] = None,
) -> Optional[dict]:
    if not email and not phone:
        return None

    raw = get_user_by_email(email) if email else get_user_by_phone(phone)
    if not raw:
        return None
    if not raw.get("is_active"):
        return None
    if not raw.get("password_hash") and raw.get("google_id"):
        # Created with Google, or its unverified password was dropped when
        # Google took it over — say so instead of "incorrect credentials".
        raise ValueError("use_google")
    if not verify_password(password_plain, raw.get("password_hash")):
        return None

    _users().update_one(
        {"user_id": raw["user_id"]},
        {"$set": {"last_login_at": datetime.now(timezone.utc)}},
    )
    return sanitize_user(raw)


# ---------------------------------------------------------------------------
# Setting a password from the profile (2026-11-23)
# ---------------------------------------------------------------------------
# A Google-only account adds a password so it can also sign in with its email
# and password; an account with one changes it. The saved sign-in alone is
# never enough: it lasts 30 days on a phone, so whoever holds a shared or lost
# phone could add a password and keep the account. Adding one needs Google to
# confirm the owner again; changing one needs the current password, or the
# Google confirm on a Google account (that is also its "forgot my password").

PASSWORD_MIN = 8
PASSWORD_MAX = 128
# A Google confirm must be this fresh (Google's own tokens live an hour).
GOOGLE_CONFIRM_MAX_AGE = timedelta(minutes=10)


def password_change_check(
    has_password: bool,
    google_id: Optional[str],
    *,
    current_ok: bool,
    google_sub: Optional[str],
) -> Optional[str]:
    """None when the change may go ahead, else why not:
    `google_mismatch` — a Google confirm from another Google account;
    `current_password` — the account has a password and it wasn't given right;
    `confirm_google` — a Google-only account must confirm with Google."""
    google_ok = bool(google_sub) and bool(google_id) and google_sub == google_id
    if google_ok or (has_password and current_ok):
        return None
    if google_sub:
        return "google_mismatch"
    return "current_password" if has_password else "confirm_google"


def google_confirm_fresh(claims: dict, now: Optional[datetime] = None) -> bool:
    """True when the Google token was issued within GOOGLE_CONFIRM_MAX_AGE (a
    minute of clock skew allowed), so an old one can't be replayed."""
    now = now or datetime.now(timezone.utc)
    try:
        issued = datetime.fromtimestamp(float(claims["iat"]), tz=timezone.utc)
    except (KeyError, TypeError, ValueError, OverflowError):
        return False
    return -timedelta(minutes=1) <= now - issued <= GOOGLE_CONFIRM_MAX_AGE


def set_user_password(
    user_id: str,
    new_password: str,
    *,
    current_password: Optional[str] = None,
    google_sub: Optional[str] = None,
) -> bool:
    """Save a new password. Returns True when it replaced an old one (every
    earlier sign-in then stops working; the caller hands this device a fresh
    token). Raises ValueError with `password_change_check`'s reason."""
    raw = _users().find_one(
        {"user_id": user_id}, {"password_hash": 1, "google_id": 1, "is_active": 1}
    )
    if not raw or not raw.get("is_active"):
        raise ValueError("no_account")
    had = bool(raw.get("password_hash"))
    current_ok = bool(current_password) and had and verify_password(
        current_password, raw.get("password_hash")
    )
    reason = password_change_check(
        had, raw.get("google_id"), current_ok=current_ok, google_sub=google_sub
    )
    if reason:
        raise ValueError(reason)
    now = datetime.now(timezone.utc)
    update = {"password_hash": hash_password(new_password), "password_set_at": now, "updated_at": now}
    if had:
        # A changed password signs out every other device: whoever knew the
        # old one is out.
        update["tokens_valid_after"] = now
    _users().update_one({"user_id": user_id}, {"$set": update})
    user_cache.invalidate_user(user_id)
    return had


# ---------------------------------------------------------------------------
# Forgotten password (2027-01-01): a link by email
# ---------------------------------------------------------------------------
# The link's token carries a fingerprint of the password it replaces, so it
# works once and dies with any other password change; nothing is stored. It has
# a `purpose`, so `decode_access_claims` never takes it for a login. A
# Google-only account gets no link: its password is added from the profile with
# a Google confirm (see above), and the email says so.

RESET_PURPOSE = "pwreset"
RESET_LIFE = timedelta(minutes=30)


def _reset_mark(password_hash: str) -> str:
    return hmac.new(JWT_SECRET.encode(), password_hash.encode(), hashlib.sha256).hexdigest()[:32]


def create_reset_token(user_id: str, password_hash: str, now: Optional[datetime] = None) -> str:
    now = now or datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": user_id, "purpose": RESET_PURPOSE, "mark": _reset_mark(password_hash),
         "iat": now, "exp": now + RESET_LIFE},
        JWT_SECRET, algorithm=JWT_ALGORITHM,
    )


def reset_password(token: str, new_password: str) -> dict:
    """Save a new password from an emailed link and sign out every earlier
    session. Returns the user; raises ValueError("reset_invalid") for a link
    that is old, used or not ours."""
    try:
        claims = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM], leeway=60,
                            options={"require": ["exp", "sub"]})
    except JWTError:
        raise ValueError("reset_invalid")
    if claims.get("purpose") != RESET_PURPOSE:
        raise ValueError("reset_invalid")
    uid = claims["sub"]
    raw = _users().find_one({"user_id": uid}, {"password_hash": 1, "is_active": 1})
    old = (raw or {}).get("password_hash")
    if not old or not raw.get("is_active") or not hmac.compare_digest(
        str(claims.get("mark") or ""), _reset_mark(old)
    ):
        raise ValueError("reset_invalid")
    now = datetime.now(timezone.utc)
    # The old hash in the filter: two taps on one link can't both win.
    res = _users().update_one(
        {"user_id": uid, "password_hash": old},
        {"$set": {"password_hash": hash_password(new_password), "password_set_at": now,
                  "updated_at": now, "last_login_at": now, "tokens_valid_after": now}},
    )
    if not res.matched_count:
        raise ValueError("reset_invalid")
    user_cache.invalidate_user(uid)
    user = get_user_by_id(uid)
    if not user:
        raise ValueError("reset_invalid")
    return {**user, "has_password": True}


# ---------------------------------------------------------------------------
# Watchlist helpers
# ---------------------------------------------------------------------------

def get_user_watchlist(user_id: str) -> list[str]:
    cached = user_cache.get(user_cache.NS_WATCHLIST, user_id)
    if cached is not None:
        return cached
    doc = _users().find_one({"user_id": user_id}, {"watchlist": 1})
    # A null field or a non-text entry would break every reader of the list.
    codes = [c for c in ((doc or {}).get("watchlist") or []) if isinstance(c, str) and c]
    user_cache.set(user_cache.NS_WATCHLIST, user_id, codes)
    return codes


# Per-code metadata kept beside the plain `watchlist` array (which every
# downstream reader — digests, picks, campaigns, admin — keeps using as-is):
#   watchlist_meta: {CODE: {"added_at": ISO-8601 str, "price_at_add": float|None}}
# `price_at_add` is the official close on the day the user followed the stock,
# so the watchlist page can show "since you added". Codes followed before this
# field existed have no entry and the UI shows nothing for them.

def get_user_watchlist_meta(user_id: str) -> dict[str, dict]:
    doc = _users().find_one({"user_id": user_id}, {"watchlist_meta": 1})
    meta = (doc or {}).get("watchlist_meta") or {}
    return meta if isinstance(meta, dict) else {}


def _clean_meta_entry(raw: object) -> Optional[dict]:
    """Validate a client-supplied meta entry (undo restore). None if unusable."""
    if not isinstance(raw, dict):
        return None
    added = raw.get("added_at")
    if not isinstance(added, str) or len(added) > 40:
        return None
    try:
        datetime.fromisoformat(added.replace("Z", "+00:00"))
    except ValueError:
        return None
    px = raw.get("price_at_add")
    if px is not None and not (isinstance(px, (int, float)) and px > 0):
        px = None
    return {"added_at": added, "price_at_add": float(px) if px is not None else None}


def _reconcile_watchlist_meta(
    codes: list[str],
    meta: dict[str, dict],
    restore: Optional[dict[str, dict]] = None,
) -> dict[str, dict]:
    """Return meta with an entry for every code in `codes` (new ones stamped
    now at the latest close, or taken from `restore` when the client is undoing
    a remove) and nothing for codes no longer followed."""
    if restore:
        meta = dict(meta)
        for code, raw in restore.items():
            c = str(code).upper()
            if c in meta or c not in codes:
                continue
            entry = _clean_meta_entry(raw)
            if entry:
                meta[c] = entry
    new_codes = [c for c in codes if c not in meta]
    prices: dict[str, dict] = {}
    if new_codes:
        try:
            from backend.services.db_service import load_latest_prices
            prices = load_latest_prices()
        except Exception:
            prices = {}
    now_iso = datetime.now(timezone.utc).isoformat()
    out: dict[str, dict] = {}
    for c in codes:
        if c in meta:
            out[c] = meta[c]
            continue
        px = (prices.get(c) or {}).get("ltp")
        out[c] = {
            "added_at": now_iso,
            "price_at_add": float(px) if isinstance(px, (int, float)) and px > 0 else None,
        }
    return out


def update_user_watchlist(
    user_id: str,
    codes: list[str],
    restore: Optional[dict[str, dict]] = None,
) -> tuple[list[str], dict[str, dict]]:
    """Replace the watchlist. Returns (codes, meta)."""
    deduped = list(dict.fromkeys(c.upper() for c in codes if c))
    meta = _reconcile_watchlist_meta(deduped, get_user_watchlist_meta(user_id), restore)
    _users().update_one(
        {"user_id": user_id},
        {"$set": {
            "watchlist": deduped,
            "watchlist_meta": meta,
            "updated_at": datetime.now(timezone.utc),
        }},
    )
    user_cache.set(user_cache.NS_WATCHLIST, user_id, deduped)
    return deduped, meta


def add_to_user_watchlist(
    user_id: str,
    codes: list[str],
    restore: Optional[dict[str, dict]] = None,
) -> tuple[list[str], dict[str, dict]]:
    existing = get_user_watchlist(user_id)
    merged = list(dict.fromkeys(existing + [c.upper() for c in codes if c]))
    return update_user_watchlist(user_id, merged, restore)


def remove_from_user_watchlist(user_id: str, codes: list[str]) -> tuple[list[str], dict[str, dict]]:
    to_remove = {c.upper() for c in codes if c}
    existing = get_user_watchlist(user_id)
    return update_user_watchlist(user_id, [c for c in existing if c not in to_remove])


def touch_watchlist_visit(user_id: str) -> Optional[str]:
    """Record a visit to /watchlist. Returns the PREVIOUS visit timestamp (ISO
    string) so the frontend can compute "since last visit" deltas. Returns None
    on first visit."""
    now = datetime.now(timezone.utc)
    doc = _users().find_one_and_update(
        {"user_id": user_id},
        {"$set": {"watchlist_last_visit_at": now, "updated_at": now}},
        projection={"watchlist_last_visit_at": 1},
        return_document=False,  # pymongo: ReturnDocument.BEFORE
    )
    if not doc:
        return None
    prev = doc.get("watchlist_last_visit_at")
    if isinstance(prev, datetime):
        return prev.isoformat()
    return None


# ---------------------------------------------------------------------------
# Dhaka calendar day
# ---------------------------------------------------------------------------

def _dhaka_day(dt: datetime) -> str:
    """Calendar day in Asia/Dhaka (UTC+6) as YYYY-MM-DD. Day boundaries
    must follow DSE local time, not UTC, or a late-night Dhaka action lands in
    the wrong day."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(_DHAKA_TZ).strftime("%Y-%m-%d")


def ensure_users_indexes() -> None:
    col = _users()
    col.create_index("user_id", unique=True)
    col.create_index("email", unique=True, sparse=True)
    col.create_index("phone", unique=True, sparse=True)
    col.create_index("google_id", unique=True, sparse=True, name="google_id_unique")
    col.create_index([("created_at", -1)])
    # The free week: one per device (free_week_service.start).
    col.create_index("free_week_device", sparse=True, name="free_week_device")

    # Per-user page-view events (route-level). Raw paths stored; grouped at
    # read time. TTL auto-purges after 90 days so the collection stays bounded.
    events = get_db()["user_events"]
    events.create_index("ts", expireAfterSeconds=7_776_000, name="ts_ttl_90d")
    events.create_index([("user_id", 1), ("ts", -1)], name="user_recent_events")
    # Exact match for the per-page-view ping upsert ({user_id, path, ts_bucket});
    # without it every ping read all of that user's 90-day events.
    events.create_index([("user_id", 1), ("path", 1), ("ts_bucket", 1)], name="ping_upsert")
