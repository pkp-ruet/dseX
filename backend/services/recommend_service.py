"""
Recommendation engine — data side. The rules live in ``recommend.py`` (pure).

``pool()`` gates and scores the whole market once (cached 900s, reset by
``clear_all_caches()`` after every scrape); each reader's list is then only a
ranking of ~30 passers against their own stocks, so it is cheap to build on
every dashboard load.

Two pools (2026-11-08): ``pool()`` = the **buy** gate (today's Buy signal +
the safety checks) and ``explore_pool()`` = the **explore** gate (mostly
strong or better + the safety checks, any price). See ``recommend.py``.

Callers:
- ``buy_list_ties`` — which Buy List companies are tied to a share the reader
                   owns or watches (rules in ``share_ties.py``), one line in
                   the list's "See why" sheet (2027-01-01, from the retired
                   For you page).
- ``starter_for`` — a few strong, well-known companies for an empty watchlist.
- ``for_portfolio`` — the portfolio's "What to buy next" (buy, ``/api/user/portfolio/buy-next``).
- ``buy_list_service`` — the Buy List's questions 1–3 (buy).
"""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Optional

from backend.services import custom_lists as cl
from backend.services import recommend as rc
from backend.services import research_lists as rl
from backend.services import share_ties as st
from backend.services.db_service import _ttl_cache, get_db

logger = logging.getLogger(__name__)

_n = rl._n

# The pool's per-company lookups (news, financials, fair value) are Mongo
# round trips; a few threads cut a cold build from ~8s to ~2s. Kept small for
# the 512 MB instance.
_WORKERS = 4


def _users():
    return get_db()["users"]


# ---------------------------------------------------------------------------
# The market, gated and scored
# ---------------------------------------------------------------------------

@_ttl_cache(900)
def pool() -> dict:
    """``{as_of, funnel, cands, facts, levels}`` — ``cands`` = every company
    that passes the buy gate, with conviction, its one watch-out and the
    fair-value range (looked up for the passers only)."""
    return _build_pool(explore=False)


@_ttl_cache(900)
def explore_pool() -> dict:
    """The same shape for the explore gate: every company that passes the
    explore gate (mostly strong or better + the safety checks, any price)."""
    return _build_pool(explore=True)


def _build_pool(explore: bool) -> dict:
    from backend.services.custom_lists_service import facts as signal_facts, question_table
    from backend.services.research_lists_service import _as_of, _ctx, _fair_value, _risk, report_snapshots
    from backend.services.signal_service import build_signals
    from backend.services.tiers import tier_key

    facts = signal_facts()
    # Each company's strongest choice on the screener's six questions.
    levels = {code: cl.best_levels(sat) for code, sat in question_table().items()}
    try:
        sigs = build_signals()
    except Exception:  # noqa: BLE001 — every Buy check then fails; the card says nothing passes
        logger.exception("recommend: signals failed")
        sigs = {}

    ctx = _ctx()
    if explore:
        first = [f for f in facts.values() if tier_key(_n(f.get("score"))) in ("good", "excellent")]
    else:
        first = [f for f in facts.values() if f.get("signal") == "buy"]
    with ThreadPoolExecutor(_WORKERS) as ex:
        # Warm the gate's one slow check (a year of news) for everyone past
        # the first check at once.
        list(ex.map(lambda f: ctx.governance(f["code"]), first))
    gate = rc.gate_list(explore)
    run = rl.run_list(gate, list(facts.values()), ctx)
    snaps = report_snapshots([f["code"] for f in run["passed"]])
    with ThreadPoolExecutor(_WORKERS) as ex:
        extras = list(ex.map(lambda f: (_risk(f, snaps), _fair_value(f["code"])), run["passed"]))

    cands = []
    for f, (risk, fair) in zip(run["passed"], extras):
        c = _candidate(f, sigs.get(f["code"]) or {}, levels.get(f["code"]), explore, risk, fair)
        # Each check it passed, with its own figure (the page's "Passed all 5
        # checks" fold). The governance news is already cached from the gate.
        try:
            c["gate_checks"] = rc.check_lines(c, rl.check_values(gate, f, ctx))
        except Exception:  # noqa: BLE001 — the card just shows no figures
            logger.warning("recommend: check figures failed for %s", f["code"], exc_info=True)
            c["gate_checks"] = []
        cands.append(c)
    cands.sort(key=lambda c: (-(c["conviction"] or 0.0), -(_n(c.get("score")) or 0.0), c["code"]))
    try:
        as_of = _as_of()
    except Exception:  # noqa: BLE001
        as_of = None
    return {"as_of": as_of, "funnel": rc.funnel_summary(run), "cands": cands,
            "facts": facts, "levels": levels}


def _candidate(f: dict, sig: dict, levels: Optional[dict], explore: bool,
               risk: Optional[dict], fair: Optional[dict]) -> dict:
    """One company as the pool carries it: its facts, the signal's strength
    and reason, conviction, its one watch-out and the fair-value range."""
    from utils.sector import sector_bn as _sector_bn

    c = {**f, "strength": sig.get("strength"), "reason_key": sig.get("reason_key"),
         "reason_en": sig.get("reason_en"), "reason_bn": sig.get("reason_bn"),
         "sector_bn": _sector_bn(f.get("sector")) or f.get("sector")}
    c["conviction"] = rc.conviction(c, levels, explore)
    c["risk"], c["fair_value"] = risk, fair
    return c


