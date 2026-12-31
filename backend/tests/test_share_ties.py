"""How a Buy List company is tied to a reader's share (services/share_ties.py)."""
import re

from backend.services import recommend as rc
from backend.services import share_ties as st

PHARMA, BANK, TELECOM, CEMENT, FOOD, MISC = (
    "Pharmaceuticals & Chemicals", "Bank", "Telecommunication", "Cement", "Food & Allied", "Miscellaneous")
PLAIN = {"quality": 1, "price": 0, "dividends": 0, "growth": 0, "safety": 1, "trading": 1}
BIG_PAYER = {**PLAIN, "dividends": 2, "trading": 2}


def F(code, sector=PHARMA, score=80.0, **kw):
    f = {"code": code, "name": f"{code} Ltd", "sector": sector, "sector_class": "GENERAL", "score": score,
         "p1_biz": 8.0, "p2_health": 8.0, "p3_moat": 8.0, "p5_div": 8.0, "cat": "A", "eps": 5.0,
         "mcap_mn": 20000.0, "ltp": 100.0, "change_pct": 1.0, "div_yield_pct": 3.0, "signal": "none"}
    f.update(kw)
    f.setdefault("conviction", rc.conviction(f, PLAIN, explore=True))
    return f


def own(code, value=1.0, sig=None):
    return {"code": code, "held": True, "watched": False, "value": value, "holding_signal": sig}


def watch(code):
    return {"code": code, "held": False, "watched": True, "value": 0.0, "holding_signal": None}


def run(facts, mine, codes, levels=None):
    facts = {f["code"]: f for f in facts}
    return st.ties(mine, codes, facts, levels or {c: PLAIN for c in facts})


WEAK_ACI = dict(score=33.0, p1_biz=2.0, p2_health=3.0, p3_moat=5.0, p5_div=5.0)


def test_a_weak_share_of_theirs_says_what_the_stronger_one_is_strong_on():
    t = run([F("ACI", **WEAK_ACI), F("BXPHARMA", score=74.0)], [own("ACI")], ["BXPHARMA"])["BXPHARMA"]
    assert (t["kind"], t["anchor"], t["rel"]) == ("stronger", "ACI", "own")
    assert t["en"] == ("In the same sector as ACI, which you own, and stronger. "
                       "ACI is weak on profit and finances; BXPHARMA is strong on both.")
    assert "মুনাফা আর আর্থিক অবস্থায় দুর্বল" in t["bn"] and "দুটিতেই" in t["bn"]


def test_one_weak_check_is_named_again():
    t = run([F("HC", CEMENT, score=40.0, p1_biz=2.0), F("LHB", CEMENT)], [own("HC")], ["LHB"])["LHB"]
    assert t["en"].endswith("HC is weak on profit; LHB is strong on profit.")


def test_stronger_needs_ten_points_more():
    mixed = F("ACI", score=58.0)
    assert run([mixed, F("X", score=67.0)], [own("ACI")], ["X"]) == {}
    assert run([mixed, F("X", score=68.0)], [own("ACI")], ["X"])["X"]["kind"] == "stronger"


def test_a_good_share_says_what_the_two_have_in_common():
    fs = [F("GP", TELECOM), F("ROBI", TELECOM)]
    t = run(fs, [watch("GP")], ["ROBI"], {"GP": BIG_PAYER, "ROBI": BIG_PAYER})["ROBI"]
    assert t["en"] == "In the same sector as GP, which you watch. In common: big company, 4% or more in cash a year."
    assert run(fs, [watch("GP")], ["ROBI"], {"GP": PLAIN, "ROBI": PLAIN})["ROBI"]["en"] == (
        "In the same sector as GP, which you watch.")


def test_four_percent_and_every_year_still_share_cash_every_year():
    assert [e for e, _ in st.shared_traits({"dividends": 2}, {"dividends": 1})] == ["a cash dividend every year"]


