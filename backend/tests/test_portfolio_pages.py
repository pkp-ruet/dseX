"""The portfolio's own pages (2026-12-28): the dividend year, your month and
the record of the five checks. Pure rules, no DB."""
from datetime import date

from backend.services import portfolio_check_log as cl
from backend.services import portfolio_month as pm
from backend.services import portfolio_year as py

TODAY = date(2026, 12, 28)


def decl(rec, pct, pe, kind="Final"):
    return {"record_date": rec, "cash_pct": pct, "period_end": pe, "dividend_type": kind}


def hold(code="GP", qty=100, price=300.0, added="2025-01-01"):
    return {"trading_code": code, "qty": qty, "buy_price": price, "added_at": added}


# --- the dividend year ------------------------------------------------------ #


def year(decls, qty=100, risk=(), holdings=None):
    return py.dividend_year(holdings or [hold(qty=qty)], {"GP": decls}, {"GP": 10.0}, {"GP": "Grameenphone"},
                            set(risk), TODAY)


def items(y):
    return [(m["month"], i["amount"], i["announced"]) for m in y["months"] for i in m["items"]]


def test_twelve_months_from_this_one():
    y = year([])
    assert [y["months"][0]["month"], y["months"][-1]["month"], len(y["months"])] == ["2026-12", "2027-11", 12]
    assert y["total"] == 0 and y["silent"] == ["GP"]


def test_last_years_dividends_come_one_year_on():
    y = year([decl("2026-02-20", 170, "2025-12-31"), decl("2026-08-10", 110, "2026-06-30", "Interim")])
    assert items(y) == [("2027-02", 1700.0, False), ("2027-08", 1100.0, False)]
    assert y["total"] == 2800.0 and y["paying"] == 1


def test_an_announced_dividend_replaces_last_years():
    old = decl("2026-02-20", 170, "2025-12-31")
    assert items(year([old, decl("2027-02-25", 100, "2026-12-31")])) == [("2027-02", 1000.0, True)]
    # Declared with no cash: nothing is expected.
    assert items(year([old, decl("2027-02-25", 0, "2026-12-31")])) == []
    # Declared, but its record date isn't posted yet.
    assert items(year([old, decl(None, 100, "2026-12-31")])) == [("2027-02", 1000.0, True)]


def test_this_years_already_paid_is_not_counted_again():
    # FY2025's record date was a year and a week ago; FY2026's already passed.
    y = year([decl("2025-12-20", 50, "2025-06-30"), decl("2026-12-10", 60, "2026-06-30")])
    assert items(y) == [("2026-12", 0, False)] or items(y) == []
    # One that slipped is still expected, this month; an old one isn't.
    assert items(year([decl("2025-12-01", 50, "2025-06-30")])) == [("2026-12", 500.0, False)]
    assert items(year([decl("2025-09-01", 50, "2025-06-30")])) == []


def test_two_rows_on_one_record_date_pay_once():
    y = year([decl("2026-05-20", 20, "2025-12-31"), decl("2026-05-20", 20, "2025-12-31")])
    assert y["total"] == 200.0


def test_may_be_cut_only_while_undeclared():
    assert year([decl("2026-05-20", 20, "2025-12-31")], risk=["GP"])["cut"] == ["GP"]
    assert year([decl("2027-01-20", 20, "2026-09-30")], risk=["GP"])["cut"] == []


def test_leap_day_and_odd_rows():
    assert py.one_year_on(date(2028, 2, 29)) == date(2029, 2, 28)
    assert py.share_dividends([None, {}, {"record_date": "x", "cash_pct": "y"}], 10, TODAY) == []


# --- your month ------------------------------------------------------------- #

NOV = "2026-11"


def closes(start=100.0, end=110.0):
    return [("2026-10-29", start), ("2026-11-02", start), ("2026-11-16", (start + end) / 2), ("2026-11-30", end)]


def month(holdings, log, px, **kw):
    return pm.build_month(NOV, holdings, log, px, {}, **kw)


def test_a_quiet_month_is_the_price_move():
    m = month([hold(price=80.0)], [], {"GP": closes()})
    assert m["change"] == 1000.0 and m["value"] == 11000.0 and m["events"] == []
    assert m["as_of"] == "2026-11-30"


def test_buys_and_sales_inside_the_month():
    log = [
        {"id": "1", "kind": "buy", "code": "GP", "date": "2026-11-16", "qty": 50, "price": 105.0},
        {"id": "2", "kind": "sell", "code": "GP", "date": "2026-11-30", "qty": 20, "price": 110.0, "avg_cost": 90},
    ]
    m = month([hold(qty=130)], log, {"GP": closes()})
    # 100 held all month (+1000), 50 bought at 105 (+250).
    assert m["change"] == 1250.0
    assert [e["kind"] for e in m["events"]] == ["buy", "sell"]


