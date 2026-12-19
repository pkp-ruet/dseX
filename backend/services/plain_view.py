"""
"Our view" in plain words (2026-12-07, user: "the whole page language and
design should be very easy to understand, as most our users are minimal
intelligent. do not use lines like 'Keeps ৳24 of every ৳100 it sells'", then
"build the full page" on https://claude.ai/artifact/3DsWF7nvRPXSge7H34vRDL).

``build_plain(inp, sections, parts, vals, rf, changes)`` → the analysis's
``plain`` field: the same analysis as the six parts, said as nine questions a
new investor asks (the ninth, "Can you sell it when you want to?", 2026-12-14), each answered Yes / Okay / No in one big word, one or two
short sentences, one picture, a "For you" line and, where we know it, what it
was a year ago. Then one line of our view, good things and worries, who the
share suits and what would change our view, and the cover's four rows in the
same words, and ``history``: our company and price words month by month.

Writing rules (keep them; `backend/tests/test_plain_view.py` checks some):

* answer first: Yes / No / Okay or one short word;
* short sentences, one idea each;
* no ratios, no "per ৳100", no market words (P/E, EPS, NAV, margin, yield,
  payout, ROE, reserve, equity): compare with other companies or with last
  year instead, and say money as real taka on a real amount (100 shares);
* three tones only: good (green), okay (yellow), bad (red); "none" when we
  can't answer;
* never Buy or Sell: the stock page is analysis only (2026-11-24).

Pure. Built from the analysis's own parts (with their private working
fields) and the report's sections, so it never says something they don't.
JSON shape: ``frontend/lib/stock-report.ts`` ``PlainView`` — keep in step.
"""
from __future__ import annotations

import math
from datetime import date
from typing import Optional

from backend.services import stock_report as sr
from backend.services.tiers import tier_key

bi = sr.bi
_f = sr._f

# Profit this year: up past GROWING (10%) is "Yes"; under SAME (3%) either way
# is "about the same" (the results page's own bands).
GROWING = sr.GROWING_PCT
SAME = sr.SAME_PROFIT_PCT
TAX = sr.DIV_TAX_PCT
GOOD_MAX = 3
WORRY_MAX = 3
SHARES = 100   # "with 100 shares you get …"
FALL_SAY_PCT = 25   # latest results down this much: "good profit" says so (the signal's value-trap line)

_MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_MON_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট",
           "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]


def _day(iso: Optional[str]) -> Optional[tuple[str, str]]:
    """"3 Dec" / "3 ডিসেম্বর" from an ISO date."""
    try:
        d = date.fromisoformat(str(iso)[:10])
    except (TypeError, ValueError):
        return None
    return f"{d.day} {_MON_EN[d.month - 1]}", f"{d.day} {_MON_BN[d.month - 1]}"


def _tk(v: float) -> str:
    return f"৳{v:,.0f}" if abs(v - round(v)) < 0.005 else f"৳{v:,.2f}"


def _cr(v: float) -> dict:
    """A crore figure for a bar: ৳2,025 cr / ৳85 lakh."""
    a, sign = abs(v), "-" if v < 0 else ""
    if a < 1:
        s = f"{a * 100:,.0f}"
        return bi(f"{sign}৳{s} lakh", f"{sign}৳{s} লাখ")
    s = f"{a:,.0f}" if a >= 10 else f"{a:,.1f}"
    return bi(f"{sign}৳{s} cr", f"{sign}৳{s} কোটি")


def _q(key: str, q: dict, answer: dict, tone: str, say: Optional[dict], *, short: Optional[dict] = None,
       picture: Optional[dict] = None, you: Optional[dict] = None, before: Optional[dict] = None,
       group: Optional[str] = None, note: Optional[dict] = None) -> dict:
    """One question. ``group`` ties shorts that say the same thing (a loss
    shows in profit, growth and cash): only the first reaches the worries.
    ``note`` is a boxed line under the picture (the dividend estimate)."""
    return {"key": key, "q": q, "answer": answer, "tone": tone, "say": say, "picture": picture,
            "you": you, "before": before, "note": note, "_short": short, "_group": group}


def _join(*s: Optional[dict]) -> Optional[dict]:
    xs = [x for x in s if x]
    if not xs:
        return None
    return bi(" ".join(x["en"] for x in xs), " ".join(x["bn"] for x in xs))


def _check(vals: dict, key: str) -> Optional[str]:
    """A check's band: strong / fair / weak, None when not measured."""
    v = vals.get(key)
    if v is None:
        return None
    return "strong" if v >= sr.STRONG_AT else "weak" if v < sr.WEAK_BELOW else "fair"


SAME_BUSINESS = ("companies in the same business", "একই ব্যবসার কোম্পানি")


# ---------------------------------------------------------------- 1 · good profit?

def _q_profit(sections: dict, parts: dict, vals: dict) -> dict:
    q = bi("Does it make good profit?", "ভালো মুনাফা করে?")
    p = parts.get("profit") or {}
    series = p.get("series") or []
    last = series[-1]["value"] if series else None
    ty = sections.get("this_year") or {}
    loss_now = (last is not None and last < 0) or (ty.get("word") or {}).get("en") == "Loss"
    if loss_now:
        return _q("profit", q, bi("No, a loss", "না, লোকসান"), "bad",
                  bi("It lost money in its latest results.", "সর্বশেষ আর্থিক ফলে কোম্পানি লোকসান করেছে।"),
                  short=bi("It is making a loss", "লোকসানে চলছে"), group="loss",
                  you=bi("A company that is losing money can't pay a steady dividend.",
                         "লোকসানি কোম্পানি নিয়মিত ডিভিডেন্ড দিতে পারে না।"))
    ranks = {r["label"]["en"]: r for r in (sections.get("sector") or {}).get("ranks") or []}
    marg = ranks.get("Profit kept from sales")
    band = _check(vals, "p1_biz")
    picture = None
    if marg and marg.get("of", 0) >= 3:
        r, n = marg["rank"], marg["of"]
        picture = {"kind": "place", "rank": r, "of": n,
                   "label": bi(f"No. {r} of {n} {SAME_BUSINESS[0]}", f"একই ব্যবসার {n}টি কোম্পানির মধ্যে {r} নম্বর")}
        if r <= max(1, math.ceil(n / 4)):
            ans, tone = bi("Yes, a lot", "হ্যাঁ, বেশ ভালো"), "good"
            say = bi("It makes more profit from its sales than most companies in the same business.",
                     "একই ব্যবসার বেশিরভাগ কোম্পানির চেয়ে বেশি লাভজনক।")
        elif r <= math.ceil(n / 2):
            ans, tone = bi("Yes", "হ্যাঁ"), "good"
            say = bi("It makes more profit from its sales than about half the companies in the same business.",
                     "একই ব্যবসার প্রায় অর্ধেক কোম্পানির চেয়ে বেশি লাভজনক।")
        elif r <= math.ceil(n * 3 / 4):
            ans, tone = bi("Some", "মোটামুটি"), "okay"
            say = bi("It makes less profit from its sales than most companies in the same business.",
                     "একই ব্যবসার বেশিরভাগ কোম্পানির চেয়ে কম লাভজনক।")
        else:
            ans, tone = bi("Only a little", "সামান্য"), "bad" if band == "weak" else "okay"
            say = bi("It makes less profit from its sales than almost every company in the same business.",
                     "একই ব্যবসার প্রায় সব কোম্পানির চেয়ে কম লাভজনক।")
    elif band == "strong":
        ans, tone = bi("Yes", "হ্যাঁ"), "good"
        say = bi("On our checks, its profit is strong.", "মুনাফার দিক থেকে কোম্পানিটি শক্তিশালী।")
    elif band == "weak":
        ans, tone = bi("Little", "সামান্য"), "bad"
        say = bi("On our checks, its profit is weak.", "মুনাফার দিক থেকে কোম্পানিটি দুর্বল।")
    elif band == "fair":
        ans, tone = bi("Some", "মোটামুটি"), "okay"
        say = bi("On our checks, its profit is fair, not strong.", "মুনাফা মোটামুটি, শক্তিশালী বলা যায় না।")
    else:
        return _q("profit", q, bi("Can't say", "বলা যাচ্ছে না"), "none",
                  bi("We don't have enough of its accounts to judge this yet.", "বিচার করার মতো যথেষ্ট আর্থিক হিসাব এখনো পাওয়া যায়নি।"))
    # A strong record beside a sharp fall in the latest results says both
    # (2026-12-11, user: "say both in words"; the grade still reads 5 years).
    ty = sections.get("this_year") or {}
    drop = ty.get("_pct")
    if tone == "good" and drop is not None and -400 < drop <= -FALL_SAY_PCT:
        down = round(-drop)
        say = _join(say, bi(f"But its latest results show profit down {down}% from a year earlier.",
                            f"তবে সর্বশেষ আর্থিক ফলে মুনাফা আগের বছরের একই সময়ের চেয়ে {down}% কমেছে।"))
    you = {"good": bi("Even when costs go up, it can still make a profit.", "খরচ বাড়লেও মুনাফা ধরে রাখার সামর্থ্য আছে।"),
           "okay": bi("If costs go up, its profit can shrink quickly.", "খরচ বাড়লে মুনাফা দ্রুত কমে যেতে পারে।"),
           "bad": bi("Little profit leaves little room for a dividend.", "মুনাফা কম থাকায় ডিভিডেন্ড দেওয়ার সুযোগও সীমিত।")}[tone]
    short = {"good": bi("Makes more profit than most companies like it", "একই ব্যবসার বেশিরভাগ কোম্পানির চেয়ে বেশি লাভজনক"),
             "okay": bi("Makes less profit than most companies like it", "একই ব্যবসার বেশিরভাগ কোম্পানির চেয়ে কম লাভজনক"),
             "bad": bi("Makes very little profit", "মুনাফা খুবই কম")}[tone]
    return _q("profit", q, ans, tone, say, short=short, picture=picture, you=you)


