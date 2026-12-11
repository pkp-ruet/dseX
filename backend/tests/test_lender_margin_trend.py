"""Lenders' margin trend reads profit per ৳100 of assets (2026-12-11)."""
import sys
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]))

from backend.services.scoring_service import _margin_pairs, _margin_trend_score  # noqa: E402


def _rows(profit, nii, assets, start=2021):
    return [
        {"year": start + i, "net_profit": p, "net_interest_income": n, "total_assets": a}
        for i, (p, n, a) in enumerate(zip(profit, nii, assets))
    ]


def test_bank_whose_interest_income_collapsed_is_not_read_as_rising():
    # MIDLANDBNK-like: net interest income falls to almost nothing as the bank
    # moves into bonds, profit on assets slides from 1.6% to 1.1%.
    rows = _rows(
        profit=[1_630, 1_360, 1_530, 1_090],
        nii=[4_000, 2_500, 600, 150],
        assets=[100_000, 100_000, 100_000, 100_000],
    )
    assert _margin_trend_score(_margin_pairs(rows, True), True) == 2.0


def test_bank_with_steady_profit_on_assets_reads_flat():
    rows = _rows(profit=[1_400, 1_450, 1_400, 1_420], nii=[5_000, 3_000, 800, 500],
                 assets=[100_000] * 4)
    assert _margin_trend_score(_margin_pairs(rows, True), True) == 5.0


def test_bank_with_rising_profit_on_assets_reads_up():
    rows = _rows(profit=[1_300, 1_400, 1_550, 2_280], nii=[3_000] * 4, assets=[100_000] * 4)
    assert _margin_trend_score(_margin_pairs(rows, True), True) == 10.0


def test_lender_year_without_assets_is_a_gap():
    rows = _rows(profit=[1_000, 1_100], nii=[2_000, 2_000], assets=[None, 100_000])
    pairs = _margin_pairs(rows, True)
    assert len(pairs) == 1 and pairs[0][0] == 2022.0 and abs(pairs[0][1] - 1.1) < 1e-9
    assert _margin_trend_score(_margin_pairs(rows, True), True) is None


def test_companies_keep_net_margin_and_their_lines():
    rows = [
        {"year": 2021, "net_profit": 100, "revenue": 1_000},
        {"year": 2022, "net_profit": 130, "revenue": 1_000},
        {"year": 2023, "net_profit": 160, "revenue": 1_000},
    ]
    assert _margin_pairs(rows) == [(2021.0, 10.0), (2022.0, 13.0), (2023.0, 16.0)]
    assert _margin_trend_score(_margin_pairs(rows)) == 10.0
