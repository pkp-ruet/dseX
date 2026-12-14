"""End-of-day portfolio job + the reads behind the portfolio history chart.

`run_portfolio_daily()` (CLI `portfolio-daily`, after the close scrape) sweeps
every user who owns anything, across all their portfolios:

1. **Bonus shares + cash dividends** — record dates the share has traded past
   are applied to the holding and written to its log
   (`portfolio_ledger.apply_auto`), with a compare-and-set write: a reader who
   edited meanwhile is skipped until the next run (`conflicts` in the log).
2. **Value snapshot** — one `portfolio_snapshots` row per portfolio per trading
   day ({value, cost, n, dsex}); the history chart grows from these. There is
   no backfill: a day that was not snapshotted is gone, so this runs daily.
3. **Watcher events** — `portfolio_watch.build_events` for the stocks they
   hold (and, for results + grade changes, the stocks they follow), stored in
   `portfolio_watch_events`; premium readers get one push (the after-close
   note, opening /notifications), free readers a capped teaser (the week's
   first event in full, else the count + kinds), also opening /notifications.
4. **Trial recap** — 3–6 days before a free month ends, one push saying what
   Premium caught for them during the month.

Gated to 2 PM Dhaka like the other close jobs; idempotent per trading day.
"""
from __future__ import annotations

import logging
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Optional

from backend.services import portfolio_ledger as ledger
from backend.services import portfolio_watch as watch
from backend.services import user_cache
from backend.services.db_service import get_db

log = logging.getLogger("portfolio-daily")

EVENTS_TTL_SECONDS = 180 * 86400
REPLAY_DAYS = 120
RECAP_WINDOW_DAYS = (3, 6)
NS_HISTORY = "pf_history"


def _snapshots():
    return get_db()["portfolio_snapshots"]


def _events():
    return get_db()["portfolio_watch_events"]


def ensure_indexes() -> None:
    _snapshots().create_index(
        [("user_id", 1), ("pid", 1), ("date", 1)], unique=True, name="psnap_user_pid_date"
    )
    _events().create_index([("user_id", 1), ("id", 1)], unique=True, name="pwatch_user_id")
    _events().create_index([("user_id", 1), ("created_at", -1)], name="pwatch_user_recent")
    _events().create_index("created_at", expireAfterSeconds=EVENTS_TTL_SECONDS, name="pwatch_ttl")


# --------------------------------------------------------------------------- #
# Reads for the API
# --------------------------------------------------------------------------- #


def _dsex_series(since: str) -> list[dict]:
    rows = get_db()["dse_market_summary"].find(
        {"date": {"$gte": since}, "dsex": {"$gt": 0}}, {"_id": 0, "date": 1, "dsex": 1}
    ).sort("date", 1)
    return [{"date": r["date"], "value": float(r["dsex"])} for r in rows]


def _replay(holdings: list[dict]) -> list[dict]:
    from backend.services.db_service import adjust_price_rows, load_corporate_actions, use_official_close

    codes = sorted({(h.get("trading_code") or "").upper() for h in holdings if h.get("trading_code")})
    if not codes:
        return []
    since = (datetime.utcnow() - timedelta(days=REPLAY_DAYS)).strftime("%Y-%m-%d")
    by_code: dict[str, list[dict]] = {}
    for d in get_db().stock_prices.find(
        {"trading_code": {"$in": codes}, "date": {"$gte": since}, "ltp": {"$gt": 0}},
        {"_id": 0, "trading_code": 1, "date": 1, "ltp": 1, "close_price": 1, "ycp": 1},
    ):
        by_code.setdefault(d["trading_code"], []).append(use_official_close(d))
    acts = load_corporate_actions()
    closes: dict[str, dict[str, float]] = {}
    dates: set[str] = set()
    for code, rows in by_code.items():
        rows.sort(key=lambda r: r["date"])
        adj = adjust_price_rows(rows, acts.get(code, []))
        closes[code] = {r["date"]: float(r["ltp"]) for r in adj if r.get("ltp")}
        dates.update(closes[code])
    return ledger.replay_series(holdings, closes, sorted(dates))


def history(user_id: str, pid: str, holdings: list[dict]) -> dict:
    """{snapshots, dsex, replay} for the value chart. `replay` = today's shares
    priced over the last ~4 months, for readers with few snapshots yet."""
    key = f"{user_id}:{pid}:{len(holdings)}:{sum(int(h.get('qty') or 0) for h in holdings)}"
    cached = user_cache.get(NS_HISTORY, key, ttl_seconds=300)
    if cached is not None:
        return cached
    snaps = [
        {"date": s["date"], "value": s.get("value"), "cost": s.get("cost")}
        for s in _snapshots().find(
            {"user_id": user_id, "pid": pid}, {"_id": 0, "date": 1, "value": 1, "cost": 1}
        ).sort("date", 1)
    ]
    replay = _replay(holdings)
    starts = [x[0]["date"] for x in (snaps, replay) if x]
    dsex = _dsex_series(min(starts)) if starts else []
    out = {"snapshots": snaps, "replay": replay, "dsex": dsex}
    user_cache.set(NS_HISTORY, key, out)
    return out


