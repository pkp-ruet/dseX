import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException, Depends, Body, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator

from backend.config import GOOGLE_CLIENT_ID
from backend.services.auth_service import (
    create_user,
    authenticate_user,
    create_access_token,
    decode_access_claims,
    should_renew,
    token_revoked,
    get_user_by_id,
    normalize_email,
    normalize_phone,
    create_or_link_google_user,
    sanitize_user,
    public_user,
    set_user_password,
    reset_password,
    google_confirm_fresh,
    PASSWORD_MIN,
    PASSWORD_MAX,
)
from backend.services.db_service import get_db
from backend.services.entitlements import admin_session
from backend.services.rate_limit import LOGIN_FAILURES, RESET_EMAILS, retry_after

router = APIRouter(prefix="/api/auth", tags=["auth"])
_bearer = HTTPBearer(auto_error=False)


# ---------------------------------------------------------------------------
# Shared dependency
# ---------------------------------------------------------------------------

def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> dict:
    if not creds:
        raise HTTPException(status_code=401, detail="Not authenticated")
    claims = decode_access_claims(creds.credentials)
    if not claims:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = get_user_by_id(claims["sub"])
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=401, detail="User not found")
    if token_revoked(claims, user):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user["_session_via"] = claims.get("via")
    return user