# ---------------------------------------------------------------- 2 · going up?

def _growth_words(pct: float) -> tuple[dict, str, dict]:
    """(answer, tone, "this year …" sentence) for a profit change."""
    if pct >= 25:
        return bi("Yes", "হ্যাঁ"), "good", bi("This year it went up a lot.", "এ বছর অনেক বেড়েছে।")
    if pct >= GROWING:
        return bi("Yes", "হ্যাঁ"), "good", bi("This year it went up.", "এ বছর বেড়েছে।")
    if pct >= SAME:
        return bi("Yes, slowly", "হ্যাঁ, ধীরগতিতে"), "okay", bi("This year it went up only a little.", "এ বছর সামান্য বেড়েছে।")
    if pct > -SAME:
        return bi("Not really", "তেমন নয়"), "okay", bi("This year it is about the same.", "এ বছর প্রায় অপরিবর্তিত।")
    if pct > -GROWING:
        return bi("Down a little", "কিছুটা কমেছে"), "okay", bi("This year it went down a little.", "এ বছর কিছুটা কমেছে।")
    return bi("No, going down", "না, কমছে"), "bad", bi("This year it went down.", "এ বছর কমেছে।")


def _q_growth(sections: dict, parts: dict) -> dict:
    q = bi("Is the profit going up?", "মুনাফা কি বাড়ছে?")
    p = parts.get("profit") or {}
    series = [(s["year"], s["value"]) for s in p.get("series") or []]
    ty = sections.get("this_year") or {}
    pct = ty.get("_pct")
    if pct is not None and abs(pct) > 400:
        pct = None
    full = bool(ty.get("_full_year"))
    loss_now = bool(series and series[-1][1] < 0) or (ty.get("word") or {}).get("en") == "Loss"
    picture = ({"kind": "years", "unit": "none",
                "bars": [{"year": y, "value": v, "bad": v < 0} for y, v in series[-6:]]}
               if len(series) >= 3 else None)
    n = len(series)
    ups = sum(1 for a, b in zip(series, series[1:]) if b[1] > a[1])
    # Total profit, in taka (the series): profit a share can dip in a year of
    # bonus shares while the total rises (KOHINOOR 2023, 2026-12-19 review).
    s1 = (bi(f"Its total profit went up in {ups} of the last {n - 1} years.", f"গত {n - 1} বছরের মধ্যে {ups} বছর মোট মুনাফা বেড়েছে।")
          if n >= 3 else None)
    # A year earlier: the last full year's change (when this year is a
    # quarter, that is the newest yearly figure; when it is a full year, the
    # one before it).
    # Placed by the result's own fiscal year, never by the series' end: the
    # accounts could stop a year short, and "In 2024 profit went up" was said
    # beside FY2026 results (OLYMPIC, 2026-12-09).
    before = None
    pos = {y: i for i, (y, _) in enumerate(series)}
    fy = ty.get("_fy_year")
    if fy is not None:
        i = pos.get(fy - 1)   # the newest full year before this result
        pair = (series[i - 1], series[i]) if i is not None and i >= 1 else None
    else:
        pair = (series[-3], series[-2]) if full and n >= 3 else (series[-2], series[-1]) if not full and n >= 2 else None
    if pair and pair[0][1] > 0:
        ch = (pair[1][1] - pair[0][1]) / pair[0][1] * 100
        if ch >= GROWING:
            before = bi(f"In {pair[1][0]} profit went up.", f"{pair[1][0]} সালে মুনাফা বেড়েছিল।")
        elif ch > -SAME:
            before = bi(f"In {pair[1][0]} it was about the same.", f"{pair[1][0]} সালে মুনাফা প্রায় অপরিবর্তিত ছিল।") if ch < SAME \
                else bi(f"In {pair[1][0]} it went up a little.", f"{pair[1][0]} সালে মুনাফা সামান্য বেড়েছিল।")
        else:
            before = bi(f"In {pair[1][0]} profit went down.", f"{pair[1][0]} সালে মুনাফা কমেছিল।")
    if loss_now:
        return _q("growth", q, bi("No, a loss", "না, লোকসান"), "bad",
                  _join(s1, bi("Now it is losing money.", "এখন লোকসান গুনছে।")),
                  short=bi("Profit has turned into a loss", "মুনাফা থেকে লোকসানে নেমেছে"), picture=picture, group="loss",
                  you=bi("If the losses go on, the dividend can stop.", "লোকসান অব্যাহত থাকলে ডিভিডেন্ড বন্ধ হয়ে যেতে পারে।"),
                  before=before)
    if pct is not None:
        ans, tone, s2 = _growth_words(pct)
        if not full:
            s2 = bi(s2["en"].replace("This year", "This year so far"), s2["bn"].replace("এ বছর", "এ বছর এখন পর্যন্ত"))
    elif n >= 2 and series[0][1] > 0:
        ch = (series[-1][1] - series[0][1]) / series[0][1] * 100
        ans, tone, _s = _growth_words(ch / max(1, n - 1))
        s2 = None
    else:
        return _q("growth", q, bi("Can't say", "বলা যাচ্ছে না"), "none",
                  bi("We don't have enough years of its accounts yet.", "যথেষ্ট বছরের আর্থিক হিসাব এখনো পাওয়া যায়নি।"), picture=picture)
    you = {"good": bi("A growing profit can mean a bigger dividend later.", "মুনাফা বাড়লে পরে ডিভিডেন্ডও বাড়তে পারে।"),
           "okay": bi("Don't expect fast growth. Watch the next result.", "দ্রুত প্রবৃদ্ধির আশা না করাই ভালো। পরের আর্থিক ফলের দিকে নজর রাখুন।"),
           "bad": bi("If profit keeps falling, the dividend can fall too.", "মুনাফা কমতে থাকলে ডিভিডেন্ডও কমতে পারে।")}[tone]
    short = {"good": bi("Profit is going up", "মুনাফা বাড়ছে"),
             "okay": (bi("Profit is growing slowly", "মুনাফা ধীরগতিতে বাড়ছে") if ans["en"] == "Yes, slowly"
                      else bi("Profit is not growing", "মুনাফা বাড়ছে না")),
             "bad": bi("Profit is falling", "মুনাফা কমছে")}[tone]
    # A jump that its own business didn't make (stock_report.build_core):
    # say it may not repeat (2026-12-11, user: "leave the grade, say it").
    core = sections.get("core") or {}
    s3 = None
    if core.get("one_off") and series and core.get("year") == series[-1][0]:
        s3 = bi(f"In {core['year']} profit jumped while its own business earned about the same, "
                "so part of that jump may not repeat.",
                f"{core['year']} সালে মুনাফা অনেক বেড়েছে, কিন্তু মূল ব্যবসার আয় প্রায় একই ছিল। "
                "তাই ওই বৃদ্ধির একটি অংশ আবার না-ও আসতে পারে।")
    return _q("growth", q, ans, tone, _join(s1, s2, s3), short=short, picture=picture, you=you, before=before)