def recent_events(user_id: str, days: int = 30, limit: int = 40) -> list[dict]:
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = _events().find(
        {"user_id": user_id, "created_at": {"$gte": since}},
        {"_id": 0, "user_id": 0},
    ).sort("created_at", -1).limit(limit)
    from backend.services.auth_service import _dhaka_day

    out = []
    for r in rows:
        ca = r.get("created_at")
        if not r.get("day") and isinstance(ca, datetime):
            # Rule and read-share events stored before 2026-12-15 have no day.
            r["day"] = _dhaka_day(ca if ca.tzinfo else ca.replace(tzinfo=timezone.utc))
        r["created_at"] = ca.isoformat() if isinstance(ca, datetime) else ca
        out.append(r)
    return out


# --------------------------------------------------------------------------- #
# The job
# --------------------------------------------------------------------------- #


def _portfolios_of(user: dict) -> list[tuple[str, list[dict], list[dict]]]:
    from backend.services.portfolio_store import normalize_holding

    out = [(ledger.MAIN_PID,
            [normalize_holding(h) for h in (user.get("portfolio") or [])],
            list(user.get("portfolio_log") or []))]
    for p in user.get("extra_portfolios") or []:
        out.append((p.get("id"),
                    [normalize_holding(h) for h in (p.get("holdings") or [])],
                    list(p.get("log") or [])))
    return [x for x in out if x[0]]


def _category_changes(companies: list[dict]) -> dict[str, tuple[str, str]]:
    """{code: (old, new)} since the last run; the first run only stores a baseline."""
    state = get_db()["portfolio_watch_state"]
    now_map = {c["trading_code"]: (c.get("market_category") or "").strip().upper()
               for c in companies if c.get("trading_code")}
    prev = state.find_one({"_id": "market_category"}) or {}
    prev_map = prev.get("map") or {}
    changes = {}
    if prev_map:
        for code, new in now_map.items():
            old = prev_map.get(code)
            if old and new and old != new:
                changes[code] = (old, new)
    state.update_one({"_id": "market_category"},
                     {"$set": {"map": now_map, "updated_at": datetime.now(timezone.utc)}},
                     upsert=True)
    return changes


def _grade_changes() -> dict[str, dict]:
    """{code: score_history.explain()} for every grade that changed since the
    last run — the same state-diff as the category watch, so it never misses or
    repeats a change whichever job recomputed the scores. The first run, and a
    market-wide shift (we changed the rules), only store the new baseline."""
    from backend.services import score_history as sh
    from backend.services.scoring_service import build_scores_df

    df = build_scores_df()
    if df is None or df.empty:
        return {}
    cur = {r["trading_code"]: sh.state_row(r) for r in df.to_dict("records") if r.get("trading_code")}
    state = get_db()["portfolio_watch_state"]
    prev = (state.find_one({"_id": "score_state"}) or {}).get("map") or {}
    changes = sh.grade_changes(prev, cur)
    state.update_one({"_id": "score_state"},
                     {"$set": {"map": cur, "updated_at": datetime.now(timezone.utc)}},
                     upsert=True)
    return changes


def _facts(held_codes: set[str], today, followed_codes: Optional[set[str]] = None,
           rule_codes: Optional[set[str]] = None) -> dict:
    """Everything the watcher needs. `held_codes` = stocks someone holds;
    `followed_codes` = held ∪ watched (results + grade changes cover both);
    `rule_codes` = shares someone has a watch rule on (THE Premium line,
    step 4) — they join the followed set and get the rule-only facts."""
    from backend.services.corporate_actions_service import build_dividend_calendar
    from backend.services.db_service import load_52w_ranges, load_companies, load_latest_prices
    from utils.sector import normalize_sector

    rule_codes = set(rule_codes or ())
    followed_codes = set(followed_codes or ()) | set(held_codes) | rule_codes

    prices = load_latest_prices()
    trade_day = _trade_day(prices)
    record = {}
    buy_rows: dict[str, list] = {}
    try:
        for row in build_dividend_calendar().get("record_dates") or []:
            code = row.get("trading_code")
            if code in held_codes and code not in record:
                record[code] = row
            if code in rule_codes:
                buy_rows.setdefault(code, []).append(row)
    except Exception:  # noqa: BLE001 — one source failing drops one kind of event
        log.warning("calendar read failed", exc_info=True)
    results, rows, before, sector_class = {}, {}, {}, {}
    try:
        fresh_after = today - timedelta(days=watch.RESULTS_FRESH_DAYS)
        # The newest result: a quarter, or the full year from the yearly notice
        # (results_explainer.load_latest_results, 2026-10-28).
        from backend.services.results_explainer import load_latest_results
        for code, rec in load_latest_results(sorted(followed_codes)).items():
            pd = rec.get("post_date")
            pd = pd.date() if isinstance(pd, datetime) else pd
            if pd and pd >= fresh_after:
                results[code] = rec
        if results:
            # What the explainer needs beside the report: price, profit basis,
            # score now and the score before the report came out.
            from backend.services.score_history_service import score_before
            from backend.services.scoring_service import build_scores_df

            df = build_scores_df()
            if df is not None and not df.empty:
                for r in df[df["trading_code"].isin(list(results))].to_dict("records"):
                    rows[r["trading_code"]] = {k: (None if isinstance(v, float) and v != v else v)
                                               for k, v in r.items()}
            for code, rec in results.items():
                pd = rec.get("post_date")
                pd = pd.date() if isinstance(pd, datetime) else pd
                before[code] = score_before(code, pd.isoformat()) if pd else None
                sector_class[code] = normalize_sector((rows.get(code) or {}).get("sector") or "")
    except Exception:  # noqa: BLE001
        log.warning("interim read failed", exc_info=True)
    try:
        grades = {c: ch for c, ch in _grade_changes().items() if c in followed_codes}
    except Exception:  # noqa: BLE001
        log.warning("grade change read failed", exc_info=True)
        grades = {}
    try:
        category = _category_changes(load_companies())
    except Exception:  # noqa: BLE001
        category = {}
    try:
        lows = {c: r.get("lo") for c, r in load_52w_ranges().items() if c in held_codes}
    except Exception:  # noqa: BLE001
        lows = {}
    try:
        from backend.services.db_service import load_ex_day_moves
        ex_moves = {c: m for c, m in load_ex_day_moves().items() if c in held_codes or c in rule_codes}
    except Exception:  # noqa: BLE001
        log.warning("ex-day moves read failed", exc_info=True)
        ex_moves = {}
    try:
        from backend.services.stock_report_service import red_flag_changes
        red_flags = red_flag_changes(followed_codes)
    except Exception:  # noqa: BLE001
        log.warning("red flag read failed", exc_info=True)
        red_flags = {}
    # Our view of the price (2026-11-24): replaced the answer push — the stock
    # page no longer says Buy / Sell, so neither does its push.
    try:
        from backend.services.stock_report_service import price_view_changes
        price_views = price_view_changes(followed_codes)
    except Exception:  # noqa: BLE001
        log.warning("price view change read failed", exc_info=True)
        price_views = {}
    try:
        prior = _prior_closes(held_codes, trade_day) if trade_day else {}
    except Exception:  # noqa: BLE001
        log.warning("prior closes read failed", exc_info=True)
        prior = {}
    # A watched share turned "Buy now" on the Buy List (2026-12-05).
    try:
        from backend.services.buy_list_service import buy_now_changes
        buy_now = buy_now_changes(followed_codes)
    except Exception:  # noqa: BLE001
        log.warning("buy now read failed", exc_info=True)
        buy_now = {}
    return {"buy_now": buy_now, "prices": prices, "trade_day": trade_day, "record": record, "results": results, "rows": rows,
            "score_before": before, "sector_class": sector_class, "grades": grades,
            "category": category, "lows": lows, "red_flags": red_flags,
            "price_views": price_views, "prior": prior, "ex_moves": ex_moves,
            **_rule_facts(rule_codes, today), "buy_rows": buy_rows}


