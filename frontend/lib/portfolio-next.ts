/**
 * "Your next move" and "What would raise your grade" (2026-10-26) — two reads
 * on top of `analyzePortfolio` + the engine's buy ideas (`planFromEngine`), so
 * they can never disagree with the grade, the lists or the buy ideas on the
 * same page.
 *
 * - `buildNextMove` ranks every open issue by the taka at stake and returns
 *   the one to act on first (plus up to two more). It names only what is
 *   already free on the page: stocks marked Sell (their cards show it) and the
 *   biggest stock (the allocation chart shows it). Weak holdings are a count.
 * - `gradeLifts` re-runs the same grade on a copy of the portfolio after one
 *   change (buy the first idea · sell what is marked Sell · trim the biggest
 *   stock · swap a weak holding) and keeps the changes that raise it.
 *
 * Bilingual like the analysis: numbers stay Western in Bengali prose.
 */
import { takaGroup } from "@/lib/formatters";
import { MIN_SHARES, ONE_SHARE_FAIR_PCT, SECTOR_FAIR_PCT } from "@/lib/portfolio-limits";
import {
  type AnalysisLang,
  type Grade,
  type HoldingInsight,
  type PortfolioAnalysis,
  type RebalancePlan,
} from "@/lib/portfolio-analysis";

/** A stock larger than this share of the money is "carrying too much" (the
 *  shared line, lib/portfolio-limits — the backend's Trim line). */
export const MAX_STOCK_PCT = ONE_SHARE_FAIR_PCT;
/** A sector above this share is too heavy; the fix brings it back to it. */
const MAX_SECTOR_PCT = SECTOR_FAIR_PCT;
const SECTOR_TARGET_PCT = SECTOR_FAIR_PCT;

export type NextMoveKind = "sell" | "weak" | "stock" | "sector" | "few" | "dividend" | "none";

export interface NextMove {
  kind: NextMoveKind;
  title: string;
  line: string;
  /** Taka at stake (what the move is about), or null for "nothing urgent". */
  amount: number | null;
  /** Where the reader goes to act on it. */
  href: string | null;
  cta: string | null;
}

const valueOf = (h: HoldingInsight) => h.qty * (h.ltp ?? h.buyPrice);

function names(codes: string[], bn: boolean): string {
  if (codes.length <= 2) return codes.join(bn ? " আর " : " and ");
  return bn ? `${codes.slice(0, 2).join(", ")} আর আরও ${codes.length - 2}টি` : `${codes.slice(0, 2).join(", ")} and ${codes.length - 2} more`;
}

