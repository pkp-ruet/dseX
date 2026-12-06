"""
Buy List — the data side of ``buy_list.py`` (the rules).

``build()`` runs the quality questions on the recommendation engine's explore
pool (``recommend_service.explore_pool()``: mostly strong or better, a profit,
no warnings, loans under saved profit, traded, enough figures — any price),
adds each company's record (the group on each of the last ~8 weeks, years of
profit, the "Is the profit real?" label, five years of cash dividends, the
stock report's red keys), picks the list against the newest stored day before
today (``buy_list_snapshots``: who was on the list, on grace, since when) and
labels each share's price (Buy now · Buy in parts · Wait). Cached 900s;
cleared with every cache by the scores refresh.

While DSE is trading (today's prices are in but the official close isn't),
``build()`` serves the list stored at the last close with today's prices
laid over it.

``store_snapshot()`` writes one row per trading day (unique ``date``) from
compute-scores and scrape-all, with the page's payload. ``labels()`` is what
the portfolio reads: {code: now / parts / wait} for every share on the list.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

from backend.services import buy_list as bl
from backend.services import recommend as rc
from backend.services import research_lists as rl
from backend.services.db_service import _ttl_cache, get_db
from backend.services.tiers import tier_key

logger = logging.getLogger(__name__)

COLLECTION = "buy_list_snapshots"

_MONTHS = {"q1": 3, "q2": 6, "q3": 9, "annual": 12}

# Today counts as "still trading" until this many shares traded and this
# share of them carry DSE's official close (main._close_is_final's lines).
CLOSE_MIN_TRADED = 200
CLOSE_MIN_SHARE = 0.9


def _today() -> str:
    from utils.market_hours import bst_today_iso
    return bst_today_iso()


def _col():
    return get_db()[COLLECTION]


def _prev_snapshot(before: str) -> Optional[dict]:
    try:
        return _col().find_one({"date": {"$lt": before}}, {"_id": 0, "payload": 0}, sort=[("date", -1)])
    except Exception:  # noqa: BLE001 — the list then starts fresh
        logger.exception("buy list: previous snapshot failed")
        return None


def _week_members(start: str, before: str) -> set[str]:
    """Every code on the list on any stored day from the newest day before
    the week began up to (not including) today."""
    out: set[str] = set()
    try:
        col = _col()
        base = col.find_one({"date": {"$lt": start}}, {"members": 1}, sort=[("date", -1)])
        if base:
            out |= set(base.get("members") or [])
        for d in col.find({"date": {"$gte": start, "$lt": before}}, {"members": 1}):
            out |= set(d.get("members") or [])
    except Exception:  # noqa: BLE001
        logger.exception("buy list: week snapshots failed")
    return out


def _passed_since(codes: set[str], before: str) -> dict[str, str]:
    """{code: the first day of its latest unbroken run in the stored
    ``passed`` lists before ``before``}. Empty for no codes."""
    if not codes:
        return {}
    try:
        days = list(_col().find({"date": {"$lt": before}}, {"_id": 0, "date": 1, "passed": 1})
                    .sort("date", -1).limit(120))
    except Exception:  # noqa: BLE001 — they then count from today
        logger.exception("buy list: passed history failed")
        return {}
    out: dict[str, str] = {}
    for code in codes:
        first = None
        for d in days:
            if code not in (d.get("passed") or ()):
                break
            first = d["date"]
        if first:
            out[code] = first
    return out


def _size_history(as_of: str, today: int) -> Optional[dict]:
    """``{since, min, max}``: the fewest and most shares on the list on the
    stored days of the last year, today included. None before a week of days."""
    try:
        from datetime import date, timedelta
        start = (date.fromisoformat(as_of) - timedelta(days=365)).isoformat()
        sizes = {d["date"]: len(d.get("members") or [])
                 for d in _col().find({"date": {"$gte": start, "$lt": as_of}}, {"date": 1, "members": 1})}
    except Exception:  # noqa: BLE001 — the line is just left out
        logger.exception("buy list: size history failed")
        return None
    if len(sizes) < 5:
        return None
    vals = list(sizes.values()) + [today]
    return {"since": min(sizes), "min": min(vals), "max": max(vals)}


# ---------------------------------------------------------------------------
# The record behind each company (question 1's 8 weeks, question 2)
# ---------------------------------------------------------------------------

@_ttl_cache(900, max_entries=2)
def _group_history() -> dict:
    """``{window, tiers: {code: [tier, …]}}`` over the last ``GROUP_DAYS``
    stored signal days (one small read: code and tier)."""
    db = get_db()
    dates = sorted(db.signal_snapshots.distinct("date"))[-bl.GROUP_DAYS:]
    tiers: dict[str, list] = {}
    if dates:
        for d in db.signal_snapshots.find({"date": {"$in": dates}},
                                          {"_id": 0, "trading_code": 1, "tier": 1}).batch_size(2000):
            tiers.setdefault(d.get("trading_code"), []).append(d.get("tier"))
    return {"window": len(dates), "tiers": tiers}


@_ttl_cache(900, max_entries=2)
def _profit_years() -> dict[str, tuple[int, int]]:
    """{code: (years with a profit, years stored)} over the last
    ``PROFIT_YEARS_WINDOW`` years of DSE's audited table (profit, else EPS)."""
    by: dict[str, dict[int, float]] = {}
    for d in get_db().financials.find({}, {"_id": 0, "trading_code": 1, "year": 1, "profit_mn": 1,
                                           "eps_basic": 1, "eps_cont_basic": 1}).batch_size(2000):
        try:
            y = int(d.get("year"))
        except (TypeError, ValueError):
            continue
        v = rc._n(d.get("profit_mn"))
        if v is None:
            v = rc._n(d.get("eps_basic"))
        if v is None:
            v = rc._n(d.get("eps_cont_basic"))
        if v is not None and d.get("trading_code"):
            by.setdefault(d["trading_code"], {})[y] = v
    out = {}
    for code, ys in by.items():
        last = sorted(ys)[-bl.PROFIT_YEARS_WINDOW:]
        out[code] = (sum(1 for y in last if ys[y] > 0), len(last))
    return out