# ---------------------------------------------------------------- 3 · real money?

def _q_cash(inp: dict, sections: dict) -> Optional[dict]:
    ca = sections.get("cash")
    if not ca or not ca.get("years"):
        return None   # banks, finance companies, insurers: not measured this way
    q = bi("Did the money really come in?", "মুনাফা কি নগদে এসেছে?")
    if (ca.get("word") or {}).get("en") == "No profit":
        return _q("cash", q, bi("No profit", "মুনাফা নেই"), "bad",
                  bi("It made a loss, so there was no profit to bring in.", "কোম্পানি লোকসান করেছে, তাই নগদে আসার মতো মুনাফা ছিল না।"),
                  short=bi("No profit to bring in as cash", "নগদে আসার মতো মুনাফা নেই"), group="loss")
    last = ca["years"][-1]
    r, y = last["ratio"], last["year"]
    if r < 0:
        ans, tone = bi("No", "না"), "bad"
        say = bi("More cash went out of the business than came in, even with a profit.",
                 "মুনাফা দেখালেও ব্যবসায় যত নগদ এসেছে, তার চেয়ে বেশি খরচ হয়ে গেছে।")
    elif r >= 95:
        ans, tone = bi("Yes", "হ্যাঁ"), "good"
        say = bi("All the profit it showed came in as real cash.", "ঘোষিত মুনাফার পুরোটাই নগদে এসেছে।")
    elif r >= sr.CASH_ALMOST_ALL:
        ans, tone = bi("Yes", "হ্যাঁ"), "good"
        say = bi("Almost all the profit it showed came in as real cash.", "ঘোষিত মুনাফার প্রায় পুরোটাই নগদে এসেছে।")
    elif r >= sr.CASH_STRONG_RATIO:
        ans, tone = bi("Yes", "হ্যাঁ"), "good"
        say = bi("Most of the profit it showed came in as real cash.", "ঘোষিত মুনাফার বেশিরভাগই নগদে এসেছে।")
    elif r >= 60:
        ans, tone = bi("Mostly", "বেশিরভাগ"), "okay"
        say = bi("Most of the profit it showed came in as real cash.", "ঘোষিত মুনাফার বেশিরভাগই নগদে এসেছে।")
    elif r >= 25:
        ans, tone = bi("Only part", "আংশিক"), "okay"
        say = bi("Only part of the profit it showed came in as cash.", "ঘোষিত মুনাফার কেবল একটি অংশ নগদে এসেছে।")
    else:
        ans, tone = bi("Very little", "খুব কম"), "bad"
        say = bi("Very little of the profit it showed came in as cash.", "ঘোষিত মুনাফার খুব সামান্যই নগদে এসেছে।")
    picture = None
    ext = next((e for e in inp.get("extended_financials") or [] if str(e.get("year")) == str(y)), None)
    if ext and last.get("basis") == "accounts":
        npv, cfv = _f(ext.get("net_profit")), _f(ext.get("operating_cf"))
        if npv and npv > 0 and cfv is not None:
            npc, cfc = npv / 1e7, cfv / 1e7
            top = max(npc, cfc, 0.01)
            picture = {"kind": "bars", "year": y, "rows": [
                {"label": bi("Profit it showed", "ঘোষিত মুনাফা"), "share": round(npc / top, 3), "text": _cr(npc), "tone": "neutral"},
                {"label": bi("Cash that came in", "নগদে এসেছে"), "share": round(max(cfc, 0) / top, 3), "text": _cr(cfc),
                 "tone": "good" if tone == "good" else "bad" if tone == "bad" else "okay"},
            ]}
    usual = ca.get("usual")
    before = None
    if usual is not None:
        if r < usual - 10:
            before = bi("Other years, more of its profit came in as cash.", "আগের বছরগুলোতে মুনাফার বড় অংশ নগদে এসেছিল।")
        elif r > usual + 10:
            before = bi("Better than its other years.", "অন্য বছরগুলোর চেয়ে ভালো।")
        else:
            before = bi("About the same as its other years.", "অন্য বছরগুলোর মতোই।")
    you = {"good": bi("Its dividend is paid from real money, not from figures on paper.", "ডিভিডেন্ড দেওয়া হচ্ছে নগদ আয় থেকে, শুধু হিসাবের খাতা থেকে নয়।"),
           "okay": bi("Part of the profit is still on paper. Check again next year.", "মুনাফার একটি অংশ এখনো নগদে আসেনি। আগামী বছর বিষয়টি আবার দেখে নিন।"),
           "bad": bi("Profit on paper can't pay a dividend for long.", "নগদহীন মুনাফা দিয়ে বেশি দিন ডিভিডেন্ড দেওয়া যায় না।")}[tone]
    short = {"good": bi("Its profit comes in as real cash", "মুনাফা নগদে আসে"),
             "okay": (bi("Not all of its profit came in as cash", "মুনাফার সবটা নগদে আসেনি") if ans["en"] == "Mostly"
                      else bi("Only part of its profit came in as cash", "মুনাফার কিছু অংশই নগদে এসেছে")),
             "bad": bi("Its profit is not coming in as cash", "মুনাফা নগদে আসছে না")}[tone]
    return _q("cash", q, ans, tone, say, short=short, picture=picture, you=you, before=before)


# ---------------------------------------------------------------- 4 · loans