/** The first thing to do with this portfolio, then up to two more. */
export function buildNextMove(
  analysis: PortfolioAnalysis,
  plan: RebalancePlan | null,
  lang: AnalysisLang,
): { first: NextMove; more: NextMove[] } {
  const bn = lang === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const hs = analysis.holdings;
  const total = hs.reduce((acc, h) => acc + valueOf(h), 0);
  const moves: (NextMove & { weight: number })[] = [];

  const sells = hs.filter((h) => h.signal.signal === "sell");
  if (sells.length > 0) {
    const amt = sells.reduce((acc, h) => acc + valueOf(h), 0);
    const codes = sells.map((h) => h.code);
    moves.push({
      kind: "sell",
      title:
        sells.length === 1
          ? L(`Decide on ${codes[0]}, which is marked Sell`, `${codes[0]}-এ বিক্রির সংকেত আছে, এটি নিয়ে সিদ্ধান্ত নিন`)
          : L(`Decide on your ${sells.length} stocks marked Sell`, `বিক্রির সংকেতে থাকা আপনার ${sells.length}টি শেয়ার নিয়ে সিদ্ধান্ত নিন`),
      line: L(
        `${takaGroup(amt)} sits in ${names(codes, false)}. ${sells.length === 1 ? "Its page says" : "Their pages say"} why; selling is your call.`,
        `${names(codes, true)}-এ আছে ${takaGroup(amt)}। কেন, তা শেয়ারের পেজে লেখা আছে; বিক্রি করবেন কি না, সিদ্ধান্ত আপনার।`,
      ),
      amount: amt,
      href: sells.length === 1 ? `/stock/${codes[0]}` : "#pf-holds",
      cta: sells.length === 1 ? L(`Open ${codes[0]}`, `${codes[0]} দেখুন`) : L("See your stocks", "আপনার শেয়ার দেখুন"),
      weight: amt * 1.5,
    });
  }

  const weak = hs.filter((h) => (h.tierKey === "weak" || h.flags.zCategory) && h.signal.signal !== "sell");
  if (weak.length > 0) {
    const amt = weak.reduce((acc, h) => acc + valueOf(h), 0);
    moves.push({
      kind: "weak",
      title: L("Look again at your weaker companies", "দুর্বল কোম্পানিগুলো আবার দেখুন"),
      line: L(
        `${takaGroup(amt)} is in ${weak.length} stock${weak.length === 1 ? "" : "s"} rated weak or in DSE's Z category.`,
        `দুর্বল রেটিং বা Z ক্যাটাগরির ${weak.length}টি শেয়ারে রয়েছে ${takaGroup(amt)}।`,
      ),
      amount: amt,
      href: "#ch-companies",
      cta: L("See what we found", "কী পেয়েছি দেখুন"),
      weight: amt * 1.2,
    });
  }

  const biggest = [...hs].sort((a, b) => b.weightPct - a.weightPct)[0];
  if (biggest && hs.length > 1 && biggest.weightPct > MAX_STOCK_PCT) {
    const excess = valueOf(biggest) - (total * MAX_STOCK_PCT) / 100;
    // "Sell some" only when the share's own advice is Trim (its price is high
    // or near its top): a big share at a fair price grows smaller through the
    // next buys instead (signal_service.holding_signal).
    const trim = biggest.signal.signal === "trim";
    moves.push({
      kind: "stock",
      title: L(`${biggest.code} carries too much of your money`, `${biggest.code}-এ বিনিয়োগ বেশি কেন্দ্রীভূত`),
      line: trim
        ? L(
            `It is ${biggest.weightPct.toFixed(0)}% of your money and its price is high now. Selling about ${takaGroup(excess)} would bring it to ${MAX_STOCK_PCT}%.`,
            `আপনার টাকার ${biggest.weightPct.toFixed(0)}% এতে রয়েছে, আর দামও এখন বেশি। প্রায় ${takaGroup(excess)} বিক্রি করলে ভাগ নামবে ${MAX_STOCK_PCT}%-এ।`,
          )
        : L(
            `It is ${biggest.weightPct.toFixed(0)}% of your money. Putting your next ${takaGroup(excess)} or so into other shares would bring it to about ${MAX_STOCK_PCT}%.`,
            `আপনার টাকার ${biggest.weightPct.toFixed(0)}% এতে রয়েছে। পরের প্রায় ${takaGroup(excess)} অন্য শেয়ারে রাখলে ভাগ নামবে প্রায় ${MAX_STOCK_PCT}%-এ।`,
          ),
      amount: excess,
      href: "#pf-whatif",
      cta: L("Try it in the what-if check", "‘যদি এমন করি’ টুলে দেখুন"),
      weight: excess,
    });
  }

  const top = analysis.sectorSpread[0];
  if (top && analysis.sectorSpread.length > 1 && top.weightPct > MAX_SECTOR_PCT && !(biggest && biggest.sector === top.name && biggest.weightPct >= top.weightPct - 1)) {
    const excess = (total * (top.weightPct - SECTOR_TARGET_PCT)) / 100;
    moves.push({
      kind: "sector",
      title: L(`Too much is in ${top.name}`, `${top.name} সেক্টরে বেশি টাকা`),
      line: L(
        `${top.weightPct.toFixed(0)}% of your money is in one sector, about ${takaGroup(excess)} more than ${SECTOR_TARGET_PCT}%. Your next buys are best made in other sectors.`,
        `আপনার টাকার ${top.weightPct.toFixed(0)}% একটি সেক্টরে রয়েছে, যা ${SECTOR_TARGET_PCT}%-এর চেয়ে প্রায় ${takaGroup(excess)} বেশি। পরের কেনাগুলো অন্য সেক্টরে করাই ভালো।`,
      ),
      amount: excess,
      href: "#pf-plan-buy",
      cta: L("See ideas outside it", "এর বাইরের আইডিয়া দেখুন"),
      weight: excess,
    });
  }

  const firstPick = plan?.picks.find((p) => p.kind === "new_sector" || p.kind === "spread");
  if (hs.length > 0 && hs.length < MIN_SHARES) {
    const amt = firstPick?.suggest?.amount ?? total / hs.length;
    moves.push({
      kind: "few",
      title: L("Add a stock from a sector you don't own", "যে সেক্টর নেই সেখান থেকে একটি শেয়ার যোগ করুন"),
      line: L(
        `With ${hs.length} stock${hs.length === 1 ? "" : "s"}, one bad company moves everything. About ${takaGroup(amt)} in one more spreads the risk.`,
        `মাত্র ${hs.length}টি শেয়ার থাকলে একটি খারাপ কোম্পানিই পুরো পোর্টফোলিওকে নাড়িয়ে দিতে পারে। আরেকটিতে প্রায় ${takaGroup(amt)} রাখলে ঝুঁকি ছড়িয়ে যায়।`,
      ),
      amount: amt,
      href: "#pf-plan-buy",
      cta: L("See ideas", "আইডিয়া দেখুন"),
      weight: amt * 0.8,
    });
  }

  if (hs.length >= 3 && !hs.some((h) => (h.pillars.p5_div ?? 0) >= 7)) {
    const amt = total / 9;
    moves.push({
      kind: "dividend",
      title: L("Add a steady dividend payer", "নিয়মিত ডিভিডেন্ড দেয় এমন শেয়ার যোগ করুন"),
      line: L(
        "None of your stocks pays a steady dividend. One that does brings cash in every year, whatever the price does.",
        "আপনার কোনো শেয়ার নিয়মিত ডিভিডেন্ড দেয় না। এমন একটি শেয়ার থাকলে দাম যা-ই হোক, প্রতি বছর নগদ আয় আসে।",
      ),
      amount: amt,
      href: "#pf-plan-buy",
      cta: L("See ideas", "আইডিয়া দেখুন"),
      weight: amt * 0.5,
    });
  }

  moves.sort((a, b) => b.weight - a.weight);
  const strip = ({ weight: _w, ...m }: NextMove & { weight: number }): NextMove => m;
  if (moves.length === 0) {
    return {
      first: {
        kind: "none",
        title: L("Nothing urgent to do", "এখন জরুরি কিছু নেই"),
        line: L(
          "Your portfolio has no open warnings. Look again when the next quarterly results come out. That is the natural time to review.",
          "পোর্টফোলিওতে এখন কোনো সতর্কতা নেই। পরের প্রান্তিকের আর্থিক ফল প্রকাশের পর আবার দেখুন; যাচাইয়ের স্বাভাবিক সময় সেটিই।",
        ),
        amount: null,
        href: null,
        cta: null,
      },
      more: [],
    };
  }
  return { first: strip(moves[0]), more: moves.slice(1, 3).map(strip) };
}