def _cash_labels() -> dict[str, str]:
    """{code: backed / partly / paper / none / loss} from "Is the profit real?"."""
    try:
        from backend.services.research_reports_service import earnings_quality
        return {i["code"]: i["label"] for i in earnings_quality().get("items") or []}
    except Exception:  # noqa: BLE001 — no label never counts against a share
        logger.exception("buy list: earnings quality failed")
        return {}


def _dividend_records() -> dict:
    try:
        from backend.services.research_reports_service import _dividend_years
        return _dividend_years()
    except Exception:  # noqa: BLE001
        logger.exception("buy list: dividend years failed")
        return {}


def _enrich(cands: list[dict]) -> None:
    """Add the fields ``buy_list.quality_misses`` reads: the group on each of
    the last ~8 weeks, years of profit, the cash label, the last 5 years of
    cash dividends and the stock report's red keys."""
    from backend.services.research_lists_service import report_snapshots

    try:
        gh = _group_history()
    except Exception:  # noqa: BLE001 — then no newcomer can join today
        logger.exception("buy list: group history failed")
        gh = {"window": bl.GROUP_DAYS, "tiers": {}}
    try:
        py = _profit_years()
    except Exception:  # noqa: BLE001
        logger.exception("buy list: profit years failed")
        py = {}
    labels = _cash_labels()
    divs = _dividend_records()
    snaps = report_snapshots([c["code"] for c in cands])
    for c in cands:
        code = c["code"]
        c["group_days"] = gh["tiers"].get(code) or []
        c["group_window"] = gh["window"]
        c["profit_years"] = py.get(code) or (0, 0)
        c["cash_label"] = labels.get(code)
        last = rc._n(c.get("last_reported_year"))
        recs = divs.get(code) or {}
        if last is not None and recs:
            # The newest recorded year up to its latest results (a year whose
            # final dividend isn't declared yet has no row).
            end = max((y for y in recs if y <= int(last)), default=int(last))
            span = range(end, end - bl.CASH_YEARS, -1)
            c["cash_years"] = [[y, (recs[y] or {}).get("cash_pct") or 0] for y in span if y in recs]
        else:
            c["cash_years"] = []
        c["red_keys"] = list((snaps.get(code) or {}).get("red_keys") or [])


