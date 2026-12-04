"""Sell alerts (four-jobs plan step 2): three kinds on owned shares, ways not
orders, one a share a week, quiet on rule-change days."""
import re

from backend.services import sell_alerts as sa

DAY = "2026-12-03"


def _grade(frm, to):
    return {"from_tier": frm, "to_tier": to}


def _price(to="High", line_en="We think it is worth ৳208 to ৳311."):
    return {"day": DAY, "to": {"en": to, "bn": to}, "from": {"en": "Fair", "bn": "Fair"},
            "line": {"en": line_en, "bn": "আমাদের হিসাবে এর মূল্য ৳208 থেকে ৳311।"}}


def _red(*keys):
    return {"day": DAY, "items": [{"key": k, "en": f"{k} line.", "bn": f"{k} লাইন।"} for k in keys]}


def _prices(**kw):
    return {c: {"ltp": v[0], "change": v[1], "date": DAY} for c, v in kw.items()}


def test_worse_from_a_group_fall_to_mostly_weak():
    ev = sa.company_events({"ACI"}, {"ACI": _grade("average", "weak")}, {}, {}, {}, {})
    assert ev["ACI"]["kind"] == "worse" and ev["ACI"]["why"] == "group"
    assert "Mostly weak" in ev["ACI"]["line"]["en"]


def test_a_rise_or_a_fall_that_stays_above_weak_is_no_alert():
    ev = sa.company_events({"A", "B"}, {"A": _grade("weak", "average"), "B": _grade("excellent", "good")},
                           {}, {}, {}, {})
    assert ev == {}


def test_worse_from_z_and_serious_red_flags_only():
    ev = sa.company_events({"Z1", "AU", "AMB"}, {}, {"Z1": ("A", "Z")},
                           {"AU": _red("audit"), "AMB": _red("payout", "stale")}, {}, {})
    assert ev["Z1"]["why"] == "category"
    assert ev["AU"]["why"] == "audit"
    assert "AMB" not in ev  # smaller and other checks are not "the company got worse"


def test_price_only_on_strong_companies():
    pv = {"GP": _price(), "WEAK": _price(), "LOW": _price("Low")}
    ev = sa.company_events({"GP", "WEAK", "LOW"}, {}, {}, {}, pv, {"GP": "excellent", "WEAK": "weak", "LOW": "good"})
    assert set(ev) == {"GP"} and ev["GP"]["kind"] == "price"


def test_worse_beats_price_on_the_same_share():
    ev = sa.company_events({"GP"}, {"GP": _grade("average", "weak")}, {}, {}, {"GP": _price()}, {"GP": "good"})
    assert ev["GP"]["kind"] == "worse"


def test_rule_change_days_are_quiet():
    many_red = {f"C{i}": _red("audit") for i in range(sa.RED_RULE_CHANGE)}
    many_price = {f"P{i}": _price() for i in range(sa.PRICE_RULE_CHANGE)}
    tiers = {c: "good" for c in many_price}
    ev = sa.company_events({"C0", "P0"}, {}, {}, many_red, many_price, tiers)
    assert ev == {}
    # One fewer is an ordinary day.
    few_red = dict(list(many_red.items())[:-1])
    assert sa.company_events({"C0"}, {}, {}, few_red, {}, {})["C0"]["why"] == "audit"


def test_size_counts_a_price_move_not_a_purchase():
    # BIG rose 10% today and went from 24% to just over a quarter.
    pf = [("main", "", {"BIG": 24, "B": 25, "C": 25, "D": 26})]
    prices = _prices(BIG=(110.0, 10.0), B=(100.0, 0.0), C=(100.0, 0.0), D=(100.0, 0.0))
    out = sa.size_crossings(pf, prices, DAY)
    assert [s["code"] for s in out] == ["BIG"] and out[0]["pct"] > 25
    # Already over yesterday: no news today.
    prices = _prices(BIG=(200.0, 2.0), B=(100.0, 0.0), C=(100.0, 0.0), D=(100.0, 0.0))
    assert sa.size_crossings(pf, prices, DAY) == []


