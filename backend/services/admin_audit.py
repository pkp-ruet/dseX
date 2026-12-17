"""Admin audit log (2026-12-18, after a probe granted Premium through the admin
API and nothing recorded who did it).

Every admin write (any method but GET/HEAD/OPTIONS) and every refused attempt by
an admin-list account (for example a password session, which no longer opens
admin routes) is stored in `admin_actions`: when, which account, how the session
started, method, path, query, address. Kept 180 days. `detail` carries what an
endpoint knows that the path doesn't (the target of a Premium grant).

Writing must never fail the admin request: errors go to `error_report_service.swallowed`.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

from backend.services.db_service import get_db

log = logging.getLogger("admin_audit")

KEEP_DAYS = 180
READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

_indexes_done = False


def _col():
    global _indexes_done
    col = get_db()["admin_actions"]
    if not _indexes_done:
        try:
            col.create_index("at", expireAfterSeconds=KEEP_DAYS * 86_400, name="at_ttl_180d")
        except Exception:  # noqa: BLE001
            log.warning("admin_actions index failed", exc_info=True)
        _indexes_done = True
    return col


def record(request, user: Optional[dict], outcome: str, detail: Optional[dict] = None) -> None:
    """Store one admin action. `outcome` is "allowed" or "refused"."""
    try:
        from backend.services.rate_limit import client_ip

        client = getattr(request, "client", None)
        doc = {
            "at": datetime.now(timezone.utc),
            "outcome": outcome,
            "user_id": (user or {}).get("user_id"),
            "email": (user or {}).get("email"),
            "session_via": (user or {}).get("_session_via"),
            "method": request.method,
            "path": request.url.path,
            "query": str(request.url.query)[:500],
            "ip": client_ip(request.headers, client.host if client else None),
            "user_agent": (request.headers.get("user-agent") or "")[:300],
        }
        if detail:
            doc["detail"] = detail
        _col().insert_one(doc)
    except Exception as exc:  # noqa: BLE001
        try:
            from backend.services.error_report_service import swallowed
            swallowed(exc, "admin_audit.record")
        except Exception:  # noqa: BLE001
            log.warning("admin audit write failed", exc_info=True)
