/**
 * The Buy List (2026-11-08; quality first with a price label since
 * 2026-11-29): types for `GET /api/buy-list` (mirror
 * backend/services/buy_list_service.py — keep the two in step) and the page's
 * fixed copy. The rules themselves live in backend/services/buy_list.py.
 */
import type { BiText, ForYouFact } from "@/lib/api";
import type { PriceWordKey } from "@/lib/constants";
import type { CheckKey, CheckWord } from "@/lib/rank-groups";

export const BUY_LIST_PATH = "/buy-list";
export const BUY_LIST_ANCHOR = "bl-premium";

export interface BuyListNext {
  kind: "results" | "record";
  /** Results: the meeting day. Record: the last day to buy. */
  date: string;
  /** Results: months the report covers (3 / 6 / 9 / 12). */
  months?: number | null;
  /** Results: what it earned in the same months a year ago. */
  line?: BiText | null;
  record_date?: string | null;
  cash_ps?: number | null;
}

export interface BuyListIdent {
  code: string;
  name: string | null;
  sector: string | null;
  sector_bn: string | null;
  group: BiText;
  tier: string;
}

/** How to buy it today (2026-11-29): from three price readings. */
export type BuyLabelKey = "now" | "parts" | "wait";

export interface BuyLabel {
  key: BuyLabelKey;
  word: BiText;
  line: BiText;
  /** A "Wait" share: the price that ends the wait. */
  wait_for: number | null;
  /** Waiting because the price is near the top of its year. */
  top: boolean;
}

/** One of the three price readings. `vote` null = it can't read this share. */
export interface BuyRuler {
  key: "fair" | "own" | "yield";
  vote: "cheap" | "fair" | "dear" | null;
  label: BiText;
  value: BiText;
  word: BiText;
}

export interface BuyListItem extends BuyListIdent {
  rank: number;
  price: number | null;
  change_pct: number | null;
  /** Absent from a backend older than 2026-11-29. */
  label?: BuyLabel;
  rulers?: BuyRuler[];
  /** 0-10: how steady the business has been (the list's order). */
  durability?: number;
  /** [years with a profit, years stored] · [years with cash, years recorded]. */
  record?: { profit_years: [number, number]; cash_years: [number, number] };
  price_word: PriceWordKey;
  /** How far under our fair price's middle, in % (2026-11-22; it was its
   *  usual price from its own history before). */
  margin_pct: number | null;
  /** Where today's price sits in our fair range (2026-11-27): the row's
   *  words. `pct` (how far under the bottom of the range) only for `under`. */
  place?: BuyListPlace | null;
  /** What we can't be sure of (an insurer's three checks, a fair price we
   *  are less sure of), said quietly on the row. */
  caveat?: BiText | null;
  /** Our fair price: the range and its middle (the stock page's figure),
   *  and how sure we are of it. */
  fair: { low: number; high: number; mid: number; sure?: { level: "high" | "medium" | "low"; word: BiText; line: BiText } } | null;
  leave_above?: number | null;
  /** A "Wait" share: the price that ends the wait (same as `label.wait_for`). */
  buy_below: number | null;
  held?: boolean;
  /** Traded too little at the last close; leaves if it happens again. */
  grace?: BiText | null;
  /** ৳ million that changes hands on a normal day (the middle day of 30). */
  trading_mn?: number | null;
  why: BiText;
  /** The row's one short reason: the figure that stands out ("Pays 6.2% a
   *  year in cash"). Absent from an older backend: the row then uses `why`. */
  why_short?: BiText | null;
  /** A "Buy now" share: what makes today's price good, from the price
   *  checks that say cheap (2026-12-06). Absent from an older backend. */
  why_now?: BiText | null;
  /** The four business checks' words (2026-12-06; the ranking's dots). A
   *  check with no figures is absent. Absent from an older backend. */
  checks?: Partial<Record<CheckKey, CheckWord>>;
  /** The row's line about the business, never the price (2026-12-06). */
  company_line?: BiText | null;
  /** Up to three facts for the opened share's "The company" block. */
  company_facts?: BiText[];
  /** A bank, finance company or insurer (the spread line counts them). */
  financial?: boolean;
  profit: BiText & { tone: "good" | "neutral" | "watch" };
  facts: ForYouFact[];
  /** The one thing to watch. `short` names it for the row's tag ("Auditor's
   *  note"); `note` = a smaller thing shown quiet, not amber. */
  watch: (BiText & { more?: number; level?: "red" | "amber" | "note"; short?: BiText }) | null;
  next: BuyListNext[];
  since: string | null;
  new: boolean;
  conviction: number | null;
}

