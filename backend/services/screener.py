"""
The stock screener (`/screener`, rebuilt 2026-11-01) — the rules, kept pure.

The old screener was six graded questions built on our own score ("How good is
the company? Very good" = a score of 75). Nobody could check that against
another site, so it is now a screener of **public numbers**: price, P/E, P/B,
dividend yield, EPS, profit change, ROE, market cap, daily trading, loans,
where the price sits in its year, the 1-year return, sector and DSE category —
the figures any DSE site shows. Our own view (grade, price check, serious
warnings) is one optional group, ``VIEW`` — Premium, screen-only.

A screen is a *spec*:

    {"v": 2,
     "filters": [{"key": "pe", "max": 10}, {"key": "sector", "in": ["Bank"]}],
     "sort": "yield", "dir": "desc"}

A range filter keeps a company whose figure is between ``min`` and ``max``
(both inclusive, either may be left out); a company with no figure drops out
while the filter is on. A set filter keeps the companies whose value is one of
``in``. Every company's figures ship to the browser once (``row_values``), so
the page filters, counts and sorts on the spot; ``apply`` is the same rules
for saved screens and their daily alert. Keep ``frontend/lib/screener.ts`` in
step with ``matches`` / ``apply``.

No performance claims.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional

from backend.services.tiers import TIER_KEYS, TIER_WORDS, TIER_WORDS_BN, tier_key

MAX_FILTERS = 16


def _n(v) -> Optional[float]:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return None if x != x else x


@dataclass(frozen=True)
class Preset:
    """A ready-made range on a filter's sheet ("Under 10")."""
    min: Optional[float]
    max: Optional[float]
    en: str
    bn: str


@dataclass(frozen=True)
class Opt:
    value: str
    en: str
    bn: str


@dataclass(frozen=True)
class Filter:
    key: str
    group: str
    kind: str              # "range" | "set"
    name_en: str           # plain name, on the filter sheet and the menu
    name_bn: str
    short_en: str          # column head and chip
    short_bn: str
    help_en: str
    help_bn: str
    unit: str = "x"        # taka · pct · x · crore · lakh · paid · days
    term: Optional[str] = None   # the market word, small, after the plain name
    decimals: int = 1
    presets: tuple = ()
    options: tuple = ()    # set filters; sector's come from the data
    ours: bool = False     # our own analysis (a gold chip): no other DSE site has it
    signed: bool = False   # a figure that can go either way (change, return)
    high_good: bool = True  # default sort direction when the column is tapped
    # False = not offered in "Add a filter" (2026-11-14: the menu is 12 filters);
    # it still sorts, goals use it, and saved screens that have it keep it.
    menu: bool = True


GROUPS = [
    ("view", "Our analysis", "আমাদের বিশ্লেষণ"),
    ("price", "Price", "দাম"),
    ("dividends", "Dividends", "ডিভিডেন্ড"),
    ("company", "Profit and company", "মুনাফা ও কোম্পানি"),
]

P = Preset

