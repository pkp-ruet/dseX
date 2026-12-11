"""A company's loans: the larger of DSE's figure and its accounts (2026-12-11)."""
import sys
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from backend.services.scoring_service import effective_loan_mn, debt_load  # noqa: E402


def _ext(year, debt_taka):
    return {"year": year, "total_debt": debt_taka}


def test_dse_zero_but_accounts_show_borrowings():
    # BATASHOE-like: DSE's page says ৳0, its 2024 accounts ৳1,728m.
    assert effective_loan_mn(0, [_ext(2023, 1.5e9), _ext(2024, 1.728e9)], 2026) == (1728.0, "accounts")


def test_dse_figure_kept_when_larger():
    assert effective_loan_mn(24_800, [_ext(2025, 7.1e9)], 2026) == (24_800.0, "dse")


def test_old_accounts_never_count():
    # Accounts from 2022 against a 2026 reference year are too old.
    assert effective_loan_mn(0, [_ext(2022, 9.4e7)], 2026) == (0.0, "dse")
    assert effective_loan_mn(None, [_ext(2023, 9.4e7)], 2026) == (None, None)


def test_unknown_dse_figure_takes_fresh_accounts():
    assert effective_loan_mn(None, [_ext(2025, 5e8)], 2026) == (500.0, "accounts")


def test_lenders_and_insurers_keep_dse_figure():
    assert effective_loan_mn(0, [_ext(2025, 9e10)], 2026, applies=False) == (0.0, "dse")


def test_accounts_loans_feed_the_debt_level():
    loan, _ = effective_loan_mn(0, [_ext(2025, 2e9)], 2026)
    assert debt_load(loan, reserve_mn=1_000, mcap_mn=50_000)["debt_level"] == "over_reserve"