export interface BuyListPlace extends BiText {
  key: "under" | "bottom" | "lower" | "middle" | "upper" | "over";
  pct: number | null;
}

/** The place in a few words, for a row's figure ("12% under", "At the bottom"). */
export function placeShort(p: BuyListPlace): BiText {
  switch (p.key) {
    case "under":
      return { en: `${p.pct}% under`, bn: `${p.pct}% নিচে` };
    case "bottom":
      return { en: "At the bottom", bn: "নিচের প্রান্তে" };
    case "lower":
      return { en: "Lower half", bn: "নিচের অর্ধেকে" };
    case "middle":
      return { en: "Middle", bn: "মাঝামাঝি" };
    case "over":
      return { en: `${p.pct}% over`, bn: `${p.pct}% ওপরে` };
    default:
      return { en: "Above the middle", bn: "মাঝামাঝির ওপরে" };
  }
}

/** Where the price sits from the bottom (0) to the top (1) of our fair
 *  range, for sorting: lower first. */
export function rangePos(item: Pick<BuyListItem, "price" | "fair">): number | null {
  const { price, fair } = item;
  if (price == null || !fair || !(fair.high > fair.low)) return null;
  return (price - fair.low) / (fair.high - fair.low);
}

export interface BuyListAlmost extends BuyListIdent {
  /** The question it misses (1 strong for 8 weeks · 2 its record · 3 nothing wrong). */
  question: number;
  miss: BiText;
  /** `price`: the price that brings it in (question 2), for the row's figure
   *  and its price-alert bell. */
  fix: BiText & { date?: string | null; price?: number | null };
}

export interface BuyList {
  as_of: string;
  universe: number;
  count: number;
  /** Passed every question today: the list plus those held out by a cap. */
  passed?: number;
  /** How many shares carry each label. */
  labels?: Record<BuyLabelKey, number>;
  /** Each label group's heading and line. */
  groups?: Record<BuyLabelKey, { title: BiText; line: BiText }>;
  /** Banks, finance companies and insurers on the list. */
  mix?: { financial: number; total: number };
  /** The fewest and most shares on the list since `since` (stored days). */
  size?: { since: string; min: number; max: number } | null;
  items: BuyListItem[];
  also: (BuyListIdent & { margin_pct: number; why: BiText })[];
  almost: BuyListAlmost[];
  changes: {
    first_day: boolean;
    joined: string[];
    left: { code: string; name: string; reason: BiText }[];
    week_joined: string[];
    week_left: { code: string; name: string }[];
  };
  free_pick: string | null;
  rules: {
    group_weeks?: number;
    profit_years?: number;
    profit_window?: number;
    cash_years?: number;
    cash_misses?: number;
    trade_lakh?: number;
    /** The page shows this many of a business first (2026-12-06). */
    show_per_business?: number;
    /** The caps, from a backend older than 2026-12-06. */
    sector_cap?: number;
    financial_cap?: number;
    max_rows?: number;
    top_of_year?: number;
  };
  /** Served while DSE is trading: the list from the last close, today's prices. */
  live_prices?: boolean;
}

/** One share on the dashboard's Buy List card. */
export type BuyListHomeItem = Pick<
  BuyListItem,
  "rank" | "code" | "name" | "sector" | "sector_bn" | "price" | "change_pct" | "margin_pct" | "group" | "price_word" | "why" | "new" | "label"
>;

/** `/api/user/home` `buy_list` (2026-11-08, `buy_list_service.home_summary`). */
export interface BuyListHome {
  as_of: string | null;
  count: number;
  universe: number;
  week_joined: number;
  top: BuyListHomeItem[];
  /** Today's free example on the page, open for every reader. */
  free_pick: BuyListHomeItem | null;
  almost: number;
}

