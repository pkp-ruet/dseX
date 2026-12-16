"""Stores error reports (`app_errors`) and tells the admins about new ones.

One document per signature (`error_report.signature`): a count, the first and
last time, up to 50 readers, the last path / browser / build, and a sample
stack. A signature seen for the first time pushes every admin's devices, at
most `ALERTS_PER_HOUR` an hour per process. Recording never raises: a broken
reporter must not turn one error into two.
"""
from __future__ import annotations

import logging
import threading
import time
import traceback
from datetime import datetime, timedelta, timezone
from typing import Optional

from backend.services import error_report as er
from backend.services.db_service import get_db

log = logging.getLogger("errors")

KEEP_DAYS = 60
MAX_USERS = 50
ALERTS_PER_HOUR = 6

_indexes_done = False
_alert_lock = threading.Lock()
_alert_times: list[float] = []


def _col():
    global _indexes_done
    col = get_db()["app_errors"]
    if not _indexes_done:
        try:
            col.create_index("sig", unique=True)
            col.create_index("last_seen", expireAfterSeconds=KEEP_DAYS * 86_400)
        except Exception:  # noqa: BLE001
            log.warning("app_errors indexes failed", exc_info=True)
        _indexes_done = True
    return col


def record(source: str, message: str, stack: str = "", path: str = "", where: Optional[str] = None,
           user_id: Optional[str] = None, ua: str = "", build: str = "", kind: str = "") -> Optional[bool]:
    """Store one report. True = a new signature, False = seen before,
    None = dropped (noise or a storage failure)."""
    try:
        source = source if source in er.SOURCES else "client"
        message = er.clean_text(message, er.MAX_MESSAGE)
        stack = er.clean_text(stack, er.MAX_STACK)
        path = er.clean_text(path, er.MAX_PATH)
        where = er.clean_text(where, er.MAX_WHERE) or None
        if source == "client" and (er.is_noise(message, stack) or er.is_bot(ua)):
            return None
        sig = er.signature(source, message, stack, path, where)
        now = datetime.now(timezone.utc)
        res = _col().update_one(
            {"sig": sig},
            {
                "$setOnInsert": {"sig": sig, "source": source, "first_seen": now, "stack": stack,
                                 "where": where, "route": er.path_pattern(path)},
                "$set": {"last_seen": now, "message": message, "path": path, "kind": kind[:40],
                         "ua": er.clean_text(ua, 300), "build": er.clean_text(build, 40)},
                "$inc": {"count": 1},
            },
            upsert=True,
        )
        if user_id:
            _col().update_one({"sig": sig, f"users.{MAX_USERS - 1}": {"$exists": False}},
                              {"$addToSet": {"users": user_id}})
        return res.upserted_id is not None
    except Exception:  # noqa: BLE001
        log.warning("error report not stored", exc_info=True)
        return None


def record_exception(exc: BaseException, path: str, method: str = "", user_id: Optional[str] = None) -> Optional[bool]:
    """A server exception: type + message, the traceback's last frames."""
    tb = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    msg = f"{type(exc).__name__}: {exc}"
    # Python tracebacks read top-down; keep the frames nearest the raise.
    frames = [ln for ln in tb.splitlines() if ln.strip().startswith('File "')]
    stack = msg + "\n" + "\n".join(reversed(frames[-6:]))
    return record("server", msg, stack, path, where=f"{method} {er.path_pattern(path)}".strip(),
                  user_id=user_id, kind=type(exc).__name__)


def _admin_ids() -> list[str]:
    from backend.config import ADMIN_EMAILS
    from backend.services import entitlements

    if not ADMIN_EMAILS:
        return []
    users = get_db()["users"].find(
        {"email": {"$in": sorted(ADMIN_EMAILS)}},
        {"_id": 0, "user_id": 1, "email": 1, "email_verified": 1, "created_at": 1},
    )
    return [u["user_id"] for u in users if u.get("user_id") and entitlements.is_admin(u)]


def alert_admins(source: str, message: str, path: str, where: Optional[str]) -> None:
    """Push a new error to the admins' devices (rate-capped). Never raises."""
    try:
        now = time.monotonic()
        with _alert_lock:
            _alert_times[:] = [t for t in _alert_times if now - t < 3600]
            if len(_alert_times) >= ALERTS_PER_HOUR:
                return
            _alert_times.append(now)
        from backend.services import push_service

        if not push_service.is_configured():
            return
        payload = er.alert_text(source, message, path, where)
        for uid in _admin_ids():
            push_service.send_to_user(uid, payload)
    except Exception:  # noqa: BLE001
        log.warning("error alert failed", exc_info=True)


def recent(days: int = 14, limit: int = 100) -> list[dict]:
    """Errors seen in the last `days`, most readers first, then most recent."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = list(_col().find({"last_seen": {"$gte": since}}, {"_id": 0}).sort("last_seen", -1).limit(limit))
    out = []
    for r in rows:
        users = r.pop("users", None) or []
        r["readers"] = len(users)
        r["reader_ids"] = users[:5]
        for k in ("first_seen", "last_seen"):
            v = r.get(k)
            if isinstance(v, datetime):
                r[k] = (v if v.tzinfo else v.replace(tzinfo=timezone.utc)).isoformat()
        out.append(r)
    # Already newest first; a stable sort puts the widest-hitting on top.
    out.sort(key=lambda r: -r["readers"])
    return out


def swallowed(exc: BaseException, where: str, user_id: Optional[str] = None) -> None:
    """An error a caller caught and degraded past (one card left out, a list
    shown without the reader's shares). Still recorded — and a new kind still
    alerts — so a quiet fallback never hides a bug. Never raises."""
    try:
        if record_exception(exc, where, "caught", user_id):
            alert_admins("server", f"{type(exc).__name__}: {exc}", where, f"caught {where}")
    except Exception:  # noqa: BLE001
        pass