def _sell_company(held_codes: set[str], facts: dict) -> dict[str, dict]:
    """Sell alerts' company events for every held share (`sell_alerts`). The
    stock report's changes are read over every graded company, so a day on
    which our rules moved many at once stays quiet."""
    from backend.services import sell_alerts
    from backend.services.scoring_service import build_scores_df
    from backend.services.stock_report_service import price_view_changes, red_flag_changes
    from backend.services.tiers import tier_key

    if not held_codes:
        return {}
    df = build_scores_df()
    if df is None or df.empty:
        return {}
    tiers, graded = {}, set()
    for r in df[["trading_code", "score"]].to_dict("records"):
        c, sc = r.get("trading_code"), r.get("score")
        if c and isinstance(sc, (int, float)) and sc == sc:
            graded.add(c)
            tiers[c] = tier_key(sc)
    red_all = red_flag_changes(graded)
    price_all = price_view_changes(graded)
    return sell_alerts.company_events(held_codes, facts.get("grades") or {}, facts.get("category") or {},
                                      red_all, price_all, tiers)


def _recent_sells(now: datetime) -> tuple[dict[str, dict[str, str]], dict[str, dict[str, str]]]:
    """({uid: {code: day}} of sell alerts in the last week, the same for size
    alerts in the last month) — the limits in `sell_alerts`."""
    from backend.services import sell_alerts

    week, month = {}, {}
    cut_week = now - timedelta(days=sell_alerts.WEEK_DAYS)
    for e in _events().find(
        {"kind": "sell", "created_at": {"$gte": now - timedelta(days=sell_alerts.SIZE_QUIET_DAYS)}},
        {"_id": 0, "user_id": 1, "code": 1, "sell_kind": 1, "day": 1, "created_at": 1},
    ):
        uid, code = e.get("user_id"), e.get("code")
        if not uid or not code:
            continue
        at = e.get("created_at")
        if isinstance(at, datetime) and at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        if isinstance(at, datetime) and at >= cut_week:
            week.setdefault(uid, {})[code] = e.get("day") or ""
        if e.get("sell_kind") == "size":
            month.setdefault(uid, {})[code] = e.get("day") or ""
    return week, month


