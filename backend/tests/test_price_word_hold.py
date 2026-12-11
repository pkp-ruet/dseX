"""The price word changes after two closes, and the profit answers say a sharp
fall or a likely one-off gain (2026-12-11)."""
from __future__ import annotations

from backend.services import plain_view as pv
from backend.services.stock_report import held_verdict
from backend.services.stock_report_service import settled_price_change


def _day(d, shown, raw=None):
    row = {"date": d, "price_word": {"en": shown, "bn": shown}}
    if raw:
        row["price_raw"] = {"en": raw, "bn": raw}
    return row


# ---------------------------------------------------------------- the hold

def test_first_close_on_the_other_side_holds_the_word():
    assert held_verdict("fair", [_day("2026-12-09", "Low")], "2026-12-10") == "cheap"


def test_second_close_on_the_other_side_changes_it():
    days = [_day("2026-12-08", "Low"), _day("2026-12-09", "Low", raw="Fair")]
    assert held_verdict("fair", days, "2026-12-10") == "fair"


def test_same_word_shows_at_once():
    assert held_verdict("cheap", [_day("2026-12-09", "Low")], "2026-12-10") == "cheap"


def test_a_loss_and_no_history_act_at_once():
    assert held_verdict("unjudged", [_day("2026-12-09", "Low")], "2026-12-10") == "unjudged"
    assert held_verdict("fair", [], "2026-12-10") == "fair"


def test_a_stale_last_snapshot_does_not_hold():
    assert held_verdict("fair", [_day("2026-11-20", "Low")], "2026-12-10") == "fair"


def test_todays_own_snapshot_is_not_read_as_yesterday():
    assert held_verdict("fair", [_day("2026-12-10", "Low")], "2026-12-10") == "fair"


def test_the_push_reads_each_closes_own_reading():
    # Newest first: two closes read Fair (the first was shown as Low), before that Low.
    rows = [_day("2026-12-10", "Fair", raw="Fair"), _day("2026-12-09", "Low", raw="Fair"), _day("2026-12-08", "Low")]
    ch = settled_price_change(rows)
    assert ch and ch["from"]["en"] == "Low" and ch["to"]["en"] == "Fair"


# ---------------------------------------------------------------- profit answers

def _profit_series(values, start=2021):
    return {"profit": {"series": [{"year": start + i, "value": v} for i, v in enumerate(values)]}}


def test_strong_profit_beside_a_sharp_fall_says_both():
    sections = {"this_year": {"_pct": -31.0, "word": {"en": "Down", "bn": "কমেছে"}}}
    q = pv._q_profit(sections, _profit_series([10, 12, 14, 15]), {"p1_biz": 8.5})
    assert q["tone"] == "good"
    assert "down 31%" in q["say"]["en"] and "31%" in q["say"]["bn"]


def test_a_small_fall_is_not_mentioned():
    sections = {"this_year": {"_pct": -12.0, "word": {"en": "Down", "bn": "কমেছে"}}}
    q = pv._q_profit(sections, _profit_series([10, 12, 14, 15]), {"p1_biz": 8.5})
    assert "latest results" not in q["say"]["en"]


def test_a_likely_one_off_jump_is_named():
    sections = {"this_year": {"_pct": 80.0, "_full_year": True, "_fy_year": 2025},
                "core": {"one_off": True, "year": 2025}}
    q = pv._q_growth(sections, _profit_series([10, 11, 10, 11, 20]))
    assert "may not repeat" in q["say"]["en"] and "2025" in q["say"]["bn"]


def test_an_old_one_off_is_not_said_beside_newer_results():
    sections = {"this_year": {"_pct": 5.0, "_full_year": True, "_fy_year": 2025},
                "core": {"one_off": True, "year": 2023}}
    q = pv._q_growth(sections, _profit_series([10, 11, 10, 11, 12]))
    assert "may not repeat" not in q["say"]["en"]