def test_size_needs_three_shares():
    pf = [("main", "", {"A": 100, "B": 100})]
    assert sa.size_crossings(pf, _prices(A=(150.0, 50.0), B=(100.0, 0.0)), DAY) == []


def test_one_alert_a_share_and_the_weekly_limit():
    company = {"GP": {"kind": "price", "why": "high", "line": {"en": "x", "bn": "y"}},
               "ACI": {"kind": "worse", "why": "group", "line": {"en": "x", "bn": "y"}}}
    held = {"GP": 10, "ACI": 5, "OTHER": 1}
    evs = sa.build(held, [], company, {}, DAY, DAY)
    assert [e["code"] for e in evs] == ["ACI", "GP"]  # worse first
    assert sa.build(held, [], company, {}, DAY, DAY, recent={"GP": "2026-12-01"})[0]["code"] == "ACI"
    assert len(sa.build(held, [], company, {}, DAY, DAY, recent={"GP": "x", "ACI": "x"})) == 0


def test_size_waits_a_month_and_never_doubles_a_company_alert():
    pf = [("main", "", {"BIG": 24, "B": 25, "C": 25, "D": 26})]
    prices = _prices(BIG=(110.0, 10.0), B=(100.0, 0.0), C=(100.0, 0.0), D=(100.0, 0.0))
    held = pf[0][2]
    assert sa.build(held, pf, {}, prices, DAY, DAY)[0]["sell_kind"] == "size"
    assert sa.build(held, pf, {}, prices, DAY, DAY, recent_size={"BIG": "2026-11-20"}) == []
    company = {"BIG": {"kind": "price", "why": "high", "line": {"en": "x", "bn": "y"}}}
    evs = sa.build(held, pf, company, prices, DAY, DAY)
    assert len(evs) == 1 and evs[0]["sell_kind"] == "price"


def test_price_alert_names_what_they_paid():
    company = {"GP": {"kind": "price", "why": "high", "line": {"en": "Worth ৳208 to ৳311.", "bn": "মূল্য।"}}}
    e = sa.build({"GP": 10}, [], company, _prices(GP=(350.0, 2.0)), DAY, DAY, costs={"GP": 250.0})[0]
    assert "You paid ৳250 a share" in e["body_en"] and "40% higher" in e["body_en"]


_ORDERS = re.compile(r"\b(sell (it|now|this)|you should|we recommend|must sell)\b", re.I)
_ORDERS_BN = ("বিক্রি করুন", "বিক্রি করা উচিত", "কিনুন")


def test_every_alert_gives_ways_never_an_order():
    company = {
        "A": {"kind": "worse", "why": "group", "line": {"en": "a", "bn": "a"}},
        "B": {"kind": "worse", "why": "audit", "line": {"en": "b", "bn": "b"}},
        "C": {"kind": "price", "why": "high", "line": {"en": "c", "bn": "c"}},
    }
    pf = [("x", "Wife", {"S": 24, "T": 25, "U": 25, "V": 26})]
    prices = _prices(S=(110.0, 10.0), T=(100.0, 0.0), U=(100.0, 0.0), V=(100.0, 0.0))
    evs = sa.build({"A": 1, "B": 1, "C": 1, **pf[0][2]}, pf, company, prices, DAY, DAY)
    assert {e["sell_kind"] for e in evs} == {"worse", "price", "size"}
    for e in evs:
        assert e["kind"] == "sell" and e["id"].endswith(DAY)
        assert sa.NONE_RIGHT["en"] in e["body_en"] and sa.NONE_RIGHT["bn"] in e["body_bn"]
        assert e["title_en"] and e["title_bn"] and e["body_bn"]
        assert not _ORDERS.search(e["title_en"] + " " + e["body_en"])
        assert not any(w in e["title_bn"] + e["body_bn"] for w in _ORDERS_BN)
    assert any("“Wife” portfolio" in e["title_en"] for e in evs)


def test_sell_alerts_replace_the_watchers_same_news():
    evs = [{"kind": "sell", "sell_why": "group", "code": "ACI"},
           {"kind": "sell", "sell_why": "high", "code": "GP"}]
    assert sa.covered(evs) == {("ACI", "grade"), ("GP", "price_view")}
