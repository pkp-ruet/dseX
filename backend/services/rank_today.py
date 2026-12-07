"""The company ranking's rank arrows (2026-10-31; since the simple ranking of
2026-11-01 the page reads only these, and the warnings, group moves and
first-day ranks were deleted 2026-11-05, audit EL11). Pure: plain dicts in,
plain dicts out (tests/test_rank_today.py). The score rows themselves come
from `/api/scores`.
"""
from __future__ import annotations

from bisect import bisect_left
from typing import Optional



def rank_moves(table: dict, start: Optional[str], end: Optional[str]) -> Optional[dict]:
    """{from, to, places: {code: places}, new: [codes]} between two days of the
    rank table (`rank_history_service.rank_table`). + = climbed. A company
    ranked on ``end`` but not on ``start`` is new; one that kept its place is
    left out of ``places``. None when either day isn't in the table."""
    dates = table.get("dates") or []
    if not start or not end or start == end or start not in dates or end not in dates:
        return None
    i0, i1 = dates.index(start), dates.index(end)
    places: dict[str, int] = {}
    new: list[str] = []
    for code, (idx, rk) in (table.get("by_code") or {}).items():
        now = _rank_on(idx, rk, i1)
        if now is None:
            continue
        before = _rank_on(idx, rk, i0)
        if before is None:
            new.append(code)
        elif before != now:
            places[code] = before - now
    return {"from": start, "to": end, "places": places, "new": sorted(new)}


def _rank_on(idx, rk, day: int) -> Optional[int]:
    pos = bisect_left(idx, day)
    return int(rk[pos]) if pos < len(idx) and idx[pos] == day else None


# --- The Premium ranking page (2026-12-07) ---------------------------------

# The top of the list drawn as cards, and how far back "steady in its place" looks.
TOP_CARDS = 10
STEADY_DAYS = 60


def top_days(table: dict, start_idx: int = 0, n: int = TOP_CARDS, days: int = STEADY_DAYS) -> dict:
    """{code: {"days", "of"}} for the newest day's top ``n``: on how many of
    the last ``days`` trading days of the table (never before ``start_idx``,
    the last rule-change day, so a reshuffle of our rules isn't read as a
    company's record) it was in the top ``n``."""
    dates = table.get("dates") or []
    if not dates:
        return {}
    last = len(dates) - 1
    first = max(0, last - days + 1, min(start_idx, last))
    of = last - first + 1
    out: dict[str, dict] = {}
    for code, (idx, rk) in (table.get("by_code") or {}).items():
        now = _rank_on(idx, rk, last)
        if now is None or now > n:
            continue
        lo = bisect_left(idx, first)
        k = sum(1 for j in range(lo, len(idx)) if rk[j] <= n)
        out[code] = {"days": k, "of": of}
    return out


def group_moves(prev: dict[str, dict], cur: dict[str, dict]) -> dict:
    """{"up": [...], "down": [...]} — companies whose settled group changed
    between two snapshot days (rows {score, settled, pillars, market_cat,
    stale_data}). Each item: code, from, to (tier keys), reason {en, bn}.
    Up: best group first; down: worst group first; then by code."""
    from backend.services import rank_history as rh
    from backend.services import score_history as sh
    from backend.services.tiers import tier_key

    order = ("weak", "average", "good", "excellent")
    up: list[dict] = []
    down: list[dict] = []
    for code in rh.grade_changes(prev, cur):
        p, c = prev[code], cur[code]
        a = tier_key(sh._n(p.get("score")))
        b = sh.settle(a, sh._n(c.get("score")), bool(c.get("settled")))
        if a not in order or b not in order or a == b:
            continue
        r = rh._reason(p, c)
        item = {"code": code, "from": a, "to": b, "reason": {"en": r["en"], "bn": r["bn"]}}
        (up if order.index(b) > order.index(a) else down).append(item)
    up.sort(key=lambda m: (-order.index(m["to"]), m["code"]))
    down.sort(key=lambda m: (order.index(m["to"]), m["code"]))
    return {"up": up, "down": down}
