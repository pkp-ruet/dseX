"""Shares a reader has read: the stock page's "since you last looked", My
shares' "Shares you read" and the read-share note (2026-11-30, the stock
analysis plan, steps 2 and 4). Rules in ``read_shares.py`` and
``analysis_changes.py`` (both pure); this module reads the database.
"""
from __future__ import annotations

import logging
import re
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

from backend.services import analysis_changes as ac
from backend.services import read_shares as rs
from backend.services.db_service import get_db

logger = logging.getLogger(__name__)

_CACHE_TTL = 600
_cache: dict[str, tuple[float, list]] = {}
_lock = threading.Lock()


def last_read(uid: str, code: str) -> Optional[str]:
    """The newest Dhaka day before today on which this reader opened the
    share's page (ISO), or None. One indexed read (user + time)."""
    code = (code or "").upper()
    if not uid or not re.fullmatch(r"[A-Z0-9&.\-]{1,20}", code):
        return None
    doc = get_db()["user_events"].find_one(
        {"user_id": uid, "ts": {"$lt": rs.start_of_today_utc()},
         "path": {"$regex": f"^/stock/{re.escape(code)}(/|$|[?#])", "$options": "i"}},
        {"_id": 0, "ts": 1}, sort=[("ts", -1)])
    ts = (doc or {}).get("ts")
    return rs.dhaka_day(ts).isoformat() if isinstance(ts, datetime) else None


def _seen(uid: str, now: datetime) -> dict[str, dict]:
    since = now - timedelta(days=rs.WINDOW_DAYS)
    rows = get_db()["user_events"].find(
        {"user_id": uid, "ts": {"$gte": since.replace(tzinfo=None)}, "path": {"$regex": "^/stock/"}},
        {"_id": 0, "path": 1, "ts": 1},
    ).batch_size(1000)
    return rs.reads(list(rows), now)