def test_trades_after_the_month_are_walked_back():
    log = [{"id": "1", "kind": "buy", "code": "GP", "date": "2026-12-05", "qty": 50, "price": 111.0}]
    m = month([hold(qty=150)], log, {"GP": closes()})
    assert m["change"] == 1000.0 and m["value"] == 11000.0 and m["events"] == []


def test_a_share_sold_out_since_is_still_there():
    log = [{"id": "1", "kind": "sell", "code": "GP", "date": "2026-12-05", "qty": 100, "price": 111.0}]
    m = month([], log, {"GP": closes()})
    assert m["change"] == 1000.0


def test_an_old_purchase_entered_now_brings_no_old_profit():
    log = [{"id": "1", "kind": "buy", "code": "GP", "date": "2026-11-16", "qty": 100, "price": 40.0}]
    m = month([hold(added="2026-11-16", price=40.0)], log, {"GP": closes()})
    assert m["change"] == 500.0  # from the close that day, not from 40
    # The same without a log row (accounts from before the log).
    assert month([hold(added="2026-11-16", price=40.0)], [], {"GP": closes()})["change"] == 500.0
    # Entered after the month: not in it.
    assert month([hold(added="2026-12-16")], [], {"GP": closes()})["shares"] == []


def test_bonus_shares_net_out():
    # 10% bonus: 100 becomes 110, the price falls from 110 to 100.
    log = [{"id": "b", "kind": "bonus", "code": "GP", "date": "2026-11-20", "record_date": "2026-11-17",
            "pct": 10, "shares_added": 10, "status": "applied"}]
    m = month([hold(qty=110)], log, {"GP": closes(110.0, 100.0)})
    assert m["change"] == 0.0 and m["events"][0]["qty"] == 10


def test_dividends_are_their_own_line():
    log = [{"id": "d", "kind": "dividend", "code": "GP", "date": "2026-12-01", "record_date": "2026-11-20",
            "cash_ps": 9, "qty": 100, "amount": 900.0, "status": "applied"},
           {"id": "x", "kind": "dividend", "code": "GP", "date": "2026-12-01", "record_date": "2026-11-21",
            "cash_ps": 9, "status": "dismissed"}]
    m = month([hold()], log, {"GP": closes()}, snapshot={"value": 12345.0}, check={"fine": 4, "total": 5})
    assert m["dividends"] == 900.0 and m["change"] == 1000.0 and len(m["events"]) == 1
    assert m["value"] == 12345.0 and m["check"] == {"fine": 4, "total": 5}


def test_no_price_is_said_not_guessed():
    m = month([hold()], [], {})
    assert m["unpriced"] == ["GP"] and m["change"] is None and m["value"] is None


def test_the_months_to_choose_from():
    assert pm.finished_months([hold(added="2026-10-15")], [], TODAY) == ["2026-11", "2026-10"]
    assert pm.finished_months([hold(added="2026-12-15")], [], TODAY) == []
    assert pm.finished_months([], [], TODAY) == []
    assert len(pm.finished_months([hold(added="2019-01-01")], [], TODAY)) == pm.MAX_MONTHS
    assert pm.month_bounds("2028-02") == ("2028-02-01", "2028-02-29")
    assert pm.month_bounds("2026-12") == ("2026-12-01", "2026-12-31")


# --- the record of the checks ----------------------------------------------- #


def test_only_a_real_check_is_kept():
    good = cl.clean(4, {"gp": ["good", "fair", "safe"], "BAD": ["x", "fair", "safe"], "A.B": ["good", "fair", "safe"]})
    assert good == {"fine": 4, "total": 5, "shares": {"GP": ["good", "fair", "safe"]}}
    assert cl.clean(6, {"GP": ["good", "fair", "safe"]}) is None
    assert cl.clean(True, {"GP": ["good", "fair", "safe"]}) is None
    assert cl.clean(3, {}) is None and cl.clean(3, "x") is None


def test_the_nearest_to_a_week_ago_wins():
    rows = [{"date": d, "fine": n, "shares": {}} for d, n in
            (("2026-12-27", 1), ("2026-12-22", 2), ("2026-12-10", 3), ("2026-10-01", 4))]
    assert cl.pick_earlier(rows, TODAY)["fine"] == 2
    assert cl.pick_earlier(rows[:1], TODAY) is None
    assert cl.pick_earlier([{"date": None}], TODAY) is None
