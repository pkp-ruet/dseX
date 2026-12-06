"""
"Our view" in plain words (2026-12-07, backend/services/plain_view.py) and
"Why did the price move?" (backend/services/price_moves.py).

The plain view must read plainly for a reader new to shares: every question
answered in one short word, no market words, no ratios ("per ৳100", "of every
৳100", "times its profit"), short sentences, never Buy or Sell, and the same
three tones everywhere. Run over the report sweep's unusual rows.
"""
from __future__ import annotations

import re

import pytest

from backend.services.price_moves import build_moves
from backend.tests.test_report_sweep import CASES, _build

_HARD = re.compile(
    r"\b(EPS|NOCFPS|NAV|P/E|P/B|ROE|TTM|YoY|CAGR|yield|margin|payout|equity|reserves?|ratio)\b"
    r"|of every ৳|per ৳|৳100 of|times (its|their) profit|years of (its )?profit"
    r"|ইপিএস|পিই|এনএভি|প্রতি ৳100",
    re.I,
)
_BUY_SELL = re.compile(r"\b(buy|sell|strong buy)\b|কিনুন|বিক্রি করুন", re.I)
TONES = {"good", "okay", "bad", "none"}


def _bis(plain: dict):
    """Every {en, bn} pair the page shows from the plain view."""
    yield plain.get("line")
    yield plain.get("good_for")
    yield from plain.get("good") or []
    yield from plain.get("worries") or []
    yield from (plain.get("suits") or {}).values()
    yield from plain.get("change") or []
    for q in plain.get("questions") or []:
        for f in ("q", "answer", "say", "you", "before"):
            yield q.get(f)
        pic = q.get("picture") or {}
        for r in pic.get("rows") or []:
            yield r.get("label")
        for it in pic.get("items") or []:
            yield it.get("text")
    for r in plain.get("cover") or []:
        yield r.get("label")
        yield r.get("word")


@pytest.mark.parametrize("name,sig", CASES)
def test_the_plain_view_reads_plainly(name, sig):
    rep = _build(name, sig)
    plain = (rep.get("analysis") or {}).get("plain")
    if plain is None:
        return
    assert plain["line"] and plain["questions"]
    for b in _bis(plain):
        if not b:
            continue
        assert b["en"].strip() and b["bn"].strip(), (name, b)
        for s in (b["en"], b["bn"]):
            assert not _HARD.search(s), (name, s)
            assert not re.search(r"[০-৯]", s), (name, s)
        assert not _BUY_SELL.search(b["en"]), (name, b["en"])
    for q in plain["questions"]:
        assert q["tone"] in TONES, (name, q["key"], q["tone"])
        # The big answer is a word or two, never a sentence.
        assert len(q["answer"]["en"].split()) <= 3, (name, q["answer"])
        # Sentences stay short: one idea each.
        for sent in re.split(r"(?<=[.])\s+", (q.get("say") or {}).get("en") or ""):
            assert len(sent.split()) <= 22, (name, sent)


@pytest.mark.parametrize("name,sig", CASES)
def test_the_plain_view_agrees_with_the_analysis(name, sig):
    rep = _build(name, sig)
    an = rep.get("analysis") or {}
    plain = an.get("plain")
    if plain is None:
        return
    qs = {q["key"]: q for q in plain["questions"]}
    # The count is what the questions say.
    answered = [q for q in plain["questions"] if q["tone"] != "none"]
    assert plain["count"]["total"] == len(answered)
    assert plain["count"]["good"] == len([q for q in answered if q["tone"] == "good"])
    # Price: the same word as the price part.
    price = next((p for p in an["parts"] if p["key"] == "price"), None)
    if price and "price" in qs:
        want = {"Low": "good", "Fair": "okay", "High": "bad"}.get(price["word"]["en"])
        if want:
            assert qs["price"]["tone"] == want
    # Danger: serious problems are never "good".
    rf = rep["sections"].get("red_flags")
    if rf and "danger" in qs:
        if rf["counts"]["red"]:
            assert qs["danger"]["tone"] == "bad"
        elif not rf["counts"]["amber"]:
            assert qs["danger"]["tone"] == "good"
    # Good things and worries never mix.
    assert not set(b["en"] for b in plain["good"]) & set(b["en"] for b in plain["worries"])


def test_the_dividend_answer_counts_real_taka_on_100_shares():
    rep = _build("square", "buy") if ("square", "buy") in CASES else _build(*CASES[0])
    plain = rep["analysis"]["plain"]
    dv = next(q for q in plain["questions"] if q["key"] == "dividend")
    if dv["tone"] != "bad" and dv["you"]:
        assert "100 shares" in dv["you"]["en"] and "after tax" in dv["you"]["en"]


# ---------------------------------------------------------------- price moves

def _days(n: int, start: str = "2025-11-01"):
    from datetime import date, timedelta
    d = date.fromisoformat(start)
    out = []
    while len(out) < n:
        if d.weekday() not in (4, 5):   # Fri, Sat: no DSE trading
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


def test_moves_compare_the_share_with_the_market_and_name_the_news():
    days = _days(280)
    prices = [{"date": d, "ltp": 100 + i * 0.1} for i, d in enumerate(days)]
    prices[-1]["ltp"] = prices[-2]["ltp"] * 1.05   # +5% on the last day
    dsex = [{"date": d, "dsex": 5000.0} for d in days]
    news = [{"title": "SQURPHARMA: Dividend Declaration", "post_date": days[-1]}]
    m = build_moves(prices, dsex, news)
    assert m and m["as_of"] == days[-1]
    by = {p["key"]: p for p in m["periods"]}
    assert set(by) == {"d", "w", "m", "y"}
    assert by["d"]["share"] == pytest.approx(5.0, abs=0.1)
    assert by["d"]["market"] == 0
    assert "dividend news" in by["d"]["line"]["en"]
    assert "more than the market" in by["d"]["line"]["en"]


def test_a_quiet_day_and_a_rise_with_no_news():
    days = _days(30)
    prices = [{"date": d, "ltp": 100.0} for d in days]
    prices[-1]["ltp"] = 100.4
    dsex = [{"date": d, "dsex": 5000.0} for d in days]
    m = build_moves(prices, dsex, [])
    by = {p["key"]: p for p in m["periods"]}
    assert by["d"]["line"]["en"] == "A normal day for this share."
    assert "y" not in by   # under a year of prices
    prices[-1]["ltp"] = 130.0
    m = build_moves(prices, dsex, [])
    assert "with no company news" in m["periods"][0]["line"]["en"]


def test_moves_need_prices():
    assert build_moves([], [], []) is None
    assert build_moves([{"date": "2026-01-01", "ltp": 10}], [], []) is None


def test_the_year_is_never_pinned_on_one_notice():
    days = _days(280)
    prices = [{"date": d, "ltp": 100 + i * 0.2} for i, d in enumerate(days)]
    dsex = [{"date": d, "dsex": 5000.0} for d in days]
    news = [{"title": "X: Q1 Financials", "post_date": days[-30]}]
    by = {p["key"]: p for p in build_moves(prices, dsex, news)["periods"]}
    assert "after" not in by["y"]["line"]["en"]


@pytest.mark.parametrize("name,sig", CASES)
def test_a_loss_is_one_worry_not_three(name, sig):
    plain = (_build(name, sig).get("analysis") or {}).get("plain")
    if not plain:
        return
    loss_words = [w for w in plain["worries"] if "loss" in w["en"].lower()]
    assert len(loss_words) <= 1, (name, plain["worries"])
