"""Buy List — the pure rules (backend/services/buy_list.py, quality first with
a price label since 2026-11-29) and the service's pure parts
(backend/services/buy_list_service.py)."""
import re

from backend.services import buy_list as bl

PHARMA, BANK, TELECOM, FOOD, INSURANCE = (
    "Pharmaceuticals & Chemicals", "Bank", "Telecommunication", "Food & Allied", "Insurance")

STRONG_8_WEEKS = ["excellent"] * bl.GROUP_DAYS


def C(code, **kw):
    """A strong company with a long, clean record, priced about fair."""
    c = {"code": code, "name": f"{code} Ltd", "sector": PHARMA, "sector_class": "GENERAL",
         "score": 80.0, "cat": "A", "ltp": 100.0, "eps": 8.0,
         "group_days": list(STRONG_8_WEEKS), "group_window": bl.GROUP_DAYS,
         "profit_years": (10, 10), "cash_label": "backed",
         "cash_years": [[2025, 50], [2024, 50], [2023, 50], [2022, 50], [2021, 50]],
         "red_keys": [], "debt_level": "ok", "turnover_med30_mn": 8.0,
         "p1_biz": 8.0, "p2_health": 8.0, "p3_moat": 8.0, "p5_div": 8.0, "eps_stability": 0.8,
         # Fair range ৳80-120, sure; P/E 12.5 vs usual 12.5; yield 4% (3.6% after tax).
         "fair_value": {"low": 80.0, "high": 120.0, "center": 100.0, "estimates_disagree": False,
                        "confidence": "medium"},
         "current_pe": 12.5, "own_avg_pe": 12.5, "own_avg_pe_years": 5,
         "div_yield_pct": 4.0, "div_latest_dps": 4.0,
         "pct_in_range": 50.0, "hi52": 130.0, "lo52": 70.0}
    c.update(kw)
    return c


def codes(rows):
    return [r["code"] for r in rows]


# --- the quality questions ---------------------------------------------------

def test_a_clean_strong_company_passes():
    assert bl.quality_misses(C("A")) == []


def test_question_1_strong_and_for_eight_weeks():
    assert bl.quality_misses(C("A", score=55.0)) == ["group"]
    # Mostly strong (any check words), not only "strong on profit".
    assert bl.quality_misses(C("A", score=65.0, group_days=["good"] * bl.GROUP_DAYS)) == []
    recent = ["average"] * 10 + ["good"] * (bl.GROUP_DAYS - 10)
    assert bl.quality_misses(C("A", group_days=recent)) == ["weeks"]
    # A member needs only today's group.
    assert bl.quality_misses(C("A", group_days=recent), member=True) == []
    # Too few stored days: not yet.
    assert bl.quality_misses(C("A", group_days=["good"] * 20)) == ["weeks"]


def test_question_2_a_long_record():
    assert bl.quality_misses(C("A", profit_years=(8, 10))) == []
    assert bl.quality_misses(C("A", profit_years=(7, 10))) == ["profit_years"]
    assert bl.quality_misses(C("A", profit_years=(6, 6))) == []
    assert bl.quality_misses(C("A", profit_years=(5, 6))) == ["profit_years"]
    assert bl.quality_misses(C("A", profit_years=(4, 4))) == ["profit_years"]   # too short a record
    for label in ("paper", "none", "loss"):
        assert bl.quality_misses(C("A", cash_label=label)) == ["cash"]
    assert bl.quality_misses(C("A", cash_label=None)) == []                     # not measured
    assert bl.quality_misses(C("B", sector=BANK, sector_class="BANK", cash_label="paper")) == []


def test_question_2_cash_dividends():
    one_skip = [[2025, 50], [2024, 0], [2023, 50], [2022, 50], [2021, 50]]
    assert bl.quality_misses(C("A", cash_years=one_skip)) == []
    assert bl.quality_misses(C("B", sector=BANK, sector_class="BANK", cash_years=one_skip)) == ["dividends"]
    two_skips = [[2025, 0], [2024, 0], [2023, 50], [2022, 50], [2021, 50]]
    assert bl.quality_misses(C("A", cash_years=two_skips)) == ["dividends"]
    assert bl.quality_misses(C("A", cash_years=[[2025, 50], [2024, 50]])) == ["dividends"]