def _meetings(codes: set[str]) -> dict[str, dict]:
    """{code: its next results meeting} (the results calendar's 14 days)."""
    if not codes:
        return {}
    try:
        from backend.services.morning_brief_service import results_calendar
        out: dict[str, dict] = {}
        for m in sorted(results_calendar(codes).get("meetings") or [], key=lambda m: m.get("date") or ""):
            out.setdefault(m["code"], m)
        return out
    except Exception:  # noqa: BLE001
        logger.exception("buy list: results calendar failed")
        return {}


def _record_dates(codes: set[str], today: str) -> dict[str, dict]:
    """{code: its next cash record date whose last day to buy hasn't passed}."""
    if not codes:
        return {}
    try:
        from backend.services.corporate_actions_service import build_dividend_calendar
        out: dict[str, dict] = {}
        for e in build_dividend_calendar().get("record_dates") or []:
            code = e.get("trading_code")
            if code in codes and e.get("cash_per_share") and (e.get("buy_by") or "") >= today:
                out.setdefault(code, e)
        return out
    except Exception:  # noqa: BLE001
        logger.exception("buy list: dividend calendar failed")
        return {}


def _next(code: str, meetings: dict, records: dict, today: str) -> list[dict]:
    """The case's "Coming up": results within the calendar's 14 days and the
    last day to buy for a cash dividend, soonest first."""
    out = []
    m = meetings.get(code)
    if m and (m.get("date") or "") >= today:
        exp_en, exp_bn = (m.get("expect_en") or [None])[0], (m.get("expect_bn") or [None])[0]
        out.append({"kind": "results", "date": m["date"], "months": _MONTHS.get(m.get("purpose") or ""),
                    "line": {"en": exp_en, "bn": exp_bn} if exp_en and exp_bn else None})
    r = records.get(code)
    if r:
        out.append({"kind": "record", "date": r["buy_by"], "record_date": r.get("record_date"),
                    "cash_ps": rc._n(r.get("cash_per_share"))})
    return sorted(out, key=lambda x: x["date"])


def _fair(c: dict) -> Optional[dict]:
    """Our fair price as the case's range (the stock page's figure)."""
    f = bl.fair_price(c)
    if not f:
        return None
    from backend.services.fair_context import confidence_words
    fv = c.get("fair_value") or {}
    out = {"low": bl.round_price(f["low"]), "high": bl.round_price(f["high"]), "mid": bl.round_price(f["mid"])}
    sure = confidence_words(fv.get("confidence"), fv.get("confidence_why"))
    if sure:
        out["sure"] = sure
    return out


def _ident(c: dict) -> dict:
    return {"code": c["code"], "name": c.get("name"), "sector": c.get("sector"),
            "sector_bn": c.get("sector_bn") or c.get("sector"),
            "group": rc._pt(*rc.group_words(c)), "tier": tier_key(rc._n(c.get("score")))}