def _q_loans(inp: dict, vals: dict) -> Optional[dict]:
    sc = inp.get("sector_class") or "GENERAL"
    row = inp.get("score_row") or {}
    if sc in sr._FINANCIALS:
        band = _check(vals, "p2_health")
        if band is None:
            return None
        if sc in sr._LENDERS:
            q = bi("Does it have enough of its own money?", "নিজস্ব মূলধন কি যথেষ্ট?")
            base = bi("A bank lends other people's money. Its own money is the cushion if loans go bad.",
                      "ব্যাংক আমানতকারীদের টাকা ঋণ দেয়। ঋণ খেলাপি হলে নিজস্ব মূলধনই তার সুরক্ষা।")
        else:
            q = bi("Is its money safe?", "আর্থিক অবস্থা কি নিরাপদ?")
            base = None
        ans, tone, s2 = {
            "strong": (bi("Yes", "হ্যাঁ"), "good", bi("On our checks it has more than most.", "বেশিরভাগ প্রতিষ্ঠানের চেয়ে ভালো অবস্থানে আছে।")),
            "fair": (bi("Just enough", "মোটামুটি"), "okay", bi("On our checks it has about enough.", "অবস্থান মোটামুটি।")),
            "weak": (bi("No", "না"), "bad", bi("On our checks it has less than it should.", "প্রয়োজনের তুলনায় দুর্বল অবস্থানে আছে।")),
        }[band]
        you = {"good": bi("It can take a few bad years without trouble.", "কয়েকটি খারাপ বছরও সামাল দিতে পারবে।"),
               "okay": bi("A few bad years would hurt it.", "পরপর কয়েকটি খারাপ বছর গেলে ক্ষতিগ্রস্ত হতে পারে।"),
               "bad": bi("If many loans go bad, it can get into trouble.", "অনেক ঋণ খেলাপি হলে বিপদে পড়তে পারে।")}[tone]
        short = {"good": bi("Has a strong cushion of its own money", "নিজস্ব মূলধনের শক্ত ভিত আছে"),
                 "okay": bi("Its own money cushion is only just enough", "নিজস্ব মূলধন কোনোরকমে যথেষ্ট"),
                 "bad": bi("Its own money cushion is thin", "নিজস্ব মূলধন কম")}[tone]
        return _q("loans", q, ans, tone, _join(base, s2), short=short, you=you)

    q = bi("Does it have big loans?", "ঋণের বোঝা কি বেশি?")
    loan, res = _f(inp.get("loan_mn")), _f(inp.get("reserve_mn"))
    if loan is None:
        return None
    mcap = _f(row.get("mcap_mn"))
    r = loan / res if (res and res > 0 and loan > 0) else None
    if loan <= 0:
        ans, tone, say = bi("No", "না"), "good", bi("It has no loans.", "কোনো ঋণ নেই।")
        short = bi("No loans", "কোনো ঋণ নেই")
    elif r is not None and r < 0.1:
        ans, tone, say = bi("No", "না"), "good", bi("It has almost no loans. It runs on its own money.",
                                                    "ঋণ প্রায় নেই; ব্যবসা চলে নিজস্ব অর্থে।")
        short = bi("Almost no loans", "ঋণ প্রায় নেই")
    elif r is not None and r < 0.5:
        ans, tone, say = bi("Small", "কম"), "good", bi("It has some loans, but much less than the money it has saved.",
                                                        "কিছু ঋণ আছে, তবে সঞ্চিত মুনাফার চেয়ে অনেক কম।")
        short = bi("Small loans", "ঋণ কম")
    elif r is not None and r <= 1:
        ans, tone, say = bi("Quite big", "বেশ বড়"), "okay", bi("Its loans are more than half the money it has saved.",
                                                               "ঋণ সঞ্চিত মুনাফার অর্ধেকের বেশি।")
        short = bi("Quite big loans", "ঋণ বেশ বড়")
    elif r is not None:
        ans, tone, say = bi("Yes, big", "হ্যাঁ, বড়"), "bad", bi("Its loans are bigger than all the money it has saved.",
                                                               "ঋণ পুরো সঞ্চিত মুনাফার চেয়েও বেশি।")
        short = bi("Big loans", "বড় ঋণ")
    else:
        ans, tone, say = bi("Yes", "হ্যাঁ"), "bad", bi("It has loans, and no saved money to set against them.",
                                                       "ঋণ আছে, কিন্তু কোনো সঞ্চিত মুনাফা নেই।")
        short = bi("Loans with no savings", "ঋণ আছে, সঞ্চিত মুনাফা নেই")
    if loan > 0 and mcap and mcap > 0 and loan > mcap:
        tone, ans = "bad", bi("Yes, very big", "হ্যাঁ, অনেক বড়")
        say = _join(say, bi("They are bigger than the whole company's value on the market.", "ঋণ কোম্পানির পুরো বাজারমূল্যের চেয়েও বেশি।"))
        short = bi("Loans bigger than the company's value", "ঋণ বাজারমূল্যের চেয়েও বেশি")
    picture = None
    if loan > 0 and res and res > 0:
        top = max(loan, res)
        picture = {"kind": "bars", "rows": [
            {"label": bi("Loans", "ঋণ"), "share": round(loan / top, 3), "text": _cr(loan / 10.0), "tone": "bad" if tone == "bad" else "okay" if tone == "okay" else "neutral"},
            {"label": bi("Money it has saved", "সঞ্চিত মুনাফা"), "share": round(res / top, 3), "text": _cr(res / 10.0), "tone": "good"},
        ]}
    you = {"good": bi("Bank interest going up will not hurt it much.", "সুদের হার বাড়লেও তেমন ক্ষতি হবে না।"),
           "okay": bi("If bank interest goes up, its profit can fall.", "সুদের হার বাড়লে মুনাফা কমতে পারে।"),
           "bad": bi("Big loans can eat its profit and stop the dividend.", "বড় ঋণের সুদে মুনাফা কমে যেতে পারে, ডিভিডেন্ডও বন্ধ হতে পারে।")}[tone]
    return _q("loans", q, ans, tone, say, short=short, picture=picture, you=you)


# ---------------------------------------------------------------- 5 · better than others?

_RANK_LABELS = (
    ("Sales", bi("Size", "আকার")),
    ("Profit kept from sales", bi("Profit", "মুনাফা")),
    ("Profit growth", bi("Growth", "বৃদ্ধি")),
)


def _q_rivals(inp: dict, sections: dict, vals: dict, peers: Optional[dict]) -> Optional[dict]:
    q = bi("Is it better than others like it?", "প্রতিযোগীদের চেয়ে কি এগিয়ে?")
    ranks = {r["label"]["en"]: r for r in (sections.get("sector") or {}).get("ranks") or []}
    sales = ranks.get("Sales")
    band = _check(vals, "p3_moat")
    stronger = [r for r in (peers or {}).get("rows") or [] if not r.get("self")]
    me = next((r for r in (peers or {}).get("rows") or [] if r.get("self")), None)
    order = {"weak": 0, "fair": 1, "good": 2}
    n_stronger = sum(1 for r in stronger if me and order.get(r["tone"], 1) > order.get(me["tone"], 1))
    if band is None and not sales:
        return None
    if band == "strong" and n_stronger == 0:
        ans, tone = bi("Yes", "হ্যাঁ"), "good"
    elif band == "weak" or (n_stronger and n_stronger == len(stronger)):
        ans, tone = bi("No", "না"), "bad"
    elif band == "strong":
        ans, tone = bi("Yes, mostly", "অনেকটাই"), "good"
    else:
        ans, tone = bi("About the same", "প্রায় একই"), "okay"
    s1 = None
    if sales:
        r, n = sales["rank"], sales["of"]
        if r == 1:
            s1 = bi(f"It is the biggest of {n} {SAME_BUSINESS[0]}.", f"একই ব্যবসার {n}টি কোম্পানির মধ্যে সবচেয়ে বড়।")
        elif r <= 3:
            s1 = bi(f"It is No. {r} in size among {n} {SAME_BUSINESS[0]}.", f"একই ব্যবসার {n}টি কোম্পানির মধ্যে আকারে {r} নম্বরে।")
        elif r <= max(5, math.ceil(n / 4)):
            s1 = bi("It is one of the bigger companies in its business.", "নিজের ব্যবসায় বড় কোম্পানিগুলোর একটি।")
        elif r <= math.ceil(n / 2):
            s1 = bi("It is a middle-sized company in its business.", "নিজের ব্যবসায় মাঝারি আকারের কোম্পানি।")
        else:
            s1 = bi("It is one of the smaller companies in its business.", "নিজের ব্যবসায় ছোট কোম্পানিগুলোর একটি।")
    s2 = None
    if stronger:
        if n_stronger == 0:
            s2 = bi("None of its closest rivals is in a stronger group.", "নিকটতম প্রতিযোগীদের কেউই এর চেয়ে শক্তিশালী নয়।")
        else:
            codes = [r["code"] for r in stronger if me and order.get(r["tone"], 1) > order.get(me["tone"], 1)]
            s2 = bi(f"Stronger than it: {', '.join(codes)}.", f"এর চেয়ে শক্তিশালী: {', '.join(codes)}।")
    picture = None
    rows = []
    for key, label in _RANK_LABELS:
        rk = ranks.get(key)
        if rk and rk.get("of", 0) >= 3:
            rows.append({"label": label, "rank": rk["rank"], "of": rk["of"],
                         "tone": "good" if rk["rank"] <= math.ceil(rk["of"] / 4) else "bad" if rk["rank"] > math.ceil(rk["of"] * 3 / 4) else "okay"})
    if rows:
        picture = {"kind": "ranks", "rows": rows}
    you = {"good": bi("A leader in its business is usually safer in bad times.", "নিজের ব্যবসায় শীর্ষে থাকা কোম্পানি দুঃসময়ে সাধারণত বেশি টেকসই।"),
           "okay": bi("Nothing special against its rivals.", "প্রতিযোগীদের তুলনায় বিশেষ কোনো সুবিধা নেই।"),
           "bad": bi("Others in the same business are doing better.", "একই ব্যবসার অন্যরা এর চেয়ে ভালো করছে।")}[tone]
    short = {"good": bi("Ahead of others in its business", "নিজের ব্যবসায় অন্যদের চেয়ে এগিয়ে"),
             "okay": bi("About the same as others in its business", "নিজের ব্যবসায় অন্যদের মতোই"),
             "bad": bi("Behind others in its business", "নিজের ব্যবসায় অন্যদের চেয়ে পিছিয়ে")}[tone]
    return _q("rivals", q, ans, tone, _join(s1, s2), short=short, picture=picture, you=you)


# ---------------------------------------------------------------- 6 · dividend

