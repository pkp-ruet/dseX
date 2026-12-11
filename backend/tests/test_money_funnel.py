"""The money funnel on the admin page (backend/services/money_funnel.py)."""
from datetime import datetime, timedelta, timezone

from backend.services import money_funnel as mf

NOW = datetime(2026, 12, 11, 12, tzinfo=timezone.utc)
START = NOW - timedelta(days=30)


def t(days_ago: float) -> datetime:
    return NOW - timedelta(days=days_ago)


def _build(**kw):
    base = dict(active=[], excluded=[], events=[], plan_views={}, payments=[], before_plans={},
                free_week_starts={}, start=START, now=NOW, recording=True)
    base.update(kw)
    return mf.build(**base)


def _steps(out):
    return {s["key"]: s["n"] for s in out["steps"]}


def test_steps_count_distinct_readers_and_leave_out_payers_and_admins():
    out = _build(
        active=["a", "b", "c", "d", "paying", "admin"],
        excluded=["paying", "admin"],
        events=[{"u": "a", "step": "saw", "area": "stock", "ts": t(5)},
                {"u": "a", "step": "saw", "area": "portfolio", "ts": t(4)},
                {"u": "b", "step": "saw", "area": "stock", "ts": t(5)},
                {"u": "a", "step": "tapped", "area": "stock", "ts": t(5)},
                {"u": "paying", "step": "saw", "area": "stock", "ts": t(5)},
                {"u": "a", "step": "pay_open", "area": "", "ts": t(4)}],
        plan_views={"a": t(5), "c": t(3), "paying": t(2)},
        payments=[{"u": "a", "created_at": t(4), "status": "accepted", "src": "stock-promo"}],
    )
    assert _steps(out) == {"active": 4, "saw": 2, "tapped": 1, "plans": 2, "pay_open": 1, "sent": 1, "paid": 1}
    saw = next(s for s in out["steps"] if s["key"] == "saw")
    assert saw["of_first"] == 50.0 and saw["of_prev"] == 50.0


def test_lock_steps_are_blank_before_recording_began():
    out = _build(active=["a"], plan_views={"a": t(1)}, recording=False)
    by = {s["key"]: s for s in out["steps"]}
    assert by["saw"]["n"] is None and by["tapped"]["n"] is None and by["pay_open"]["n"] is None
    assert by["plans"]["n"] == 1 and by["plans"]["of_prev"] == 100.0   # against active, skipping blanks


def test_area_rows_count_payers_only_after_their_tap_there():
    out = _build(
        active=["a", "b", "c"],
        events=[{"u": "a", "step": "saw", "area": "stock-promo", "ts": t(9)},
                {"u": "a", "step": "tapped", "area": "stock", "ts": t(9)},
                {"u": "b", "step": "tapped", "area": "stock", "ts": t(2)},
                {"u": "c", "step": "tapped", "area": "home", "ts": t(2)}],
        payments=[{"u": "a", "created_at": t(8), "status": "pending", "src": ""},
                  {"u": "b", "created_at": t(5), "status": "accepted", "src": ""},   # before b's tap
                  {"u": "c", "created_at": t(1), "status": "revoked", "src": ""}],
    )
    rows = {r["key"]: r for r in out["areas"]}
    assert rows["stock"]["saw"] == 1 and rows["stock"]["tapped"] == 2 and rows["stock"]["paid"] == 1
    assert rows["home"]["paid"] == 0     # revoked
    assert _steps(out)["sent"] == 3 and _steps(out)["paid"] == 2


def test_payer_sources_take_src_then_free_week_then_the_page_before():
    out = _build(
        active=["a", "b", "c", "d"],
        payments=[{"u": "a", "created_at": t(3), "status": "accepted", "src": "buy-list"},
                  {"u": "b", "created_at": t(3), "status": "accepted", "src": ""},
                  {"u": "c", "created_at": t(3), "status": "accepted", "src": ""},
                  {"u": "d", "created_at": t(3), "status": "accepted", "src": ""}],
        free_week_starts={"b": t(10)},
        before_plans={"c": "lists", "d": ""},
    )
    src = {r["key"]: r["n"] for r in out["payers"]}
    assert src == {"buylist": 1, "free-week": 1, "research": 1, "direct": 1}
    assert out["payers_total"] == 4


def test_admins_hand_made_payments_are_not_in_the_funnel():
    out = _build(active=["a"], payments=[{"u": "a", "created_at": t(2), "status": "accepted", "manual": True}])
    assert _steps(out)["sent"] == 0 and out["payers"] == []


def test_source_keys_read_button_names():
    assert mf.source_key("stock-promo") == "stock"
    assert mf.source_key("home-promo") == "home"
    assert mf.source_key("home-renew") == "renew"
    assert mf.source_key("limit-watchlist") == "limit"
    assert mf.source_key("Dividend-Calendar") == "dividend-calendar"
    assert mf.source_key("") == ""
    assert mf.source_label("weird-new-thing") == "Weird new thing"


def test_window_starts_at_the_first_recorded_event_when_newer():
    first = t(3)
    assert mf.window_start(NOW, first) == first
    assert mf.window_start(NOW, t(40)) == START
    assert mf.window_start(NOW, None) == START


def test_every_kept_event_has_a_step():
    assert set(mf.EVENT_STEPS) >= {"premium_lock_view", "premium_lock_tap", "premium_sheet_open", "premium_pay_open"}
