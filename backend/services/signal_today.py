"""A Buy's price word (very low / low / fair), read by the recommendation
engine. What is left of the old buy signals page (removed 2026-11-08)."""
from __future__ import annotations

from typing import Optional

PRICE_WORDS = {
    "very_low": ("Very low price", "খুব কম দাম"),
    "low": ("Low price", "কম দাম"),
    "fair": ("Fair price", "ন্যায্য দাম"),
}


def price_word(sig: Optional[dict]) -> Optional[str]:
    """very_low | low | fair for a Buy, else None (mirrors frontend
    `priceWordKey`). "Very low" = the signal's old "strong" conviction."""
    if not sig or sig.get("signal") != "buy":
        return None
    if sig.get("strength") == "strong":
        return "very_low"
    if sig.get("reason_key") in ("excellent_fair_price", "fair_price_buy"):
        return "fair"
    return "low"