def _watch(c: dict) -> Optional[dict]:
    """Its one thing to watch: the stock report's first, unless its dividend
    isn't "Looks steady" — an "At risk" dividend always leads, a "Worth a
    check" one fills an empty spot."""
    watch = c.get("risk") or None
    dw = bl.dividend_watch(c)
    if dw and (dw["level"] == "red" or not watch):
        more = ((watch.get("more") or 0) + 1) if watch else 0
        watch = {"en": dw["en"], "bn": dw["bn"], "level": dw["level"], "more": more, "key": "dividend"}
    if not watch:
        return None
    label = bl.watch_label(watch.get("key"), watch.get("level"))
    out = {k: v for k, v in watch.items() if k != "key"}
    if label:
        out["short"] = {"en": label["en"], "bn": label["bn"]}
        out["level"] = label["level"]
    return out


# The older price word on each item, from the label (the home card reads it).
_PRICE_WORD = {"now": "low", "parts": "fair", "wait": "fair"}


def _ruler_out(r: dict) -> dict:
    return {k: r[k] for k in ("key", "vote", "label", "value", "word")}


def _item(c: dict, rank: int, since: dict, was: set[str], fresh: bool,
          meetings: dict, records: dict, today: str) -> dict:
    lab = c["label"]
    f = bl.fair_price(c)
    px = rc._n(c.get("ltp"))
    trade = bl.trading_mn(c)
    pos, tot = c.get("profit_years") or (0, 0)
    paid, rec = bl.cash_record(c)
    return {
        **_ident(c),
        "rank": rank,
        "price": px, "change_pct": rc._n(c.get("change_pct")),
        # How to buy it today (2026-11-29): now · parts · wait, from three rulers.
        "label": {"key": lab["key"], "word": lab["word"], "line": lab["line"],
                  "wait_for": lab["wait_for"], "top": lab["top"]},
        "rulers": [_ruler_out(r) for r in lab["rulers"]],
        "durability": bl.durability(c),
        "record": {"profit_years": [pos, tot], "cash_years": [paid, rec]},
        "price_word": _PRICE_WORD[lab["key"]],
        "margin_pct": round((1 - px / f["mid"]) * 100) if f and px else None,
        "place": bl.price_place(c),
        "caveat": bl.caveat(c),
        "fair": _fair(c),
        # The price that ends the wait (a "Wait" share only).
        "buy_below": lab["wait_for"] if lab["key"] == "wait" else None,
        "held": lab["key"] == "wait",
        "leave_above": None,
        "grace": bl.GRACE_LINE if c.get("grace") else None,
        "trading_mn": round(trade, 1) if trade is not None else None,
        "why": bl.why_line(c),
        "why_short": bl.why_short(c),
        # A "Buy now" share: what makes today's price good (2026-12-06).
        "why_now": bl.why_now(c),
        # About the company, not the price (2026-12-06): the four check words
        # (the ranking's dots), the row's line and the opened share's facts.
        "checks": bl.check_words(c),
        "company_line": bl.company_line(c),
        "company_facts": bl.company_facts(c),
        # Bank, finance company or insurer: the page's spread line counts them.
        "financial": bl.is_financial(c),
        "profit": bl.profit_chip(c),
        "facts": rc.case_rows(c, explore=True),
        "watch": _watch(c),
        "next": _next(c["code"], meetings, records, today),
        "since": since.get(c["code"]),
        "new": fresh and c["code"] not in was,
        "conviction": rc._n(c.get("conviction")),
    }


def _outside_members(missing: list[str], facts: dict, levels: dict) -> tuple[list[dict], dict[str, list[str]]]:
    """Yesterday's members that left the explore pool: (candidates kept for the
    quality questions — those that left on trading alone get their grace
    close —, {code: the gate checks it failed} for the rest)."""
    from backend.services import recommend_service as rs
    from backend.services.research_lists_service import _ctx, _fair_value, _risk, report_snapshots
    from backend.services.signal_service import build_signals

    codes = [c for c in missing if c in facts]
    failed: dict[str, list[str]] = {c: [] for c in missing if c not in facts}
    if not codes:
        return [], failed
    try:
        sigs = build_signals()
    except Exception:  # noqa: BLE001
        sigs = {}
    ctx = _ctx()
    snaps = report_snapshots(codes)
    keep = []
    for code in codes:
        f = facts[code]
        bad = [ch.key for ch in rc.EXPLORE_GATE if not rl.run_check(ch, f, ctx)[0]]
        if bad and set(bad) <= {"traded"}:
            keep.append(rs._candidate(f, sigs.get(code) or {}, levels.get(code), True, _risk(f, snaps),
                                      _fair_value(code)))
        else:
            failed[code] = bad
    return keep, failed