/** The three questions, in order (2026-11-29, quality first). Every share on
 *  the list says yes to all three; its price then gives it a label (see
 *  `PRICE_CHECKS`). `short` = the name on the strip at the top of the page;
 *  `plain` = the line under the question in "How we choose"; `line` = the
 *  full rule, folded under it; `miss` = the tag on a "Close, not yet" row. */
export const QUESTIONS: { short: BiText; title: BiText; plain: BiText; line: BiText; miss: BiText }[] = [
  {
    short: { en: "Strong for 8 weeks", bn: "8 সপ্তাহ শক্তিশালী" },
    title: { en: "Is it a strong company, and has it stayed one?", bn: "কোম্পানিটি কি শক্তিশালী, এবং সেই অবস্থান কি ধরে রেখেছে?" },
    plain: {
      en: "Mostly strong or strong all round on our business checks, for about 8 weeks in a row.",
      bn: "ব্যবসার মূল্যায়নে টানা প্রায় 8 সপ্তাহ বেশিরভাগ দিকে বা সব দিকে শক্তিশালী।",
    },
    miss: { en: "strong for 8 weeks", bn: "8 সপ্তাহ শক্তিশালী" },
    line: {
      en: "We grade it mostly strong or strong all round today, and did so on every close of the last 8 weeks or so. One good report isn't enough to join. A share already on the list only needs to stay mostly strong.",
      bn: "আজকের গ্রেডে কোম্পানিটি বেশিরভাগ দিকে বা সব দিকে শক্তিশালী, এবং গত প্রায় 8 সপ্তাহের প্রতিটি লেনদেন দিবসেও তা-ই ছিল। একটি ভালো আর্থিক ফলে তালিকায় জায়গা মেলে না। তালিকায় থাকা শেয়ারকে শুধু বেশিরভাগ দিকে শক্তিশালী থাকতে হয়।",
    },
  },
  {
    short: { en: "A long record", bn: "দীর্ঘ রেকর্ড" },
    title: { en: "Does it have a long, steady record?", bn: "দীর্ঘ ও স্থিতিশীল রেকর্ড আছে কি?" },
    plain: {
      en: "A profit almost every year, profit that comes in as cash, and cash dividends nearly every year.",
      bn: "প্রায় প্রতি বছর মুনাফা করেছে, সেই মুনাফা নগদে এসেছে, এবং প্রায় প্রতি বছর নগদ ডিভিডেন্ড দিয়েছে।",
    },
    miss: { en: "a long record", bn: "দীর্ঘ রেকর্ড" },
    line: {
      en: "A profit in at least 8 of its last 10 years (every year when we have fewer). Its profit came in as real cash, not mostly on paper. A cash dividend in at least 4 of its last 5 years; a bank or finance company in every one of them.",
      bn: "গত 10 বছরের অন্তত 8 বছরে মুনাফা করেছে (এর চেয়ে কম বছরের হিসাব থাকলে প্রতি বছর)। মুনাফা নগদে এসেছে, শুধু হিসাবে থেকে যায়নি। গত 5 বছরের অন্তত 4 বছরে নগদ ডিভিডেন্ড দিয়েছে; ব্যাংক বা আর্থিক প্রতিষ্ঠানকে প্রতি বছর দিতে হবে।",
    },
  },
  {
    short: { en: "Nothing seriously wrong", bn: "গুরুতর সমস্যা নেই" },
    title: { en: "Is anything seriously wrong?", bn: "কোনো গুরুতর সমস্যা আছে কি?" },
    plain: {
      en: "A profit now, no serious warning, loans it can carry, category A, and enough trading.",
      bn: "এখন মুনাফায় আছে, কোনো গুরুতর সতর্কতা নেই, ঋণ নিয়ন্ত্রণযোগ্য, A ক্যাটাগরির শেয়ার এবং লেনদেন যথেষ্ট।",
    },
    miss: { en: "our safety checks", bn: "নিরাপত্তা মানদণ্ড" },
    line: {
      en: "A profit in its latest results. No auditor, regulator or meeting warning in a year, and no serious problem in our checks (a factory found closed, old accounts, results overdue). Loans under the profit it has saved. In DSE category A, and at least ৳30 lakh of it changes hands on a normal day (a share already on the list stays to ৳20 lakh).",
      bn: "সর্বশেষ আর্থিক ফলে মুনাফা রয়েছে। গত এক বছরে নিরীক্ষক, নিয়ন্ত্রক সংস্থা বা সভা নিয়ে কোনো সতর্কতা নেই, এবং আমাদের মূল্যায়নে কোনো গুরুতর সমস্যা ধরা পড়েনি (কারখানা বন্ধ পাওয়া, পুরোনো হিসাব, আর্থিক ফল প্রকাশে দেরি)। ঋণ রিজার্ভের চেয়ে কম। শেয়ারটি ডিএসইর A ক্যাটাগরিভুক্ত, এবং স্বাভাবিক দিনে অন্তত 30 লাখ টাকার লেনদেন হয় (তালিকায় থাকা শেয়ারের ক্ষেত্রে 20 লাখ পর্যন্ত চলে)।",
    },
  },
];

