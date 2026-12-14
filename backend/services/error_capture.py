"""Catch every unhandled exception in a route, store it, answer a plain 500.

Registered first in main.py so it sits innermost: CORS stays outside it, so a
500 reaches the browser with CORS headers (before this, the browser saw a
500 as "Failed to fetch", the same as being offline). The exception is
stored through `error_report_service` (a new kind alerts the admins).
"""
from __future__ import annotations

import logging

from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

log = logging.getLogger("errors")


def _reader(scope) -> str | None:
    """The signed-in reader's id from the Bearer token, if any (no DB read)."""
    try:
        for k, v in scope.get("headers") or []:
            if k == b"authorization":
                token = v.decode("latin-1").split(" ", 1)[-1].strip()
                from backend.services.auth_service import decode_access_claims

                claims = decode_access_claims(token)
                return (claims or {}).get("sub")
    except Exception:  # noqa: BLE001
        return None
    return None


class ErrorCaptureMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def _send(message):
            nonlocal started
            if message.get("type") == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, _send)
        except Exception as exc:  # noqa: BLE001
            path = scope.get("path") or ""
            method = scope.get("method") or ""
            log.exception("unhandled error on %s %s", method, path)
            try:
                from backend.services import error_report_service as ers

                new = await run_in_threadpool(ers.record_exception, exc, path, method, _reader(scope))
                if new:
                    await run_in_threadpool(ers.alert_admins, "server", f"{type(exc).__name__}: {exc}",
                                            path, f"{method} {path}")
            except Exception:  # noqa: BLE001
                log.warning("server error not stored", exc_info=True)
            if started:
                raise
            resp = JSONResponse({"detail": "Something went wrong on our side. Please try again."},
                                status_code=500)
            await resp(scope, receive, send)
