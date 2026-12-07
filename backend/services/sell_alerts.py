"""Sell alerts — when a share someone owns may be worth selling (2026-12-05,
step 2 of the four-jobs plan).

Only on shares the reader owns (any of their portfolios), and three kinds:

    worse   the company got worse: our checks moved it to "Mostly weak", DSE
            moved it to Z, its auditor raised a serious warning (going concern
            or a serious qualified opinion), or DSE found its factory closed
    price   the price went high for what the company earns: our view of the
            price turned "High" and held for two closes (the stock page's own
            word), on a company we grade mostly strong or better (a weak
            company's price is not the news; its grade is)
    size    a price rise made one share more than a quarter of a portfolio
            (3+ shares in it; buying more to get there is the reader's choice,
            so only a price move counts)

Each alert says what we see, why it matters, and the ways investors handle it
— never an order ("None of these is right for everyone"). At most one alert a
share in any 7 days (the most serious kind wins), and a size alert at most once
a month a share. Days on which our rules changed (many companies crossing at
once) send nothing: a rule change is not news about the reader's share.

Stored as watcher events of kind ``sell`` (``sell_kind`` says which) for every
holder, so a free reader's Updates can count them; Premium readers hear the
same evening, and a sell alert is never a free reader's open event of the week.
Pure: ``portfolio_daily`` does the reads and writes. Tests:
``backend/tests/test_sell_alerts.py``.
"""
from __future__ import annotations

from typing import Optional

SIZE_PCT = 25.0
SIZE_MIN_SHARES = 3
WEEK_DAYS = 7
SIZE_QUIET_DAYS = 30
# The stock report's red checks that mean the company itself got worse.
WORSE_KEYS = ("category", "audit", "factory")
# A day on which this many companies market-wide cross at once is our rules
# changing, not news (the dry run: 12+ crossings on 15 Sep, 4 Oct, 4–5 Nov;
# a normal day has 0–4 new serious flags and 0–2 prices turning High; 30 Nov,
# after the 29 Nov fair-price change, had 10).
RED_RULE_CHANGE = 12
PRICE_RULE_CHANGE = 10
STRONG_TIERS = ("good", "excellent")
_KIND_RANK = {"worse": 0, "price": 1, "size": 2}


def _money(v: float) -> str:
    return f"৳{v:,.0f}" if abs(v) >= 100 else f"৳{v:,.1f}"


# --------------------------------------------------------------------------- #
# Ways investors handle each kind — plain, both ways, never an order
# --------------------------------------------------------------------------- #

NONE_RIGHT = {"en": "None of these is right for everyone.", "bn": "এর কোনোটিই সবার জন্য সঠিক নয়।"}

WAYS = {
    "worse": {
        "en": ("Investors handle this in different ways: some sell, some sell a part, "
               "and some wait for the next results to see if it lasts."),
        "bn": ("বিনিয়োগকারীরা পরিস্থিতিটি বিভিন্নভাবে সামাল দেন: কেউ পুরো শেয়ার বিক্রি করেন, কেউ আংশিক, "
               "আবার কেউ পরের আর্থিক ফল দেখে বুঝতে চান সমস্যাটি স্থায়ী কি না।"),
    },
    "price": {
        "en": ("Investors handle this in different ways: some take part of their profit, some keep it "
               "because the company is still strong, and some set a price to sell at if it rises further."),
        "bn": ("বিনিয়োগকারীরা পরিস্থিতিটি বিভিন্নভাবে সামাল দেন: কেউ লাভের একাংশ তুলে নেন, কেউ "
               "কোম্পানি এখনো শক্তিশালী বলে শেয়ার ধরে রাখেন, আবার কেউ দর আরও বাড়লে বিক্রির একটি দাম ঠিক করে রাখেন।"),
    },
    "size": {
        "en": ("Investors handle this in different ways: some sell a part to bring it back under a quarter, "
               "some put new money into other shares instead, and some keep it that way on purpose."),
        "bn": ("বিনিয়োগকারীরা পরিস্থিতিটি বিভিন্নভাবে সামাল দেন: কেউ আংশিক বিক্রি করে অংশটি এক-চতুর্থাংশের নিচে নামান, "
               "কেউ নতুন বিনিয়োগ অন্য শেয়ারে করেন, আবার কেউ জেনেবুঝেই এভাবে রাখেন।"),
    },
}

