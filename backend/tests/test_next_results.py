"""The cover's next results date (stock_report._next_results)."""
from datetime import date


def test_period_end():
    from backend.services.stock_report import _period_end
    assert _period_end(date(2027, 6, 30), 2) == date(2026, 12, 31)
    assert _period_end(date(2027, 6, 30), 4) == date(2027, 6, 30)
    assert _period_end(date(2026, 12, 31), 1) == date(2026, 3, 31)


def test_a_late_catch_up_year_does_not_set_next_years_date():
    """BXPHARMA posted Q1-Q3 FY2026 together on 24 Jun 2026: its Q2 FY2027
    (Oct-Dec) results are due by mid-February, not 'around 24 Jun'."""
    from backend.services.stock_report import _next_results
    table = {"fy_end": date(2027, 6, 30), "done": 1}
    notices = {"board_meetings": [], "interims": [
        {"quarter": 2, "post_date": date(2026, 6, 24)},
    ]}
    got = _next_results(table, notices, date(2026, 12, 7))
    assert got["q"] == 2 and got["approx"]
    assert got["date"] == date(2027, 2, 14)


def test_an_on_time_company_keeps_last_years_day():
    from backend.services.stock_report import _next_results
    table = {"fy_end": date(2027, 6, 30), "done": 1}
    notices = {"board_meetings": [], "interims": [{"quarter": 2, "post_date": date(2026, 1, 29)}]}
    got = _next_results(table, notices, date(2026, 12, 7))
    assert got["date"] == date(2027, 1, 29)