FILTERS: list[Filter] = [
    # Our analysis (no other DSE site has these)
    Filter("grade", "view", "set", "Our grade of the company", "কোম্পানির গ্রেড", "Our grade", "আমাদের গ্রেড",
           "How strong the business is on our five checks of its accounts.",
           "আর্থিক হিসাবের পাঁচটি দিক বিচার করে ব্যবসার শক্তি মাপা হয়।",
           options=tuple(Opt(k, TIER_WORDS[k], TIER_WORDS_BN[k]) for k in TIER_KEYS), ours=True),
    Filter("price_word", "view", "set", "Our check of the price", "দামের মূল্যায়ন", "Our price check", "দামের মূল্যায়ন",
           "Whether the price is low, fair or high for what the company earns and owns, "
           "against its own past and similar companies.",
           "আয় ও সম্পদের তুলনায় দাম কম, ন্যায্য না বেশি, তা কোম্পানির নিজের অতীত "
           "ও একই ধরনের কোম্পানির সঙ্গে তুলনা করে বিচার করা হয়।",
           options=(Opt("low", "Low price", "কম দাম"), Opt("fair", "Fair price", "ন্যায্য দাম"),
                    Opt("high", "High price", "বেশি দাম")), ours=True),
    Filter("warnings", "view", "set", "Serious warnings", "গুরুতর সতর্কতা", "Warnings", "সতর্কতা",
           "Serious problems our report finds, such as an auditor's warning, a closed factory "
           "or loans over the company's value.",
           "আমাদের রিপোর্টে ধরা পড়া গুরুতর সমস্যা, যেমন নিরীক্ষকের সতর্কতা, বন্ধ কারখানা "
           "বা বাজার মূলধনের চেয়ে বেশি ঋণ।",
           options=(Opt("none", "No serious warnings", "গুরুতর সতর্কতা নেই"),
                    Opt("some", "Has a serious warning", "গুরুতর সতর্কতা আছে")), ours=True),
    Filter("div_safety", "view", "set", "Dividend safety", "ডিভিডেন্ডের নিরাপত্তা", "Dividend safety", "ডিভিডেন্ড নিরাপত্তা",
           "Our read of whether the company can keep paying its cash dividend: the profit behind it, how much "
           "of it goes out, and how regularly it has paid. A company that paid no cash last year has no reading.",
           "কোম্পানি নগদ ডিভিডেন্ড চালিয়ে যেতে পারবে কি না, তার মূল্যায়ন: মুনাফা কত, তার কত অংশ "
           "ডিভিডেন্ডে যায় আর কত নিয়মিত দিয়েছে। গত বছর নগদ ডিভিডেন্ড না দিলে মূল্যায়ন হয় না।",
           options=(Opt("safe", "Looks steady", "স্থিতিশীল মনে হচ্ছে"), Opt("watch", "Worth a check", "দেখে নেওয়া দরকার"),
                    Opt("risk", "At risk", "ঝুঁকিতে")), ours=True),
    Filter("cash_backed", "view", "set", "Profit backed by cash", "নগদে আসা মুনাফা", "Cash behind profit", "মুনাফার পেছনে নগদ",
           "Whether the profit of the last five years came in as real cash from the business. Banks, finance "
           "companies and insurers are not measured this way, so they drop out.",
           "গত পাঁচ বছরের মুনাফা ব্যবসা থেকে নগদে এসেছে কি না। ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা "
           "কোম্পানি এভাবে মাপা হয় না, তাই এগুলো বাদ পড়ে।",
           options=(Opt("yes", "Yes, the cash came in", "হ্যাঁ, নগদ এসেছে"), Opt("partly", "Partly", "আংশিক"),
                    Opt("no", "Mostly on paper", "বেশিরভাগই হিসাবের মুনাফা")), ours=True, menu=False),
    Filter("owners", "view", "set", "Founders and directors", "উদ্যোক্তা-পরিচালক", "Owners", "উদ্যোক্তা-পরিচালক",
           "What the founders and directors did with their own shares in the last 12 months, from what "
           "they told DSE.",
           "গত 12 মাসে উদ্যোক্তা-পরিচালকেরা নিজেদের শেয়ার কেনাবেচা করেছেন কি না, ডিএসইকে দেওয়া তাঁদের ঘোষণা অনুযায়ী।",
           options=(Opt("bought", "Bought more than they sold", "বিক্রির চেয়ে বেশি কিনেছেন"),
                    Opt("sold", "Sold more than they bought", "কেনার চেয়ে বেশি বিক্রি করেছেন"),
                    Opt("none", "No trades", "কোনো লেনদেন নেই")), ours=True, menu=False),
    Filter("score", "view", "range", "Our score of the company", "কোম্পানির স্কোর", "Our score", "আমাদের স্কোর",
           "Our grade as a number out of 100. The higher it is, the stronger the business on our checks.",
           "আমাদের গ্রেডকে 100-এর মধ্যে সংখ্যায় প্রকাশ। স্কোর যত বেশি, ব্যবসা তত শক্তিশালী।",
           decimals=0, ours=True, menu=False),
    # Price
    Filter("price", "price", "range", "Share price", "শেয়ারের দাম", "Price", "দাম",
           "The official closing price of one share, in taka.",
           "শেয়ারের অফিশিয়াল ক্লোজিং দাম, টাকায়।",
           unit="taka", presets=(P(None, 20, "Under ৳20", "৳20-এর কম"), P(20, 50, "৳20 to ৳50", "৳20 থেকে ৳50"),
                                 P(50, 200, "৳50 to ৳200", "৳50 থেকে ৳200"), P(200, None, "Over ৳200", "৳200-এর বেশি"))),
    Filter("change", "price", "range", "Today's price change", "আজকের দামের পরিবর্তন", "Today", "আজ",
           "How much the price moved today against yesterday's close.",
           "আগের দিনের ক্লোজিং দামের তুলনায় আজ দাম কতটা বেড়েছে বা কমেছে।",
           unit="pct", signed=True, menu=False,
           presets=(P(None, -2, "Down 2% or more", "2% বা বেশি কমেছে"), P(None, 0, "Down", "কমেছে"),
                    P(0, None, "Up", "বেড়েছে"), P(2, None, "Up 2% or more", "2% বা বেশি বেড়েছে"))),
    Filter("pe", "price", "range", "Years of profit you pay for", "মূল্য-আয় অনুপাত", "P/E", "পিই",
           "The price divided by one year's profit per share. 10 means you pay for 10 years of today's profit. "
           "A company with a loss has no P/E, so it drops out.",
           "শেয়ারের দামকে বার্ষিক ইপিএস দিয়ে ভাগ করলে পিই পাওয়া যায়। পিই 10 মানে দাম বার্ষিক মুনাফার 10 গুণ। "
           "লোকসানি কোম্পানির পিই হয় না, তাই সেগুলো বাদ পড়ে।",
           term="P/E", high_good=False,
           presets=(P(None, 10, "Under 10", "10-এর কম"), P(10, 15, "10 to 15", "10 থেকে 15"),
                    P(15, 25, "15 to 25", "15 থেকে 25"), P(25, None, "Over 25", "25-এর বেশি"))),
    Filter("pb", "price", "range", "Price against what it owns", "সম্পদের তুলনায় দাম", "P/B", "পিবি",
           "The price divided by the company's assets less its debts, per share. Under 1 means "
           "the price is below what the company owns on paper.",
           "শেয়ারের দামকে এনএভি (সম্পদ থেকে দায় বাদ দিয়ে শেয়ারপ্রতি নিট সম্পদ) দিয়ে ভাগ। 1-এর কম মানে "
           "দাম হিসাবের খাতায় থাকা নিট সম্পদের চেয়েও কম।",
           term="P/B", decimals=2, high_good=False,
           presets=(P(None, 1, "Under 1", "1-এর কম"), P(1, 2, "1 to 2", "1 থেকে 2"),
                    P(2, 4, "2 to 4", "2 থেকে 4"), P(4, None, "Over 4", "4-এর বেশি")), menu=False),
    Filter("range_pos", "price", "range", "Where the price sits in its year", "বছরের মধ্যে দাম কোথায়",
           "1-yr range", "বছরে দামের অবস্থান",
           "0% is the lowest price of the last 12 months, 100% the highest.",
           "0% মানে গত 12 মাসের সবচেয়ে কম দাম, 100% মানে সবচেয়ে বেশি।",
           unit="pct", decimals=0, high_good=False,
           presets=(P(None, 20, "Near the low", "সর্বনিম্নের কাছে"), P(None, 50, "Lower half", "নিচের অর্ধেকে"),
                    P(50, None, "Upper half", "ওপরের অর্ধেকে"), P(80, None, "Near the high", "সর্বোচ্চের কাছে")), menu=False),
    # The 52-week lists (2026-11-23): how far today's price is from the year's
    # high and low, on the same adjusted range as "where it sits in its year".
    Filter("from_high", "price", "range", "How far below its 52-week high", "52 সপ্তাহের সর্বোচ্চ দামের চেয়ে কত নিচে",
           "Below 52-wk high", "সর্বোচ্চ থেকে নিচে",
           "How far today's price is under the highest price of the last 12 months. 0% means it is at its high. "
           "Older prices are adjusted for dividends and bonus shares, so a payout doesn't count as a fall.",
           "আজকের দাম গত 12 মাসের সর্বোচ্চ দামের চেয়ে কত নিচে। 0% মানে দাম সর্বোচ্চ পর্যায়েই আছে। "
           "ডিভিডেন্ড ও বোনাস শেয়ার সমন্বয় করে পুরোনো দাম হিসাব করা হয়, তাই ডিভিডেন্ডের পর দাম সমন্বয়কে পতন ধরা হয় না।",
           unit="pct", decimals=1, high_good=False, menu=False,
           presets=(P(None, 2, "Within 2%", "2%-এর মধ্যে"), P(None, 5, "Within 5%", "5%-এর মধ্যে"),
                    P(None, 10, "Within 10%", "10%-এর মধ্যে"), P(30, None, "30% or more below", "30% বা বেশি নিচে"))),
    Filter("from_low", "price", "range", "How far above its 52-week low", "52 সপ্তাহের সর্বনিম্ন দামের চেয়ে কত ওপরে",
           "Above 52-wk low", "সর্বনিম্ন থেকে ওপরে",
           "How far today's price is over the lowest price of the last 12 months. 0% means it is at its low. "
           "Older prices are adjusted for dividends and bonus shares, so a payout doesn't count as a fall.",
           "আজকের দাম গত 12 মাসের সর্বনিম্ন দামের চেয়ে কত ওপরে। 0% মানে দাম সর্বনিম্ন পর্যায়েই আছে। "
           "ডিভিডেন্ড ও বোনাস শেয়ার সমন্বয় করে পুরোনো দাম হিসাব করা হয়, তাই ডিভিডেন্ডের পর দাম সমন্বয়কে পতন ধরা হয় না।",
           unit="pct", decimals=1, high_good=False, menu=False,
           presets=(P(None, 2, "Within 2%", "2%-এর মধ্যে"), P(None, 5, "Within 5%", "5%-এর মধ্যে"),
                    P(None, 10, "Within 10%", "10%-এর মধ্যে"), P(50, None, "50% or more above", "50% বা বেশি ওপরে"))),
    Filter("ret_1y", "price", "range", "Price change over 1 year", "1 বছরে দামের পরিবর্তন", "1 year", "1 বছর",
           "The price today against a year ago, with dividends and bonus shares since then taken into account.",
           "এক বছর আগের তুলনায় আজকের দাম, এ সময়ে দেওয়া ডিভিডেন্ড ও বোনাস শেয়ার সমন্বয় করে।",
           unit="pct", decimals=0, signed=True,
           presets=(P(None, -20, "Fell 20% or more", "20% বা বেশি কমেছে"), P(None, 0, "Fell", "কমেছে"),
                    P(0, None, "Rose", "বেড়েছে"), P(30, None, "Rose 30% or more", "30% বা বেশি বেড়েছে")), menu=False),
    # Dividends
    Filter("yield", "dividends", "range", "Cash dividend a year", "বছরে নগদ ডিভিডেন্ড", "Yield", "ইল্ড",
           "The last year's cash dividend against today's price. 5% means ৳500 a year on ৳10,000. "
           "A company that paid no cash shows 0%.",
           "আজকের দামের তুলনায় গত বছরের নগদ ডিভিডেন্ড। 5% মানে ৳10,000 বিনিয়োগে বছরে ৳500। "
           "নগদ ডিভিডেন্ড না দেওয়া কোম্পানির ইল্ড 0%।",
           unit="pct", term="dividend yield",
           presets=(P(0.1, None, "Pays cash", "নগদ দেয়"), P(3, None, "3% or more", "3% বা বেশি"),
                    P(5, None, "5% or more", "5% বা বেশি"), P(8, None, "8% or more", "8% বা বেশি"))),
    Filter("paid", "dividends", "range", "Years it paid cash, of the last 5", "গত 5 বছরে কত বছর নগদ ডিভিডেন্ড দিয়েছে",
           "Paid", "দিয়েছে",
           "How many of the last 5 years it paid a cash dividend.",
           "গত 5 বছরের মধ্যে কত বছর নগদ ডিভিডেন্ড দিয়েছে।",
           unit="paid", decimals=0,
           presets=(P(3, None, "3 years or more", "3 বছর বা বেশি"), P(4, None, "4 years or more", "4 বছর বা বেশি"),
                    P(5, None, "All 5 years", "5 বছরই"))),
    Filter("record_days", "dividends", "range", "Record date coming up", "আসন্ন রেকর্ড ডেট",
           "Record date in", "রেকর্ড ডেট",
           "Days until the record date of a cash dividend the company has declared. Only dates you can "
           "still buy in time for: the last day to buy is 2 trading days before the record date.",
           "ঘোষিত নগদ ডিভিডেন্ডের রেকর্ড ডেট আর কত দিন পর। শুধু যেগুলোতে এখনো কেনার সময় আছে, সেগুলোই থাকে: "
           "শেষ কেনার দিন রেকর্ড ডেটের 2 কার্যদিবস আগে।",
           unit="days", decimals=0, high_good=False,
           presets=(P(None, 7, "In 7 days", "7 দিনের মধ্যে"), P(None, 14, "In 14 days", "14 দিনের মধ্যে"),
                    P(None, 30, "In 30 days", "30 দিনের মধ্যে"))),
    # Profit
    Filter("eps", "company", "range", "Profit per share", "শেয়ারপ্রতি মুনাফা", "EPS", "ইপিএস",
           "One year's profit divided by the number of shares. When a newer quarterly report is out, "
           "it is the last 12 months.",
           "বার্ষিক মুনাফাকে মোট শেয়ারসংখ্যা দিয়ে ভাগ করলে ইপিএস পাওয়া যায়। নতুন প্রান্তিকের ফল এলে গত 12 মাসের হিসাব ধরা হয়।",
           unit="taka", term="EPS", decimals=2,
           presets=(P(None, 0, "A loss", "লোকসান"), P(0, None, "Makes a profit", "মুনাফায় আছে"),
                    P(2, None, "৳2 or more", "৳2 বা বেশি"), P(5, None, "৳5 or more", "৳5 বা বেশি")), menu=False),
    Filter("profit_change", "company", "range", "Profit change on last year", "গত বছরের তুলনায় মুনাফার পরিবর্তন",
           "Profit change", "মুনাফার পরিবর্তন",
           "Profit so far this year against the same months last year, from the latest quarterly report; "
           "else the last full year against the year before.",
           "সর্বশেষ প্রান্তিকের ফল অনুযায়ী এ বছর এ পর্যন্ত মুনাফা, গত বছরের একই সময়ের তুলনায়। "
           "প্রান্তিকের ফল না থাকলে গত পুরো বছরের মুনাফা, তার আগের বছরের তুলনায়।",
           unit="pct", decimals=0, signed=True,
           presets=(P(None, -25, "Fell 25% or more", "25% বা বেশি কমেছে"), P(None, 0, "Fell", "কমেছে"),
                    P(0, None, "Grew", "বেড়েছে"), P(25, None, "Grew 25% or more", "25% বা বেশি বেড়েছে"))),
    Filter("roe", "company", "range", "Profit on shareholders' money", "নিজস্ব মূলধনে মুনাফা",
           "ROE", "আরওই",
           "The profit a year for every ৳100 the owners have in the company.",
           "শেয়ারহোল্ডারদের প্রতি ৳100 মূলধনে বছরে কত মুনাফা হয়।",
           unit="pct", term="ROE", decimals=0,
           presets=(P(None, 5, "Under 5%", "5%-এর কম"), P(5, 10, "5% to 10%", "5% থেকে 10%"),
                    P(10, 20, "10% to 20%", "10% থেকে 20%"), P(20, None, "Over 20%", "20%-এর বেশি")), menu=False),
    # Size and trading
    Filter("mcap", "company", "range", "Company size", "কোম্পানির আকার", "Market cap", "বাজার মূলধন",
           "What all its shares are worth together at today's price.",
           "আজকের দামে কোম্পানির সব শেয়ারের মোট বাজারমূল্য।",
           unit="crore", term="market cap", decimals=0,
           presets=(P(None, 100, "Under ৳100 crore", "৳100 কোটির কম"),
                    P(100, 500, "৳100 to ৳500 crore", "৳100 থেকে ৳500 কোটি"),
                    P(500, 2000, "৳500 to ৳2,000 crore", "৳500 থেকে ৳2,000 কোটি"),
                    P(2000, None, "Over ৳2,000 crore", "৳2,000 কোটির বেশি"))),
    Filter("turnover", "company", "range", "Daily trading", "দৈনিক লেনদেন", "Trading a day", "দৈনিক লেনদেন",
           "The money that changed hands in the share each day, on average over the last 7 trading days. "
           "More means it is easier to buy and sell.",
           "গত 7 কার্যদিবসে গড়ে প্রতিদিন কত টাকার শেয়ার লেনদেন হয়েছে। লেনদেন বেশি হলে সহজে কেনাবেচা করা যায়।",
           unit="lakh", term="turnover", decimals=0,
           presets=(P(None, 10, "Under ৳10 lakh", "৳10 লাখের কম"), P(10, 50, "৳10 to ৳50 lakh", "৳10 থেকে ৳50 লাখ"),
                    P(50, 100, "৳50 lakh to ৳1 crore", "৳50 লাখ থেকে ৳1 কোটি"),
                    P(100, None, "Over ৳1 crore", "৳1 কোটির বেশি")), menu=False),
    Filter("loans", "company", "range", "Loans against its market value", "বাজার মূলধনের তুলনায় ঋণ",
           "Loans", "ঋণ",
           "Its bank loans as a share of what the company is worth on the market. "
           "Banks, finance companies and insurers lend or hold money for a living, so they are left out.",
           "কোম্পানির ব্যাংক ঋণ বাজার মূলধনের কত অংশ। "
           "ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা কোম্পানির ব্যবসাই টাকা ধার দেওয়া বা জমা রাখা, তাই এগুলো বাদ পড়ে।",
           unit="pct", decimals=0, high_good=False,
           presets=(P(None, 5, "Almost none", "নেই বললেই চলে"), P(None, 25, "Under 25%", "25%-এর কম"),
                    P(25, 100, "25% to 100%", "25% থেকে 100%"), P(100, None, "More than its value", "বাজার মূলধনের চেয়ে বেশি")), menu=False),
    Filter("owners_pct", "company", "range", "Held by founders and directors", "উদ্যোক্তা-পরিচালকদের হাতে",
           "Owners hold", "উদ্যোক্তাদের হাতে",
           "The share of the company its founders and directors own, from DSE's latest monthly report. "
           "DSE's rule is at least 30% between them.",
           "কোম্পানির কত শতাংশ শেয়ার উদ্যোক্তা-পরিচালকদের হাতে, ডিএসইর সর্বশেষ মাসিক প্রতিবেদন অনুযায়ী। "
           "নিয়ম অনুযায়ী তাঁদের হাতে সম্মিলিতভাবে অন্তত 30% শেয়ার থাকতে হয়।",
           unit="pct", decimals=0, menu=False,
           presets=(P(None, 30, "Under 30%", "30%-এর কম"), P(30, 50, "30% to 50%", "30% থেকে 50%"),
                    P(50, None, "50% or more", "50% বা বেশি"), P(60, None, "60% or more", "60% বা বেশি"))),
    # Sector and category
    Filter("sector", "company", "set", "Sector", "সেক্টর", "Sector", "সেক্টর",
           "The DSE sector the company is listed in. Pick one or several.",
           "ডিএসইতে কোম্পানি যে সেক্টরে তালিকাভুক্ত। এক বা একাধিক সেক্টর বাছাই করুন।"),
    Filter("category", "company", "set", "DSE category", "ডিএসই ক্যাটাগরি", "Category", "ক্যাটাগরি",
           "DSE's own grouping. A holds its AGM and pays at least 10% a year; B pays less; "
           "N is newly listed; Z has missed an AGM or a dividend.",
           "ডিএসইর নির্ধারিত ক্যাটাগরি। A ক্যাটাগরির কোম্পানি সময়মতো এজিএম করে ও বছরে অন্তত 10% ডিভিডেন্ড দেয়, B দেয় এর কম। "
           "N নতুন তালিকাভুক্ত, আর Z এজিএম করেনি বা ডিভিডেন্ড দেয়নি।",
           options=(Opt("A", "A", "A"), Opt("B", "B", "B"), Opt("N", "N", "N"), Opt("Z", "Z", "Z")), menu=False),
]
BY_KEY = {f.key: f for f in FILTERS}
SORT_KEYS = {f.key for f in FILTERS if f.kind == "range"} | {"name"}
DEFAULT_SORT, DEFAULT_DIR = "mcap", "desc"
_LENDERS = {"BANK", "NBFI", "INSURANCE"}