# Why each kind matters, in one sentence.
WHY = {
    "worse": {"en": "When the company itself gets weaker, its price often follows.",
              "bn": "কোম্পানি দুর্বল হলে শেয়ারের দামও প্রায়ই সেই পথে যায়।"},
    "price": {"en": "A high price leaves less room to rise and more room to fall.",
              "bn": "দাম বেশি থাকলে বাড়ার সুযোগ কমে, পতনের ঝুঁকি বাড়ে।"},
    "size": {"en": "When one share is that big a part of your money, one bad day for it is a bad day for you.",
             "bn": "পোর্টফোলিওর এত বড় অংশ একটি শেয়ারে থাকলে, ওই শেয়ারের একটি খারাপ দিন পুরো পোর্টফোলিওর জন্যই খারাপ দিন।"},
}


# --------------------------------------------------------------------------- #
# Company events — the same for every holder
# --------------------------------------------------------------------------- #

def red_rule_change(red_all: dict[str, dict]) -> bool:
    """True when today's new serious red flags (`red_flag_changes` over every
    graded company) are market-wide — a change in our checks."""
    n = sum(1 for ch in (red_all or {}).values()
            if any(i.get("key") in WORSE_KEYS for i in ch.get("items") or []))
    return n >= RED_RULE_CHANGE


def price_rule_change(price_all: dict[str, dict]) -> bool:
    """True when many prices turned "High" on the same day market-wide."""
    n = sum(1 for ch in (price_all or {}).values() if ((ch.get("to") or {}).get("en")) == "High")
    return n >= PRICE_RULE_CHANGE


def company_events(held_codes, grades: dict, category: dict, red_all: dict,
                   price_all: dict, tiers: dict[str, str]) -> dict[str, dict]:
    """{code: {kind, why, line}} for the held codes — the most serious kind a
    share has today. `grades` = the watcher's settled grade changes
    (`score_history.grade_changes`, already quiet on a rule-change day);
    `category` = {code: (old, new)}; `red_all` / `price_all` = the stock
    report's changes over every graded company (for the rule-change guard);
    `tiers` = {code: today's group key}."""
    from backend.services.score_history import tier_words

    held = {c.upper() for c in held_codes or ()}
    red_quiet = red_rule_change(red_all)
    price_quiet = price_rule_change(price_all)
    out: dict[str, dict] = {}
    for code in sorted(held):
        ch = (grades or {}).get(code)
        if ch and ch.get("to_tier") == "weak" and ch.get("from_tier") not in (None, "weak", "unknown"):
            f_en, f_bn = tier_words(ch["from_tier"])
            out[code] = {"kind": "worse", "why": "group", "line": {
                "en": f"Our checks now put it among “Mostly weak” companies. It was “{f_en}”.",
                "bn": f"কোম্পানিটি এখন “{tier_words('weak')[1]}” গ্রুপে নেমেছে; আগে ছিল “{f_bn}” গ্রুপে।",
            }}
            continue
        cat = (category or {}).get(code)
        if cat and cat[1] == "Z" and cat[0] and cat[0] != "Z":
            out[code] = {"kind": "worse", "why": "category", "line": {
                "en": f"DSE moved it from {cat[0]} to Z. DSE does this when a company skips a dividend or its AGM.",
                "bn": f"ডিএসই শেয়ারটিকে {cat[0]} থেকে Z ক্যাটাগরিতে নামিয়েছে। ডিভিডেন্ড না দিলে বা এজিএম না করলে ডিএসই এ ব্যবস্থা নেয়।",
            }}
            continue
        rf = (red_all or {}).get(code)
        if rf and not red_quiet:
            items = [i for i in rf.get("items") or [] if i.get("key") in WORSE_KEYS]
            if items:
                i = sorted(items, key=lambda x: WORSE_KEYS.index(x["key"]))[0]
                out[code] = {"kind": "worse", "why": i["key"], "line": {
                    "en": i.get("en") or "Our checks found a serious problem.",
                    "bn": i.get("bn") or i.get("en") or "একটি গুরুতর সমস্যা ধরা পড়েছে।",
                }}
                continue
        pv = (price_all or {}).get(code)
        if (pv and not price_quiet and ((pv.get("to") or {}).get("en")) == "High"
                and (tiers or {}).get(code) in STRONG_TIERS):
            line = pv.get("line") or {}
            out[code] = {"kind": "price", "why": "high", "line": {
                "en": line.get("en") or "", "bn": line.get("bn") or line.get("en") or ""}}
    return out