def get_current_user_optional(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> Optional[dict]:
    """Like get_current_user but returns None instead of raising 401 when there
    is no/invalid token — lets an endpoint work both logged-in and logged-out."""
    if not creds:
        return None
    claims = decode_access_claims(creds.credentials)
    if not claims:
        return None
    user = get_user_by_id(claims["sub"])
    if not user or not user.get("is_active") or token_revoked(claims, user):
        return None
    user["_session_via"] = claims.get("via")
    return user


def get_current_admin_user(request: Request, current_user: dict = Depends(get_current_user)) -> dict:
    """Admin routes: an admin account signed in with Google in this session.
    Writes, and refused attempts by admin-list accounts, go to `admin_actions`."""
    from backend.services import admin_audit
    from backend.services.entitlements import is_admin

    if not admin_session(current_user):
        if is_admin(current_user) or _on_admin_list(current_user):
            admin_audit.record(request, current_user, "refused")
        raise HTTPException(status_code=403, detail="Forbidden")
    if request.method not in admin_audit.READ_METHODS:
        admin_audit.record(request, current_user, "allowed")
    return current_user


def _on_admin_list(user: Optional[dict]) -> bool:
    from backend.config import ADMIN_EMAILS
    return bool(user) and (user.get("email") or "").lower() in ADMIN_EMAILS


# ---------------------------------------------------------------------------
# Request / response models
# ---------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    email: Optional[str] = Field(None, max_length=254)
    phone: Optional[str] = Field(None, max_length=20)
    password: str = Field(..., max_length=128)
    display_name: Optional[str] = Field(None, max_length=60)

    @field_validator("password")
    @classmethod
    def password_min_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class LoginRequest(BaseModel):
    email: Optional[str] = Field(None, max_length=254)
    phone: Optional[str] = Field(None, max_length=20)
    password: str = Field(..., max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(..., max_length=4096)


class SetPasswordRequest(BaseModel):
    new_password: str = Field(..., max_length=PASSWORD_MAX)
    # One of these proves the owner (auth_service.password_change_check).
    current_password: Optional[str] = Field(None, max_length=PASSWORD_MAX)
    google_id_token: Optional[str] = Field(None, max_length=4096)

    @field_validator("new_password")
    @classmethod
    def password_min_length(cls, v: str) -> str:
        if len(v) < PASSWORD_MIN:
            raise ValueError(f"Password must be at least {PASSWORD_MIN} characters")
        return v


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    lang: str = Field("bn", max_length=2)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., max_length=2048)
    new_password: str = Field(..., min_length=PASSWORD_MIN, max_length=PASSWORD_MAX)


class PingBody(BaseModel):
    path: Optional[str] = Field(None, max_length=300)
    standalone: Optional[bool] = None
    platform: Optional[str] = Field(None, max_length=40)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.post("/register", status_code=201)
def register(body: RegisterRequest):
    if not body.email and not body.phone:
        raise HTTPException(status_code=400, detail="Email or phone number is required.")
    try:
        user = create_user(
            password_plain=body.password,
            email=body.email,
            phone=body.phone,
            display_name=body.display_name,
        )
    except ValueError as exc:
        msg = str(exc)
        if msg == "email_taken":
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        if msg == "phone_taken":
            raise HTTPException(status_code=409, detail="An account with this phone number already exists.")
        raise HTTPException(status_code=400, detail=msg)

    token = create_access_token(user["user_id"])
    return {"access_token": token, "token_type": "bearer", "user": public_user(user)}


@router.post("/login")
def login(body: LoginRequest):
    if not body.email and not body.phone:
        raise HTTPException(status_code=400, detail="Email or phone number is required.")

    # Wrong passwords per account (10 in 15 minutes), on top of the per-address
    # limit in the middleware: guessing one account's password from many
    # addresses still stops here.
    account = f"acct:{normalize_email(body.email) if body.email else normalize_phone(body.phone)}"
    wait = LOGIN_FAILURES.blocked(account)
    if wait:
        raise HTTPException(
            status_code=429,
            detail="Too many wrong passwords for this account. Please wait a few minutes and try again.",
            headers={"Retry-After": retry_after(wait)},
        )

    try:
        user = authenticate_user(
            password_plain=body.password,
            email=body.email,
            phone=body.phone,
        )
    except ValueError as exc:
        if str(exc) == "use_google":
            raise HTTPException(
                status_code=401,
                detail=(
                    "This account signs in with Google. Use \"Continue with Google\", "
                    "then add a password in your profile if you want one."
                ),
            )
        raise
    if not user:
        LOGIN_FAILURES.hit(account)
        raise HTTPException(status_code=401, detail="Incorrect credentials.")

    token = create_access_token(user["user_id"])
    return {"access_token": token, "token_type": "bearer", "user": public_user(user)}


def _verify_google(id_token: str, bad_status: int = 401) -> dict:
    """Google's checked claims for an ID token from `@react-oauth/google`.
    `bad_status`: a signed-in route passes 403, because the browser treats a
    401 there as "your session ended" and signs the reader out."""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Google sign-in is not configured.")

    try:
        # Imported lazily so the dep is only required if the endpoint is hit.
        from google.oauth2 import id_token as g_id_token
        from google.auth.transport import requests as g_requests

        claims = g_id_token.verify_oauth2_token(
            id_token,
            g_requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except ValueError:
        raise HTTPException(status_code=bad_status, detail="Invalid Google token.")
    except Exception:
        # Transport/cert-fetch/import errors etc. — never let this become a bare
        # 500 (those skip CORS headers and surface as "Failed to fetch" in the browser).
        logging.getLogger("auth").exception("Google token verification failed")
        raise HTTPException(status_code=503, detail="Could not verify Google sign-in right now. Please try again.")

    if not claims.get("email_verified"):
        raise HTTPException(status_code=bad_status, detail="Your Google email is not verified.")
    return claims


@router.post("/google")
def google_sign_in(body: GoogleAuthRequest):
    claims = _verify_google(body.id_token)

    sub = claims.get("sub")
    email = claims.get("email")
    if not sub or not email:
        raise HTTPException(status_code=401, detail="Google token missing required claims.")

    try:
        user_doc = create_or_link_google_user(
            google_sub=sub,
            email=email,
            display_name=claims.get("name"),
            picture=claims.get("picture"),
        )
    except ValueError as exc:
        if str(exc) == "google_conflict":
            raise HTTPException(
                status_code=409,
                detail="This email is already linked to a different Google account.",
            )
        raise HTTPException(status_code=400, detail=str(exc))
    except HTTPException:
        raise
    except Exception:
        logging.getLogger("auth").exception("create_or_link_google_user failed")
        raise HTTPException(status_code=500, detail="Could not complete Google sign-in. Please try again.")

    user = sanitize_user(user_doc)
    # A new Google account's document has no password field at all.
    user["has_password"] = bool(user_doc.get("password_hash"))
    user["_session_via"] = "google"
    token = create_access_token(user["user_id"], via="google")
    return {"access_token": token, "token_type": "bearer", "user": public_user(user)}


@router.post("/password")
def set_password(body: SetPasswordRequest, current_user: dict = Depends(get_current_user)):
    """Add a password (a Google-only account, confirmed with Google) or change
    one (the current password, or the Google confirm). Never answers 401: the
    browser would read that as a lost session and sign the reader out."""
    uid = current_user["user_id"]
    google_sub = None
    if body.google_id_token:
        claims = _verify_google(body.google_id_token, bad_status=403)
        if not google_confirm_fresh(claims):
            raise HTTPException(status_code=403, detail="google_invalid")
        google_sub = claims.get("sub")
        if not google_sub:
            raise HTTPException(status_code=403, detail="google_invalid")

    # Wrong current passwords count with the login's, so this route can't be
    # used to guess the password of an account someone has a token for.
    # Same key as the login route's (email and phone are stored normalized).
    account = f"acct:{current_user.get('email') or current_user.get('phone') or uid}"
    if body.current_password and not google_sub:
        wait = LOGIN_FAILURES.blocked(account)
        if wait:
            raise HTTPException(
                status_code=429,
                detail="Too many wrong passwords for this account. Please wait a few minutes and try again.",
                headers={"Retry-After": retry_after(wait)},
            )

    try:
        changed = set_user_password(
            uid,
            body.new_password,
            current_password=body.current_password,
            google_sub=google_sub,
        )
    except ValueError as exc:
        reason = str(exc)
        if reason == "current_password":
            LOGIN_FAILURES.hit(account)
        if reason in {"current_password", "confirm_google", "google_mismatch"}:
            raise HTTPException(status_code=403, detail=reason)
        raise HTTPException(status_code=404, detail="Account not found.")

    user = get_user_by_id(uid) or current_user
    out = {"ok": True, "changed": changed, "user": public_user({**user, "has_password": True})}
    if changed:
        # The change signed out every earlier sign-in, this device's too.
        out["access_token"] = create_access_token(uid, via=current_user.get("_session_via"))
    return out


@router.post("/forgot")
def forgot_password(body: ForgotPasswordRequest, background: BackgroundTasks):
    """Email a reset link. The same answer for every address, account or not."""
    from backend.services.password_reset import send_reset

    email = normalize_email(body.email)
    if not RESET_EMAILS.hit(email):
        background.add_task(send_reset, email, body.lang)
    return {"ok": True}


@router.post("/reset")
def reset_password_with_link(body: ResetPasswordRequest):
    try:
        user = reset_password(body.token, body.new_password)
    except ValueError:
        # 400, never 401: the browser reads a 401 as an ended session.
        raise HTTPException(status_code=400, detail="reset_invalid")
    return {"access_token": create_access_token(user["user_id"]), "token_type": "bearer", "user": public_user(user)}


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    from backend.services.taste_service import maybe_start

    return {"user": public_user(maybe_start(current_user))}


@router.post("/ping")
def ping(
    current_user: dict = Depends(get_current_user),
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    body: Optional[PingBody] = Body(default=None),
):
    now = datetime.now(timezone.utc)
    uid = current_user["user_id"]
    db = get_db()
    # THE Premium line, step 6: a reader with shares starts their 7-day taste.
    from backend.services.taste_service import maybe_start
    maybe_start(current_user)
    # Critical path first: liveness counter + last-seen timestamp.
    db["users"].update_one(
        {"user_id": uid},
        {"$set": {"last_seen_at": now}, "$inc": {"total_visits": 1}},
    )
    # PWA install: the client reports it's running in standalone (installed)
    # mode. Record the first-seen install time + platform once. Catches Android
    # *and* iOS (iOS only exposes install via navigator.standalone). Best-effort.
    if body and body.standalone:
        install_set = {"app_installed_at": now}
        if body.platform:
            install_set["app_platform"] = body.platform[:20]
        try:
            db["users"].update_one(
                {"user_id": uid, "app_installed_at": {"$exists": False}},
                {"$set": install_set},
            )
        except Exception:  # noqa: BLE001 — install flag must never break the ping
            logging.getLogger("auth").warning("install flag write failed", exc_info=True)
    # Best-effort page-view event. Collapses repeats of the same path within a
    # minute into one row (count++) to bound write volume. Never break the ping.
    if body and body.path:
        path = body.path[:200]
        bucket = now.replace(second=0, microsecond=0)
        try:
            db["user_events"].update_one(
                {"user_id": uid, "path": path, "ts_bucket": bucket},
                {"$set": {"ts": now}, "$inc": {"count": 1}},
                upsert=True,
            )
        except Exception:  # noqa: BLE001 — analytics write must never fail the request
            logging.getLogger("auth").warning("user_events write failed", exc_info=True)
    # Sliding sign-in: a token older than a day comes back renewed, so a reader
    # who keeps visiting is never signed out (`auth_service.should_renew`).
    # get_current_user already checked this token, so its claims are valid.
    claims = decode_access_claims(creds.credentials) if creds else None
    if claims and should_renew(claims):
        return {"ok": True, "access_token": create_access_token(uid, via=claims.get("via"))}
    return {"ok": True}
