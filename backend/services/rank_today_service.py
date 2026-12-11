"""Each company's rank change this week, for the home's "3 moved up" number.
Rules live in `rank_today.py` (pure); this module reads what they need."""
from __future__ import annotations

from backend.services import rank_today as rt
from backend.services.db_service import _ttl_cache


@_ttl_cache(1800, max_entries=2)
def week_rank_moves() -> dict | None:
    """Each company's rank change this week (the home's ranking number)."""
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