# --------------------------------------------------------------------------- #
# Size — per reader, per portfolio
# --------------------------------------------------------------------------- #

def size_crossings(portfolios: list[tuple[str, str, dict[str, int]]], prices: dict,
                   trade_day: str) -> list[dict]:
    """Shares a price move took past `SIZE_PCT` of a portfolio today.
    `portfolios` = [(pid, name, {code: qty})]; `prices` = {code: price row
    with ltp, change, date}. Yesterday's weight uses yesterday's close on
    today's share counts, so a purchase never counts as a crossing."""
    out = []
    for pid, name, held in portfolios:
        held = {c: q for c, q in (held or {}).items() if q and q > 0}
        if len(held) < SIZE_MIN_SHARES:
            continue
        now, before = {}, {}
        for c, q in held.items():
            p = prices.get(c) or {}
            ltp = p.get("ltp")
            if not isinstance(ltp, (int, float)) or ltp <= 0:
                now = {}
                break
            chg = p.get("change") if str(p.get("date") or "")[:10] == trade_day else 0
            chg = chg if isinstance(chg, (int, float)) else 0
            now[c] = q * float(ltp)
            before[c] = q * (float(ltp) - float(chg))
        tot, tot0 = sum(now.values()), sum(before.values())
        if not now or tot <= 0 or tot0 <= 0:
            continue
        for c in sorted(held):
            w, w0 = now[c] / tot * 100, before[c] / tot0 * 100
            if w > SIZE_PCT >= w0:
                out.append({"pid": pid, "name": name, "code": c, "pct": w,
                            "value": now[c], "total": tot, "qty": held[c],
                            "ltp": float((prices.get(c) or {}).get("ltp"))})
    return out


# --------------------------------------------------------------------------- #
# Events for one reader
# --------------------------------------------------------------------------- #

def _event(code: str, kind: str, day: str, title: dict, what: dict, key: str, why: str) -> dict:
    return {
        "id": f"sell-{kind}-{key}-{day}", "kind": "sell", "sell_kind": kind, "sell_why": why, "code": code,
        "level": "bad" if kind == "worse" else "watch",
        "title_en": title["en"], "title_bn": title["bn"],
        "body_en": " ".join(x for x in (what["en"], WHY[kind]["en"], WAYS[kind]["en"], NONE_RIGHT["en"]) if x),
        "body_bn": " ".join(x for x in (what["bn"], WHY[kind]["bn"], WAYS[kind]["bn"], NONE_RIGHT["bn"]) if x),
        "day": day,
    }


_WORSE_TITLE = {
    "group": ("{c} has got weaker as a company", "{c} কোম্পানি হিসেবে দুর্বল হয়েছে"),
    "category": ("{c} moved to the Z category", "{c} Z ক্যাটাগরিতে নেমেছে"),
    "audit": ("{c}'s auditor raised a serious warning", "{c}-এর নিরীক্ষক গুরুতর সতর্কতা দিয়েছেন"),
    "factory": ("DSE found {c}'s factory closed", "ডিএসই {c}-এর কারখানা বন্ধ পেয়েছে"),
}


