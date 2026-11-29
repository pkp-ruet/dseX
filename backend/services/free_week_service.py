"""The free week — the writes (rules in `free_week.py`)."""
from __future__ import annotations

import logging
from datetime import datetime, timezone

from backend.services import free_week

log = logging.getLogger("free_week")


def _users():
    from backend.services.db_service import get_db

    return get_db()["users"]


def start(user: dict, src: str = "", device: str = "") -> datetime:
    """Start the reader's free week. Returns its end. Raises ValueError with
    `free_week.ERR_USED` when the reader may not (or a second tap raced the
    first), `ERR_DEVICE` when another account already used it on this device."""
    from backend.services import user_cache
    from backend.services.entitlements import is_admin, is_premium

    if not free_week.available(user, is_premium(user), is_admin(user)):
        raise ValueError(free_week.ERR_USED)
    device = free_week.clean_device(device)
    col = _users()
    if device and col.count_documents(
        {"free_week_device": device, "user_id": {"$ne": user["user_id"]}}, limit=1
    ):
        raise ValueError(free_week.ERR_DEVICE)
    now = datetime.now(timezone.utc)
    fields = free_week.start_fields(now, src, device)
    res = col.update_one(
        {"user_id": user["user_id"],
         "premium_until": {"$in": [None]},
         "trial_started_at": {"$in": [None]},
         "free_week_started_at": {"$exists": False}},
        {"$set": fields},
    )
    if not res.modified_count:
        raise ValueError(free_week.ERR_USED)
    try:
        user_cache.invalidate_user(user["user_id"])
    except Exception:  # noqa: BLE001 — the cache entry ages out anyway
        log.debug("user cache invalidate failed", exc_info=True)
    return fields["premium_until"]