def _q_dividend(sections: dict) -> dict:
    q = bi("Will the dividend continue?", "ডিভিডেন্ড কি অব্যাহত থাকবে?")
    dv = sections.get("dividend") or {}
    hist = dv.get("history") or []
    vals = [h["cash_ps"] for h in hist]
    n, k = len(vals), len([x for x in vals if x > 0])
    cur = dv.get("_cur")
    picture = ({"kind": "years", "unit": "tk", "bars": [{"year": h["year"], "value": h["cash_ps"], "bad": h["cash_ps"] <= 0}
                                                       for h in hist[-5:]]}
               if n >= 2 else None)
    if not cur:
        if k:
            return _q("dividend", q, bi("Not this year", "এ বছর না"), "bad",
                      _join(bi("It gave no cash dividend for its latest year.", "সর্বশেষ বছরে কোনো নগদ ডিভিডেন্ড দেয়নি।"),
                            bi(f"It gave cash in {k} of the last {n} years.", f"গত {n} বছরের মধ্যে {k} বছর নগদ ডিভিডেন্ড দিয়েছে।")),
                      short=bi("No cash dividend this year", "এ বছর নগদ ডিভিডেন্ড নেই"), picture=picture,
                      you=bi("Not a share for a steady dividend right now.", "নিয়মিত ডিভিডেন্ডের জন্য শেয়ারটি এ মুহূর্তে উপযুক্ত নয়।"))
        return _q("dividend", q, bi("No dividend", "ডিভিডেন্ড নেই"), "bad",
                  bi("It has not given a cash dividend in the years we can check.", "আমাদের কাছে থাকা কোনো বছরেই নগদ ডিভিডেন্ড দেয়নি।"),
                  short=bi("No regular cash dividend", "নিয়মিত নগদ ডিভিডেন্ড নেই"),
                  you=bi("Not a share for dividend income.", "ডিভিডেন্ড আয়ের জন্য শেয়ারটি উপযুক্ত নয়।"))
    level = (dv.get("safety") or {}).get("level")
    if level == "safe" or (level is None and k == n and n >= 3):
        ans, tone = bi("Most likely", "সম্ভবত হ্যাঁ"), "good"
    elif level == "risk":
        ans, tone = bi("At risk", "ঝুঁকিতে"), "bad"
    else:
        ans, tone = bi("Maybe", "হয়তো"), "okay"
    s1 = (bi(f"It gave cash every year for the last {n} years.", f"টানা {n} বছর নগদ ডিভিডেন্ড দিয়েছে।") if n >= 3 and k == n
          else bi(f"It gave cash in {k} of the last {n} years.", f"গত {n} বছরের মধ্যে {k} বছর নগদ ডিভিডেন্ড দিয়েছে।") if n >= 2 else None)
    prev = vals[-2] if n >= 2 else None
    # The years by name (2026-12-19 review: in Dec 2026 "last year ৳1.75" was
    # PRIMEBANK's 2024 dividend, "this year" its 2025 one).
    cur_y = dv.get("year") or (hist[-1]["year"] if hist else None)
    prev_y = hist[-2]["year"] if n >= 2 else None
    s2 = None
    if prev is not None and prev > 0:
        if cur > prev * 1.02:
            s2 = bi(f"For {cur_y} it gave more than for {prev_y}.", f"{cur_y} সালের জন্য {prev_y} সালের চেয়ে বেশি দিয়েছে।")
        elif cur < prev * 0.98:
            s2 = bi(f"For {cur_y} it gave less than for {prev_y}.", f"{cur_y} সালের জন্য {prev_y} সালের চেয়ে কম দিয়েছে।")
        else:
            s2 = bi(f"For {cur_y} it gave the same as for {prev_y}.", f"{cur_y} সালের জন্য {prev_y} সালের সমান দিয়েছে।")
    if level == "risk":
        s2 = _join(s2, bi("It may not be able to keep paying this much.", "এই হারে ডিভিডেন্ড দিয়ে যাওয়া কঠিন হতে পারে।"))
    net = cur * SHARES * (1 - TAX / 100)
    you = bi(f"With {SHARES} shares, you get about {_tk(round(net))} a year, after tax.",
             f"{SHARES}টি শেয়ার থাকলে কর বাদে বছরে প্রায় {_tk(round(net))} পাবেন।")
    before = bi(f"For {prev_y}: {_tk(prev)} for each share.", f"{prev_y} সালের জন্য: প্রতি শেয়ারে {_tk(prev)}।") if prev else None
    short = {"good": bi("Dividend every year", "প্রতি বছর ডিভিডেন্ড") if k == n and n >= 3 else bi("A steady dividend", "নিয়মিত ডিভিডেন্ড"),
             "okay": bi("The dividend may change", "ডিভিডেন্ড বদলাতে পারে"),
             "bad": bi("The dividend is at risk", "ডিভিডেন্ড ঝুঁকিতে")}[tone]
    # Next year, roughly (2026-12-14, user: "build all but 4" on
    # https://claude.ai/artifact/23ZpNruT42iKWVSAPwRuW2): the dividend part's
    # own range at the usual share of profit, drawn as a dashed bar. Not when
    # the dividend is at risk: the usual share is then the thing in doubt.
    note = None
    nr = dv.get("next_range")
    if tone != "bad" and nr and _f(nr.get("low")) and nr["low"] > 0:
        lo, hi = float(nr["low"]), float(nr.get("high") or nr["low"])
        a, b = sr._tk_est(lo), sr._tk_est(hi)
        rng_en, rng_bn = (f"about {a}", f"প্রায় {a}") if a == b else (f"about {a} to {b}", f"প্রায় {a} থেকে {b}")
        note = bi(f"If profit holds, next year's dividend could be {rng_en} a share. "
                  "This is our estimate, not a promise from the company.",
                  f"মুনাফা একই রকম থাকলে আগামী বছর শেয়ারপ্রতি {rng_bn} ডিভিডেন্ড আসতে পারে। "
                  "এটি আমাদের অনুমান, কোম্পানির কোনো প্রতিশ্রুতি নয়।")
        if picture:
            picture["next"] = {"low": round(lo, 2), "high": round(max(lo, hi), 2)}
    return _q("dividend", q, ans, tone, _join(s1, s2), short=short, picture=picture, you=you, before=before,
              note=note)


# ---------------------------------------------------------------- 7 · price

def _q_price(sections: dict, parts: dict, changes: list[dict]) -> Optional[dict]:
    p = parts.get("price")
    if not p:
        return None
    q = bi("Is the price good now?", "বর্তমান দাম কেমন?")
    verdict = p.get("_verdict")
    lv = p.get("levels") or {}
    lo, hi = lv.get("low_below"), lv.get("high_above")
    today = _f((sections.get("price") or {}).get("today"))
    if verdict == "unjudged":
        return _q("price", q, bi("Can't say", "বলা যাচ্ছে না"), "none",
                  bi("It made a loss, so we can't judge its price.", "কোম্পানি লোকসানে থাকায় দাম বিচার করা সম্ভব নয়।"),
                  you=bi("We judge the price again once it makes a profit.", "মুনাফায় ফিরলে দাম আবার বিচার করা হবে।"))
    if verdict == "cheap":
        ans, tone = bi("Cheap", "সস্তা"), "good"
        say = bi("The price is low for what the company earns.", "কোম্পানির আয়ের তুলনায় দাম কম।")
        s2 = bi(f"Over {sr.money(lo)} it would no longer be cheap.", f"{sr.money(lo)}-এর ওপরে গেলে আর সস্তা থাকবে না।") if lo else None
        you = bi("You pay less than we think it is worth.", "আমাদের হিসাবে ন্যায্য দামের চেয়ে কম দিচ্ছেন।")
        short = bi("The price is low now", "দাম এখন কম")
    elif verdict == "fair":
        ans, tone = bi("Okay", "ন্যায্য"), "okay"
        say = bi("Not cheap, not costly.", "সস্তাও নয়, দামিও নয়।")
        s2 = (bi(f"Under {sr.money(lo)} would be cheap. Over {sr.money(hi)} would be costly.",
                 f"{sr.money(lo)}-এর নিচে নামলে সস্তা, {sr.money(hi)}-এর ওপরে গেলে দামি।") if lo and hi else None)
        you = bi("Not a bargain today, and not too costly either.", "আজকের দামে বিশেষ সুযোগ নেই, আবার অতিরিক্ত দামও নয়।")
        short = None
    elif verdict == "expensive":
        ans, tone = bi("Costly", "দামি"), "bad"
        say = bi("The price is high for what the company earns.", "কোম্পানির আয়ের তুলনায় দাম বেশি।")
        s2 = bi(f"Under {sr.money(hi)} it would be okay again.", f"{sr.money(hi)}-এর নিচে নামলে আবার ন্যায্য দামে আসবে।") if hi else None
        you = bi("You pay more than we think it is worth.", "আমাদের হিসাবে ন্যায্য দামের চেয়ে বেশি দিচ্ছেন।")
        short = bi("The price is high now", "দাম এখন বেশি")
    else:
        return None
    picture = ({"kind": "scale", "low": round(lo, 2), "high": round(hi, 2), "today": round(today, 2) if today else None}
               if lo and hi and lo < hi else None)
    before = None
    pc = next((c for c in changes if c.get("kind") == "price"), None)
    if pc:
        d = _day(pc.get("date"))
        if d:
            before = bi(f"We changed our view of the price on {d[0]}.", f"{d[1]} তারিখে দাম নিয়ে আমাদের মূল্যায়ন বদলেছে।")
    return _q("price", q, ans, tone, _join(say, s2), short=short, picture=picture, you=you, before=before)


