"""Many shares in one save (no DB)."""
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from backend.routers import portfolio as pf


@pytest.fixture
def store(monkeypatch):
    state = {"holdings": [{"id": "GP", "trading_code": "GP", "qty": 100, "buy_price": 200.0}], "log": []}
    saves = []

    def save(user, pid, **kw):
        saves.append(kw)
        return kw

    monkeypatch.setattr(pf, "_state", lambda user, pid: state)
    monkeypatch.setattr(pf, "_save", save)
    return saves


def _body(*rows):
    return pf.AddHoldingsBody(items=[{"trading_code": c, "qty": q, "buy_price": p} for c, q, p in rows])


USER = {"user_id": "u1"}


def test_one_save_with_merges_and_a_buy_for_every_line(store):
    out = pf.add_holdings(_body(("gp", 100, 300), ("EBL", 10, 25), ("EBL", 10, 35)), USER)
    assert len(store) == 1
    by = {h["trading_code"]: h for h in out["holdings"]}
    assert (by["GP"]["qty"], by["GP"]["buy_price"]) == (200, 250)
    assert (by["EBL"]["qty"], by["EBL"]["buy_price"]) == (20, 30)
    assert [e["code"] for e in out["log"]] == ["GP", "EBL", "EBL"]


def test_over_the_limit_saves_nothing(store, monkeypatch):
    monkeypatch.setitem(pf.entitlements.HARD_LIMITS, "holdings", 2)
    with pytest.raises(HTTPException):
        pf.add_holdings(_body(("EBL", 1, 1), ("UCB", 1, 1)), USER)
    assert store == []


def test_a_bad_line_refuses_the_list():
    for rows in ([], [("GP", 0, 10)], [("GP", 1, float("nan"))]):
        with pytest.raises(ValidationError):
            _body(*rows)


def test_adding_one_still_works(store):
    out = pf.add_holding(pf.AddHoldingBody(trading_code="gp", qty=100, buy_price=300), USER)
    assert out["holding"]["qty"] == 200 and len(out["log"]) == 1
