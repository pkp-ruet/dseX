"""The free week: all of Premium for 7 days, once, by a tap (free_week.py)."""
from datetime import datetime, timedelta, timezone

from backend.services import entitlements, free_week, payments, survey, taste
from backend.services import usage_analytics as ua

NOW = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)


def test_who_may_start_it():
    assert free_week.eligible({"user_id": "a"}, premium=False)
    assert free_week.eligible({"taste_started_at": NOW}, premium=False)  # the taste was half of Premium
    assert not free_week.eligible(None, premium=False)
    assert not free_week.eligible({}, premium=True)
    assert not free_week.eligible({}, premium=False, admin=True)


def test_the_reset_forgives_the_past_but_not_current_payers():
    before, after = free_week.RESET_AT - timedelta(days=1), free_week.RESET_AT + timedelta(days=1)
    may = lambda **u: free_week.eligible(u, premium=False)  # noqa: E731
    # Before the reset: a free week, the old free month and an ended plan are forgiven.
    assert may(free_week_started_at=before - timedelta(days=7), premium_until=before, premium_source="free_week")
    assert may(trial_started_at=before, premium_until=before, premium_source="trial")
    assert may(premium_until=before, premium_source="paid")
    # A plan running at the reset or bought since: never, also once it has ended.
    assert not may(premium_until=after, premium_source="paid")
    # A free week since the reset: once.
    assert not may(free_week_started_at=after, premium_until=after, premium_source="free_week")
    # A gift that ended is not a paid plan.
    assert may(premium_until=after, premium_source="admin")


def test_offered_now():
    # On again since 2026-12-23: a reader who qualifies may start, others may not.
    assert free_week.OFFERED
    assert free_week.available({"user_id": "a"}, premium=False)
    assert free_week.state({}, NOW)["available"]
    assert not free_week.available({"free_week_started_at": free_week.RESET_AT}, premium=False)


def test_the_switch_stops_new_starts(monkeypatch):
    monkeypatch.setattr(free_week, "OFFERED", False)
    assert not free_week.available({"user_id": "a"}, premium=False)
    assert not free_week.state({}, NOW)["available"]


def test_it_is_ordinary_premium_for_seven_days():
    start = datetime.now(timezone.utc) - timedelta(hours=1)
    u = {"user_id": "a", **free_week.start_fields(start, "stock-promo", "dev-12345678")}
    assert u["premium_source"] == free_week.SOURCE
    assert u["free_week_src"] == "stock-promo" and u["free_week_device"] == "dev-12345678"
    assert entitlements.is_premium(u)
    assert all(v is None for v in entitlements.limits_for(u).values())
    assert free_week.on_free_week(u)
    again = free_week.start_fields(free_week.RESET_AT + timedelta(days=1))
    assert not free_week.eligible(again, premium=False)  # once
    ended = {**u, "premium_until": start - timedelta(days=1)}
    assert not entitlements.is_premium(ended)
    assert not free_week.on_free_week(ended)


def test_state_counts_the_days():
    u = free_week.start_fields(NOW, "x")
    s = free_week.state(u, NOW + timedelta(hours=1), premium=True)
    assert s["active"] and s["days_left"] == 7 and not s["available"]
    assert free_week.state(u, NOW + timedelta(days=6, hours=2), premium=True)["days_left"] == 1
    gone = free_week.state(u, NOW + timedelta(days=8))
    assert not gone["active"] and gone["days_left"] == 0
    fresh = free_week.state({}, NOW)
    assert fresh["available"] == free_week.OFFERED and fresh["started"] is None and fresh["days"] == 7
    # A plan bought during it: Premium, but no longer the free week.
    bought = {**u, "premium_source": "paid", "premium_until": NOW + timedelta(days=100)}
    assert not free_week.state(bought, NOW + timedelta(days=1), premium=True)["active"]


def test_device_ids_are_cleaned():
    assert free_week.clean_device("abc-1234-xyz") == "abc-1234-xyz"
    assert free_week.clean_device("short") == ""
    assert free_week.clean_device("bad id with spaces") == ""
    assert free_week.clean_device(None) == ""


def test_recap_on_day_six_and_the_ended_note_once():
    u = free_week.start_fields(NOW, "x")
    assert not free_week.recap_due(u, NOW + timedelta(days=4))
    assert free_week.recap_due(u, NOW + timedelta(days=5, hours=1))
    assert not free_week.recap_due({**u, "free_week_recap_at": NOW}, NOW + timedelta(days=5, hours=1))
    assert not free_week.recap_due({**u, "premium_source": "paid"}, NOW + timedelta(days=5, hours=1))
    assert not free_week.ended_due(u, NOW + timedelta(days=6))
    assert free_week.ended_due(u, NOW + timedelta(days=7, hours=2))
    assert not free_week.ended_due(u, NOW + timedelta(days=11))
    assert not free_week.ended_due({**u, "free_week_ended_at": NOW}, NOW + timedelta(days=7, hours=2))
    assert not free_week.ended_due({**u, "premium_source": "paid"}, NOW + timedelta(days=7, hours=2))
    p = free_week.recap_payload("2 results reports", 2, 4, "en")
    assert "ends tomorrow" in p["body"] and "4 shares" in p["body"] and p["url"].startswith("/premium")
    assert free_week.recap_payload("", 0, 0, "bn")["body"]
    assert free_week.ended_payload("en")["url"].startswith("/premium")
    for payload in (p, free_week.ended_payload("bn")):
        assert "৳" not in payload["body"]  # no price in these notes


def test_a_plan_bought_during_it_starts_after_it():
    end = NOW + timedelta(days=4)
    assert payments.extend_until(end, 90, NOW) == end + timedelta(days=90)


def test_no_new_tastes():
    assert taste.NEW_TASTES is False


def test_survey_asks_a_free_week_reader_as_free():
    u = free_week.start_fields(NOW, "x")
    assert survey.segment(u, NOW + timedelta(days=1)) == "free"
    assert survey.segment({**u, "premium_source": "paid"}, NOW + timedelta(days=1)) == "ending"


def test_admin_summary():
    rows = [
        {**free_week.start_fields(NOW - timedelta(days=2), "stock-promo")},
        {**free_week.start_fields(NOW - timedelta(days=20), "home-promo"), "premium_source": "paid",
         "premium_until": NOW + timedelta(days=80)},
        {**free_week.start_fields(NOW - timedelta(days=12), "stock-promo")},
    ]
    s = ua.free_week_summary(rows, NOW)
    assert (s["started"], s["on_now"], s["started_7d"], s["ended"], s["bought"]) == (3, 1, 1, 1, 1)
    assert s["bought_pct"] == 50
    assert s["sources"][0] == {"src": "stock-promo", "n": 2}
    assert ua.plan_of(NOW + timedelta(days=2), "free_week", NOW) == "free_week"
