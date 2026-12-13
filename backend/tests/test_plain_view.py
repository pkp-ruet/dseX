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
# The ninth question asks about the reader's own selling (2026-12-14); it
# tells no one to sell, so its title is the one place the word may stand.
_ASKS_ABOUT_SELLING = {"Can you sell it when you want to?"}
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
        for f in ("q", "answer", "say", "you", "before", "note"):
            yield q.get(f)
        pic = q.get("picture") or {}
        for r in pic.get("rows") or []:
            yield r.get("label")
        for it in pic.get("items") or []:
            yield it.get("text")
        yield from pic.get("steps") or []
    hist = plain.get("history") or {}
    yield hist.get("line")
    for c in hist.get("months") or []:
        yield c.get("label")
        for k in ("company", "price"):
            yield (c.get(k) or {}).get("word")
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
        if b["en"] not in _ASKS_ABOUT_SELLING:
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


# ---------------------------------------------------------------- 2026-12-14 additions

def test_the_sell_question_reads_the_liquidity_section():
    from backend.services.plain_view import _q_sell
    easy = _q_sell({"liquidity": {"word": {"en": "Easily", "bn": "সহজেই"}, "tone": "good",
                                  "turnover_mn": 64.58, "days_1lakh": 0.02, "days_10lakh": 0.15, "float_pct": 55.7}})
    assert easy["key"] == "sell" and easy["tone"] == "good" and easy["picture"]["at"] == 3
    assert "৳6.5 crore" in easy["say"]["en"] and "less than a day" in easy["say"]["en"]
    slow = _q_sell({"liquidity": {"word": {"en": "Slowly", "bn": "ধীরে"}, "tone": "fair",
                                  "turnover_mn": 0.4, "days_1lakh": 2.5, "days_10lakh": 25, "float_pct": 8}})
    assert slow["tone"] == "okay" and slow["picture"]["at"] == 1
    assert "about 3 trading days" in slow["say"]["en"]
    assert "ordinary investors" in slow["say"]["en"]   # few shares in ordinary hands
    # "Slowly" with ৳1 lakh inside a day speaks of ৳10 lakh instead.
    slow2 = _q_sell({"liquidity": {"word": {"en": "Slowly", "bn": "ধীরে"}, "tone": "fair",
                                   "turnover_mn": 2.0, "days_1lakh": 0.5, "days_10lakh": 5}})
    assert "৳10 lakh" in slow2["say"]["en"] and "about 5 trading days" in slow2["say"]["en"]
    stale = _q_sell({"liquidity": {"word": {"en": "No", "bn": "না"}, "tone": "bad", "turnover_mn": None,
                                   "last_trade": "2026-11-03"}})
    assert stale["tone"] == "bad" and "3 Nov" in stale["say"]["en"]
    for q in (easy, slow, slow2, stale):
        for b in (q["say"], q["you"], q["_short"]):
            assert not _BUY_SELL.search(b["en"]), b["en"]
    assert _q_sell({}) is None


def test_the_dividend_estimate_is_said_and_drawn():
    from backend.services.plain_view import _q_dividend
    hist = [{"year": y, "cash_ps": v} for y, v in [(2022, 10), (2023, 10.5), (2024, 11), (2025, 12), (2026, 13)]]
    dv = {"history": hist, "_cur": 13.0, "safety": {"level": "safe"}, "next_range": {"low": 13.86, "high": 15.48}}
    q = _q_dividend({"dividend": dv})
    assert q["note"]["en"].startswith("If profit holds, next year's dividend could be about ৳14 to ৳15 a share.")
    assert "not a promise" in q["note"]["en"]
    assert q["picture"]["next"] == {"low": 13.86, "high": 15.48}
    risky = _q_dividend({"dividend": {**dv, "safety": {"level": "risk"}}})
    assert risky["note"] is None and "next" not in (risky["picture"] or {})


def test_the_history_strip_shows_our_words_by_month():
    from datetime import date
    from backend.services.plain_view import _history
    pts = ([{"date": f"2026-07-{d:02d}", "tier": "average"} for d in (9, 20)]
           + [{"date": f"2026-{m:02d}-15", "tier": "excellent"} for m in (8, 9, 10, 11)]
           + [{"date": "2026-12-10", "tier": "good"}])
    snaps = [{"date": "2026-10-05", "price_word": {"en": "Low"}}, {"date": "2026-11-20", "price_word": {"en": "Fair"}},
             {"date": "2026-12-10", "price_word": {"en": "Fair"}}]
    h = _history({"score_history": {"points": pts}, "snapshot_days": snaps, "today": date(2026, 12, 13)},
                 "good", "fair")
    assert [c["month"] for c in h["months"]] == ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]
    assert h["months"][0]["company"]["word"]["en"] == "Average"
    assert h["months"][3]["price"]["word"]["en"] == "Cheap" and h["months"][1]["price"] is None
    # Excellent and good are both "Good": one run, from the first August day.
    assert "Good since 15 Aug 2026. Before that we said Average." in h["line"]["en"]
    assert "called the price Okay since 20 Nov 2026" in h["line"]["en"]
    assert _history({"score_history": {"points": pts[:1]}, "today": date(2026, 12, 13)}, "good", None) is None