/** How we read today's price (2026-11-29): three readings, because any one
 *  of them, our fair price included, can be wrong. */
export const PRICE_CHECKS: { title: BiText; line: BiText }[] = [
  {
    title: { en: "Our fair range", bn: "আমাদের ন্যায্য দাম" },
    line: {
      en: "Under it reads cheap, over it dear. Counted only when we are fairly sure of the range.",
      bn: "দাম এর নিচে থাকলে সস্তা, ওপরে থাকলে দামি। ন্যায্য দাম নিয়ে আমরা মোটামুটি নিশ্চিত হলেই কেবল এটি গণনায় আসে।",
    },
  },
  {
    title: { en: "Against its own usual price", bn: "নিজের স্বাভাবিক দামের তুলনায়" },
    line: {
      en: "The years of profit you pay for today, against what it has usually cost. 15% under its usual reads cheap, 25% over reads dear.",
      bn: "আজকের পিই, শেয়ারটির স্বাভাবিক পিই-র তুলনায়। স্বাভাবিকের চেয়ে 15% কম হলে সস্তা, 25% বেশি হলে দামি।",
    },
  },
  {
    title: { en: "The cash it pays you", bn: "নগদ ডিভিডেন্ড থেকে আয়" },
    line: {
      en: "Its cash dividend a year after tax, as a share of today's price. 6% or more reads cheap, under 2% dear.",
      bn: "কর বাদে বছরের নগদ ডিভিডেন্ড, আজকের দামের শতাংশ হিসেবে। 6% বা তার বেশি হলে সস্তা, 2%-এর কম হলে দামি।",
    },
  },
];

/** The three labels, in the list's order, with the rule behind each. */
export const LABEL_RULES: { key: BuyLabelKey; word: BiText; rule: BiText }[] = [
  {
    key: "now",
    word: { en: "Buy now", bn: "এখন কেনা যায়" },
    rule: {
      en: "Two readings say cheap, or one says cheap and none says dear.",
      bn: "দুটি পরিমাপে সস্তা, অথবা একটিতে সস্তা এবং কোনোটিতেই দামি নয়।",
    },
  },
  {
    key: "parts",
    word: { en: "Buy in parts", bn: "ধাপে ধাপে কিনুন" },
    rule: {
      en: "About fair. Buying some now and the rest over a few months is safer than buying all at once.",
      bn: "দাম মোটামুটি ন্যায্য। একবারে পুরোটা না কিনে এখন কিছু এবং বাকিটা কয়েক মাস ধরে কেনা বেশি নিরাপদ।",
    },
  },
  {
    key: "wait",
    word: { en: "Wait", bn: "অপেক্ষা করুন" },
    rule: {
      en: "Two readings say dear, or the price is in the top tenth of its year. It stays on the list, with the price that ends the wait.",
      bn: "দুটি পরিমাপে দামি, অথবা দাম বছরের দামের সীমার ওপরের 10%-এর মধ্যে। শেয়ারটি তালিকায় থাকে, পাশে লেখা থাকে কোন দামে অপেক্ষা শেষ হবে।",
    },
  },
];