def _rule_facts(codes: set[str], today) -> dict:
    """What only watch rules read: dividends declared in the last few days
    (with the same kind of dividend before it, for "cut or skipped") and
    founder / director sale announcements."""
    from backend.services import watch_rules as wr

    declared: dict = {}
    prev: dict = {}
    sells: dict = {}
    out = {"declared": declared, "dividend_prev": prev, "insider_sells": sells}
    if not codes:
        return out
    since = datetime.combine(today - timedelta(days=wr.FRESH_DAYS), datetime.min.time())
    try:
        from backend.services.db_service import OWN_DIVIDENDS
        col = get_db()["dividend_declarations"]
        query = {**OWN_DIVIDENDS, "trading_code": {"$in": sorted(codes)}, "declaration_date": {"$gte": since}}
        for d in col.find(query, {"_id": 0}).sort("declaration_date", -1):
            code = d.get("trading_code")
            if code in declared:
                continue
            declared[code] = d
            before = col.find_one(
                {**OWN_DIVIDENDS, "trading_code": code, "dividend_type": d.get("dividend_type"),
                 "declaration_date": {"$lt": d.get("declaration_date")}},
                {"_id": 0, "cash_pct": 1}, sort=[("declaration_date", -1)])
            if before:
                prev[code] = before
    except Exception:  # noqa: BLE001
        log.warning("rule dividend read failed", exc_info=True)
    try:
        from backend.services.notices import load_company_notices
        cutoff = today - timedelta(days=wr.FRESH_DAYS)
        for code in sorted(codes):
            for r in load_company_notices(code).get("insider_raw") or []:
                pd = r.get("post_date")
                pd = pd.date() if isinstance(pd, datetime) else pd
                if r.get("side") == "sell" and r.get("kind") == "declaration" and pd and pd >= cutoff:
                    sells[code] = {**r, "post_date": pd.isoformat()}
                    break
    except Exception:  # noqa: BLE001
        log.warning("rule insider read failed", exc_info=True)
    return out


def _prior_closes(held_codes: set[str], trade_day: str,
                  days: int = watch.BACK_PRIOR_DAYS) -> dict[str, dict]:
    """`prior_closes` over a year of each held code's official closes."""
    from backend.services.db_service import load_corporate_actions

    if not held_codes:
        return {}
    since = (datetime.now(timezone.utc) - timedelta(days=365)).strftime("%Y-%m-%d")
    # Ordered by the (trading_code, date) index and streamed in small batches.
    cursor = get_db().stock_prices.find(
        {"trading_code": {"$in": sorted(held_codes)}, "date": {"$gte": since}, "ltp": {"$gt": 0}},
        {"_id": 0, "trading_code": 1, "date": 1, "ltp": 1, "close_price": 1},
    ).sort([("trading_code", 1), ("date", 1)]).batch_size(1000)
    return prior_closes(cursor, load_corporate_actions(), trade_day, days)


def prior_closes(rows, acts: dict[str, list[dict]], trade_day: str,
                 days: int = watch.BACK_PRIOR_DAYS) -> dict[str, dict]:
    """{code: {"max", "n", "start", "lo", "lo_date"}} from price rows in date
    order per code: the highest official close over the `days` trading days
    before `trade_day` and the first of those days, plus the lowest close and
    its day. Prices before a bonus record date are put on today's share count,
    like the reader's average price; cash dividends are left in, since the
    average isn't cut for them. A code with no trade on `trade_day` keeps its
    last close in the window, so a stale price can't read as new. Pure."""
    from backend.services.db_service import adjustment_factor_fn

    fns: dict[str, tuple] = {}
    last: dict[str, deque] = {}
    low: dict[str, tuple[float, str]] = {}
    for d in rows:
        code = d["trading_code"]
        day = str(d.get("date") or "")[:10]
        close = d.get("close_price")
        p = close if close is not None and close > 0 else d.get("ltp")
        if not p or not day or day > trade_day:
            continue
        if code not in fns:
            a = [{**x, "cash_ps": 0.0} for x in acts.get(code, []) if x.get("stock_pct")]
            fns[code] = (a, adjustment_factor_fn(a) if a else None)
        a, f = fns[code]
        if f and any(day <= x["record_date"] for x in a):
            p = f(day, p)
        p = float(p)
        # Only the last `days` + 1 rows and the running low are kept per code.
        last.setdefault(code, deque(maxlen=days + 1)).append((day, p))
        if code not in low or p <= low[code][0]:
            low[code] = (p, day)
    out: dict[str, dict] = {}
    for code, rs in last.items():
        before = [(day, p) for day, p in rs if day < trade_day][-days:]
        if before:
            out[code] = {"max": round(max(p for _, p in before), 2), "n": len(before),
                         "start": before[0][0], "lo": round(low[code][0], 2), "lo_date": low[code][1]}
    return out


def reader_positions(portfolios: list[tuple[str, list[dict]]]) -> tuple[dict, dict, dict]:
    """(held, cost, since) for one reader across their portfolios: shares per
    code, the highest average price paid and the day the last of its holdings
    was added. "Back to your price" uses the last two so it is true in every
    portfolio. Pure."""
    held: dict[str, int] = {}
    cost: dict[str, float] = {}
    since: dict[str, str] = {}
    for _pid, holdings in portfolios:
        for h in holdings:
            c = h["trading_code"]
            held[c] = held.get(c, 0) + int(h.get("qty") or 0)
            if float(h.get("buy_price") or 0) > 0:
                cost[c] = max(cost.get(c, 0.0), float(h["buy_price"]))
            since[c] = max(since.get(c, ""), h.get("added_at") or "9999")
    return held, cost, since


def _trade_day(prices: dict) -> Optional[str]:
    days = [str(p.get("date"))[:10] for p in prices.values() if p.get("date")]
    return max(days) if days else None


def _mark_free(uid: str, fresh: list[dict], day: str) -> Optional[dict]:
    """Flag this trading week's free event — the first thing the watcher spots
    for a reader each week is open to them on every page. Returns it when it is
    one of today's `fresh` events (the teaser push then tells it in full)."""
    taken = _events().find_one(
        {"user_id": uid, "free": True, "day": {"$gte": watch.week_start(day)}}, {"_id": 1}
    )
    if taken:
        return None
    pick = watch.pick_free(fresh)
    if pick is None:
        return None
    _events().update_one({"user_id": uid, "id": pick["id"]}, {"$set": {"free": True}})
    pick["free"] = True
    return pick


