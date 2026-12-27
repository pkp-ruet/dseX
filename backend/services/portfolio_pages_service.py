"""Loaders for the portfolio's own pages (2026-12-28): the dividend year
(`portfolio_year.py`), your month (`portfolio_month.py`) and the daily record of
the five checks (`portfolio_check_log.py`)."""
from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from backend.services import portfolio_check_log as check_log
from backend.services import portfolio_month as pm
from backend.services import portfolio_year as py
from backend.services import user_cache
from backend.services.db_service import get_db, load_companies, load_dividend_history, use_official_close

log = logging.getLogger("portfolio_pages")

NS_MONTH = "pf_month"
# Closes read before the month starts, for the last close of the month before.
PAD_DAYS = 21


def _checks():
    return get_db()["portfolio_checks"]


def ensure_indexes() -> None:
    _checks().create_index([("user_id", 1), ("pid", 1), ("date", 1)], unique=True, name="pcheck_user_pid_date")


def _today() -> date:
    from backend.services.corporate_actions_service import _today_dhaka

    return _today_dhaka()


def _names() -> dict[str, str]:
    return {c["trading_code"]: c.get("company_name") or c["trading_code"] for c in load_companies()}


# --------------------------------------------------------------------------- #
# The dividend year
# --------------------------------------------------------------------------- #


def _at_risk(codes: set[str]) -> set[str]:
    """Held shares whose dividend may be cut — the same reading the Check tab
    shows (`watchlist_glance` → `dividend_safety`)."""
    from backend.services.dividend_safety import dividend_safety
    from backend.services.research_lists_service import build_facts

    try:
        facts = build_facts()
    except Exception as e:  # noqa: BLE001 — the amounts stand without it
        from backend.services import error_report_service as ers
        ers.swallowed(e, "dividend-year-safety")
        return set()
    out = set()
    for code in codes:
        f = facts.get(code)
        s = dividend_safety(f, f.get("sector_class") or "GENERAL") if f else None
        if s and s["level"] == "risk":
            out.add(code)
    return out


def dividend_year(holdings: list[dict]) -> dict:
    codes = {str(h.get("trading_code") or "").upper() for h in holdings}
    decls: dict[str, list[dict]] = {}
    for d in load_dividend_history():
        c = str(d.get("trading_code") or "").upper()
        if c in codes:
            decls.setdefault(c, []).append(d)
    from backend.services.dividend_forecast_service import _faces

    return py.dividend_year(holdings, decls, _faces(), _names(), _at_risk(codes), _today())


# --------------------------------------------------------------------------- #
# What the checks said
# --------------------------------------------------------------------------- #


def save_check(user_id: str, pid: str, fine, shares) -> dict:
    """Keep today's check and return {earlier}: the one from about a week ago."""
    today = _today()
    doc = check_log.clean(fine, shares)
    if doc is None:
        raise ValueError("Not a portfolio check.")
    _checks().update_one(
        {"user_id": user_id, "pid": pid, "date": today.isoformat()},
        {"$set": {**doc, "updated_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    lo, hi = check_log.window(today)
    rows = list(_checks().find(
        {"user_id": user_id, "pid": pid, "date": {"$gte": lo, "$lte": hi}},
        {"_id": 0, "date": 1, "fine": 1, "total": 1, "shares": 1},
    ))
    return {"earlier": check_log.pick_earlier(rows, today)}


# --------------------------------------------------------------------------- #
# Your month
# --------------------------------------------------------------------------- #


def _closes(codes: list[str], since: str, until: str) -> dict[str, list[tuple[str, float]]]:
    out: dict[str, list[tuple[str, float]]] = {}
    if not codes:
        return out
    cur = get_db().stock_prices.find(
        {"trading_code": {"$in": codes}, "date": {"$gte": since, "$lte": until}},
        {"_id": 0, "trading_code": 1, "date": 1, "ltp": 1, "close_price": 1, "ycp": 1},
    ).batch_size(1000)
    for d in cur:
        d = use_official_close(d)
        try:
            v = float(d.get("ltp") or 0)
        except (TypeError, ValueError):
            continue
        if v > 0:
            out.setdefault(str(d["trading_code"]).upper(), []).append((str(d["date"])[:10], v))
    for rows in out.values():
        rows.sort()
    return out


def month_page(user_id: str, pid: str, state: dict, month: Optional[str] = None) -> dict:
    """{months, month} — the months to choose from (newest first) and the one
    asked for (the newest by default; None when no month has finished yet)."""
    holdings, plog = state.get("holdings") or [], state.get("log") or []
    months = pm.finished_months(holdings, plog, _today())
    if not months:
        return {"months": [], "month": None}
    key = month if month in months else months[0]
    # A trade or an edit changes the key, so the page never shows an old one.
    sig = f"{len(plog)}:{sum(int(h.get('qty') or 0) for h in holdings)}:{round(sum(float(h.get('buy_price') or 0) for h in holdings), 2)}"
    ck = f"{user_id}:{pid}:{key}:{sig}"
    page = user_cache.get(NS_MONTH, ck, ttl_seconds=600)
    if page is None:
        first, last = pm.month_bounds(key)
        since = (date.fromisoformat(first) - timedelta(days=PAD_DAYS)).isoformat()
        span = {"user_id": user_id, "pid": pid, "date": {"$gte": first, "$lte": last}}
        page = pm.build_month(
            key, holdings, plog, _closes(pm.codes_of(holdings, plog), since, last), _names(),
            snapshot=get_db()["portfolio_snapshots"].find_one(span, {"_id": 0, "value": 1}, sort=[("date", -1)]),
            check=_checks().find_one(span, {"_id": 0, "fine": 1, "total": 1}, sort=[("date", -1)]),
        )
        user_cache.set(NS_MONTH, ck, page)
    return {"months": months, "month": page}