def _compute() -> tuple[dict, dict]:
    """(the page's payload, the row to store for today)."""
    from backend.services import recommend_service as rs

    p = rs.explore_pool()
    as_of = str(p.get("as_of") or _today())[:10]
    today = _today()
    # Copies: the pool is a shared cache, and the list adds its own fields.
    cands = [dict(c) for c in p.get("cands") or []]
    facts, levels = p.get("facts") or {}, p.get("levels") or {}

    prev = _prev_snapshot(as_of)
    was = set((prev or {}).get("members") or [])
    # The first close under the quality rules (2026-11-29): yesterday's list
    # was picked by the old price rules, so nobody keeps a member's easier
    # lines from it (the changes line still compares with it).
    old_rules = prev is not None and "labels" not in prev
    seat = set() if old_rules else was
    prev_grace = set() if old_rules else set((prev or {}).get("grace") or [])

    pool_codes = {c["code"] for c in cands}
    outside_keep: list[dict] = []
    outside_failed: dict[str, list[str]] = {}
    missing = sorted(seat - pool_codes)
    if missing:
        try:
            outside_keep, outside_failed = _outside_members(missing, facts, levels)
        except Exception:  # noqa: BLE001 — they then just leave
            logger.exception("buy list: members outside the pool failed")
            outside_failed = {c: [] for c in missing}
    cands += outside_keep
    _enrich(cands)

    res = bl.choose(cands, seat, prev_grace)
    members = res["members"]
    codes = [c["code"] for c in members]
    # The day the caps went (2026-12-06): the shares they held out passed our
    # questions before and are not news. Count them as already there, since
    # the first stored day they passed in a row.
    carried = set((prev or {}).get("also") or []) if prev and not prev.get("uncapped") else set()
    if carried:
        was = was | carried
    since = bl.since_map(codes, was, {**((prev or {}).get("since") or {}), **_passed_since(carried, as_of)}, as_of)

    # Close, not yet: strong companies in the pool that miss one question.
    on = set(codes) | set(res["passed"])
    almost_src = []
    for c in cands:
        if c["code"] in on or c["code"] in seat:
            continue
        keys = bl.quality_misses(c, False)
        if len(keys) == 1 and keys[0] in bl.ALMOST_KEYS:
            almost_src.append((c, keys[0]))
    almost_src.sort(key=lambda t: bl._order(t[0]))
    almost = []
    for c, key in almost_src:
        row = bl.almost_row(c, key)
        if row:
            almost.append({**_ident(c), **row})
        if len(almost) >= bl.ALMOST_ROWS:
            break

    meetings = _meetings(set(codes))
    records = _record_dates(set(codes), today)
    items = [_item(c, i + 1, since, was, prev is not None, meetings, records, today)
             for i, c in enumerate(members)]
    also: list[dict] = []  # nobody is held out since the caps went (2026-12-06)

    # What changed since the last close, and this week.
    by_code = {c["code"]: c for c in cands}
    passed = set(res["passed"])
    left = []
    for code in sorted(was - set(codes)):
        f = facts.get(code) or {}
        c = by_code.get(code)
        if c is None and old_rules:
            reason = bl.NEW_RULES_LINE
        elif c is None:
            reason = bl.left_reason(None, outside_failed.get(code) or [])
        else:
            keys = bl.quality_misses(c, code in seat)
            key = keys[0] if keys else None
            reason = bl.left_reason(key, None, second=code in prev_grace and key in bl.SOFT_MISSES,
                                    capped=key is None and code in passed)
        left.append({"code": code, "name": f.get("name") or code, "reason": reason})
    start = bl.week_start(as_of)
    week_left = sorted(_week_members(start, as_of) - set(codes))
    week_joined = [c for c in codes if (since.get(c) or "") >= start]
    buyable = [c["code"] for c in members if c["label"]["key"] != "wait"]

    payload = {
        "as_of": as_of,
        "universe": (p.get("funnel") or {}).get("rated") or len(facts),
        "count": len(items),
        # Passed every question today (everyone who passed is on the list).
        "passed": len(items),
        "labels": bl.counts(members),
        "groups": {k: {"title": bl.LABEL_GROUPS[k], "line": bl.LABEL_GROUP_LINES[k]} for k in bl.LABELS},
        # Banks, finance companies and insurers on the list (they move together).
        "mix": bl.mix(members),
        "size": _size_history(as_of, len(items)),
        "items": items,
        "also": also,
        "almost": almost,
        "changes": {
            "first_day": prev is None,
            "joined": [c for c in codes if c not in was] if prev else [],
            "left": left if prev else [],
            "week_joined": week_joined if prev else [],
            "week_left": [{"code": c, "name": (facts.get(c) or {}).get("name") or c} for c in week_left],
        },
        "free_pick": bl.free_pick(buyable or codes, as_of),
        "rules": {
            "group_weeks": 8, "profit_years": bl.PROFIT_YEARS_MIN, "profit_window": bl.PROFIT_YEARS_WINDOW,
            "cash_years": bl.CASH_YEARS, "cash_misses": bl.CASH_MISSES,
            "trade_lakh": round(bl.TRADE_JOIN_MN * 10),
            "show_per_business": bl.SHOW_PER_BUSINESS,
            "top_of_year": bl.TOP_OF_YEAR,
        },
    }
    state = {"date": as_of, "members": codes, "passed": res["passed"], "since": since,
             "also": [], "grace": res["grace"], "uncapped": True,
             "labels": {c["code"]: c["label"]["key"] for c in members}}
    return payload, state