# ---------------------------------------------------------------------------
# Figures
# ---------------------------------------------------------------------------

def _price_word(p4) -> Optional[str]:
    """The signal's own price bands: ≥ 7 low, < 4 high."""
    p4 = _n(p4)
    if p4 is None:
        return None
    return "low" if p4 >= 7 else "high" if p4 < 4 else "fair"


def _r(v, d: int = 2) -> Optional[float]:
    v = _n(v)
    return None if v is None else round(v, d)


# Figures a row carries that are not filters: the yearly range and the prices
# where our price check turns (for "Almost there"), and the last day to buy
# before the record date (shown beside a record-date figure). The quick look
# (2026-11-24): the four business checks' words (strong / fair / weak, the
# grade's own lines), the smaller things the stock report found, its first
# serious warning as a short label, and our fair price range.
EXTRA_COLS = ["lo52", "hi52", "low_below", "high_above", "buy_by",
              "w_profit", "w_fin", "w_biz", "w_div", "amber", "warn_en", "warn_bn", "fair_lo", "fair_hi"]

# The "Is the profit real?" report's words, as the filter's three choices.
_CASH_WORDS = {"backed": "yes", "partly": "partly", "paper": "no", "none": "no"}


def row_values(f: dict, ret_1y: Optional[float] = None, red: Optional[int] = None,
               extra: Optional[dict] = None) -> dict:
    """One company's figure on every filter. ``f`` = the research-list facts
    (score row + price, 52-week range, turnover); ``red`` = serious warnings in
    its newest stock-report snapshot (None = no snapshot). ``extra`` carries
    what other services worked out (all optional):

    - ``cash``: the "Is the profit real?" label (backed / partly / paper /
      none / loss);
    - ``owners``: "bought" / "sold" / "none" (founders and directors, 12 months);
    - ``record``: {"days", "buy_by"} for the next cash record date you can
      still buy in time for;
    - ``lines``: {"low_below", "high_above"}, the prices where our price check
      turns (``watchlist_glance.price_lines``);
    - ``amber``: the smaller things in its newest stock-report snapshot;
    - ``warn``: {en, bn}, its first serious warning as a short label.
    """
    from backend.services.dividend_safety import dividend_safety
    from backend.services.grade_rules import check_values, check_words

    extra = extra or {}
    pe, pb = _n(f.get("current_pe")), _n(f.get("current_pb"))
    mcap, turn = _n(f.get("mcap_mn")), _n(f.get("turnover_mn"))
    sector_class = (f.get("sector_class") or "").upper()
    lender = sector_class in _LENDERS
    paid = f.get("paid_years")
    cat = (f.get("cat") or "").strip().upper() or None
    score = _n(f.get("score"))
    yld = _n(f.get("div_yield_pct")) or 0.0
    # Dividend safety only reads a company that paid cash last year.
    safety = dividend_safety(f, sector_class or "GENERAL") if yld > 0 else None
    record = extra.get("record") or {}
    lines = extra.get("lines") or {}
    ltp, hi, lo = _n(f.get("ltp")), _n(f.get("hi52")), _n(f.get("lo52"))
    # A 0 is DSE's missing figure in the monthly report, not founders owning nothing.
    owners = _n(f.get("sponsor_now"))
    words = check_words(check_values(f))
    warn = extra.get("warn") or {}
    on_fair = f.get("p4_basis") == "fair"
    return {
        "grade": tier_key(score) if score is not None else None,
        "price_word": _price_word(f.get("p4_val")),
        "warnings": None if red is None else ("some" if red > 0 else "none"),
        "div_safety": (safety or {}).get("level"),
        "cash_backed": _CASH_WORDS.get(extra.get("cash") or ""),
        "owners": extra.get("owners"),
        "score": _r(score, 1),
        "price": _r(f.get("ltp")),
        "change": _r(f.get("change_pct")),
        "pe": _r(pe) if pe and pe > 0 else None,
        "pb": _r(pb) if pb and pb > 0 else None,
        "range_pos": _r(f.get("pct_in_range"), 1),
        "from_high": _r(max(0.0, (hi - ltp) / hi * 100), 1) if ltp and hi and hi > 0 else None,
        "from_low": _r(max(0.0, (ltp - lo) / lo * 100), 1) if ltp and lo and lo > 0 else None,
        "ret_1y": _r(ret_1y, 1),
        "yield": _r(yld),
        # 3/4/5 of the last five years; 2 stands for "2 or fewer".
        "paid": int(paid) if paid else 2,
        "record_days": record.get("days"),
        "eps": _r(f.get("eps")),
        "profit_change": _r(f.get("profit_change_pct"), 1),
        "roe": _r(f.get("roe_pct"), 1),
        "mcap": _r(mcap / 10, 1) if mcap is not None else None,         # ৳ million -> crore
        "turnover": _r(turn * 10, 1) if turn is not None else None,     # ৳ million -> lakh
        "loans": None if lender else _r(f.get("loan_pct_mcap"), 1),
        "owners_pct": _r(owners, 1) if owners and owners > 0 else None,
        "sector": f.get("sector") or None,
        "category": cat if cat in ("A", "B", "N", "Z") else None,
        "lo52": _r(f.get("lo52")),
        "hi52": _r(f.get("hi52")),
        "low_below": _r(lines.get("low_below")),
        "high_above": _r(lines.get("high_above")),
        "buy_by": record.get("buy_by"),
        "w_profit": words.get("p1_biz"),
        "w_fin": words.get("p2_health"),
        "w_biz": words.get("p3_moat"),
        "w_div": words.get("p5_div"),
        "amber": extra.get("amber"),
        "warn_en": warn.get("en"),
        "warn_bn": warn.get("bn"),
        "fair_lo": _r(f.get("fair_low")) if on_fair else None,
        "fair_hi": _r(f.get("fair_high")) if on_fair else None,
    }