def test_question_3_nothing_seriously_wrong():
    assert bl.quality_misses(C("A", eps=-1.0)) == ["loss"]
    assert bl.quality_misses(C("A", debt_level="over_reserve")) == ["loans"]
    assert bl.quality_misses(C("A", red_keys=["audit"])) == ["serious"]
    assert bl.quality_misses(C("A", red_keys=["owners_30"])) == []              # a note, not serious
    assert bl.quality_misses(C("A", cat="Z")) == ["serious", "category"]
    assert bl.quality_misses(C("A", cat="B")) == ["category"]
    assert bl.quality_misses(C("A", turnover_med30_mn=2.5)) == ["trading"]
    assert bl.quality_misses(C("A", turnover_med30_mn=2.5), member=True) == []
    assert bl.quality_misses(C("A", turnover_med30_mn=1.5), member=True) == ["trading"]


# --- the price label ---------------------------------------------------------

def test_price_label_three_rulers():
    assert bl.price_label(C("A"))["key"] == "parts"                               # all fair
    cheap_own = C("A", current_pe=10.0)                                           # 0.8x its usual
    assert bl.price_label(cheap_own)["key"] == "now"                              # one cheap, none dear
    two_cheap = C("A", ltp=75.0, current_pe=9.4, div_latest_dps=5.0, div_yield_pct=6.7)
    assert bl.price_label(two_cheap)["key"] == "now"
    one_dear = C("A", current_pe=16.0)
    assert bl.price_label(one_dear)["key"] == "parts"                             # the fair price is one data point
    two_dear = C("A", ltp=130.0, current_pe=16.25, div_yield_pct=1.0, div_latest_dps=1.3)
    lab = bl.price_label(two_dear)
    assert lab["key"] == "wait" and lab["dear"] == 3
    assert lab["wait_for"] is not None and lab["wait_for"] < 130.0


def test_wait_price_turns_one_dear_reading_back():
    # Fair range dear (over 120) and its own P/E dear: removing one reading = the higher line.
    c = C("A", ltp=140.0, current_pe=17.5, div_yield_pct=3.0, div_latest_dps=4.2)
    lab = bl.price_label(c)
    assert lab["key"] == "wait" and lab["dear"] == 2
    own_line = 140.0 / (17.5 / 12.5) * bl.PE_DEAR
    assert lab["wait_for"] == bl.round_price(max(120.0, own_line))
    # At that price at most one reading is dear.
    at = C("A", ltp=lab["wait_for"], current_pe=17.5 * lab["wait_for"] / 140.0,
           div_yield_pct=4.2 / lab["wait_for"] * 100, div_latest_dps=4.2)
    assert bl.price_label(at)["dear"] <= 1


def test_top_of_year_waits_unless_two_rulers_say_cheap():
    top = C("A", pct_in_range=95.0)
    lab = bl.price_label(top)
    assert lab["key"] == "wait" and lab["top"] and lab["wait_for"] == bl.round_price(70 + 0.9 * 60)
    # A range that still holds a pre-bonus price must not overrule two rulers (BERGERPBL, 29 Nov).
    cheap_at_top = C("A", pct_in_range=95.0, ltp=75.0, current_pe=9.0)
    assert bl.price_label(cheap_at_top)["key"] == "now"


def test_unsure_fair_range_is_not_counted():
    c = C("A", ltp=130.0, fair_value={"low": 80.0, "high": 120.0, "center": 100.0, "confidence": "low"})
    rs = {r["key"]: r for r in bl.rulers(c)}
    assert rs["fair"]["vote"] is None
    assert bl.price_label(c)["counted"] == 2


# --- the list ----------------------------------------------------------------

def test_everyone_who_passes_is_on_the_list():
    # No caps since 2026-12-06: four pharma, three banks, three insurers, 30 more.
    cands = [C(f"P{i}", p1_biz=9 - i * 0.1) for i in range(4)]
    cands += [C(f"B{i}", sector=BANK, sector_class="BANK", p1_biz=9.5) for i in range(3)]
    cands += [C(f"I{i}", sector=INSURANCE, sector_class="INSURANCE", p1_biz=9.4) for i in range(3)]
    cands += [C(f"S{i:02d}", sector=f"Sector {i}") for i in range(30)]
    res = bl.choose(cands, [])
    assert len(res["members"]) == 40 and res["also"] == []
    assert sorted(res["passed"]) == sorted(codes(cands))