# ---------------------------------------------------------------- 8 · danger

def _q_danger(rf: Optional[dict]) -> Optional[dict]:
    if not rf:
        return None
    q = bi("Any danger?", "কোনো ঝুঁকি আছে?")
    c = rf["counts"]
    red, amber, n = c["red"], c["amber"], c["checks"]
    items = []
    for x in rf.get("checks") or []:
        if x["level"] in ("red", "amber") and len(items) < 4:
            items.append({"tone": "bad" if x["level"] == "red" else "okay", "text": x["detail"]})
    fine = bi("Everything else on our safety checks looks fine.", "অন্য সব নিরাপত্তা মানদণ্ডে কোনো সমস্যা নেই।") if (red or amber) else None
    if red:
        ans, tone = bi(f"{red} serious", f"{red}টি গুরুতর"), "bad"
        say = (bi("Yes, a serious problem.", "হ্যাঁ, একটি গুরুতর সমস্যা আছে।") if red == 1
               else bi(f"Yes, {red} serious problems.", f"হ্যাঁ, {red}টি গুরুতর সমস্যা আছে।"))
        you = bi("A serious problem can hurt the price and the dividend.", "গুরুতর সমস্যা দাম ও ডিভিডেন্ড দুটোকেই ক্ষতিগ্রস্ত করতে পারে।")
    elif amber:
        ans, tone = bi(f"{amber} small", f"{amber}টি ছোট"), "okay"
        say = (bi("Nothing serious. One small thing to watch.", "গুরুতর কিছু নেই, তবে একটি ছোট বিষয়ে নজর রাখা দরকার।") if amber == 1
               else bi(f"Nothing serious. {amber} small things to watch.", f"গুরুতর কিছু নেই, তবে {amber}টি ছোট বিষয়ে নজর রাখা দরকার।"))
        you = bi("Check again when the next result comes.", "পরের আর্থিক ফল প্রকাশের পর আবার দেখে নিন।")
    else:
        ans, tone = bi("No", "না"), "good"
        say = bi(f"We ran {n} safety checks and found nothing wrong.", f"{n}টি নিরাপত্তা মানদণ্ডের কোনোটিতেই সমস্যা পাওয়া যায়নি।")
        you = bi("Nothing to worry about on our checks today.", "আজকের মূল্যায়নে উদ্বেগের কিছু নেই।")
    picture = {"kind": "list", "items": items, "fine": fine} if items else None
    if red:
        first = next(x for x in rf["checks"] if x["level"] == "red")
        short = first["detail"]
    elif amber:
        short = (bi("One small thing to watch", "একটি ছোট বিষয়ে নজর রাখা দরকার") if amber == 1
                 else bi(f"{amber} small things to watch", f"{amber}টি ছোট বিষয়ে নজর রাখা দরকার"))
    else:
        short = bi("Nothing wrong on our safety checks", "নিরাপত্তা মানদণ্ডে কোনো সমস্যা নেই")
    return _q("danger", q, ans, tone, say, short=short, picture=picture, you=you)


# ---------------------------------------------------------------- 9 · selling

# The four steps of the picture, easiest last (the liquidity section's words).
_SELL_STEPS = (bi("Hard", "কঠিন"), bi("Slowly", "ধীরে"), bi("Yes", "হ্যাঁ"), bi("Easily", "সহজেই"))
_SELL_AT = {"No": 0, "Hard": 0, "Slowly": 1, "Yes": 2, "Easily": 3}


def _q_sell(sections: dict) -> Optional[dict]:
    """Can you sell it when you want to? (2026-12-14, the ninth question.) From
    the liquidity section: a normal day's trading and the shares in ordinary
    hands. Sentences avoid the bare word "sell" (the page never says Buy or
    Sell); the question itself asks about the reader's own selling."""
    lq = sections.get("liquidity")
    if not lq or not lq.get("word"):
        return None
    word = lq["word"]
    at = _SELL_AT.get(word.get("en"))
    if at is None:
        return None
    tone = {"good": "good", "fair": "okay", "bad": "bad"}.get(lq.get("tone"), "okay")
    q = bi("Can you sell it when you want to?", "দরকারের সময় বিক্রি করতে পারবেন কি?")
    t_mn = _f(lq.get("turnover_mn"))
    if word["en"] == "No" or not t_mn:
        d = _day(lq.get("last_trade"))
        say = (bi(f"It has not traded since {d[0]}. There may be no buyer when you need your money.",
                  f"{d[1]}-এর পর এই শেয়ারে কোনো লেনদেন হয়নি। টাকার দরকার হলে ক্রেতা না-ও মিলতে পারে।") if d
               else bi("It has not traded lately. There may be no buyer when you need your money.",
                       "সম্প্রতি এই শেয়ারে কোনো লেনদেন হয়নি। টাকার দরকার হলে ক্রেতা না-ও মিলতে পারে।"))
    else:
        day_en, day_bn = sr._crore(t_mn)
        if at == 3:
            say = bi(f"About {day_en} of its shares trade on a normal day. "
                     "Selling even ৳10 lakh of it would take less than a day.",
                     f"স্বাভাবিক দিনে প্রায় {day_bn}-এর শেয়ার লেনদেন হয়। "
                     "৳10 লাখের শেয়ারও এক দিনের মধ্যে বিক্রি করা যায়।")
        elif at == 2:
            say = bi(f"About {day_en} of its shares trade on a normal day. "
                     "Selling ৳1 lakh of it would take less than a day.",
                     f"স্বাভাবিক দিনে প্রায় {day_bn}-এর শেয়ার লেনদেন হয়। "
                     "৳1 লাখের শেয়ার এক দিনের মধ্যে বিক্রি করা যায়।")
        else:
            d1, d10 = _f(lq.get("days_1lakh")), _f(lq.get("days_10lakh"))
            amount_en, amount_bn, days = ("৳1 lakh", "৳1 লাখ", d1) if d1 and d1 > 1 else ("৳10 lakh", "৳10 লাখ", d10)
            w_en, w_bn = sr._days_words(days or 0)
            say = bi(f"Only about {day_en} of its shares trade on a normal day. "
                     f"Selling {amount_en} of it could take {w_en}.",
                     f"স্বাভাবিক দিনে লেনদেন হয় মাত্র {day_bn}-এর মতো। "
                     f"{amount_bn}-এর শেয়ার বিক্রি করতে {w_bn} লাগতে পারে।")
    fp = _f(lq.get("float_pct"))
    if fp is not None and fp < sr.FREE_FLOAT_LOW_PCT:
        say = _join(say, bi("Few of its shares are with ordinary investors, so a handful of trades can move the price a lot.",
                            "সাধারণ বিনিয়োগকারীদের হাতে শেয়ার কম, তাই অল্প কয়েকটি লেনদেনেই দাম অনেকটা ওঠানামা করতে পারে।"))
    you = (bi("If you need the money suddenly, selling will not keep you waiting.",
              "হঠাৎ টাকার দরকার হলে বিক্রির জন্য অপেক্ষা করতে হবে না।") if tone == "good"
           else bi("If you may need this money suddenly, remember that selling can take time.",
                   "এই টাকা হঠাৎ দরকার হতে পারলে মনে রাখুন, বিক্রি করতে সময় লাগতে পারে।"))
    short = {"good": bi("Easy to turn into cash", "সহজেই নগদ করা যায়"),
             "okay": bi("Slow to turn into cash", "নগদ করতে সময় লাগে"),
             "bad": bi("Hard to turn into cash", "নগদ করা কঠিন")}[tone]
    picture = {"kind": "steps", "steps": list(_SELL_STEPS), "at": at}
    return _q("sell", q, word, tone, say, short=short, picture=picture, you=you)


# ---------------------------------------------------------------- how our view moved