# ---------------------------------------------------------------------------
# Specs
# ---------------------------------------------------------------------------

def is_v2(spec: Any) -> bool:
    return isinstance(spec, dict) and isinstance(spec.get("filters"), list)


def _num(v, key: str) -> Optional[float]:
    if v is None or v == "":
        return None
    x = _n(v)
    if x is None or abs(x) > 1e9:
        raise ValueError(f"bad_value:{key}")
    return x


def normalize_spec(spec: Any, sectors: list[str]) -> dict:
    """A clean v2 spec, or ValueError with a short reason. Keeps the reader's
    order; an unknown filter or value is an error, never dropped silently."""
    if not is_v2(spec):
        raise ValueError("bad_spec")
    raw = spec["filters"]
    if len(raw) > MAX_FILTERS:
        raise ValueError("too_many_filters")
    seen, out = set(), []
    for item in raw:
        if not isinstance(item, dict):
            raise ValueError("bad_filter")
        key = item.get("key")
        fd = BY_KEY.get(key)
        if not fd:
            raise ValueError(f"unknown_filter:{key}")
        if key in seen:
            raise ValueError(f"duplicate_filter:{key}")
        seen.add(key)
        if fd.kind == "range":
            lo, hi = _num(item.get("min"), key), _num(item.get("max"), key)
            if lo is None and hi is None:
                raise ValueError(f"empty_filter:{key}")
            if lo is not None and hi is not None and lo > hi:
                lo, hi = hi, lo
            clean = {"key": key}
            if lo is not None:
                clean["min"] = lo
            if hi is not None:
                clean["max"] = hi
            out.append(clean)
        else:
            vals = item.get("in")
            if not isinstance(vals, list) or not vals:
                raise ValueError(f"empty_filter:{key}")
            allowed = sectors if key == "sector" else [o.value for o in fd.options]
            if any(not isinstance(v, str) or v not in allowed for v in vals):
                raise ValueError("unknown_sector" if key == "sector" else f"bad_value:{key}")
            out.append({"key": key, "in": sorted(set(vals), key=allowed.index)})
    sort = spec.get("sort") or DEFAULT_SORT
    if sort not in SORT_KEYS:
        raise ValueError("bad_sort")
    d = spec.get("dir") or (DEFAULT_DIR if sort == DEFAULT_SORT else "asc")
    if d not in ("asc", "desc"):
        raise ValueError("bad_dir")
    clean_spec = {"v": 2, "filters": out, "sort": sort, "dir": d}
    # What the reader picked on the page (2026-11-14: several lists + their own
    # filters + the safety switch), kept so a saved screen reopens as it was
    # made. ``filters`` stays the one thing the daily check runs.
    if spec.get("lists") is not None:
        lists = spec["lists"]
        ids = [g.id for g in GOALS]
        if not isinstance(lists, list) or any(x not in ids for x in lists):
            raise ValueError("bad_lists")
        clean_spec["lists"] = [x for x in ids if x in lists]
    if spec.get("own") is not None:
        clean_spec["own"] = normalize_spec({"filters": spec["own"]}, sectors)["filters"]
    if spec.get("safe") is not None:
        clean_spec["safe"] = bool(spec["safe"])
    return clean_spec