# ---------------------------------------------------------------------------
# While DSE is trading: the list from the last close, today's prices
# ---------------------------------------------------------------------------

def close_pending(prices: dict, today: str) -> bool:
    """True while today's prices are in but DSE's official close isn't (the
    after-close jobs' own test, ``main._close_is_final``). False on a day
    with no prices for today (a holiday, the evening before a trading day).
    Pure."""
    traded = [p for p in prices.values()
              if str(p.get("date") or "")[:10] == today and (p.get("ltp") or 0) > 0]
    if not traded:
        return False
    closed = sum(1 for p in traded if (p.get("close_price") or 0) > 0)
    return not (len(traded) >= CLOSE_MIN_TRADED and closed >= CLOSE_MIN_SHARE * len(traded))


def with_prices(payload: dict, prices: dict) -> dict:
    """The stored payload with each share's price, today's move and where it
    sits in our fair range brought up to the latest prices. The label stays
    the one from the last close (the page says so). Pure."""
    for it in payload.get("items") or []:
        p = prices.get(it.get("code")) or {}
        px = rc._n(p.get("ltp"))
        if not px or px <= 0:
            continue
        it["price"], it["change_pct"] = px, rc._n(p.get("change_pct"))
        fair = it.get("fair") or {}
        mid = rc._n(fair.get("mid"))
        if mid and mid > 0:
            it["margin_pct"] = round((1 - px / mid) * 100)
            it["place"] = bl.price_place({"ltp": px, "fair_value": {
                "center": mid, "low": fair.get("low"), "high": fair.get("high")}})
    payload["live_prices"] = True
    return payload