def _teasers_this_week(sends, uid: str, now: datetime) -> int:
    """Teaser pushes sent to a free reader in the last 7 days."""
    return sends.count_documents({
        "user_id": uid,
        "campaign_id": {"$regex": "^pteaser-"},
        "status": "sent",
        "sent_at": {"$gte": now - timedelta(days=7)},
    })


def after_close_payload(events: list[dict], lang: str = "bn") -> Optional[dict]:
    """A Premium reader's after-close note: "After the close: N things on your
    shares", opening the reader's notifications. One event keeps the watcher's own push (a lone
    result or grade change opens its card on the stock page)."""
    if len(events) <= 1:
        return watch.push_payload(events, lang, "/notifications?src=watch")
    # Count what the notifications list will show: it leaves out our-answer
    # and buy-list events, so "3 things" must not open a list of 2 (audit EL2).
    shown = [e for e in events if e.get("kind") not in watch.PREMIUM_ONLY_KINDS]
    if not shown:
        # Only answer changes: the most serious one opens its answer card.
        return watch.push_payload(sorted(events, key=lambda e: watch._LEVEL_ORDER.get(e.get("level"), 3))[:1],
                                  lang, "/notifications?src=watch")
    payload = watch.push_payload(shown, lang, "/notifications?src=watch")
    if payload and len(shown) > 1:
        n = len(shown)
        payload["title"] = (f"বাজার বন্ধের পর: আপনার শেয়ারে {n}টি আপডেট" if lang != "en"
                            else f"After the close: {n} things on your shares")
    elif payload:
        # One thing the list shows (plus answer changes it doesn't): open the list.
        payload["url"] = "/notifications?src=watch"
    return payload