def matches(values: dict, filters: list[dict]) -> bool:
    """Passes every filter. A missing figure fails an active filter."""
    for flt in filters:
        v = values.get(flt["key"])
        if v is None:
            return False
        if "in" in flt:
            if v not in flt["in"]:
                return False
            continue
        if flt.get("min") is not None and v < flt["min"]:
            return False
        if flt.get("max") is not None and v > flt["max"]:
            return False
    return True


def apply(rows: list[dict], spec: dict) -> list[dict]:
    """The rows that pass, in the spec's order; a missing figure sorts last,
    ties by code. ``rows`` = [{"code", "name", "v": row_values}]."""
    kept = [r for r in rows if matches(r["v"], spec.get("filters") or [])]
    key, desc = spec.get("sort") or DEFAULT_SORT, (spec.get("dir") or DEFAULT_DIR) == "desc"
    if key == "name":
        return sorted(kept, key=lambda r: ((r.get("name") or r["code"]).lower(), r["code"]), reverse=desc)
    have = [r for r in kept if r["v"].get(key) is not None]
    none = sorted((r for r in kept if r["v"].get(key) is None), key=lambda r: r["code"])
    have.sort(key=lambda r: r["code"])
    have.sort(key=lambda r: r["v"][key], reverse=desc)
    return have + none


# ---------------------------------------------------------------------------
# Almost there: one filter away, and the price that brings a share in
# ---------------------------------------------------------------------------

# "Almost there" lists shares a fall of at most this much would bring in.
NEAR_FALL_PCT = 10.0


def misses(values: dict, filters: list[dict]) -> list[str]:
    """The keys of the filters a company fails (a missing figure fails)."""
    return [flt["key"] for flt in filters if not matches(values, [flt])]


def join_price(values: dict, flt: dict) -> Optional[float]:
    """The highest price at which the company would pass ``flt`` on today's
    other figures, when a lower price is what it takes; None when the filter
    doesn't move with the price, a higher price would be needed, or a figure
    is missing. Price-driven: price, P/E, P/B, yield, place in its year, how
    far above its 52-week low, size and our price check."""
    price = _n(values.get("price"))
    if not price or price <= 0:
        return None
    key = flt.get("key")
    lo, hi = _n(flt.get("min")), _n(flt.get("max"))
    out: Optional[float] = None
    if key == "price" and hi is not None:
        out = hi
    elif key in ("pe", "pb", "mcap") and hi is not None:
        x = _n(values.get(key))
        out = price * hi / x if x and x > 0 else None
    elif key == "yield" and lo is not None and lo > 0:
        x = _n(values.get("yield"))
        out = price * x / lo if x and x > 0 else None
    elif key == "range_pos" and hi is not None:
        a, b = _n(values.get("lo52")), _n(values.get("hi52"))
        out = a + (b - a) * hi / 100 if a is not None and b is not None and b > a else None
    elif key == "from_low" and hi is not None:
        a = _n(values.get("lo52"))
        out = a * (1 + hi / 100) if a and a > 0 else None
    elif key == "price_word" and flt.get("in"):
        want = flt["in"]
        line = values.get("low_below") if "low" in want else values.get("high_above") if "fair" in want else None
        out = _n(line)
    if out is None or out <= 0 or out >= price:
        return None
    return round(out, 2)