def _stored_while_trading() -> Optional[dict]:
    from backend.services.db_service import load_latest_prices

    try:
        prices = load_latest_prices()
        today = _today()
        if not close_pending(prices, today):
            return None
        snap = _col().find_one({"date": {"$lt": today}, "payload": {"$exists": True}},
                               {"_id": 0, "payload": 1}, sort=[("date", -1)])
    except Exception:  # noqa: BLE001 — then the list is worked out as usual
        logger.exception("buy list: stored list failed")
        return None
    # A list stored by the old rules has no labels: work it out fresh.
    if not snap or not snap.get("payload") or "labels" not in snap["payload"]:
        return None
    return with_prices(snap["payload"], prices)


@_ttl_cache(900, max_entries=2)
def build() -> dict:
    return _stored_while_trading() or _compute()[0]


def labels() -> dict[str, str]:
    """{code: now / parts / wait} for every share on today's list — the
    portfolio's Buy more and What to buy next read it (2026-11-29). Empty
    when the list fails; callers then fall back to the Buy signal."""
    try:
        return {i["code"]: (i.get("label") or {}).get("key") for i in build().get("items") or []
                if (i.get("label") or {}).get("key")}
    except Exception:  # noqa: BLE001
        logger.exception("buy list: labels failed")
        return {}


def buy_now_changes(codes) -> dict[str, dict]:
    """{code: {"day", "word", "line"}} for the given codes that turned "Buy
    now" on the stored list and held it two closes (`buy_list.settled_buy_now`).
    The watcher tells the readers who watch the share (2026-12-05)."""
    codes = {str(c).upper() for c in codes or () if c}
    if not codes:
        return {}
    days = list(_col().find({}, {"_id": 0, "date": 1, "labels": 1, "uncapped": 1, "payload.items.code": 1,
                                 "payload.items.label.word": 1, "payload.items.label.line": 1})
                .sort("date", -1).limit(3))
    turned = [c for c in bl.settled_buy_now(days) if c in codes]
    if not turned:
        return {}
    items = {i.get("code"): i for i in ((days[0].get("payload") or {}).get("items") or [])}
    out = {}
    for c in turned:
        label = (items.get(c) or {}).get("label") or {}
        out[c] = {"day": days[0]["date"], "word": label.get("word") or bl.LABEL_WORDS["now"],
                  "line": label.get("line")}
    return out


_HOME_FIELDS = ("rank", "code", "name", "sector", "sector_bn", "price", "change_pct", "margin_pct",
                "group", "price_word", "why", "new", "label")


def home_summary() -> dict:
    """The home's Buy List row: the count, the top three, today's free pick
    and how many joined this week. Every name ships to every reader; the card
    hides them for a free reader (screen-only, like every lock)."""
    d = build()
    items = d.get("items") or []

    def slim(it: Optional[dict]) -> Optional[dict]:
        return {k: it.get(k) for k in _HOME_FIELDS} if it else None

    free = next((i for i in items if i["code"] == d.get("free_pick")), None)
    return {
        "as_of": d.get("as_of"),
        "count": d.get("count") or 0,
        "universe": d.get("universe") or 0,
        "labels": d.get("labels"),
        "week_joined": len((d.get("changes") or {}).get("week_joined") or []),
        "top": [slim(i) for i in items[:3]],
        "free_pick": slim(free),
        "almost": len(d.get("almost") or []),
    }


def store_snapshot() -> dict:
    """Upsert today's list (members in order, every code that passed, who is
    on grace, since dates, each share's label, and the page's payload, which
    the page serves while the next day is trading). Idempotent per day."""
    payload, state = _compute()
    col = _col()
    col.create_index("date", unique=True)
    col.update_one({"date": state["date"]},
                   {"$set": {**state, "payload": payload, "created_at": datetime.now(timezone.utc)}}, upsert=True)
    return {"date": state["date"], "members": len(state["members"]), "passed": len(state["passed"]),
            "grace": len(state["grace"]), "labels": bl.counts([{"label": {"key": v}}
                                                                for v in state["labels"].values()])}