def run_portfolio_daily(not_before_dhaka_hour: Optional[int] = None) -> dict:
    from backend.services import entitlements, push_service
    from backend.services.auth_service import _DHAKA_TZ, _dhaka_day
    from backend.services.db_service import load_corporate_actions

    now = datetime.now(timezone.utc)
    if not_before_dhaka_hour is not None:
        hour = now.astimezone(_DHAKA_TZ).hour
        if hour < not_before_dhaka_hour:
            log.info("portfolio daily gated — %02d:00 Dhaka", hour)
            return {"gated": True}

    ensure_indexes()
    push_service.ensure_push_indexes()
    day = _dhaka_day(now)
    today = now.astimezone(_DHAKA_TZ).date()
    users_col = get_db()["users"]
    fields = {"_id": 0, "user_id": 1, "email": 1, "portfolio": 1, "portfolio_log": 1,
              "extra_portfolios": 1, "premium_until": 1, "push_enabled": 1,
              "notification_prefs": 1, "watchlist": 1, "portfolio_settings": 1, "watch_rules": 1,
              "email_verified": 1, "created_at": 1, "taste_started_at": 1, "trial_started_at": 1}
    users = list(users_col.find(
        {"$or": [{"portfolio.0": {"$exists": True}}, {"extra_portfolios.holdings.0": {"$exists": True}},
                 {"watchlist.0": {"$exists": True}}, {"watch_rules.0": {"$exists": True}}]},
        fields,
    ))
    counts = {"users": len(users), "actions": 0, "snapshots": 0, "events": 0,
              "pushed": 0, "teasers": 0, "recaps": 0, "conflicts": 0}
    if not users:
        return counts

    from backend.services.db_service import load_latest_prices

    acts = load_corporate_actions()
    prices = load_latest_prices()
    trade_day = _trade_day(prices) or day
    last_trade = {c: str(p.get("date") or "")[:10] for c, p in prices.items()}
    # The index on the snapshot's own trading day (the summary scrape can lag).
    last_ms = get_db()["dse_market_summary"].find_one(
        {"date": {"$lte": trade_day}, "dsex": {"$gt": 0}}, {"_id": 0, "dsex": 1}, sort=[("date", -1)]
    )
    dsex = float(last_ms["dsex"]) if last_ms else None

    held_all: set[str] = set()
    followed_all: set[str] = set()
    per_user_held: dict[str, dict[str, int]] = {}
    per_user_watched: dict[str, set[str]] = {}
    per_user_cost: dict[str, dict[str, float]] = {}
    per_user_since: dict[str, dict[str, str]] = {}
    per_user_fee: dict[str, float] = {}
    per_user_pfs: dict[str, list] = {}
    from backend.services import portfolio_store as store

    for u in users:
        try:
            uid = u.get("user_id")
            if not uid:
                continue
            def _apply(doc: dict) -> tuple[list, dict]:
                st, ch = [], {}
                for pid, holdings, plog in _portfolios_of(doc):
                    new_h, new_log, applied = ledger.apply_auto(holdings, plog, acts, last_trade, trade_day)
                    if applied:
                        ch[pid] = (new_h, new_log)
                    st.append((pid, new_h, len(applied)))
                return st, ch

            states, changes = _apply(u)
            # Compare-and-set on what was read: a reader who edited their portfolio
            # since the read keeps their edit. Their page applies the same actions
            # when it opens, so read them again and retry once; if that also
            # loses, the actions wait for the next run, but the day's snapshot and
            # events still go out on what is stored.
            if changes and not store.save_if_unchanged(uid, u, changes):
                fresh = users_col.find_one({"user_id": uid}, fields) or u
                states, changes = _apply(fresh)
                if changes and not store.save_if_unchanged(uid, fresh, changes):
                    counts["conflicts"] += 1
                    states = [(pid, holdings, 0) for pid, holdings, _log in _portfolios_of(fresh)]
                u = fresh
            for pid, new_h, n_applied in states:
                counts["actions"] += n_applied
                if new_h:
                    v = ledger.value_of(new_h, prices)
                    _snapshots().update_one(
                        {"user_id": uid, "pid": pid, "date": trade_day},
                        {"$set": {**v, "dsex": dsex, "updated_at": now}},
                        upsert=True,
                    )
                    counts["snapshots"] += 1
            held, cost, since = reader_positions([(pid, new_h) for pid, new_h, _ in states])
            names = {p.get("id"): p.get("name") or "" for p in u.get("extra_portfolios") or []}
            pfs = []
            for pid, new_h, _n in states:
                q: dict[str, int] = {}
                for h in new_h:
                    q[h["trading_code"]] = q.get(h["trading_code"], 0) + int(h.get("qty") or 0)
                pfs.append((pid, names.get(pid, ""), q))
            per_user_pfs[uid] = pfs
            per_user_held[uid] = held
            per_user_cost[uid] = cost
            per_user_since[uid] = since
            per_user_fee[uid] = ledger.clean_settings(u.get("portfolio_settings"))["fee_pct"]
            held_all.update(held)
            watched = {str(c).upper() for c in (u.get("watchlist") or []) if c} - set(held)
            per_user_watched[uid] = watched
            followed_all.update(watched)
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue

    # Watch rules (THE Premium line, step 4): each reader's own, the active
    # ones up to their cap (shared with armed price alerts), the rest paused.
    from backend.services import watch_rules as wr
    armed_by_user = {d["_id"]: d["n"] for d in get_db()["price_alerts"].aggregate([
        {"$match": {"is_active": True}}, {"$group": {"_id": "$user_id", "n": {"$sum": 1}}}])}
    per_user_rules: dict[str, tuple[list, list]] = {}
    rule_all: set[str] = set()
    for u in users:
        try:
            uid = u.get("user_id")
            rules = [r for r in u.get("watch_rules") or []
                     if isinstance(r, dict) and r.get("code") and r.get("kind") in wr.KINDS]
            if not uid or not rules:
                continue
            limit = entitlements.limits_for(u, now)["alerts"]
            active, paused = wr.active_rules(rules, limit, armed_by_user.get(uid, 0))
            if not entitlements.is_premium(u, now):
                # Our view of the price is our judgement (2026-11-30): told only
                # to a reader with the analysis; anyone else hears "a rule fired".
                paused = paused + [r for r in active if r.get("kind") in wr.PREMIUM_KINDS]
                active = [r for r in active if r.get("kind") not in wr.PREMIUM_KINDS]
            per_user_rules[uid] = (active, paused)
            rule_all.update(str(r["code"]).upper() for r in rules)
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue

    facts = _facts(held_all, today, held_all | followed_all, rule_all)
    # Sell alerts (four-jobs plan step 2): the company side once, then per reader.
    from backend.services import sell_alerts
    try:
        sell_company = _sell_company(held_all, facts)
        recent_sell, recent_size = _recent_sells(now)
    except Exception:  # noqa: BLE001 — sell alerts never stop the watcher
        log.warning("sell alert read failed", exc_info=True)
        sell_company, recent_sell, recent_size = None, {}, {}
    push_ok = push_service.is_configured()
    sends = get_db()["push_sends"]

    for u in users:
        try:
            uid = u.get("user_id")
            if uid not in per_user_held:  # a conflict above: next run
                continue
            held = per_user_held.get(uid) or {}
            watched = per_user_watched.get(uid) or set()
            active, paused = per_user_rules.get(uid) or ([], [])
            if not held and not watched and not active and not paused:
                continue
            built = watch.build_events(held, facts, day, watched, per_user_cost.get(uid),
                                       per_user_since.get(uid), per_user_fee.get(uid))
            fired = wr.evaluate(active, facts, day, today, built, paused)
            # A rule that says what the watcher would say replaces its event.
            cov = wr.covered(fired)
            built = [e for e in built if (e.get("code"), e.get("kind")) not in cov]
            if sell_company is not None and held:
                sells = sell_alerts.build(held, per_user_pfs.get(uid) or [], sell_company,
                                          facts.get("prices") or {}, facts.get("trade_day") or day, day,
                                          per_user_cost.get(uid), recent_sell.get(uid), recent_size.get(uid))
                if sells and entitlements.is_premium(u, now):
                    # A Premium reader's sell alert says what the watcher's own
                    # event on the share would; a free reader keeps that event
                    # (the sell alert is counted for them, not shown).
                    scov = sell_alerts.covered(sells)
                    built = [e for e in built if (e.get("code"), e.get("kind")) not in scov]
                built = built + sells
                counts["sells"] = counts.get("sells", 0) + len(sells)
            fresh = []
            for e in built + fired:
                # Every stored event carries its day and text (rule events
                # come without a day; the portfolio page sorts by it).
                e = watch.stamp(e, day)
                res = _events().update_one(
                    {"user_id": uid, "id": e["id"]},
                    {"$setOnInsert": {**e, "user_id": uid, "created_at": now}},
                    upsert=True,
                )
                if res.upserted_id is not None:
                    fresh.append(e)
            counts["events"] += len(fresh)
            counts["rules"] = counts.get("rules", 0) + sum(1 for e in fresh if e.get("kind") == "rule")
            # The week's free event is one of the watcher's: a rule is already open.
            watcher_fresh = [e for e in fresh if e.get("kind") != "rule"]
            free = _mark_free(uid, watcher_fresh, day) if watcher_fresh else None
            # A paused rule never pushes (it is told only in Updates).
            fresh = [e for e in fresh if not e.get("paused")]

            if not (fresh and push_ok):
                continue
            prefs = {**push_service.DEFAULT_PREFS, **(u.get("notification_prefs") or {})}
            if not (u.get("push_enabled") and prefs.get("portfolio_watch", True)):
                continue
            lang = prefs.get("language", "bn")
            if entitlements.shares_open(u, now):
                # Premium or the 7-day taste (taste.py). The after-close note: several things open the notifications list;
                # a lone result / grade change still opens its card on the stock page.
                campaign_id = f"pwatch-{uid}-{day}"
                # Sell alerts are Premium: the 7-day taste opens the watcher, not them.
                told = (fresh if entitlements.is_premium(u, now)
                        else [e for e in fresh if e.get("kind") not in ("sell", "buy_now")])
                payload = after_close_payload(told, lang)
            else:
                # Free reader: a teaser — this week's free event in full, or the
                # count + kinds + codes — capped so the watcher never nags.
                campaign_id = f"pteaser-{uid}-{day}"
                if _teasers_this_week(sends, uid, now) >= watch.TEASER_WEEKLY_CAP:
                    continue
                payload = watch.teaser_payload(fresh, free, lang, "/notifications?src=watch-teaser")
            if not payload or sends.find_one({"campaign_id": campaign_id, "user_id": uid}, {"_id": 1}):
                continue
            result = push_service.send_to_user(uid, payload)
            if result["sent"] > 0:
                counts["teasers" if campaign_id.startswith("pteaser-") else "pushed"] += 1
            sends.update_one(
                {"campaign_id": campaign_id, "user_id": uid},
                {"$set": {"campaign_id": campaign_id, "user_id": uid,
                          "status": "sent" if result["sent"] else "failed",
                          "result": result, "sent_at": datetime.now(timezone.utc)}},
                upsert=True,
            )
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue

    counts["recaps"] = _send_trial_recaps(now, day, push_ok)
    counts["taste_recaps"] = _send_taste_recaps(now, day, push_ok)
    try:
        counts["free_week"] = _send_free_week_notes(now, day, push_ok)
    except Exception:  # noqa: BLE001 — the free week's notes never fail the portfolio job
        log.warning("free week notes failed", exc_info=True)
    try:
        from backend.services.custom_lists_service import run_alerts
        counts["custom_lists"] = run_alerts(now, day, push_ok)
    except Exception:  # noqa: BLE001 — the lists never fail the portfolio job
        log.warning("custom list alerts failed", exc_info=True)
    try:
        from backend.services.rank_alerts import run_rank_alerts
        counts["rank_alerts"] = run_rank_alerts(now, day, push_ok)
    except Exception:  # noqa: BLE001 — rank alerts never fail the portfolio job
        log.warning("rank alerts failed", exc_info=True)
    try:
        # Portfolio builder phase 2: what changed in each reader's newest plan.
        from backend.services.portfolio_builder_service import run_plan_watch
        counts["plan_watch"] = run_plan_watch(now, day, push_ok)
    except Exception:  # noqa: BLE001 — the plan watch never fails the portfolio job
        log.warning("plan watch failed", exc_info=True)
    try:
        # The stock analysis plan, step 4 (2026-11-30): our view of the price
        # changed on a share a Premium reader keeps reading.
        from backend.services.read_shares_service import run_read_notes
        counts["read_notes"] = run_read_notes(now, day, push_ok)
    except Exception:  # noqa: BLE001 — the read note never fails the portfolio job
        log.warning("read notes failed", exc_info=True)
    log.info("portfolio daily done: %s", counts)
    return counts