def near_misses(rows: list[dict], spec: dict, max_fall_pct: float = NEAR_FALL_PCT) -> list[dict]:
    """Companies that fail exactly one filter a lower price would fix, within
    ``max_fall_pct`` of today: [{code, name, key, join, fall_pct}], closest
    first. Mirrors ``frontend/lib/screener.ts`` ``nearMisses``."""
    filters = spec.get("filters") or []
    out = []
    for r in rows:
        failed = misses(r["v"], filters)
        if len(failed) != 1:
            continue
        flt = next(f for f in filters if f["key"] == failed[0])
        j = join_price(r["v"], flt)
        price = _n(r["v"].get("price"))
        if j is None or not price:
            continue
        fall = (price - j) / price * 100
        if fall <= max_fall_pct:
            out.append({"code": r["code"], "name": r.get("name"), "key": failed[0],
                        "join": j, "fall_pct": round(fall, 1)})
    out.sort(key=lambda x: (x["fall_pct"], x["code"]))
    return out


def one_away(rows: list[dict], filters: list[dict]) -> dict[str, str]:
    """{code: the one filter it fails} — kept at each daily check, so the
    next day's alert can say what changed for a share that joined."""
    out = {}
    for r in rows:
        failed = misses(r["v"], filters)
        if len(failed) == 1:
            out[r["code"]] = failed[0]
    return out


def value_words(key: str, v: Any, bn: bool = False) -> Optional[str]:
    """A company's figure on one filter in words ("Low price", "9.6", "4.2%")."""
    fd = BY_KEY.get(key)
    if fd is None or v is None:
        return None
    if fd.kind == "set":
        hit = next((o for o in fd.options if o.value == v), None)
        return (hit.bn if bn else hit.en) if hit else str(v)
    x = _n(v)
    if x is None:
        return None
    s = fmt(x, fd.unit, fd.decimals, bn)
    return f"+{s}" if fd.signed and x > 0 else s


def change_reason(code: str, key: Optional[str], values: dict, joined: bool) -> dict:
    """{en, bn}: why a share joined or left a saved screen, in one line.
    ``key`` = the filter that made the difference (None when we can't tell)."""
    fd = BY_KEY.get(key or "")
    if fd is None:
        return ({"en": f"{code} now passes every filter.", "bn": f"{code} এখন সব ফিল্টারে মেলে।"} if joined
                else {"en": f"{code} no longer passes every filter.", "bn": f"{code} আর সব ফিল্টারে মেলে না।"})
    en, bn = value_words(fd.key, values.get(fd.key)), value_words(fd.key, values.get(fd.key), True)
    if en is None:
        return {"en": f"{code}: {fd.short_en} has no figure now.", "bn": f"{code}: {fd.short_bn}-এর এখন কোনো তথ্য নেই।"}
    return {"en": f"{code}: {fd.short_en} is now {en}.", "bn": f"{code}: {fd.short_bn} এখন {bn}।"}


def leave_reason(code: str, values: Optional[dict], filters: list[dict]) -> dict:
    """{en, bn}: why a share is no longer on a screen — the first filter it
    fails today, or that it is no longer graded (``values`` None)."""
    if values is None:
        return {"en": f"{code} is no longer graded.", "bn": f"{code}-এর আর গ্রেড নেই।"}
    failed = misses(values, filters)
    return change_reason(code, failed[0] if failed else None, values, False)


# ---------------------------------------------------------------------------
# What changed on each list this week (2026-11-23)
# ---------------------------------------------------------------------------

# A step where this share of a list's members (counting both days together)
# changes at once, and at least this many shares, is read as our rules
# changing (a scoring update), not the market: the week then counts from
# that day. A real market day rarely swaps most of a list.
REBUILT_SHARE = 0.6
REBUILT_MIN = 8


def week_start(day: str) -> str:
    """The Sunday that starts DSE's trading week (= ``buy_list.week_start``)."""
    from datetime import date, timedelta
    d = date.fromisoformat(str(day)[:10])
    return (d - timedelta(days=(d.weekday() + 1) % 7)).isoformat()


def is_rebuilt(before: set, after: set) -> bool:
    changed = before ^ after
    return len(changed) >= REBUILT_MIN and len(changed) >= REBUILT_SHARE * len(before | after)


def week_changes(history: list[tuple], now: list[str], today: str) -> Optional[dict]:
    """Who joined and who left one list this week.

    ``history`` = [(date, codes)] stored after earlier closes (any order; days
    on or after ``today`` are ignored), ``now`` = today's members in the list's
    order. The base is the newest stored day before the week began, else the
    oldest stored day this week. Joined = on today, not on the base; left = on
    the base, not today (a share that joined and left again in the week is
    neither). None when nothing was stored before today.
    → {"since": base date, "joined": [codes, in ``now`` order], "left": [codes]}
    (+ ``rebuilt: True`` when today itself swapped most of the list)."""
    days = sorted((d, list(c or [])) for d, c in history if d and d < today)
    if not days:
        return None
    start = week_start(today)
    before = [i for i, (d, _) in enumerate(days) if d < start]
    chain = days[before[-1]:] if before else days
    since, base = chain[0][0], set(chain[0][1])
    prev = base
    for d, codes in chain[1:]:
        cur = set(codes)
        if is_rebuilt(prev, cur):
            since, base = d, cur
        prev = cur
    cur = set(now)
    if is_rebuilt(prev, cur):
        return {"since": today, "joined": [], "left": [], "rebuilt": True}
    return {"since": since, "joined": [c for c in now if c not in base], "left": sorted(base - cur)}


# ---------------------------------------------------------------------------
# Words
# ---------------------------------------------------------------------------

def fmt(v: float, unit: str, decimals: int = 1, bn: bool = False) -> str:
    """A figure the way a chip says it: ৳12.5 · 5% · 10 · ৳500 crore · ৳50 lakh."""
    s = f"{v:,.{decimals}f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    if unit == "taka":
        return f"৳{s}"
    if unit == "pct":
        return f"{s}%"
    if unit == "crore":
        return f"৳{s} {'কোটি' if bn else 'crore'}"
    if unit == "lakh":
        if v >= 100:  # ৳100 lakh = ৳1 crore
            return fmt(v / 100, "crore", 1, bn)
        return f"৳{s} {'লাখ' if bn else 'lakh'}"
    if unit == "paid":
        return f"{s} {'বছর' if bn else ('year' if s == '1' else 'years')}"
    if unit == "days":
        return f"{s} {'দিন' if bn else ('day' if s == '1' else 'days')}"
    return s


def range_words(fd: Filter, lo: Optional[float], hi: Optional[float], bn: bool = False) -> str:
    """A range in words: its preset's label when it is one, else
    "10 or less" / "5% or more" / "10 to 15"."""
    for p in fd.presets:
        if p.min == lo and p.max == hi:
            return p.bn if bn else p.en
    a = fmt(lo, fd.unit, fd.decimals, bn) if lo is not None else None
    b = fmt(hi, fd.unit, fd.decimals, bn) if hi is not None else None
    if a and b:
        return f"{a} থেকে {b}" if bn else f"{a} to {b}"
    if a:
        return f"{a} বা বেশি" if bn else f"{a} or more"
    return f"{b} বা কম" if bn else f"{b} or less"


def filter_words(flt: dict, bn: bool = False) -> str:
    fd = BY_KEY[flt["key"]]
    head = fd.short_bn if bn else fd.short_en
    if fd.kind == "range":
        return f"{head}: {range_words(fd, flt.get('min'), flt.get('max'), bn)}"
    if fd.key == "category" and flt["in"] == ["A", "B", "N"]:
        return f"{head}: {'Z ছাড়া' if bn else 'not Z'}"
    by = {o.value: (o.bn if bn else o.en) for o in fd.options}
    return f"{head}: {', '.join(by.get(v, v) for v in flt['in'])}"


