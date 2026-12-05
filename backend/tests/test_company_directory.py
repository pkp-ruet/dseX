from backend.services import company_directory as cd


def test_no_dividend_needs_every_year_on_record():
    years = {2023: {"cash_pct": 0}, 2024: {"cash_pct": None}, 2025: {"cash_pct": 0}}
    assert cd.no_cash_dividend(years, 2025)
    # one paying year breaks it
    assert not cd.no_cash_dividend({**years, 2024: {"cash_pct": 10}}, 2025)
    # a missing year is no evidence
    assert not cd.no_cash_dividend({2023: {"cash_pct": 0}, 2025: {"cash_pct": 0}}, 2025)
    assert not cd.no_cash_dividend({}, 2025)
    # with no accounts year given, the newest year on record ends the window
    assert cd.no_cash_dividend({**years, 2026: {"cash_pct": 0}}, None)
    # accounts newer than the dividend record read the record's last 3 years
    assert cd.no_cash_dividend(years, 2026)


def test_one_warning_worst_first():
    assert cd.warning("Z", ["loss"], True) == "z_category"
    assert cd.warning("A", ["loss", "going_concern"], True) == "going_concern"
    assert cd.warning("B", ["loss"], True) == "loss"
    assert cd.warning("A", [], True) == "no_dividend"
    assert cd.warning("A", [], False) is None


def test_row_carries_no_grade():
    row = {"trading_code": "GP", "sector": "Telecommunication", "ltp": 300.0, "mcap_mn": 405000.0,
           "eps": 25.0, "div_yield_pct": 6.1, "score": 88.0, "grade_problems": ["old_accounts"],
           "grade_checks": {"p1_biz": "strong"}, "last_reported_year": 2025}
    item = cd.directory_row(row, {"company_name": "Grameenphone", "market_category": "A"},
                            {"ltp": 330.0, "change_pct": 1.2}, None)
    assert item["ltp"] == 330.0 and item["chg"] == 1.2
    assert item["pe"] == 13.2
    assert item["mcap"] == 44550.0          # scaled to today's price, in crore
    assert item["warn"] is None             # old accounts is our judgement, not shown here
    for key in ("score", "group", "rank", "checks", "tier"):
        assert key not in item


def test_build_orders_biggest_first_and_counts():
    rows = [
        {"trading_code": "SMALL", "mcap_mn": 1000.0, "ltp": 10, "eps": -1, "grade_problems": ["loss"]},
        {"trading_code": "BIG", "mcap_mn": 90000.0, "ltp": 100, "eps": 5},
        {"trading_code": "NOCO", "mcap_mn": 5.0},
    ]
    comps = {"SMALL": {"company_name": "Small", "market_category": "Z"},
             "BIG": {"company_name": "Big", "market_category": "A"}}
    out = cd.build(rows, comps, {}, {}, "2026-12-03")
    assert [i["code"] for i in out["items"]] == ["BIG", "SMALL"]
    assert out["count"] == 2
    assert out["warn_counts"]["z_category"] == 1 and out["warn_counts"]["loss"] == 0
    assert out["items"][1]["pe"] is None    # a loss has no P/E
    assert {w["key"] for w in out["warnings"]} == set(cd.WARN_ORDER)