// ── What would raise your grade ────────────────────────────────────────────
// `gradeLifts` and `gradePath` (three changes to an A) were removed
// 2026-11-30 with the portfolio guide, which never sets a trade for the
// reader; the types stay for the report's old fields.

export interface GradeLift {
  label: string;
  fromGrade: Grade;
  toGrade: Grade;
  fromOverall: number;
  toOverall: number;
  changes: { key: "spread" | "quality" | "price"; label: string; from: number; to: number }[];
}

export type PathStepKind = "sell" | "trim" | "swap" | "add";

export interface PathTrade {
  side: "sell" | "buy";
  code: string;
  qty: number;
  /** Shares held before the step (sells), else null. */
  held: number | null;
  price: number;
  amount: number;
  /** What was paid a share (sells), for the profit or loss the sale makes real. */
  avgCost: number | null;
}

export interface PathStep {
  kind: PathStepKind;
  /** The share sold or trimmed (sell / trim / swap), or bought (add). */
  code: string;
  /** The share bought (swap / add). */
  pick: string | null;
  pickKind: RebalancePlan["picks"][number]["kind"] | null;
  trades: PathTrade[];
  from: Grade;
  to: Grade;
  /** The sold / trimmed share's business: its part of the money before and after. */
  sector: { name: string; before: number; after: number } | null;
  /** The sold / trimmed share's part of the money before the step, %. */
  weight: number;
  /** The biggest single share after the step, %. */
  topAfter: number;
  /** The share bought is in a business the portfolio didn't hold. */
  newSector: boolean;
}

export interface GradePath {
  from: Grade;
  to: Grade;
  steps: PathStep[];
}
