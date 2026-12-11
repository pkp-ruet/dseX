"""A Buy's price word (backend/services/signal_today.py)."""
from backend.services import signal_today as st


def _sig(signal="none", reason="", tier="good", strength="normal"):
    return {"signal": signal, "reason_key": reason, "tier": tier, "strength": strength}


SIGNALS = {
    "AAA": _sig("buy", "quality_cheap", "excellent", "strong"),
    "BBB": _sig("buy", "quality_cheap", "good"),
    "CCC": _sig("buy", "excellent_fair_price", "excellent"),
    "DDD": _sig("none", "good_wait_price", "good"),
    "EEE": _sig("none", "quality_expensive", "excellent"),
    "FFF": _sig("none", "red_flag", "good"),
    "GGG": _sig("none", "average_fundamentals", "average"),
    "HHH": _sig("sell", "weak_fundamentals", "weak"),
    "III": _sig("none", "not_rated", "unknown"),
}


def test_price_word_replaces_strong_buy():
    assert st.price_word(SIGNALS["AAA"]) == "very_low"
    assert st.price_word(SIGNALS["BBB"]) == "low"
    assert st.price_word(SIGNALS["CCC"]) == "fair"
    assert st.price_word(SIGNALS["DDD"]) is None
