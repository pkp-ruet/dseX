"""What changed in our analysis (services/analysis_changes.py) and the shares a
reader has read (services/read_shares.py), 2026-11-30."""
import re
from datetime import date, datetime, timezone

from backend.services import analysis_changes as ac
from backend.services import read_shares as rs
from backend.services import watch_rules as wr

TODAY = date(2026, 11, 30)
LOW = {"en": "Low", "bn": "কম"}
FAIR = {"en": "Fair", "bn": "ন্যায্য"}
HIGH = {"en": "High", "bn": "বেশি"}
BUY_WORDS = re.compile(r"\b(buy|sell|strong buy)\b", re.IGNORECASE)


def _snap(day, word=None, red=None, lines=None):
    d = {"date": day}
    if word:
        d["price_word"] = word
    if red is not None:
        d["red_keys"] = red
        d["red_lines"] = lines or {}
    return d


def test_a_price_change_counts_once_it_holds_two_days():
    snaps = [_snap("2026-11-20", FAIR), _snap("2026-11-23", LOW), _snap("2026-11-24", FAIR),
             _snap("2026-11-25", LOW), _snap("2026-11-26", LOW)]
    out = ac.price_changes(snaps)
    assert [(c["date"], c["tone"]) for c in out] == [("2026-11-25", "good")]
    assert "“Fair” to “Low”" in out[0]["text"]["en"]


def test_not_rated_is_never_a_side():
    snaps = [_snap("2026-11-20", {"en": "Not rated", "bn": "-"}), _snap("2026-11-21", HIGH), _snap("2026-11-22", HIGH)]
    assert ac.price_changes(snaps) == []


def test_a_new_serious_problem_and_one_that_went_away():
    line = {"audit": {"en": "The auditor did not fully approve its 2025 accounts", "bn": "নিরীক্ষক পুরোপুরি অনুমোদন দেননি"}}
    snaps = [_snap("2026-11-01", red=[]), _snap("2026-11-02", red=["audit"], lines=line),
             _snap("2026-11-03", red=["audit"], lines=line), _snap("2026-11-10", red=[]), _snap("2026-11-11", red=[])]
    out = ac.problem_changes(snaps)
    assert [(c["date"], c["kind"]) for c in out] == [("2026-11-02", "problem"), ("2026-11-10", "problem_gone")]
    assert out[0]["text"]["en"] == "A new serious problem: the auditor did not fully approve its 2025 accounts."


def test_a_problem_for_one_day_only_is_not_news():
    line = {"z": {"en": "Z category", "bn": "জেড"}}
    snaps = [_snap("2026-11-01", red=[]), _snap("2026-11-02", red=["z"], lines=line), _snap("2026-11-03", red=[])]
    assert ac.problem_changes(snaps) == []


def test_group_changes_skip_rule_change_days():
    hist = {"changes": [
        {"date": "2026-11-05", "from_tier": "good", "to_tier": "average", "method": True},
        {"date": "2026-10-01", "from_tier": "good", "to_tier": "excellent", "method": False},
    ]}
    out = ac.group_changes(hist)
    assert len(out) == 1 and out[0]["tone"] == "good"
    assert out[0]["text"]["en"] == "Its group moved up from “Mostly strong” to “Strong all round”."


def test_results_and_dividends_read_plainly():
    notices = {"interims": [{"post_date": date(2026, 11, 11), "period_end": date(2026, 9, 30), "months": 3,
                             "eps_cum": 8.77, "eps_cum_prev": 8.35}], "annual": []}
    led = [{"declaration_date": "2026-10-27T00:00:00", "cash_pct": 130.0, "stock_pct": 0.0, "dividend_type": "Final"}]
    out = ac.build([], None, notices, led, 10, TODAY)
    texts = [c["text"]["en"] for c in out]
    assert texts == ["Results for the 3 months to September posted: profit ৳8.77 a share, against ৳8.35 a year earlier.",
                     "Declared a final cash dividend of ৳13.00 a share."]
    for c in out:
        assert not BUY_WORDS.search(c["text"]["en"])
        assert c["text"]["bn"] and not re.search(r"[০-৯]", c["text"]["bn"])
        assert len(re.findall(r"\d+(?:[.,]\d+)?", c["text"]["en"])) <= 3


def test_result_levels_follow_the_results_page():
    assert ac.result_level(1.2, 1.0) == "better"
    assert ac.result_level(1.0, 1.0) == "same"
    assert ac.result_level(0.85, 1.0) == "little_weaker"
    assert ac.result_level(0.7, 1.0) == "weaker"
    assert ac.result_level(-0.1, 0.5) == "weaker"


def test_build_keeps_the_window_newest_first_and_since_filters():
    notices = {"interims": [
        {"post_date": date(2026, 5, 1), "period_end": date(2026, 3, 31), "months": 9, "eps_cum": 1, "eps_cum_prev": 1},
        {"post_date": date(2026, 11, 1), "period_end": date(2026, 9, 30), "months": 3, "eps_cum": 2, "eps_cum_prev": 1},
    ], "annual": []}
    snaps = [_snap("2026-11-20", FAIR), _snap("2026-11-24", HIGH), _snap("2026-11-25", HIGH)]
    out = ac.build(snaps, None, notices, [], 10, TODAY)
    assert [c["date"] for c in out] == ["2026-11-24", "2026-11-01"]   # May is outside 120 days
    assert [c["date"] for c in ac.since(out, "2026-11-12")] == ["2026-11-24"]
    assert ac.since(out, None) == []


def test_reads_count_dhaka_days_and_the_last_look_before_today():
    now = datetime(2026, 11, 30, 8, 0, tzinfo=timezone.utc)   # 2 PM in Dhaka
    events = [
        {"path": "/stock/GP", "ts": datetime(2026, 11, 20, 19, 0)},   # 21 Nov in Dhaka
        {"path": "/stock/gp#ch-analysis", "ts": datetime(2026, 11, 30, 4, 0)},
        {"path": "/stock/ACI", "ts": datetime(2026, 11, 30, 5, 0)},
        {"path": "/portfolio", "ts": datetime(2026, 11, 30, 5, 0)},
    ]
    seen = rs.reads(events, now)
    assert seen["GP"] == {"days": 2, "last": "2026-11-30", "before": "2026-11-21"}
    assert seen["ACI"]["before"] is None
    assert rs.pick(seen, {"GP", "ACI"}, now) == ["GP", "ACI"]
    assert rs.note_codes(seen) == {"GP"}


def test_the_price_view_rule_is_premium_and_fires_on_a_settled_change():
    assert "price_view" in wr.PREMIUM_KINDS
    facts = {"price_views": {"GP": {"day": "2026-11-27", "from": FAIR, "to": LOW, "line": {"en": "x", "bn": "x"}}}}
    e = wr.fire("GP", {"kind": "price_view"}, facts, "2026-11-30", TODAY, [])
    assert e and e["rule"] == "price_view" and "now Low" in e["title_en"]
    assert wr.fire("ACI", {"kind": "price_view"}, facts, "2026-11-30", TODAY, []) is None
