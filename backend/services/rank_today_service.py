"""`GET /api/rankings/today` — the ranking page's rank arrows (2026-10-31,
trimmed to `moves` 2026-11-05). Rules live in `rank_today.py` (pure); this
module reads what they need. Cached 30 minutes."""
from __future__ import annotations

import logging

from backend.services import rank_today as rt
from backend.services.db_service import _ttl_cache

log = logging.getLogger(__name__)


def rankings_today() -> dict:
    """{moves, top, groups} — each company's rank change over the week's
    window (the home's ranking rows), and for the Premium ranking page
    (2026-12-07) how steady today's top 10 have been (`top`) and who moved to
    a better or lower group this week (`groups`). Each part None on failure."""
    out: dict = {"moves": None, "top": None, "groups": None}
    for key, fn in (("moves", week_rank_moves), ("top", top_steady), ("groups", week_group_moves)):
        try:
            out[key] = fn()
        except Exception:  # noqa: BLE001
            log.exception("rankings_today: %s failed", key)
    return out


def _method_days() -> set:
    try:
        from backend.services.score_history_service import method_days

        return set(method_days())
    except Exception:  # noqa: BLE001
        return set()


@_ttl_cache(1800, max_entries=2)
def top_steady() -> dict:
    """{code: {days, of}} — how many of the last 60 trading days (from the last
    rule-change day on) each of today's top 10 was in the top 10."""
    from backend.services.rank_history_service import rank_table

    table = rank_table()
    mdays = _method_days()
    marks = [i for i, d in enumerate(table["dates"]) if d in mdays]
    return rt.top_days(table, max(marks) if marks else 0)


@_ttl_cache(1800, max_entries=2)
def week_group_moves() -> dict | None:
    """{from, to, up, down} — settled group changes over the week's window,
    measured from after any rule-change day; None when the newest day is one."""
    from backend.services import rank_history as rh
    from backend.services.rank_history_service import _rows_on, rank_table

    table = rank_table()
    start, end, _method = rh.week_window(table["dates"], _method_days())
    if not start or not end:
        return None
    moves = rt.group_moves(_rows_on(start), _rows_on(end))
    return {"from": start, "to": end, **moves}


@_ttl_cache(1800, max_entries=2)
def week_rank_moves() -> dict | None:
    """Each company's rank change this week — the ranking page's arrows and the
    homepage's ranking card (home bundle)."""
    from backend.services import rank_history as rh
    from backend.services.rank_history_service import rank_table

    table = rank_table()
    try:
        from backend.services.score_history_service import method_days

        mdays = set(method_days())
    except Exception:  # noqa: BLE001
        mdays = set()
    start, end, _method = rh.week_window(table["dates"], mdays)
    return rt.rank_moves(table, start, end)