def test_more_cheap_checks_come_first_within_a_label():
    one = C("ONE", current_pe=10.0, p1_biz=9.5)                  # now, 1 cheap, more durable
    two = C("TWO", current_pe=10.0, ltp=75.0, p1_biz=7.0)        # now, 2 cheap
    res = bl.choose([one, two], [])
    assert [m["label"]["key"] for m in res["members"]] == ["now", "now"]
    assert codes(res["members"]) == ["TWO", "ONE"]


def test_why_now_names_the_cheap_checks():
    c = C("A", current_pe=10.0)                                  # own usual price cheap
    w = bl.why_now({**c, "label": bl.price_label(c)})
    assert w["en"] == "It costs 10 years of profit, where it usually costs 12.5."
    assert "10" in w["bn"] and w["bn"].endswith("।")
    y = C("Y", div_yield_pct=8.0, current_pe=10.0)               # cash and own price
    w = bl.why_now(y)
    assert w["en"].startswith("It pays 7.2% a year in cash after tax, and costs 10 years")
    f = C("F", ltp=75.0, current_pe=10.0)                        # own price and fair range: no range figures
    assert bl.why_now(f)["en"].endswith("and is priced under our fair range.")
    assert bl.why_now(C("P")) is None                            # parts
    for c in (c, y, f):
        assert len(re.findall(r"\d+(?:\.\d+)?", bl.why_now(c)["en"])) <= 3


def test_list_is_grouped_by_label_then_durability():
    a = C("A", p1_biz=6.0)                                       # parts, less durable
    b = C("B", p1_biz=9.0)                                       # parts, more durable
    c = C("C", current_pe=10.0, p1_biz=5.0, sector=FOOD)         # now
    d = C("D", pct_in_range=95.0, sector=TELECOM)                # wait
    res = bl.choose([a, b, c, d], [])
    assert codes(res["members"]) == ["C", "B", "A", "D"]
    assert bl.counts(res["members"]) == {"now": 1, "parts": 2, "wait": 1}


def test_one_more_close_for_a_member_that_trades_too_little():
    thin = C("A", turnover_med30_mn=1.5)
    res = bl.choose([thin], ["A"])
    assert codes(res["members"]) == ["A"] and res["grace"] == ["A"]
    assert bl.choose([thin], ["A"], prev_grace=["A"])["members"] == []
    # A serious miss takes it off at once.
    assert bl.choose([C("A", red_keys=["audit"])], ["A"])["members"] == []


def test_durability_leaves_out_a_check_with_no_figures():
    ins = C("I", p3_moat=None)
    assert bl.durability(ins) == bl.durability(C("X"))
    assert bl.durability(C("X", p1_biz=10.0)) > bl.durability(C("X"))


def test_since_and_free_pick():
    since = bl.since_map(["A", "B"], ["A"], {"A": "2026-11-01"}, "2026-11-29")
    assert since == {"A": "2026-11-01", "B": "2026-11-29"}
    assert bl.free_pick(["A", "B", "C"], "2026-11-29") == bl.free_pick(["A", "B", "C"], "2026-11-29")
    assert bl.free_pick([], "2026-11-29") is None


def test_week_starts_on_sunday():
    assert bl.week_start("2026-11-26") == "2026-11-22"
    assert bl.week_start("2026-11-22") == "2026-11-22"


# --- words -------------------------------------------------------------------

def test_why_line_names_the_record():
    w = bl.why_line(C("A", profit_years=(6, 6)))
    assert "profit in each of its last 6 years" in w["en"] and "dividend in each" in w["en"]
    w = bl.why_line(C("A", profit_years=(9, 10), cash_years=[[2025, 50], [2024, 0], [2023, 50], [2022, 50]]))
    assert "9 of its last 10 years" in w["en"] and "3 of its last 4" in w["en"]


def test_label_lines_say_the_counts():
    lab = bl.price_label(C("A", current_pe=10.0))
    assert lab["line"]["en"] == "Its price looks good on 1 of our 3 price checks, and high on none."
    lab = bl.price_label(C("A", ltp=140.0, current_pe=17.5, div_yield_pct=3.0, div_latest_dps=4.2))
    assert lab["line"]["en"].startswith("Its price looks high on 2 of our 3 price checks.")
    assert "or lower" in lab["line"]["en"]