def build(held: dict[str, int], portfolios: list[tuple[str, str, dict[str, int]]],
          company: dict[str, dict], prices: dict, trade_day: str, day: str,
          costs: Optional[dict[str, float]] = None,
          recent: Optional[dict[str, str]] = None,
          recent_size: Optional[dict[str, str]] = None) -> list[dict]:
    """Sell alerts for one reader. `held` = {code: qty} across portfolios;
    `company` = `company_events()`; `recent` = {code: day of their last sell
    alert in the past `WEEK_DAYS`}; `recent_size` = {code: last size alert in
    the past `SIZE_QUIET_DAYS`}. One alert a share, the most serious kind."""
    recent, recent_size = recent or {}, recent_size or {}
    picks: dict[str, dict] = {}
    for code, qty in held.items():
        ev = company.get(code)
        if not qty or not ev or code in recent:
            continue
        line = ev.get("line") or {"en": "", "bn": ""}
        if ev["kind"] == "worse":
            t = _WORSE_TITLE.get(ev.get("why"), _WORSE_TITLE["group"])
            title = {"en": t[0].format(c=code), "bn": t[1].format(c=code)}
        else:
            title = {"en": f"{code}'s price is now high for what it earns",
                     "bn": f"{code}-এর দাম এখন আয়ের তুলনায় বেশি"}
            cost = (costs or {}).get(code)
            ltp = (prices.get(code) or {}).get("ltp")
            if cost and isinstance(ltp, (int, float)) and cost > 0:
                up = (float(ltp) / float(cost) - 1) * 100
                if up >= 1:
                    line = {"en": f"{line['en']} You paid {_money(cost)} a share; it closed at {_money(ltp)}, {up:.0f}% higher.".strip(),
                            "bn": f"{line['bn']} আপনি শেয়ারপ্রতি {_money(cost)}-এ কিনেছিলেন; আজকের সমাপনী দর {_money(ltp)}, যা {up:.0f}% বেশি।".strip()}
        picks[code] = _event(code, ev["kind"], day, title, line, code, ev.get("why") or ev["kind"])
    for s in size_crossings(portfolios, prices, trade_day):
        c = s["code"]
        if c in picks or c in recent or c in recent_size:
            continue
        where_en = "your portfolio" if s["pid"] == "main" or not s.get("name") else f"your “{s['name']}” portfolio"
        where_bn = "আপনার পোর্টফোলিওর" if s["pid"] == "main" or not s.get("name") else f"আপনার “{s['name']}” পোর্টফোলিওর"
        pct = round(s["pct"])
        picks[c] = _event(c, "size", day,
                          {"en": f"{c} is now {pct}% of {where_en}", "bn": f"{c} এখন {where_bn} {pct}%"},
                          {"en": (f"Its price rose, so your {s['qty']:,} shares are worth {_money(s['value'])} "
                                  f"of {_money(s['total'])}."),
                           "bn": (f"দর বাড়ায় আপনার {s['qty']:,}টি শেয়ারের মূল্য এখন "
                                  f"{_money(s['total'])}-এর মধ্যে {_money(s['value'])}।")},
                          f"{c}-{s['pid']}", "size")
    return sorted(picks.values(), key=lambda e: (_KIND_RANK[e["sell_kind"]], e["code"]))


# A sell alert says what the watcher's own event on the share would say; for a
# reader who gets sell alerts, it replaces that event (no double news).
COVERS = {"group": {"grade"}, "category": {"category", "red_flag"}, "audit": {"red_flag"},
          "factory": {"red_flag"}, "high": {"price_view"}, "size": set()}


def covered(events: list[dict]) -> set[tuple[str, str]]:
    """{(code, kind)} of watcher events the reader's sell alerts replace."""
    return {(e.get("code"), k) for e in events if e.get("kind") == "sell"
            for k in COVERS.get(e.get("sell_why") or "", set())}