def test_owned_before_watched_then_stronger_then_most_money():
    fs = [F("ACI", **WEAK_ACI), F("SQUR"), F("RENATA"), F("X", score=90.0)]
    assert run(fs, [watch("ACI"), own("SQUR", 5.0), own("RENATA", 9.0)], ["X"])["X"]["anchor"] == "RENATA"
    assert run(fs, [own("ACI", 1.0), own("SQUR", 5.0)], ["X"])["X"]["anchor"] == "ACI"


def test_same_sector_follows_the_peer_groups():
    fs = [F("ACI"), F("MARICO"), F("KOHINOOR"), F("BATBC", FOOD), F("OLYMPIC", FOOD), F("M1", MISC), F("M2", MISC)]
    got = run(fs, [own("ACI"), own("KOHINOOR"), own("OLYMPIC"), own("M1")], ["MARICO", "BATBC", "M2"])
    assert set(got) == {"MARICO"} and got["MARICO"]["anchor"] == "KOHINOOR"


def test_no_line_for_their_own_share_an_ungraded_one_or_an_unknown_code():
    fs = [F("GP", TELECOM), F("ROBI", TELECOM), F("NEW", CEMENT, score=None), F("LHB", CEMENT)]
    assert run(fs, [own("GP"), own("ROBI"), own("NEW"), own("AFUND")], ["ROBI", "LHB", "GONE"]) == {}
    assert run(fs, [], ["ROBI"]) == {}


def test_words_never_give_a_command_or_judge_the_price():
    fs = [F("ACI", **WEAK_ACI), F("Z1", BANK, cat="Z"), F("GP", TELECOM), F("X", score=90.0),
          F("B", BANK, score=95.0), F("ROBI", TELECOM)]
    got = run(fs, [own("ACI"), own("Z1"), watch("GP")], ["X", "B", "ROBI"], {f["code"]: BIG_PAYER for f in fs})
    assert len(got) == 3
    for t in got.values():
        assert not re.search(r"\b(EPS|P/E|NAV|ROE|buy|sell|swap|cheap|fair)\b", t["en"], re.I), t["en"]
        assert t["bn"].endswith("।") and not re.search(r"[০-৯]", t["bn"])


def test_starter_is_big_names_one_a_sector():
    cands = [F("BIG1", TELECOM), F("BIG2", TELECOM), F("BANK1", BANK, sector_class="BANK"),
             F("BANK2", "Bank2", sector_class="BANK"), F("BANK3", "Bank3", sector_class="BANK"), F("SMALL", CEMENT)]
    levels = {c["code"]: {**PLAIN, "trading": 2} for c in cands} | {"SMALL": PLAIN}
    out = st.starter(cands, levels)
    codes = [i["code"] for i in out]
    assert codes.count("BIG1") + codes.count("BIG2") == 1
    assert sum(1 for c in codes if c.startswith("BANK")) <= st.STARTER_FINANCIALS
    assert all(i["why_en"] and i["why_bn"] for i in out)


def test_the_service_leaves_the_buy_list_and_their_shares_out_of_the_starter(monkeypatch):
    from backend.services import recommend_service as rs
    cands = [F("ACI", **WEAK_ACI), F("X", score=90.0), F("GP", TELECOM), F("LHB", CEMENT)]
    p = {"cands": cands[1:], "levels": {c["code"]: PLAIN for c in cands}, "facts": {c["code"]: c for c in cands}}
    monkeypatch.setattr(rs, "explore_pool", lambda: p)
    monkeypatch.setattr(rs, "_buy_list", lambda: [{"code": "X"}])
    monkeypatch.setattr(rs, "_load_holdings", lambda u: [{"trading_code": "ACI", "qty": 5, "buy_price": 10.0}])
    monkeypatch.setattr(rs, "_load_watchlist", lambda u: ["GP"])
    assert [i["code"] for i in rs.starter_for({"user_id": "u"})] == ["LHB"]
    assert set(rs.buy_list_ties({"user_id": "u"})) == {"X"}