def test_almost_rows_say_what_would_bring_it_in():
    for key, kw in [("weeks", {}), ("trading", {"turnover_med30_mn": 2.4}),
                    ("dividends", {"cash_years": [[2025, 0], [2024, 0], [2023, 5], [2022, 5]]}),
                    ("cash", {}), ("profit_years", {"profit_years": (7, 10)}), ("category", {"cat": "B"}),
                    ("loans", {})]:
        row = bl.almost_row(C("A", **kw), key)
        assert row and row["miss"]["en"] and row["fix"]["bn"], key
        assert row["question"] == bl.MISS_QUESTION[key]
    assert bl.almost_row(C("A"), "serious") is None


def test_left_lines():
    assert bl.left_reason("dividends")["en"] == "It skipped a cash dividend."
    assert "two closes" in bl.left_reason("trading", second=True)["en"]
    assert bl.left_reason(None, capped=True)["en"].startswith("A company with a steadier record")
    assert bl.left_reason(None, ["no_governance"])["en"].startswith("An auditor")
    assert bl.left_reason(None, [])["en"]


def test_watch_labels_name_the_thing_and_quiet_the_auditor_note():
    assert bl.watch_label("audit", "amber") == {"en": "Auditor's note", "bn": "নিরীক্ষকের নোট", "level": "note"}
    assert bl.watch_label("audit", "red")["level"] == "red"
    assert bl.watch_label("dividend", "red")["en"] == "Dividend at risk"
    assert bl.watch_label("nope", "red") is None


def test_no_bengali_numerals_and_no_buy_signal_words():
    bn_digits = re.compile(r"[০-৯]")
    samples = [bl.why_line(C("A")), bl.price_label(C("A"))["line"], bl.GRACE_LINE, bl.NEW_RULES_LINE,
               *bl.LABEL_WORDS.values(), *bl.LABEL_GROUPS.values(), *bl.LABEL_GROUP_LINES.values()]
    for key in bl.ALMOST_KEYS:
        row = bl.almost_row(C("A", turnover_med30_mn=2.4, profit_years=(7, 10), cat="B"), key)
        if row:
            samples += [row["miss"], row["fix"]]
    for r in bl.rulers(C("A")):
        samples += [r["label"], r["value"], r["word"]]
    for s in samples:
        assert not bn_digits.search(s["bn"]), s
        assert "Strong buy" not in s["en"] and "Buy signal" not in s["en"]


# --- the service's pure parts ------------------------------------------------

def test_close_pending_while_trading():
    from backend.services.buy_list_service import close_pending
    today = "2026-11-18"
    trading = {f"S{i}": {"date": today, "ltp": 10.0, "close_price": None} for i in range(250)}
    assert close_pending(trading, today)
    closed = {f"S{i}": {"date": today, "ltp": 10.0, "close_price": 10.0} for i in range(250)}
    assert not close_pending(closed, today)
    assert not close_pending({"A": {"date": "2026-11-17", "ltp": 10.0}}, today)
    early = {f"S{i}": {"date": today, "ltp": 10.0, "close_price": None} for i in range(40)}
    assert close_pending(early, today)


def test_stored_list_takes_todays_prices_and_keeps_its_label():
    from backend.services.buy_list_service import with_prices
    payload = {"items": [{"code": "A", "price": 80.0, "change_pct": 0.0, "fair": {"mid": 100.0},
                          "margin_pct": 20, "label": {"key": "now"}},
                         {"code": "B", "price": 50.0, "fair": None}]}
    out = with_prices(payload, {"A": {"ltp": 90.0, "change_pct": 12.5}, "B": {"ltp": None}})
    a, b = out["items"]
    assert (a["price"], a["change_pct"], a["margin_pct"], a["label"]["key"]) == (90.0, 12.5, 10, "now")
    assert b["price"] == 50.0 and out["live_prices"] is True


def test_insurers_data_check_leaves_out_their_business_part():
    from backend.services.recommend import completeness
    ins = {"sector_class": "INSURANCE", "data_completeness": 0.486, "p1_coverage": 1.0, "p2_coverage": 0.2}
    assert completeness(ins) == 0.68