/** The label's tone on the page. */
export const LABEL_TONE: Record<BuyLabelKey, "positive" | "" | "watch"> = { now: "positive", parts: "", wait: "watch" };

/** "৳13" / "৳4.75": cash a share, two decimals under ৳10 (money() would print ৳4.8). */
export function cashWords(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "";
  if (v >= 10) return `৳${Number.isInteger(v) ? v : v.toFixed(2)}`;
  return `৳${v.toFixed(2)}`;
}

/** ৳ million → "৳22 lakh" / "৳1.2 crore" (and the Bengali "22 লাখ টাকা"). */
export function tradeWords(mn: number): { en: string; bn: string } {
  if (mn >= 10) return { en: `৳${(mn / 10).toFixed(1)} crore`, bn: `${(mn / 10).toFixed(1)} কোটি টাকা` };
  const lakh = Math.max(1, Math.round(mn * 10));
  return { en: `৳${lakh} lakh`, bn: `${lakh} লাখ টাকা` };
}

/** The page shows this many of one business first, the rest on a tap
 *  (backend `buy_list.SHOW_PER_BUSINESS`). */
export const SHOW_PER_BUSINESS = 3;

export interface BuyBusiness {
  /** DSE's sector name ("" when the share has none). */
  key: string;
  name: BiText;
  items: BuyListItem[];
}

/**
 * The shares of one label grouped by business (2026-12-06), in the list's
 * own order: a business sits where its best share sits, and inside it the
 * shares keep the backend's order (most price checks that say cheap, then
 * the steadiest company). Pure.
 */
export function byBusiness(items: BuyListItem[], bnOf: (sector: string) => string): BuyBusiness[] {
  const out: BuyBusiness[] = [];
  const at = new Map<string, BuyBusiness>();
  for (const it of items) {
    const key = it.sector || "";
    let g = at.get(key);
    if (!g) {
      g = {
        key,
        name: key ? { en: key, bn: it.sector_bn || bnOf(key) } : { en: "Other", bn: "অন্যান্য" },
        items: [],
      };
      at.set(key, g);
      out.push(g);
    }
    g.items.push(it);
  }
  return out;
}

/** How a share's three price checks voted: cheap, high and how many could
 *  read it. */
export function voteCounts(item: Pick<BuyListItem, "rulers">): { cheap: number; dear: number; read: number } {
  const votes = (item.rulers ?? []).map((r) => r.vote).filter(Boolean);
  return {
    cheap: votes.filter((v) => v === "cheap").length,
    dear: votes.filter((v) => v === "dear").length,
    read: votes.length,
  };
}

/** "6 of its last 6 years" style record sentence for an opened share. */
export function recordLine(item: Pick<BuyListItem, "record" | "financial">): BiText | null {
  const r = item.record;
  if (!r) return null;
  const [pos, tot] = r.profit_years;
  const [paid, rec] = r.cash_years;
  if (!tot) return null;
  const pEn = pos === tot ? `a profit in each of its last ${tot} years` : `a profit in ${pos} of its last ${tot} years`;
  const pBn = pos === tot ? `গত ${tot} বছরের প্রতি বছর মুনাফা` : `গত ${tot} বছরের ${pos} বছর মুনাফা`;
  const cEn = rec ? (paid === rec ? `a cash dividend in each of the last ${rec}` : `a cash dividend in ${paid} of the last ${rec}`) : "";
  const cBn = rec ? (paid === rec ? `গত ${rec} বছরের প্রতি বছর নগদ ডিভিডেন্ড` : `গত ${rec} বছরের ${paid} বছর নগদ ডিভিডেন্ড`) : "";
  return {
    en: `Its record: ${pEn}${cEn ? `, and ${cEn}` : ""}.`,
    bn: `রেকর্ড: ${pBn}${cBn ? `, এবং ${cBn}` : ""}।`,
  };
}
