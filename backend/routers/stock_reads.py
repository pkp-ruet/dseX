"""Shares a reader has read (2026-11-30, the stock analysis plan).

GET /api/user/stock-read/{code} — the newest day before today on which this
reader opened the share's page: the stock page's "since you last looked".
GET /api/user/read-shares — My shares' "Shares you read", each with what
changed in our analysis since the reader's last look. The changes travel to
every reader; the page counts them for a reader without Premium (screen-only,
like every lock).
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends

from backend.routers.auth import get_current_user
from backend.services import read_shares_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/user", tags=["user"])


@router.get("/stock-read/{code}")
def get_stock_read(code: str, user: dict = Depends(get_current_user)) -> dict:
    try:
        return {"last": read_shares_service.last_read(user.get("user_id"), code)}
    except Exception:  # noqa: BLE001 — the line is a refinement, never an error
        logger.warning("stock-read failed for %s", code, exc_info=True)
        return {"last": None}


@router.get("/read-shares")
def get_read_shares(user: dict = Depends(get_current_user)) -> dict:
    try:
        return {"items": read_shares_service.read_shares(user.get("user_id"),
                                                         exclude=read_shares_service.own_codes(user))}
    except Exception:  # noqa: BLE001
        logger.warning("read-shares failed", exc_info=True)
        return {"items": []}