def _send_taste_recaps(now: datetime, day: str, push_ok: bool) -> int:
    """Day 6 of the 7-day taste: one push on what it told the reader, and
    that it closes tomorrow (taste.py)."""
    from backend.services import push_service, taste

    users_col = get_db()["users"]
    sent = 0
    since = now - timedelta(days=taste.TASTE_DAYS)
    for u in users_col.find(
        {"taste_started_at": {"$gte": since}, "taste_recap_sent_at": {"$exists": False}},
        {"_id": 0, "user_id": 1, "taste_started_at": 1, "taste_recap_sent_at": 1,
         "push_enabled": 1, "notification_prefs": 1, "premium_until": 1},
    ):
        try:
            if not taste.recap_due(u, now) or u.get("premium_until"):
                continue
            uid = u["user_id"]
            started = u["taste_started_at"]
            users_col.update_one({"user_id": uid}, {"$set": {"taste_recap_sent_at": now}})
            prefs = {**push_service.DEFAULT_PREFS, **(u.get("notification_prefs") or {})}
            if not (push_ok and u.get("push_enabled")):
                continue
            events = list(_events().find({"user_id": uid, "created_at": {"$gte": started},
                                          "kind": {"$nin": list(watch.NEVER_FREE_KINDS)}}, {"_id": 0, "kind": 1}))
            lang = prefs.get("language", "bn")
            kinds = watch.digest(events).get("kinds") or []
            payload = taste.recap_payload(watch.kinds_phrase(kinds, lang), len(events), lang)
            result = push_service.send_to_user(uid, payload)
            get_db()["push_sends"].update_one(
                {"campaign_id": f"taste-{uid}-{day}", "user_id": uid},
                {"$set": {"campaign_id": f"taste-{uid}-{day}", "user_id": uid,
                          "status": "sent" if result["sent"] else "failed", "result": result, "sent_at": now}},
                upsert=True,
            )
            if result["sent"]:
                sent += 1
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue
    return sent


