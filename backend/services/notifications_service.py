"""Notifications — Mongo reads + the read mark (2026-11-06, replaced the Desk).

`feed(uid)` reads the last 30 days of what the jobs already stored for the
reader and hands it to the pure `notifications.build_feed`. `unread(uid)` is
the navbar bell's count, cached briefly per reader; `mark_seen(uid)` stores
the time they opened the page.
"""
from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Callable, Optional, TypeVar

from backend.services import notifications as nt
from backend.services.db_service import get_db

log = logging.getLogger(__name__)
T = TypeVar("T")

COUNT_TTL_S = 120
_count_cache: dict[str, tuple[float, int]] = {}
_count_lock = threading.Lock()
_COUNT_CACHE_MAX = 5000


def _safe(label: str, fn: Callable[[], T], default: T) -> T:
    try:
        return fn()
    except Exception as e:  # noqa: BLE001 — one source failing never blanks the list
        log.warning("notifications: %s failed: %s", label, e, exc_info=True)
        return default


def _since() -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=nt.WINDOW_DAYS)


def _events(uid: str) -> list[dict]:
    return list(get_db()["portfolio_watch_events"].find(
        {"user_id": uid, "created_at": {"$gte": _since()}},
        {"_id": 0, "id": 1, "kind": 1, "code": 1, "level": 1, "created_at": 1,
         "title_en": 1, "title_bn": 1, "body_en": 1, "body_bn": 1,
         # What `notifications.event_row` reads beside the words: the week's
         # free event, a watch rule and whether it was paused, a plan event's
         # own link, which sell alert (these were left out until 2026-12-05,
         # so the free event never showed open and paused rules showed whole).
         "free": 1, "rule": 1, "paused": 1, "url": 1, "sell_kind": 1},
    ).sort("created_at", -1).limit(200))


def _alerts(uid: str) -> list[dict]:
    from backend.services.price_alert_service import _normalize

    docs = get_db()["price_alerts"].find(
        {"user_id": uid, "triggered_at": {"$gte": _since()}},
        {"_id": 0},
    ).limit(100)
    return [_normalize(d) for d in docs]


def _briefs(uid: str) -> list[dict]:
    return list(get_db()["morning_briefs"].find(
        {"user_id": uid, "created_at": {"$gte": _since()}},
        {"_id": 0, "day": 1, "items": 1, "created_at": 1},
    ).sort("created_at", -1).limit(40))


def _letters(uid: str) -> list[dict]:
    return list(get_db()["weekly_letters"].find(
        {"user_id": uid, "created_at": {"$gte": _since()}},
        {"_id": 0, "week": 1, "parts": 1, "created_at": 1},
    ).sort("week", -1).limit(6))


def _user(uid: str) -> dict:
    return get_db()["users"].find_one(
        {"user_id": uid},
        {"_id": 0, "notifications_seen_at": 1, "portfolio": 1, "extra_portfolios": 1, "watchlist": 1,
         "premium_until": 1, "email": 1, "email_verified": 1, "created_at": 1, "screen_log": 1,
         "taste_started_at": 1},
    ) or {}


def _has_shares(u: dict) -> bool:
    if u.get("portfolio") or u.get("watchlist"):
        return True
    return any(isinstance(p, dict) and p.get("holdings") for p in u.get("extra_portfolios") or [])


def _seen_iso(u: dict) -> Optional[str]:
    v = u.get("notifications_seen_at")
    if isinstance(v, datetime):
        if v.tzinfo is None:
            v = v.replace(tzinfo=timezone.utc)
        return v.isoformat()
    return None


def _screens(u: dict) -> list[dict]:
    """The reader's saved-screen changes from the last 30 days."""
    since = _since()
    out = []
    for e in u.get("screen_log") or []:
        at = e.get("at")
        if isinstance(at, datetime) and at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        if isinstance(at, datetime) and at >= since:
            out.append(e)
    return out


def _build(uid: str) -> tuple[dict, dict]:
    u = _safe("user", lambda: _user(uid), {})
    out = nt.build_feed(
        _safe("events", lambda: _events(uid), []),
        _safe("alerts", lambda: _alerts(uid), []),
        _safe("briefs", lambda: _briefs(uid), []),
        _safe("letters", lambda: _letters(uid), []),
        _seen_iso(u),
        _safe("screens", lambda: _screens(u), []),
    )
    return out, u


def feed(uid: str) -> dict:
    """{items, unread, seen_at, has_shares, premium} — the page."""
    from backend.services import entitlements

    out, u = _build(uid)
    _remember(uid, out["unread"])
    return {**out, "seen_at": _seen_iso(u), "has_shares": _has_shares(u),
            # The "your shares" layer: Premium or the 7-day taste.
            "premium": bool(_safe("is_premium", lambda: entitlements.shares_open(u), False))}


HOME_ROWS = 40


def home_feed(uid: str) -> dict:
    """The feed for the home page (2026-11-25, "one feed, told once"): the
    newest rows, light (a letter's parts and a brief's items stay on the
    Updates page), so the home's "New on your shares" shows exactly what
    Updates shows. Enough rows to count a free reader's hidden ones."""
    out = feed(uid)
    items = [{k: v for k, v in r.items() if k not in ("parts", "items")} for r in out["items"][:HOME_ROWS]]
    return {"items": items, "unread": out["unread"], "has_shares": out["has_shares"], "premium": out["premium"]}


def _remember(uid: str, n: int) -> None:
    with _count_lock:
        if len(_count_cache) >= _COUNT_CACHE_MAX:
            _count_cache.clear()
        _count_cache[uid] = (time.monotonic(), n)


def unread(uid: str) -> int:
    """The navbar bell's number (cached COUNT_TTL_S per reader)."""
    with _count_lock:
        hit = _count_cache.get(uid)
    if hit and time.monotonic() - hit[0] < COUNT_TTL_S:
        return hit[1]
    out, _ = _build(uid)
    _remember(uid, out["unread"])
    return out["unread"]


def mark_seen(uid: str) -> str:
    """Everything up to now has been seen. Returns the stored time."""
    now = datetime.now(timezone.utc)
    get_db()["users"].update_one({"user_id": uid}, {"$set": {"notifications_seen_at": now}})
    _remember(uid, 0)
    return now.isoformat()
