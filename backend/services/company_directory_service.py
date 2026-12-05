"""Reads for the free company list (rules in ``company_directory``)."""
from __future__ import annotations

import logging

from backend.services.db_service import _ttl_cache, load_companies, load_latest_prices
from backend.services import company_directory as cd

logger = logging.getLogger(__name__)


def _dividend_years() -> dict:
    try:
        from backend.services.research_reports_service import _dividend_years as years
        return years()
    except Exception:  # noqa: BLE001 — no record never adds a warning
        logger.exception("company directory: dividend years failed")
        return {}


@_ttl_cache(900, max_entries=2, prices=True)
def directory() -> dict:
    from backend.services.scoring_service import build_scores_df

    df = build_scores_df()
    rows = [] if df.empty else df.to_dict("records")
    companies = {c["trading_code"]: c for c in load_companies()}
    prices = load_latest_prices()
    days = [str(p.get("date"))[:10] for p in prices.values() if p.get("date")]
    return cd.build(rows, companies, prices, _dividend_years(), max(days) if days else None)