def candidates(codes: list[str]) -> dict[str, dict]:
    """{code: the pool's candidate dict} for these codes whether or not they
    pass the buy gate, each with ``failed`` = the gate checks it fails. The
    Buy List reads it for yesterday's members that left the pool (2026-11-18:
    one that only lost its Buy on the price gets a second close)."""
    from backend.services.research_lists_service import _ctx, _fair_value, _risk, report_snapshots
    from backend.services.signal_service import build_signals

    p = pool()
    facts, levels = p.get("facts") or {}, p.get("levels") or {}
    codes = [c for c in codes if c in facts]
    if not codes:
        return {}
    try:
        sigs = build_signals()
    except Exception:  # noqa: BLE001
        logger.exception("recommend: signals failed")
        sigs = {}
    ctx = _ctx()
    snaps = report_snapshots(codes)
    out = {}
    for code in codes:
        f = facts[code]
        failed = [ch.key for ch in rc.GATE if not rl.run_check(ch, f, ctx)[0]]
        c = _candidate(f, sigs.get(code) or {}, levels.get(code), False, _risk(f, snaps), _fair_value(code))
        c["failed"] = failed
        out[code] = c
    return out


# ---------------------------------------------------------------------------
# The reader
# ---------------------------------------------------------------------------

def _mine(holdings: list[dict], watchlist: list[str], facts: dict[str, dict]) -> list[dict]:
    """Holdings ∪ watchlist as the profile wants them. ``holdings`` are the
    portfolio GET's rows (with the per-holding ``signal``)."""
    rows: dict[str, dict] = {}
    for h in holdings or []:
        code = (h.get("trading_code") or "").upper()
        qty = int(h.get("qty") or 0)
        if not code or qty <= 0:
            continue
        price = _n((facts.get(code) or {}).get("ltp")) or _n(h.get("buy_price")) or 0.0
        sig = h.get("signal")
        r = rows.setdefault(code, {"code": code, "held": False, "watched": False, "value": 0.0,
                                   "holding_signal": None})
        r["held"] = True
        r["value"] += qty * price
        r["holding_signal"] = sig.get("signal") if isinstance(sig, dict) else sig
    for c in watchlist or []:
        code = (c or "").upper()
        if not code:
            continue
        rows.setdefault(code, {"code": code, "held": False, "watched": False, "value": 0.0,
                               "holding_signal": None})["watched"] = True
    return list(rows.values())


def _load_holdings(user: dict) -> list[dict]:
    """The reader's shares; a failed read leaves them out (recorded) rather
    than failing the whole list."""
    from backend.routers.portfolio import get_portfolio
    try:
        return (get_portfolio(user) or {}).get("holdings") or []
    except Exception as e:  # noqa: BLE001
        from backend.services import error_report_service as ers
        ers.swallowed(e, "recommend:holdings", user.get("user_id"))
        return []


def _load_watchlist(user: dict) -> list[str]:
    from backend.services.auth_service import get_user_watchlist
    return get_user_watchlist(user["user_id"]) if user.get("user_id") else []


def _profile(p: dict, holdings, watchlist) -> dict:
    mine = _mine(holdings, watchlist, p["facts"])
    pool_levels = [p["levels"].get(c["code"]) or {} for c in p["cands"]]
    return rc.build_profile(mine, p["facts"], p["levels"], pool_levels)


def _buy_list() -> list[dict]:
    """Today's Buy List items (cached 900s in its service). Empty when it
    fails: the sheet then has no tie line."""
    try:
        from backend.services import buy_list_service
        return buy_list_service.build().get("items") or []
    except Exception:  # noqa: BLE001
        logger.warning("recommend: buy list unavailable", exc_info=True)
        return []


def buy_list_ties(user: dict) -> dict[str, dict]:
    """{Buy List code: its tie to a share this reader owns or watches}."""
    codes = [i["code"] for i in _buy_list()]
    if not codes:
        return {}
    p = explore_pool()
    mine = _mine(_load_holdings(user), _load_watchlist(user), p["facts"])
    return st.ties(mine, codes, p["facts"], p["levels"])


def starter_for(user: dict) -> list[dict]:
    """The empty watchlist's suggestions, free for every reader: never a
    company on today's Buy List (its names are Premium) or one they own."""
    p = explore_pool()
    skip = {i["code"] for i in _buy_list()}
    skip |= {m["code"] for m in _mine(_load_holdings(user), _load_watchlist(user), p["facts"])}
    return st.starter([c for c in p["cands"] if c["code"] not in skip], p["levels"])


def _list_cands(p: dict) -> Optional[list[dict]]:
    """The explore pool's companies that sit on today's Buy List labelled
    "Buy now" or "Buy in parts", each carrying its label as the price word
    (2026-11-29: What to buy next follows the Buy List). None when the list
    can't be read — the caller then keeps the Buy-signal pool."""
    try:
        from backend.services.buy_list_service import labels
        lab = labels()
    except Exception:  # noqa: BLE001
        logger.exception("recommend: buy list labels failed")
        return None
    if not lab:
        return None
    word = {"now": "low", "parts": "fair"}
    return [{**c, "list_word": word[lab[c["code"]]]} for c in p["cands"]
            if lab.get(c["code"]) in word]


def for_portfolio(user: dict, holdings: list[dict], watchlist: Optional[list[str]] = None) -> dict:
    """The portfolio's "What to buy next" for one portfolio's holdings: the
    Buy List's shares labelled Buy now or Buy in parts (2026-11-29), ranked by
    fit; the Buy-signal pool only when the list can't be read."""
    ep = explore_pool()
    cands = _list_cands(ep)
    if cands is None:
        p = pool()
        cands, buys = p["cands"], p["funnel"]["buys"]
    else:
        p, buys = ep, len(cands)
    if watchlist is None:
        watchlist = _load_watchlist(user)
    prof = _profile(p, holdings, watchlist)
    rows = rc.holding_rows(holdings, p["facts"])
    plan = rc.portfolio_plan(rows, cands, p["levels"], prof, p["facts"], buys)
    return {"as_of": p["as_of"], "funnel": p["funnel"], **plan}