def _snapshots(codes: list[str], since: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for d in get_db()["stock_report_snapshots"].find(
        {"trading_code": {"$in": codes}, "date": {"$gte": since}},
        {"_id": 0, "trading_code": 1, "date": 1, "price_word": 1, "price_raw": 1, "red_keys": 1, "red_lines": 1},
    ):
        out.setdefault(d["trading_code"], []).append(d)
    return out


def _changes_for(codes: list[str], today) -> dict[str, list[dict]]:
    """{code: every change in the window, newest first} — the stock page's
    own list (``analysis_changes.build``) from bulk reads."""
    from backend.services.db_service import load_companies, load_dividend_history
    from backend.services.results_explainer import load_latest_results
    from backend.services.score_history_service import company_history

    since = (today - timedelta(days=ac.WINDOW_DAYS)).isoformat()
    snaps = _snapshots(codes, since)
    try:
        results = load_latest_results(codes)
    except Exception:  # noqa: BLE001 — results only add lines
        results = {}
    want = set(codes)
    ledger: dict[str, list] = {}
    for d in load_dividend_history():
        if d.get("trading_code") in want:
            ledger.setdefault(d["trading_code"], []).append(d)
    face = {c.get("trading_code"): c.get("face_value") for c in load_companies() if c.get("trading_code") in want}
    out = {}
    for code in codes:
        try:
            history = company_history(code)
        except Exception:  # noqa: BLE001
            history = None
        rec = ac.record_from_result(results.get(code))
        out[code] = ac.build(snaps.get(code) or [], history, None, ledger.get(code) or [], face.get(code),
                             today, records=[rec] if rec else [])
    return out


def own_codes(user: dict) -> set[str]:
    """Shares the reader owns (any portfolio) or watches."""
    mine = {str(h.get("trading_code") or "").upper() for h in user.get("portfolio") or []}
    for p in user.get("extra_portfolios") or []:
        mine |= {str(h.get("trading_code") or "").upper() for h in p.get("holdings") or []}
    mine |= {str(c).upper() for c in user.get("watchlist") or []}
    mine.discard("")
    return mine


def read_shares(uid: str, now: Optional[datetime] = None, exclude: Optional[set[str]] = None) -> list[dict]:
    """My shares' "Shares you read": the shares this reader keeps opening, each
    with our group, our view of its price, and what changed since their last
    look before today. Cached ten minutes per reader."""
    now = now or datetime.now(timezone.utc)
    exclude = exclude or set()
    key = f"{uid}:{rs.today_dhaka(now).isoformat()}:{hash(frozenset(exclude))}"
    with _lock:
        hit = _cache.get(key)
        if hit and time.time() - hit[0] < _CACHE_TTL:
            return hit[1]
    from backend.services.db_service import load_companies
    from backend.services.scoring_service import build_scores_df
    from backend.services.tiers import tier_key

    companies = {c.get("trading_code"): c for c in load_companies() if c.get("trading_code")}
    seen = _seen(uid, now)
    codes = rs.pick(seen, set(companies) - exclude, now)
    items: list[dict] = []
    if codes:
        today = rs.today_dhaka(now)
        changes = _changes_for(codes, today)
        latest = {}
        for d in get_db()["stock_report_snapshots"].find(
            {"trading_code": {"$in": codes}, "date": {"$gte": (today - timedelta(days=21)).isoformat()}},
            {"_id": 0, "trading_code": 1, "date": 1, "price_word": 1},
        ).sort("date", -1):
            latest.setdefault(d["trading_code"], d)
        scores = {}
        try:
            df = build_scores_df()
            if df is not None and not df.empty:
                sub = df[df["trading_code"].isin(codes)][["trading_code", "score"]]
                scores = {r["trading_code"]: r["score"] for r in sub.to_dict("records")}
        except Exception:  # noqa: BLE001
            scores = {}
        for code in codes:
            v = seen[code]
            last = v["before"]
            t = tier_key(scores.get(code))
            items.append({
                "code": code,
                "name": companies[code].get("company_name"),
                "last": last or v["last"],
                "days": v["days"],
                "price_word": (latest.get(code) or {}).get("price_word"),
                "group": ac.bi(*ac._GROUP[t]) if t in ac._GROUP else None,
                "changes": ac.since(changes.get(code) or [], last)[:5],
            })
    with _lock:
        if len(_cache) > 2000:
            _cache.clear()
        _cache[key] = (time.time(), items)
    return items


def week_changes(uid: str, week: str, mine: set[str], now: Optional[datetime] = None) -> list[dict]:
    """The Friday letter's "Shares you read": for each share the reader keeps
    opening and doesn't own or follow, the changes dated in this week
    (`week` = its Sunday, ISO). Shares with no change are left out."""
    now = now or datetime.now(timezone.utc)
    from backend.services.db_service import load_companies

    known = {c.get("trading_code") for c in load_companies() if c.get("trading_code")}
    codes = [c for c in rs.pick(_seen(uid, now), known, now) if c not in mine]
    if not codes:
        return []
    changes = _changes_for(codes, rs.today_dhaka(now))
    out = []
    for code in codes:
        this_week = [c for c in changes.get(code) or [] if c["date"] >= week]
        if this_week:
            out.append({"code": code, "changes": this_week})
    return out


def run_read_notes(now: datetime, day: str, push_ok: bool) -> int:
    """The read-share note (step 4): a Premium reader hears when our view of
    the price changes on a share they opened on 2+ days in 60 and don't own or
    watch (the watcher covers those). One push a reader a day; the events are
    stored like the watcher's, so they also show in Updates."""
    from backend.services import entitlements, push_service
    from backend.services import portfolio_watch as watch
    from backend.services.stock_report_service import price_view_changes

    users = list(get_db()["users"].find(
        {"premium_until": {"$gt": now}},
        {"_id": 0, "user_id": 1, "email": 1, "premium_until": 1, "portfolio": 1, "extra_portfolios": 1,
         "watchlist": 1, "push_enabled": 1, "notification_prefs": 1, "created_at": 1, "email_verified": 1},
    ))
    per_user: dict[str, set[str]] = {}
    for u in users:
        uid = u.get("user_id")
        if not uid or not entitlements.is_premium(u, now):
            continue
        try:
            seen = _seen(uid, now)
        except Exception:  # noqa: BLE001
            continue
        codes = rs.note_codes(seen) - own_codes(u)
        if codes:
            per_user[uid] = codes
    if not per_user:
        return 0
    changes = price_view_changes(sorted(set().union(*per_user.values())))
    if not changes:
        return 0
    events_col = get_db()["portfolio_watch_events"]
    sends = get_db()["push_sends"]
    by_id = {u["user_id"]: u for u in users if u.get("user_id")}
    sent = 0
    for uid, codes in per_user.items():
        fresh = []
        for code in sorted(codes):
            ch = changes.get(code)
            if not ch:
                continue
            e = watch._price_view_event(code, ch)
            if not e:
                continue
            e = {**e, "read": True,
                 "title_en": f"Our view of {code}'s price changed, a share you read: now {ch['to']['en']}",
                 "title_bn": f"আপনার পড়া শেয়ার {code}: দাম নিয়ে আমাদের মূল্যায়ন বদলেছে, এখন {ch['to'].get('bn') or ch['to']['en']}"}
            e = watch.stamp(e, day)
            res = events_col.update_one({"user_id": uid, "id": e["id"]},
                                        {"$setOnInsert": {**e, "user_id": uid, "created_at": now}}, upsert=True)
            if res.upserted_id is not None:
                fresh.append(e)
        u = by_id.get(uid) or {}
        if not (fresh and push_ok and u.get("push_enabled")):
            continue
        prefs = {**push_service.DEFAULT_PREFS, **(u.get("notification_prefs") or {})}
        if not prefs.get("portfolio_watch", True):
            continue
        campaign_id = f"readnote-{uid}-{day}"
        if sends.find_one({"campaign_id": campaign_id, "user_id": uid}, {"_id": 1}):
            continue
        lang = prefs.get("language", "bn")
        payload = watch.push_payload(fresh, lang, "/notifications?src=read-note#read")
        if not payload:
            continue
        result = push_service.send_to_user(uid, payload)
        sends.update_one(
            {"campaign_id": campaign_id, "user_id": uid},
            {"$set": {"campaign_id": campaign_id, "user_id": uid, "status": "sent" if result["sent"] else "failed",
                      "result": result, "sent_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
        if result["sent"]:
            sent += 1
    return sent
