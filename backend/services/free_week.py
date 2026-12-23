"""The free week — pure (2026-11-30, user: "lets add a free 7 day trial option",
then "Yes, build it" on the rollout suggestion).

Once per account, a reader without Premium may open ALL of Premium
for `FREE_WEEK_DAYS`, started by a tap on any Premium button (never by
itself). It is stored as ordinary Premium days — `premium_until` = start + 7
days, `premium_source = "free_week"` — so every lock, push, the 9 AM brief and
the Friday letter open with no feature code of their own. It simply ends:
there is no card and nothing renews.

Who may start it (`available`): signed in, not an admin, not Premium now, no
free week since `RESET_AT`, and no paid plan running at `RESET_AT` or bought
since. Everything older was forgiven for everyone (2026-12-23, user: "reset
this for everyone … leave only current paid premium members"): earlier free
weeks, the old free month, and paid plans that had already ended.

A plan bought during the week starts after it ends: `payments._grant` adds
paid days on top of a `premium_until` still ahead, so no free day is lost.

Day 6: one push on what Premium did for them (`recap_due`, `recap_payload`).
The day after it ends: one note that it ended and nothing was deleted
(`ended_due`, `ended_payload`). Writes in `free_week_service.py`.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

FREE_WEEK_DAYS = 7
# Offered to new readers? On again since 2026-12-23 (user: "start the 7 day
# trial again"). When off, weeks already started run to their end with their
# recap and ended notes and nobody can start a new one. Mirrored by
# `FREE_WEEK_OFFERED` in frontend/lib/free-week.ts: change both.
OFFERED = True
# The reset: free weeks started and paid plans ended before this don't count.
RESET_AT = datetime(2026, 12, 23, 12, 36, tzinfo=timezone.utc)
SOURCE = "free_week"
# The recap push goes out once this many days have passed (day 6).
RECAP_AFTER_DAYS = 5
# The ended note goes out within this many days after the end, once.
ENDED_NOTE_DAYS = 3
# Where a start came from (`src` on the button), kept short.
SRC_MAX = 40

ERR_USED = "free_week_used"
ERR_DEVICE = "free_week_device"


def _utc(v: Any) -> Optional[datetime]:
    if isinstance(v, str):
        try:
            v = datetime.fromisoformat(v.replace("Z", "+00:00"))
        except ValueError:
            return None
    if not isinstance(v, datetime):
        return None
    return v if v.tzinfo else v.replace(tzinfo=timezone.utc)


def available(user: Optional[dict], premium: bool, admin: bool = False) -> bool:
    """May this reader start their free week now? Never while it is not offered."""
    return OFFERED and eligible(user, premium, admin)


def eligible(user: Optional[dict], premium: bool, admin: bool = False) -> bool:
    """Would this reader qualify, were the free week offered?"""
    if user is None or premium or admin:
        return False
    started = _utc(user.get("free_week_started_at"))
    if started and started >= RESET_AT:
        return False
    end = _utc(user.get("premium_until"))
    return not (user.get("premium_source") == "paid" and end and end > RESET_AT)


def start_filter(user_id: str, now: datetime) -> dict:
    """`eligible` as a Mongo filter, so a second tap or a payment that lands
    at the same moment can't be overwritten by a start."""
    return {
        "user_id": user_id,
        "premium_until": {"$not": {"$gt": now}},
        "free_week_started_at": {"$not": {"$gte": RESET_AT}},
        "$nor": [{"premium_source": "paid", "premium_until": {"$gt": RESET_AT}}],
    }


def until(user: Optional[dict]) -> Optional[datetime]:
    start = _utc((user or {}).get("free_week_started_at"))
    return start + timedelta(days=FREE_WEEK_DAYS) if start else None


def on_free_week(user: Optional[dict], now: Optional[datetime] = None) -> bool:
    """Premium right now only because of the free week (no plan bought on top)."""
    if (user or {}).get("premium_source") != SOURCE:
        return False
    end = _utc((user or {}).get("premium_until"))
    return bool(end and end > (now or datetime.now(timezone.utc)))


