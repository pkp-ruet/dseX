"""The Numbers tab's chart series (backend/services/number_series.py), on
Square Pharma's real posts (Jul-Jun fiscal year)."""
from datetime import date

from backend.services.number_series import fiscal_year, fy_label, owner_series, quarter_series

INTERIMS = [  # newest first, as notices.company_notices gives them
    {"quarter": 1, "period_start": date(2026, 7, 1), "months": 3, "eps_cum": 8.77, "eps_cum_prev": 8.35, "eps_q": 8.77, "eps_q_prev": 8.35},
    {"quarter": 3, "period_start": date(2025, 7, 1), "months": 9, "eps_cum": 23.29, "eps_cum_prev": 21.15, "eps_q": 6.73, "eps_q_prev": 6.83},
    {"quarter": 2, "period_start": date(2025, 7, 1), "months": 6, "eps_cum": 16.56, "eps_cum_prev": 14.32, "eps_q": 8.2, "eps_q_prev": 7.45},
]
ANNUAL = [{"fy": 2026, "eps": 31.24, "eps_prev": 27.04}]


def test_fiscal_year():
    assert fiscal_year(date(2025, 7, 1)) == 2026
    assert fiscal_year(date(2026, 1, 1)) == 2026
    assert fiscal_year("2025-10-01") == 2026


def test_quarters_from_this_year_last_year_and_the_yearly_notice():
    q = {(r["fy"], r["q"]): r["eps"] for r in quarter_series(INTERIMS, ANNUAL)}
    assert q[(2026, 1)] == 8.35          # from the next year's post
    assert q[(2027, 1)] == 8.77
    assert q[(2026, 2)] == 8.2
    assert q[(2025, 2)] == 7.45
    assert q[(2026, 3)] == 6.73
    assert q[(2026, 4)] == round(31.24 - 23.29, 2)   # the year less nine months
    assert q[(2025, 4)] == round(27.04 - 21.15, 2)


def test_quarters_keep_three_fiscal_years_oldest_first():
    rows = quarter_series(INTERIMS, ANNUAL)
    fys = [r["fy"] for r in rows]
    assert fys == sorted(fys)
    assert set(fys) == {2025, 2026, 2027}


def test_no_posts_no_quarters():
    assert quarter_series([], []) == []


def test_owner_series_oldest_first_and_skips_empty_reports():
    rows = owner_series([
        {"as_of_date": "2026-10-31", "sponsor_director_pct": 44.15, "institute_pct": 13.92, "foreign_pct": 13.89, "public_pct": 28.04},
        {"as_of_date": "2026-09-30", "sponsor_director_pct": 0, "public_pct": 0},
        {"as_of_date": date(2026, 8, 31), "sponsor_director_pct": 44.0, "institute_pct": 14.5, "foreign_pct": 13.9, "public_pct": 27.6},
    ])
    assert [r["date"] for r in rows] == ["2026-08-31", "2026-10-31"]
    assert rows[-1]["sponsor"] == 44.15 and rows[-1]["govt"] == 0


def test_fiscal_year_labels():
    assert fy_label(2026, 7) == "2025-26"
    assert fy_label(2026, 1) == "2026"
    rows = quarter_series(INTERIMS, ANNUAL)
    assert {r["label"] for r in rows} == {"2024-25", "2025-26", "2026-27"}