def summary(spec: dict) -> list[dict]:
    """The screen in words, for a saved-screen card: [{key, en, bn}]. A screen
    made on the one-page screener (2026-11-14) reads as its lists' names and
    the reader's own filters — never the lists' rules or the safety rules."""
    out = []
    by_id = {g.id: g for g in GOALS}
    for gid in spec.get("lists") or []:
        g = by_id.get(gid)
        if g:
            out.append({"key": f"list:{gid}", "en": g.title_en, "bn": g.title_bn})
    filters = spec["own"] if spec.get("own") is not None else spec.get("filters")
    for flt in filters or []:
        if flt.get("key") in BY_KEY:
            out.append({"key": flt["key"], "en": filter_words(flt), "bn": filter_words(flt, True)})
    return out


# ---------------------------------------------------------------------------
# Ready-made screens
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class ReadyScreen:
    id: str
    title_en: str
    title_bn: str
    blurb_en: str
    blurb_bn: str
    filters: tuple
    sort: str
    dir: str
    metric: str  # the figure a card shows beside each share
    extra: tuple = field(default_factory=tuple)
    # A goal card on the page (2026-11-14): one of "our lists", built on our
    # own analysis. ``basic`` (2026-11-23) = a simple list on public figures
    # alone (52-week high, lowest P/E …), open to every reader. The rest are
    # ready-made screens from before: no card, but ``?ready=<id>`` (old links,
    # the removed lists' redirects) still loads their filters.
    goal: bool = False
    basic: bool = False

    def spec(self) -> dict:
        return {"v": 2, "filters": [dict(f) for f in self.filters], "sort": self.sort, "dir": self.dir}

    def safe_spec(self) -> dict:
        """The spec with the safety rules on top — what the page shows by default."""
        return {**self.spec(), "filters": with_safety(self.spec()["filters"])}


# Most ready-made screens also leave out category Z and shares that hardly
# trade (under ৳10 lakh a day): otherwise the top of "High dividend" is a
# Z-category share with a stale price and a 38% yield. Both are ordinary
# filters the reader sees and can remove.
NOT_Z = {"key": "category", "in": ["A", "B", "N"]}
TRADED = {"key": "turnover", "min": 10}
# The safety rules (2026-11-14): leave out Z shares and shares that hardly
# trade. The page applies them to every list and every screen, behind one
# "Show all shares" switch, instead of showing them as filters. A saved screen
# carries them as ordinary filters. Mirrors frontend `lib/screener.ts` SAFETY.
SAFETY = (NOT_Z, TRADED)


def with_safety(filters: list[dict]) -> list[dict]:
    """``filters`` plus the safety rules: not Z unless a category filter is
    already there (category A only is stricter), at least ৳10 lakh a day
    unless a trading filter is."""
    out = [dict(f) for f in filters]
    keys = {f.get("key") for f in out}
    for rule in SAFETY:
        if rule["key"] not in keys:
            out.append(dict(rule))
    return out

STRONG = {"key": "grade", "in": ["excellent", "good"]}
NO_WARNINGS = {"key": "warnings", "in": ["none"]}

# Our lists, in tile order. Two joined 2026-11-23 (user: "lists like Owners
# hold most of it, Big and steady"); the six-tile limit went with them.
GOALS: list[ReadyScreen] = [
    ReadyScreen("strong_cheap", "Strong and cheap", "শক্তিশালী, দামও কম",
                "Strong companies our price check calls low, with no serious warnings.",
                "শক্তিশালী কোম্পানি, আমাদের মূল্যায়নে দাম কম, কোনো গুরুতর সতর্কতাও নেই।",
                (STRONG, {"key": "price_word", "in": ["low"]}, NO_WARNINGS),
                "score", "desc", "pe", goal=True),
    ReadyScreen("big_steady", "Big and steady", "বড় ও স্থিতিশীল",
                "Strong companies worth ৳2,000 crore or more that paid cash all 5 years and trade ৳50 lakh a day.",
                "৳2,000 কোটি বা বেশি বাজার মূলধনের শক্তিশালী কোম্পানি, যারা টানা 5 বছর নগদ ডিভিডেন্ড দিয়েছে এবং দিনে ৳50 লাখ লেনদেন হয়।",
                (STRONG, {"key": "mcap", "min": 2000}, {"key": "paid", "min": 5}, {"key": "turnover", "min": 50}),
                "mcap", "desc", "mcap", goal=True),
    ReadyScreen("steady_dividends", "Steady dividends", "নিয়মিত ডিভিডেন্ড",
                "Paid cash every year for 5 years, 4% or more, and it looks safe.",
                "টানা 5 বছর নগদ ডিভিডেন্ড দিয়েছে, ইল্ড 4% বা বেশি, আর ডিভিডেন্ড নিরাপদ মনে হয়।",
                ({"key": "paid", "min": 5}, {"key": "yield", "min": 4}, {"key": "div_safety", "in": ["safe"]}),
                "yield", "desc", "yield", goal=True),
    ReadyScreen("dividend_soon", "Dividend coming soon", "ডিভিডেন্ড আসছে",
                "A cash record date within 30 days, and still time to buy.",
                "30 দিনের মধ্যে নগদ ডিভিডেন্ডের রেকর্ড ডেট, এখনো কেনার সুযোগ আছে।",
                ({"key": "record_days", "max": 30}, {"key": "yield", "min": 3}),
                "record_days", "asc", "record_days", goal=True),
    ReadyScreen("profit_growing", "Profit growing", "মুনাফা বাড়ছে",
                "Profit up 20% or more, and the cash came in too.",
                "মুনাফা 20% বা বেশি বেড়েছে, আর তা নগদেও এসেছে।",
                ({"key": "profit_change", "min": 20}, {"key": "cash_backed", "in": ["yes"]}, NO_WARNINGS),
                "score", "desc", "profit_change", goal=True),
    ReadyScreen("owners_hold", "Owners hold most of it", "উদ্যোক্তাদের হাতে বেশিরভাগ",
                "Strong companies whose founders and directors own half or more, with no serious warnings.",
                "শক্তিশালী কোম্পানি, যার অর্ধেক বা বেশি শেয়ার উদ্যোক্তা-পরিচালকদের হাতে, কোনো গুরুতর সতর্কতাও নেই।",
                (STRONG, {"key": "owners_pct", "min": 50}, NO_WARNINGS),
                "owners_pct", "desc", "owners_pct", goal=True),
    ReadyScreen("owners_buying", "Owners are buying", "উদ্যোক্তারা কিনছেন",
                "Founders or directors bought more than they sold this year.",
                "এ বছর উদ্যোক্তা-পরিচালকেরা বিক্রির চেয়ে বেশি শেয়ার কিনেছেন।",
                ({"key": "owners", "in": ["bought"]}, NO_WARNINGS), "score", "desc", "pe", goal=True),
    ReadyScreen("strong_near_low", "Strong, near its low", "শক্তিশালী, দাম বছরের নিচের দিকে",
                "Strong companies near their lowest price of the year.",
                "শক্তিশালী কোম্পানি, দাম বছরের সর্বনিম্নের কাছাকাছি।",
                (STRONG, {"key": "range_pos", "max": 25}), "range_pos", "asc", "range_pos", goal=True),
]