def state(user: Optional[dict], now: Optional[datetime] = None, premium: bool = False,
          admin: bool = False) -> dict:
    """What `/me` says: may it start, and when started, its dates."""
    now = now or datetime.now(timezone.utc)
    start = _utc((user or {}).get("free_week_started_at"))
    out: dict = {"available": available(user, premium, admin), "days": FREE_WEEK_DAYS,
                 "started": None, "until": None, "active": False, "days_left": 0}
    if not start:
        return out
    end = start + timedelta(days=FREE_WEEK_DAYS)
    left = (end - now).total_seconds() / 86400
    active = on_free_week(user, now)
    out.update({
        "started": start.isoformat(),
        "until": end.isoformat(),
        "active": active,
        # 7 on the first day, 1 on the last.
        "days_left": max(0, int(-(-left // 1))) if active else 0,
    })
    return out


def start_fields(now: datetime, src: str = "", device: str = "") -> dict:
    """What a start writes on the user."""
    out = {
        "premium_until": now + timedelta(days=FREE_WEEK_DAYS),
        "premium_source": SOURCE,
        "free_week_started_at": now,
        "free_week_src": (src or "")[:SRC_MAX] or None,
    }
    if device:
        out["free_week_device"] = device[:64]
    return out


def clean_device(raw: Any) -> str:
    """The browser's device id: letters, digits and dashes, 8–64 long, else ''."""
    s = str(raw or "").strip()
    if not (8 <= len(s) <= 64) or not all(c.isalnum() or c == "-" for c in s):
        return ""
    return s


def recap_due(user: Optional[dict], now: datetime) -> bool:
    """Day 6, once, while still on the free week."""
    start = _utc((user or {}).get("free_week_started_at"))
    if not start or (user or {}).get("free_week_recap_at") or not on_free_week(user, now):
        return False
    return start + timedelta(days=RECAP_AFTER_DAYS) <= now


def ended_due(user: Optional[dict], now: datetime) -> bool:
    """The day after it ended, once — not for a reader who bought a plan."""
    end = until(user)
    if not end or (user or {}).get("free_week_ended_at"):
        return False
    if (user or {}).get("premium_source") != SOURCE:
        return False
    return end <= now < end + timedelta(days=ENDED_NOTE_DAYS)


def recap_payload(kinds_phrase: str, total: int, analyses: int, lang: str = "bn") -> dict:
    """The day-6 push: what Premium did this week, and that it ends tomorrow."""
    bn = lang != "en"
    parts_en, parts_bn = [], []
    if total:
        parts_en.append(f"Premium told you about {kinds_phrase} on your shares")
        parts_bn.append(f"প্রিমিয়াম আপনার শেয়ার নিয়ে জানিয়েছে {kinds_phrase}")
    if analyses:
        parts_en.append(f"you read our analysis of {analyses} share{'s' if analyses != 1 else ''}")
        parts_bn.append(f"আপনি {analyses}টি শেয়ারের বিশ্লেষণ পড়েছেন")
    if parts_en:
        body_en = "This week " + " and ".join(parts_en) + ". Your free week ends tomorrow."
        body_bn = "এ সপ্তাহে " + ", এবং ".join(parts_bn) + "। আপনার ফ্রি সপ্তাহ কাল শেষ হবে।"
    else:
        body_en = "This week Premium watched your shares for you. Your free week ends tomorrow."
        body_bn = "এ সপ্তাহে প্রিমিয়াম আপনার শেয়ারে নজর রেখেছে। আপনার ফ্রি সপ্তাহ কাল শেষ হবে।"
    return {
        "title": "আপনার ফ্রি প্রিমিয়াম সপ্তাহ" if bn else "Your free Premium week",
        "body": body_bn if bn else body_en,
        "url": "/premium?plan=yearly&src=free-week-recap#pay",
        "tag": "free-week",
    }


def ended_payload(lang: str = "bn") -> dict:
    """The note the day after: it ended, and nothing was deleted."""
    bn = lang != "en"
    return {
        "title": "ফ্রি প্রিমিয়াম সপ্তাহ শেষ" if bn else "Your free Premium week ended",
        "body": ("আপনার শেয়ার, ওয়াচলিস্ট ও সেটিংস সবই সংরক্ষিত আছে। প্রিমিয়াম নিলে সবকিছু আবার খুলে যাবে।" if bn
                 else "Your shares, watchlist and settings are all kept. Premium opens everything again."),
        "url": "/premium?src=free-week-ended#pay",
        "tag": "free-week",
    }