_HIST_MONTHS = 6
_TIER_PLAIN = {"excellent": (bi("Good", "ভালো"), "good"), "good": (bi("Good", "ভালো"), "good"),
               "average": (bi("Average", "মাঝারি"), "okay"), "weak": (bi("Weak", "দুর্বল"), "bad")}
_PRICE_PLAIN = {"cheap": (bi("Cheap", "সস্তা"), "good"), "fair": (bi("Okay", "ন্যায্য"), "okay"),
                "expensive": (bi("Costly", "দামি"), "bad"), "unjudged": (bi("Can't say", "বলা যায় না"), "none")}
_PRICE_OF_WORD = {"Low": "cheap", "Fair": "fair", "High": "expensive", "Can't judge": "unjudged"}


def _date_y(iso: Optional[str]) -> Optional[tuple[str, str]]:
    """"9 Jul 2026" / "9 জুলাই 2026"."""
    d = _day(iso)
    return (f"{d[0]} {str(iso)[:4]}", f"{d[1]} {str(iso)[:4]}") if d else None


def _run_start(days: list[tuple[str, str]], now: str) -> Optional[str]:
    """``days`` = (iso, key) oldest first: the first day of the latest run of
    ``now``, counting back from the newest day."""
    start = None
    for iso, key in reversed(days):
        if key != now:
            break
        start = iso
    return start


def _history(inp: dict, tier: Optional[str], price_verdict: Optional[str]) -> Optional[dict]:
    """How our view has changed (2026-12-14): our company word for each of the
    last six months (from the daily score snapshots) and our price word (from
    the report's own daily snapshots, which go back about four months), one
    line saying since when. Only our words, never a price or a return. The
    current month reads today's words, so the strip agrees with the page."""
    points = [(str(p.get("date"))[:10], p.get("tier")) for p in ((inp.get("score_history") or {}).get("points") or [])
              if p.get("date") and p.get("tier") in _TIER_PLAIN]
    prices = sorted(((str(d.get("date"))[:10], _PRICE_OF_WORD.get((d.get("price_word") or {}).get("en")))
                     for d in inp.get("snapshot_days") or [] if d.get("date")), key=lambda x: x[0])
    prices = [(d, k) for d, k in prices if k]
    if tier not in _TIER_PLAIN or not points:
        return None
    today = str(inp.get("today") or points[-1][0])[:10]
    # The same plain word for both good groups: a strip of "Good" is one run.
    plain_of = lambda t: _TIER_PLAIN[t][0]["en"]  # noqa: E731
    co_days = [(d, plain_of(t)) for d, t in points if d <= today] + [(today, plain_of(tier))]
    y, m = int(today[:4]), int(today[5:7])
    months = []
    for i in range(_HIST_MONTHS - 1, -1, -1):
        mm, yy = m - i, y
        while mm < 1:
            mm, yy = mm + 12, yy - 1
        months.append(f"{yy:04d}-{mm:02d}")

    def last_in(rows: list[tuple[str, str]], month: str) -> Optional[str]:
        hit = [k for d, k in rows if d[:7] == month]
        return hit[-1] if hit else None

    cells = []
    for mo in months:
        co = tier if mo == today[:7] else last_in(points, mo)
        pv = price_verdict if (mo == today[:7] and price_verdict in _PRICE_PLAIN) else last_in(prices, mo)
        mi = int(mo[5:]) - 1
        cells.append({
            "month": mo,
            "label": bi(_MON_EN[mi], _MON_BN[mi]),
            "company": {"word": _TIER_PLAIN[co][0], "tone": _TIER_PLAIN[co][1]} if co in _TIER_PLAIN else None,
            "price": {"word": _PRICE_PLAIN[pv][0], "tone": _PRICE_PLAIN[pv][1]} if pv in _PRICE_PLAIN else None,
        })
    if len({d[:7] for d, _ in points if d[:7] in months}) < 2:
        return None   # under two months of stored days: nothing to show yet
    word = _TIER_PLAIN[tier][0]
    since = _run_start(co_days, word["en"])
    first = co_days[0][0]
    d = _date_y(since)
    if not d:
        return None
    if since == first:
        s1 = bi(f"We have rated the company {word['en']} every day since we started on {d[0]}.",
                f"শুরু থেকেই, অর্থাৎ {d[1]} থেকে প্রতিদিন কোম্পানিটিকে {word['bn']} বলা হচ্ছে।")
    else:
        prev = next((k for dd, k in reversed(co_days) if dd < since), None)
        pw = next((v[0] for v in _TIER_PLAIN.values() if v[0]["en"] == prev), None)
        s1 = bi(f"We have rated the company {word['en']} since {d[0]}."
                + (f" Before that we said {pw['en']}." if pw else ""),
                f"{d[1]} থেকে কোম্পানিটিকে {word['bn']} বলা হচ্ছে।"
                + (f" এর আগে বলা হতো {pw['bn']}।" if pw else ""))
    s2 = None
    if price_verdict in _PRICE_PLAIN and prices:
        pdays = [(dd, k) for dd, k in prices if dd < today] + [(today, price_verdict)]
        ps = _run_start(pdays, price_verdict)
        pd = _date_y(ps)
        if pd and ps != pdays[0][0]:
            pw = _PRICE_PLAIN[price_verdict][0]
            s2 = bi(f"We have called the price {pw['en']} since {pd[0]}.",
                    f"{pd[1]} থেকে দামকে {pw['bn']} বলা হচ্ছে।")
    return {"line": _join(s1, s2), "months": cells}


# ---------------------------------------------------------------- the whole view

_COMPANY = {
    "excellent": ("A good company", "ভালো কোম্পানি", "Good", "ভালো", "good"),
    "good": ("A good company", "ভালো কোম্পানি", "Good", "ভালো", "good"),
    "average": ("An average company", "মাঝারি মানের কোম্পানি", "Average", "মাঝারি", "okay"),
    "weak": ("A weak company", "দুর্বল কোম্পানি", "Weak", "দুর্বল", "bad"),
}
_PRICE_LINE = {
    "cheap": ("The price is low now.", "দাম এখন কম।"),
    "fair": ("The price is okay now.", "দাম এখন ন্যায্য।"),
    "expensive": ("The price is high now.", "দাম এখন বেশি।"),
    "unjudged": ("It is making a loss now.", "কোম্পানি এখন লোকসানে।"),
}


def _line(tier: Optional[str], qs: dict, price_verdict: Optional[str]) -> Optional[dict]:
    if tier not in _COMPANY:
        return None
    en, bn_ = _COMPANY[tier][0], _COMPANY[tier][1]
    danger = qs.get("danger")
    safe = (tier in ("excellent", "good") and danger and danger["tone"] == "good"
            and (qs.get("loans") or {}).get("tone") != "bad")
    if safe:
        en, bn_ = "A good, safe company", "ভালো ও নিরাপদ কোম্পানি"
    elif danger and danger["tone"] == "bad":
        en, bn_ = f"{en}, with a serious problem", f"{bn_}, তবে একটি গুরুতর সমস্যা আছে"
    p = _PRICE_LINE.get(price_verdict or "")
    return bi(f"{en}. {p[0]}" if p else f"{en}.", f"{bn_}। {p[1]}" if p else f"{bn_}।")


def _good_for(tier: Optional[str], qs: dict) -> Optional[str]:
    """What kind of share it is: dividend · growth · big and steady · risky."""
    if tier not in ("excellent", "good") or (qs.get("danger") or {}).get("tone") == "bad":
        return "careful" if tier in ("weak",) or (qs.get("danger") or {}).get("tone") == "bad" else "watch"
    if (qs.get("dividend") or {}).get("tone") == "good":
        return "dividend"
    if (qs.get("growth") or {}).get("tone") == "good":
        return "growth"
    return "steady"