# --------------------------------------------------------------------------- #
# A watched share turned "Buy now" (2026-12-05)
# --------------------------------------------------------------------------- #

def _days(*labels):
    return [{"date": f"2026-12-0{len(labels) - i}", "labels": lab, "uncapped": True}
            for i, lab in enumerate(labels)]


def test_buy_now_needs_two_closes():
    days = _days({"GP": "now", "ACI": "now"}, {"GP": "now", "ACI": "parts"}, {"GP": "parts", "ACI": "parts"})
    assert bl.settled_buy_now(days) == ["GP"]  # ACI is Buy now for one close only


def test_joining_the_list_at_buy_now_counts():
    days = _days({"NEW": "now"}, {"NEW": "now"}, {})
    assert bl.settled_buy_now(days) == ["NEW"]


def test_buy_now_quiet_without_labels_or_on_a_mass_turn():
    assert bl.settled_buy_now(_days({"GP": "now"}, {"GP": "now"})) == []
    old = _days({"GP": "now"}, {"GP": "now"}, {"GP": "wait"})
    old[2].pop("labels")
    assert bl.settled_buy_now(old) == []
    # The day before the caps went held only some of the passers: quiet.
    capped = _days({"GP": "now"}, {"GP": "now"}, {})
    capped[2].pop("uncapped")
    assert bl.settled_buy_now(capped) == []
    n = bl.BUY_NOW_QUIET_MIN
    many = {f"C{i}": "now" for i in range(n)}
    assert bl.settled_buy_now(_days(many, many, {})) == []


def test_buy_now_event_words():
    from backend.services import portfolio_watch as watch

    ch = {"day": "2026-12-04", "word": {"en": "Buy now", "bn": "এখন কেনা যায়"},
          "line": {"en": "Its price looks good.", "bn": "দাম ভালো।"}}
    evs = watch.build_events({"ACI": 10}, {"buy_now": {"GP": ch, "ACI": ch}}, "2026-12-04", watched={"GP"})
    kinds = [(e["code"], e["kind"]) for e in evs]
    assert ("GP", "buy_now") in kinds and ("ACI", "buy_now") not in kinds  # watched, not owned
    e = next(e for e in evs if e["kind"] == "buy_now")
    assert "a share you watch" in e["title_en"] and "Read our analysis" in e["body_en"]
    assert watch.pick_free([e]) is None
    assert watch.push_payload([e])["url"].endswith("#bl-GP")


# --- about the company (2026-12-06) ------------------------------------------

def test_check_words_are_the_grades_own():
    w = bl.check_words(C("A", p1_biz=8.0, p2_health=5.0, p3_moat=3.0, p5_div=7.0))
    assert w == {"p1_biz": "strong", "p2_health": "fair", "p3_moat": "weak", "p5_div": "strong"}


def test_company_line_is_about_the_business_never_the_price():
    line = bl.company_line(C("A", profit_years=(6, 6), interim_eps_yoy_pct=40.0))
    assert line["en"].startswith("A profit every year for 6 years.")
    for c in (C("A"), C("B", profit_years=(9, 10)), C("C", interim_eps_yoy_pct=20.0, div_yield_pct=1.0)):
        en = bl.company_line(c)["en"]
        assert not re.search(r"price|cheap|fair range|years of profit", en, re.I)
        assert bl.company_line(c)["bn"]


def test_company_facts_read_plainly():
    c = C("A", profit_years=(6, 6), cash_per_10k=611, interim_eps_yoy_pct=5.0,
          interim_label_en="3 months to Sep 2026", interim_label_bn="সেপ্টেম্বর 2026 পর্যন্ত 3 মাসে")
    facts = bl.company_facts(c)
    assert [f["en"] for f in facts] == [
        "A profit in each of its last 6 years",
        "A cash dividend in each of its last 5 years, about ৳611 a year on every ৳10,000 before tax",
        "Profit up 5% in the 3 months to Sep 2026, against a year before",
    ]
    for f in facts:
        assert f["bn"] and not re.search(r"[০-৯]", f["bn"])
        assert len(re.findall(r"\d[\d,]*(?:\.\d+)?", f["en"])) <= 3
    # No new profit figure: two facts.
    assert len(bl.company_facts(C("B"))) == 2