# The simple lists (2026-11-23, user: "basic lists like all 52 week high/low,
# lowest pe so people easily understand"): public figures only. Premium like
# our lists (2026-11-24, user: "Lock them too"): a free reader sees the count.
# Like our lists they carry only their own rules; the page adds the safety
# rules (no Z, ৳10 lakh a day) on top. The ids of the old ready-made screens
# are kept, so their links and the removed lists' redirects open the tile.
BASIC: list[ReadyScreen] = [
    ReadyScreen("near_high", "Near 52-week high", "52 সপ্তাহের সর্বোচ্চের কাছে",
                "Within 5% of its highest price of the last 12 months, closest first.",
                "দাম গত 12 মাসের সর্বোচ্চের 5%-এর মধ্যে, সবচেয়ে কাছেরটি আগে।",
                ({"key": "from_high", "max": 5},), "from_high", "asc", "from_high", basic=True),
    ReadyScreen("near_low", "Near 52-week low", "52 সপ্তাহের সর্বনিম্নের কাছে",
                "Within 5% of its lowest price of the last 12 months, closest first.",
                "দাম গত 12 মাসের সর্বনিম্নের 5%-এর মধ্যে, সবচেয়ে কাছেরটি আগে।",
                ({"key": "from_low", "max": 5},), "from_low", "asc", "from_low", basic=True),
    ReadyScreen("low_pe", "Lowest P/E", "সবচেয়ে কম পিই",
                "Profitable shares priced under 10 years of their profit, lowest first.",
                "মুনাফায় থাকা শেয়ার, পিই 10-এর কম, সবচেয়ে কমটি আগে।",
                ({"key": "pe", "max": 10},), "pe", "asc", "pe", basic=True),
    ReadyScreen("high_dividend", "Highest dividend", "সবচেয়ে বেশি ডিভিডেন্ড",
                "Paid 5% or more of today's price in cash last year, highest first.",
                "গত বছর আজকের দামের 5% বা বেশি নগদ ডিভিডেন্ড দিয়েছে, সবচেয়ে বেশিটি আগে।",
                ({"key": "yield", "min": 5},), "yield", "desc", "yield", basic=True),
    ReadyScreen("below_book", "Below what it owns", "সম্পদের চেয়ে কম দামে",
                "Priced under its net assets per share, and it makes a profit.",
                "দাম এনএভির চেয়ে কম, আর কোম্পানি মুনাফায় আছে।",
                ({"key": "pb", "max": 1}, {"key": "eps", "min": 0}), "pb", "asc", "pb", basic=True),
    ReadyScreen("biggest", "Biggest companies", "সবচেয়ে বড় কোম্পানি",
                "Worth over ৳2,000 crore on the market, biggest first.",
                "বাজার মূলধন ৳2,000 কোটির বেশি, সবচেয়ে বড়টি আগে।",
                ({"key": "mcap", "min": 2000},), "mcap", "desc", "mcap", basic=True),
    ReadyScreen("most_traded", "Most traded", "সবচেয়ে বেশি লেনদেন",
                "Over ৳5 crore bought and sold a day, most first.",
                "দিনে ৳5 কোটির বেশি লেনদেন হয়, সবচেয়ে বেশিটি আগে।",
                ({"key": "turnover", "min": 500},), "turnover", "desc", "turnover", basic=True),
    ReadyScreen("no_loans", "Almost no loans", "ঋণ নেই বললেই চলে",
                "Loans under 5% of its market value, and it makes a profit.",
                "ঋণ বাজার মূলধনের 5%-এর কম, আর কোম্পানি মুনাফায় আছে।",
                ({"key": "loans", "max": 5}, {"key": "eps", "min": 0}), "mcap", "desc", "loans", basic=True),
]
# Every list with a tile on the page, in tile order (2026-11-24, user: "merge
# simple list and our list to a single list"): by what a reader looks for —
# a good price, size, dividends, profit, owners, the year's high and low. What
# the daily snapshot stores and what ``/api/screener`` sends first.
CARD_ORDER = [
    "strong_cheap", "low_pe", "below_book",
    "big_steady", "biggest", "most_traded",
    "steady_dividends", "high_dividend", "dividend_soon",
    "profit_growing", "no_loans",
    "owners_hold", "owners_buying",
    "near_high", "near_low", "strong_near_low",
]
_BY_ID = {r.id: r for r in GOALS + BASIC}
CARDS: list[ReadyScreen] = [_BY_ID[i] for i in CARD_ORDER]

READY: list[ReadyScreen] = CARDS + [
    ReadyScreen("profit_up", "Profit growing", "মুনাফা বাড়ছে",
                "Profit up 25% or more on last year", "গত বছরের চেয়ে মুনাফা 25% বা বেশি বেড়েছে",
                ({"key": "profit_change", "min": 25}, {"key": "eps", "min": 0}, NOT_Z, TRADED),
                "mcap", "desc", "profit_change"),
    ReadyScreen("a_payers", "Category A, paying 3%+", "A ক্যাটাগরি, 3%+ দেয়",
                "In DSE's category A and paid 3% or more in cash", "ডিএসইর A ক্যাটাগরিতে আছে, আর 3% বা বেশি নগদ ডিভিডেন্ড দিয়েছে",
                ({"key": "category", "in": ["A"]}, {"key": "yield", "min": 3}, TRADED), "yield", "desc", "yield"),
]
READY_BY_ID = {r.id: r for r in READY}


def metric_words(key: str, v: Any) -> dict:
    """{en, bn} for a share's figure on one filter ("Yield 7.2%")."""
    fd = BY_KEY.get(key)
    if fd is None or v is None or fd.kind != "range":
        return {"en": "", "bn": ""}
    return {"en": f"{fd.short_en} {fmt(v, fd.unit, fd.decimals)}",
            "bn": f"{fd.short_bn} {fmt(v, fd.unit, fd.decimals, True)}"}


# ---------------------------------------------------------------------------
# Old screens (saved before 2026-11-01)
# ---------------------------------------------------------------------------

def from_checks(checks: list[dict], categories: tuple = ("A", "B", "N", "Z")) -> tuple[list[dict], list[str]]:
    """An old saved screen's checks as filters, as close as the public figures
    allow: (filters, keys of checks with no filter). The old screen keeps
    running as it was until the reader edits it."""
    out: dict[str, dict] = {}
    dropped: list[str] = []

    def put(key, **kw):
        cur = out.setdefault(key, {"key": key})
        for k, v in kw.items():
            if k == "min":
                cur["min"] = max(cur.get("min", v), v)
            elif k == "max":
                cur["max"] = min(cur.get("max", v), v)
            else:
                cur[k] = v

    for c in checks or []:
        k, v = c.get("key"), c.get("value")
        if k == "pe_max":
            put("pe", max=float(v))
        elif k == "yield_min":
            put("yield", min=float(v))
        elif k == "paid_years":
            put("paid", min=float(v))
        elif k == "roe_min":
            put("roe", min=float(v))
        elif k == "profit_min":
            put("profit_change", min=float(v))
        elif k == "profitable":
            put("eps", min=0.0)
        elif k == "lower_half":
            put("range_pos", max=50.0)
        elif k == "turnover":
            put("turnover", min=float(v) * 10)
        elif k == "mcap":
            put("mcap", min=float(v) / 10)
        elif k == "category":
            put("category", **{"in": ["A"] if v == "a_only" else [x for x in categories if x != "Z"]})
        elif k == "debt" and v == "none":
            put("loans", max=5.0)
        elif k == "sector":
            names = [v] if isinstance(v, str) else list(v or [])
            put("sector", **{"in": names})
        elif k == "grade":
            keep = [t for t, cut in (("excellent", 75), ("good", 60), ("average", 45), ("weak", 0)) if cut >= float(v)]
            put("grade", **{"in": keep})
        elif k == "not_expensive":
            put("price_word", **{"in": ["low", "fair"]})
        else:
            dropped.append(k)
    return list(out.values()), dropped