def _analyses_read(uid: str, since: datetime) -> int:
    """How many different stock pages the reader opened since `since`."""
    codes = set()
    for e in get_db()["user_events"].find(
        {"user_id": uid, "ts": {"$gte": since}, "path": {"$regex": "^/stock/"}}, {"_id": 0, "path": 1}
    ).limit(500):
        code = (e.get("path") or "").split("/")[2:3]
        if code and code[0]:
            codes.add(code[0].split("?")[0].split("#")[0].upper())
    return len(codes)


def _send_free_week_notes(now: datetime, day: str, push_ok: bool) -> dict:
    """The free week (free_week.py): day 6, one push on what Premium did and
    that it ends tomorrow; the day after it ended, one note that nothing was
    deleted. Each once per reader (stamped before sending)."""
    from backend.services import free_week, push_service

    users_col = get_db()["users"]
    out = {"recaps": 0, "ended": 0}
    since = now - timedelta(days=free_week.FREE_WEEK_DAYS + free_week.ENDED_NOTE_DAYS)
    for u in users_col.find(
        {"free_week_started_at": {"$gte": since}},
        {"_id": 0, "user_id": 1, "free_week_started_at": 1, "free_week_recap_at": 1,
         "free_week_ended_at": 1, "premium_until": 1, "premium_source": 1,
         "push_enabled": 1, "notification_prefs": 1},
    ):
        try:
            uid = u["user_id"]
            if free_week.recap_due(u, now):
                kind, stamp = "recaps", "free_week_recap_at"
            elif free_week.ended_due(u, now):
                kind, stamp = "ended", "free_week_ended_at"
            else:
                continue
            users_col.update_one({"user_id": uid}, {"$set": {stamp: now}})
            prefs = {**push_service.DEFAULT_PREFS, **(u.get("notification_prefs") or {})}
            if not (push_ok and u.get("push_enabled")):
                continue
            lang = prefs.get("language", "bn")
            if kind == "recaps":
                started = u["free_week_started_at"]
                events = list(_events().find({"user_id": uid, "created_at": {"$gte": started}},
                                             {"_id": 0, "kind": 1}))
                kinds = watch.digest(events).get("kinds") or []
                payload = free_week.recap_payload(watch.kinds_phrase(kinds, lang), len(events),
                                                  _analyses_read(uid, started), lang)
            else:
                payload = free_week.ended_payload(lang)
            campaign = f"freeweek-{kind}-{uid}-{day}"
            result = push_service.send_to_user(uid, payload)
            get_db()["push_sends"].update_one(
                {"campaign_id": campaign, "user_id": uid},
                {"$set": {"campaign_id": campaign, "user_id": uid,
                          "status": "sent" if result["sent"] else "failed", "result": result, "sent_at": now}},
                upsert=True,
            )
            if result["sent"]:
                out[kind] += 1
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue
    return out


def _send_trial_recaps(now: datetime, day: str, push_ok: bool) -> int:
    """One push per trial, 3–6 days before it ends."""
    from backend.services import push_service

    users_col = get_db()["users"]
    lo = now + timedelta(days=RECAP_WINDOW_DAYS[0])
    hi = now + timedelta(days=RECAP_WINDOW_DAYS[1])
    sent = 0
    for u in users_col.find(
        {"premium_source": "trial", "premium_until": {"$gte": lo, "$lte": hi},
         "trial_recap_sent_at": {"$exists": False}},
        {"_id": 0, "user_id": 1, "premium_until": 1, "trial_started_at": 1,
         "push_enabled": 1, "notification_prefs": 1},
    ):
        try:
            uid = u["user_id"]
            started = u.get("trial_started_at") or (now - timedelta(days=30))
            caught = _events().count_documents({"user_id": uid, "created_at": {"$gte": started}})
            until = u["premium_until"]
            until = until if until.tzinfo else until.replace(tzinfo=timezone.utc)
            days_left = max(1, (until - now).days)
            users_col.update_one({"user_id": uid}, {"$set": {"trial_recap_sent_at": now}})
            prefs = {**push_service.DEFAULT_PREFS, **(u.get("notification_prefs") or {})}
            if not (push_ok and u.get("push_enabled")):
                continue
            result = push_service.send_to_user(
                uid, watch.trial_recap_payload(caught, days_left, prefs.get("language", "bn"))
            )
            get_db()["push_sends"].update_one(
                {"campaign_id": f"trialrecap-{uid}-{day}", "user_id": uid},
                {"$set": {"campaign_id": f"trialrecap-{uid}-{day}", "user_id": uid,
                          "status": "sent" if result["sent"] else "failed",
                          "result": result, "sent_at": now}},
                upsert=True,
            )
            if result["sent"]:
                sent += 1
        except Exception as _e:  # noqa: BLE001 — one reader's odd data must not stop the run for the rest
            from backend.services import error_report_service as _ers
            _ers.swallowed(_e, "portfolio-daily", (u or {}).get("user_id"))
            continue
    return sent