_GOOD_FOR = {
    "dividend": (bi("Good for: a dividend every year", "উপযোগী: যাঁরা প্রতি বছর ডিভিডেন্ড চান"),
                 bi("if you want a dividend every year and can keep the share for years.",
                    "যদি প্রতি বছর ডিভিডেন্ড চান এবং কয়েক বছর শেয়ারটি রাখতে পারেন।"),
                 bi("if you want a quick profit in a few weeks.", "যদি কয়েক সপ্তাহে দ্রুত লাভ চান।")),
    "growth": (bi("Good for: a growing company", "উপযোগী: যাঁরা প্রবৃদ্ধিশীল কোম্পানি চান"),
               bi("if you can wait a few years while the company grows.", "যদি কোম্পানি বড় হওয়া পর্যন্ত কয়েক বছর অপেক্ষা করতে পারেন।"),
               bi("if you need a steady dividend every year.", "যদি প্রতি বছর নিয়মিত ডিভিডেন্ড দরকার হয়।")),
    "steady": (bi("Good for: a steady, strong company", "উপযোগী: যাঁরা স্থিতিশীল, শক্তিশালী কোম্পানি চান"),
               bi("if you want a strong company to keep for years.", "যদি কয়েক বছর রাখার মতো শক্তিশালী কোম্পানি চান।"),
               bi("if you want a quick profit in a few weeks.", "যদি কয়েক সপ্তাহে দ্রুত লাভ চান।")),
    "watch": (None,
              bi("if you know this company well and can follow it closely.", "যদি কোম্পানিটি ভালো জানেন এবং নিয়মিত খোঁজ রাখতে পারেন।"),
              bi("if you want a safe share you don't have to watch.", "যদি এমন নিরাপদ শেয়ার চান, যার নিয়মিত খোঁজ রাখতে হবে না।")),
    "careful": (None,
                bi("only if you know the company well and can take a big loss.", "শুধু যদি কোম্পানিটি ভালো জানেন এবং বড় লোকসান সইতে পারেন।"),
                bi("if you want a safe share or a steady dividend.", "যদি নিরাপদ শেয়ার বা নিয়মিত ডিভিডেন্ড চান।")),
}


def _changes_line(tier: Optional[str], sections: dict, price: Optional[dict], qs: dict) -> list[dict]:
    """When will our view change: the next results, the price lines, a fix."""
    out = []
    nx = next((it for it in (sections.get("next") or {}).get("items") or [] if it.get("kind") == "results" and it.get("date")), None)
    d = _date_y(nx["date"]) if nx else None
    when_en = f" (around {d[0]})" if d else ""
    when_bn = f" ({d[1]}-এর কাছাকাছি)" if d else ""
    if tier in ("excellent", "good"):
        out.append(bi(f"If the next result{when_en} is weak, our view goes down.", f"পরের আর্থিক ফল{when_bn} দুর্বল হলে আমাদের মূল্যায়ন কমবে।"))
    elif tier in ("average", "weak"):
        out.append(bi(f"If the next result{when_en} is strong, our view goes up.", f"পরের আর্থিক ফল{when_bn} শক্তিশালী হলে আমাদের মূল্যায়ন বাড়বে।"))
    lv = (price or {}).get("levels") or {}
    lo, hi = lv.get("low_below"), lv.get("high_above")
    verdict = (price or {}).get("_verdict")
    if verdict == "fair":
        if hi:
            out.append(bi(f"If the price goes over {sr.money(hi)}, we will say “costly”.", f"দাম {sr.money(hi)} ছাড়ালে আমরা একে “দামি” বলব।"))
        if lo:
            out.append(bi(f"If the price goes under {sr.money(lo)}, we will say “cheap”.", f"দাম {sr.money(lo)}-এর নিচে নামলে আমরা একে “সস্তা” বলব।"))
    elif verdict == "cheap" and lo:
        out.append(bi(f"If the price goes over {sr.money(lo)}, we will say “okay”.", f"দাম {sr.money(lo)} ছাড়ালে আমরা একে “ন্যায্য” বলব।"))
    elif verdict == "expensive" and hi:
        out.append(bi(f"If the price goes under {sr.money(hi)}, we will say “okay”.", f"দাম {sr.money(hi)}-এর নিচে নামলে আমরা একে “ন্যায্য” বলব।"))
    if (qs.get("danger") or {}).get("tone") == "bad":
        out.append(bi("If the serious problem is fixed, our view goes up.", "গুরুতর সমস্যাটি দূর হলে আমাদের মূল্যায়ন বাড়বে।"))
    return out[:3]


def _cover(tier: Optional[str], qs: dict, verdict_rows: list[dict], sections: dict) -> list[dict]:
    """The cover's four rows in the same plain words: company · dividend ·
    price · danger. The locked hint and question come from the old rows."""
    old = {r["key"]: r for r in verdict_rows or []}
    rows = []
    if tier in _COMPANY:
        c = _COMPANY[tier]
        rows.append({"key": "company", "label": bi("Company", "কোম্পানি"), "word": bi(c[2], c[3]), "tone": c[4],
                     "line": (old.get("company") or {}).get("line")})
    dv = qs.get("dividend")
    if dv:
        word = {"good": bi("Every year", "প্রতি বছর") if dv["_short"] and dv["_short"]["en"] == "Dividend every year" else bi("Steady", "নিয়মিত"),
                "okay": bi("May change", "বদলাতে পারে"), "bad": bi("Not steady", "অনিয়মিত")}.get(dv["tone"], dv["answer"])
        if dv["answer"]["en"] in ("No dividend", "Not this year"):
            word = dv["answer"]
        o = old.get("dividend") or {}
        cur = (sections.get("dividend") or {}).get("_cur")
        line = (bi(f"{_tk(cur)} cash for each share", f"প্রতি শেয়ারে {_tk(cur)} নগদ") if cur else None)
        rows.append({"key": "dividend", "label": bi("Dividend", "ডিভিডেন্ড"), "word": word, "tone": dv["tone"],
                     "line": line, "hint": o.get("hint"), "ask": bi("Will it continue?", "অব্যাহত থাকবে?")})
    pr = qs.get("price")
    if pr:
        o = old.get("price") or {}
        rows.append({"key": "price", "label": bi("Price", "দাম"), "word": pr["answer"], "tone": pr["tone"],
                     "line": None, "hint": o.get("hint"), "ask": bi("Cheap or costly?", "সস্তা না দামি?")})
    dg = qs.get("danger")
    if dg:
        o = old.get("problems") or {}
        word = {"good": bi("None found", "পাওয়া যায়নি"), "okay": bi("Small", "সামান্য"), "bad": bi("Serious", "গুরুতর")}[dg["tone"]]
        rows.append({"key": "problems", "label": bi("Danger", "ঝুঁকি"), "word": word, "tone": dg["tone"],
                     "line": o.get("line"), "hint": o.get("hint"), "ask": bi("Which?", "কোনগুলো?")})
    return rows


def build_plain(inp: dict, sections: dict, parts: dict, vals: dict, rf: Optional[dict],
                changes: list[dict], peers: Optional[dict], verdict_rows: list[dict]) -> Optional[dict]:
    """The plain view (see the module note). None for a share we can't grade."""
    row = inp.get("score_row") or {}
    tier = tier_key(_f(row.get("score")))
    if tier is None:
        return None
    built = [
        _q_profit(sections, parts, vals),
        _q_growth(sections, parts),
        _q_cash(inp, sections),
        _q_loans(inp, vals),
        _q_rivals(inp, sections, vals, peers),
        _q_dividend(sections),
        _q_price(sections, parts, changes),
        _q_danger(rf),
        _q_sell(sections),
    ]
    qs = {q["key"]: q for q in built if q}
    order = [q for q in built if q]
    good = [q["_short"] for q in order if q["tone"] == "good" and q.get("_short")][:GOOD_MAX]
    # Worries: the serious ones first, each thing said once.
    worries, seen = [], set()
    for q in [q for q in order if q["tone"] == "bad"] + [q for q in order if q["tone"] == "okay"]:
        if not q.get("_short") or (q.get("_group") and q["_group"] in seen):
            continue
        if q.get("_group"):
            seen.add(q["_group"])
        worries.append(q["_short"])
    worries = worries[:WORRY_MAX]
    kind = _good_for(tier, qs)
    label, yes, no = _GOOD_FOR[kind]
    answered = [q for q in order if q["tone"] != "none"]
    price = parts.get("price")
    return {
        "line": _line(tier, qs, (price or {}).get("_verdict")),
        "good_for": label,
        "good": good,
        "worries": worries,
        "count": {"good": len([q for q in answered if q["tone"] == "good"]), "total": len(answered)},
        "questions": [{k: v for k, v in q.items() if not k.startswith("_")} for q in order],
        "suits": {"yes": yes, "no": no},
        "change": _changes_line(tier, sections, price, qs),
        "cover": _cover(tier, qs, verdict_rows, sections),
        "history": _history(inp, tier, (price or {}).get("_verdict")),
    }
