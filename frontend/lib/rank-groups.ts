import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import type { RankLift, ScoreItem } from "@/lib/api";

/** The ranking's two strong groups (2026-12-06): open on arrival, counted on
 *  the Buy List card. Plain data, so the server page and the client list can
 *  both import it (a value exported from a "use client" file reaches a server
 *  component only as a client reference). */
export const STRONG_GROUPS: TierKey[] = ["excellent", "good"];

type Bi = { en: string; bn: string };
export type CheckWord = "strong" | "fair" | "weak";
export type CheckKey = "p1_biz" | "p2_health" | "p3_moat" | "p5_div";

/** The four business checks the grade is made of, in the grade's order. */
export const CHECKS: { key: CheckKey; label: Bi }[] = [
  { key: "p1_biz", label: { en: "Profit", bn: "মুনাফা" } },
  { key: "p2_health", label: { en: "Finances", bn: "আর্থিক অবস্থা" } },
  { key: "p3_moat", label: { en: "Business", bn: "ব্যবসা" } },
  { key: "p5_div", label: { en: "Dividend", bn: "ডিভিডেন্ড" } },
];

export const CHECK_WORD: Record<CheckWord, Bi> = {
  strong: { en: "strong", bn: "শক্তিশালী" },
  fair: { en: "fair", bn: "মাঝারি" },
  weak: { en: "weak", bn: "দুর্বল" },
};

/** Each check's word: the backend's own (`checks`, which leaves out a check
 *  with no figures), else worked out from the check's score on the grade's
 *  lines (strong at 7+, weak under 4) for an older backend. */
export function checkWords(i: Pick<ScoreItem, "checks" | "p1_biz" | "p2_health" | "p3_moat" | "p5_div">): Partial<Record<CheckKey, CheckWord>> {
  if (i.checks) return i.checks;
  const out: Partial<Record<CheckKey, CheckWord>> = {};
  for (const { key } of CHECKS) {
    const v = i[key];
    if (v == null || !Number.isFinite(v)) continue;
    out[key] = v >= 7 ? "strong" : v < 4 ? "weak" : "fair";
  }
  return out;
}

/** One plain fact about a strong company's business, never its price:
 *  profit up 15%+ in its latest results › cash every year of the last 5 ›
 *  almost no loans › profit up 3%+. Null when nothing stands out. */
export function standoutFact(
  i: Pick<ScoreItem, "interim_eps_yoy_pct" | "eps_yoy_pct" | "cash_years5" | "few_loans">,
): Bi | null {
  const g = i.interim_eps_yoy_pct ?? i.eps_yoy_pct ?? null;
  const profit = (min: number): Bi | null => {
    if (g == null || !Number.isFinite(g) || g < min) return null;
    if (g >= 100) return { en: "Profit more than doubled in its latest results", bn: "সর্বশেষ আর্থিক ফলে মুনাফা দ্বিগুণের বেশি হয়েছে" };
    const n = Math.round(g);
    return { en: `Profit up ${n}% in its latest results`, bn: `সর্বশেষ আর্থিক ফলে মুনাফা ${n}% বেড়েছে` };
  };
  return (
    profit(15) ??
    (i.cash_years5 === 5
      ? { en: "Paid a cash dividend in each of the last 5 years", bn: "গত 5 বছরের প্রতি বছর নগদ ডিভিডেন্ড দিয়েছে" }
      : null) ??
    (i.few_loans ? { en: "Almost no loans", bn: "প্রায় কোনো ঋণ নেই" } : null) ??
    profit(3)
  );
}

// ── The Premium ranking page (2026-12-07) ─────────────────────────────────

const LENDERS = new Set(["Bank", "Financial Institutions"]);

/** Each serious problem in words. Mirrors backend grade_rules.PROBLEM_WORDS
 *  (test_agreement pins the English). */
export const PROBLEM_WORDS: Record<string, Bi> = {
  going_concern: { en: "its auditor doubts the business can keep running", bn: "ব্যবসা চালু থাকা নিয়ে নিরীক্ষক সন্দেহ প্রকাশ করেছেন" },
  audit_serious: { en: "its auditor did not fully approve its accounts, for a serious reason", bn: "গুরুতর কারণে নিরীক্ষক হিসাব পুরোপুরি অনুমোদন করেননি" },
  factory: { en: "DSE found its factory closed", bn: "ডিএসই কারখানা বন্ধ পেয়েছে" },
  loans: { en: "its loans are bigger than the whole company's market value", bn: "ঋণ কোম্পানির পুরো বাজার মূলধনের চেয়েও বেশি" },
  loss: { en: "it made a loss in its latest results", bn: "সর্বশেষ আর্থিক ফলে লোকসান হয়েছে" },
  old_accounts: { en: "its latest accounts are 2 or more years old", bn: "সর্বশেষ আর্থিক হিসাব 2 বছর বা তার বেশি পুরোনো" },
  z_category: { en: "DSE has put it in the Z category", bn: "ডিএসই Z ক্যাটাগরিতে রেখেছে" },
  thin_data: { en: "we have too few of its figures to call it strong", bn: "শক্তিশালী বলার মতো যথেষ্ট তথ্য পাওয়া যায়নি" },
};

type LineInput = Pick<
  ScoreItem,
  "interim_eps_yoy_pct" | "eps_yoy_pct" | "eps" | "cash_years5" | "few_loans" | "sector"
>;

const BY_WORD: Record<CheckKey, Record<CheckWord, Bi>> = {
  p1_biz: {
    strong: { en: "Makes a good profit, year after year", bn: "বছরের পর বছর ভালো মুনাফা করে" },
    fair: { en: "Makes a modest profit", bn: "মোটামুটি মুনাফা করে" },
    weak: { en: "Makes little or no profit", bn: "মুনাফা কম বা নেই" },
  },
  p2_health: {
    strong: { en: "Its money position is sound", bn: "আর্থিক অবস্থা মজবুত" },
    fair: { en: "Its money position is fine, not strong", bn: "আর্থিক অবস্থা মোটামুটি, মজবুত নয়" },
    weak: { en: "Its money position is weak", bn: "আর্থিক অবস্থা দুর্বল" },
  },
  p3_moat: {
    strong: { en: "Strong next to others in its business", bn: "একই ব্যবসার অন্যদের তুলনায় শক্তিশালী" },
    fair: { en: "About average next to others in its business", bn: "একই ব্যবসার অন্যদের তুলনায় মাঝামাঝি" },
    weak: { en: "Weak next to others in its business", bn: "একই ব্যবসার অন্যদের তুলনায় দুর্বল" },
  },
  p5_div: {
    strong: { en: "A steady dividend record", bn: "ডিভিডেন্ডের রেকর্ড স্থির" },
    fair: { en: "An uneven dividend record", bn: "ডিভিডেন্ডের রেকর্ড অনিয়মিত" },
    weak: { en: "A weak dividend record", bn: "ডিভিডেন্ডের রেকর্ড দুর্বল" },
  },
};

const LENDER_CUSHION: Record<CheckWord, Bi> = {
  strong: { en: "Keeps a good cushion of its own money", bn: "নিজস্ব মূলধনের ভালো সুরক্ষা আছে" },
  fair: { en: "Keeps an ordinary cushion of its own money", bn: "নিজস্ব মূলধনের সুরক্ষা সাধারণ মানের" },
  weak: { en: "Keeps a thin cushion of its own money", bn: "নিজস্ব মূলধনের সুরক্ষা কম" },
};

/** One plain line on a check, from the company's own figures where we have
 *  them (profit change, loans, years it paid cash), else the check's word. */
export function checkLine(key: CheckKey, word: CheckWord | undefined, i: LineInput): Bi {
  if (!word) return { en: "We have no figures for this", bn: "এ বিষয়ে কোনো তথ্য নেই" };
  if (key === "p1_biz") {
    if (i.eps != null && Number.isFinite(i.eps) && i.eps <= 0)
      return { en: "Made a loss in its latest results", bn: "সর্বশেষ আর্থিক ফলে লোকসান হয়েছে" };
    const g = i.interim_eps_yoy_pct ?? i.eps_yoy_pct ?? null;
    if (g != null && Number.isFinite(g)) {
      if (g >= 100) return { en: "Profit more than doubled in its latest results", bn: "সর্বশেষ আর্থিক ফলে মুনাফা দ্বিগুণের বেশি হয়েছে" };
      const n = Math.round(Math.abs(g));
      if (g >= 3) return { en: `Profit up ${n}% in its latest results`, bn: `সর্বশেষ আর্থিক ফলে মুনাফা ${n}% বেড়েছে` };
      if (g <= -3) return { en: `Profit down ${n}% in its latest results`, bn: `সর্বশেষ আর্থিক ফলে মুনাফা ${n}% কমেছে` };
      return { en: "Profit about the same as a year before", bn: "মুনাফা আগের বছরের প্রায় সমান" };
    }
  }
  if (key === "p2_health") {
    if (i.sector && LENDERS.has(i.sector)) return LENDER_CUSHION[word];
    if (i.few_loans) return { en: "Almost no loans", bn: "প্রায় কোনো ঋণ নেই" };
  }
  if (key === "p5_div" && i.cash_years5 != null) {
    const y = i.cash_years5;
    if (y >= 5) return { en: "Paid a cash dividend in each of the last 5 years", bn: "গত 5 বছরের প্রতি বছর নগদ ডিভিডেন্ড দিয়েছে" };
    if (y > 0) return { en: `Paid a cash dividend in ${y} of the last 5 years`, bn: `গত 5 বছরের ${y} বছর নগদ ডিভিডেন্ড দিয়েছে` };
    return { en: "Paid a cash dividend in 2 or fewer of the last 5 years", bn: "গত 5 বছরে 2 বছর বা তার কম নগদ ডিভিডেন্ড দিয়েছে" };
  }
  return BY_WORD[key][word];
}

const WORD_BN: Record<string, string> = { strong: "শক্তিশালী", fair: "মাঝারি", weak: "দুর্বল" };

function joinWords(parts: string[], bn: boolean): string {
  if (parts.length <= 1) return parts.join("");
  return parts.slice(0, -1).join(", ") + (bn ? " আর " : " and ") + parts[parts.length - 1];
}

/** What would move a company up one group, in one sentence (null at the top
 *  or when no single change does it). From the backend's `lift`. */
export function liftLine(lift: RankLift | null | undefined): { title: Bi; line: Bi } | null {
  if (!lift) return null;
  if (!(lift.to in TIER_LABELS)) return null;
  const t = lift.to as TierKey;
  const g: Bi = { en: TIER_LABELS[t], bn: TIER_LABELS_BN[t] };
  if ("held" in lift) {
    const ps = lift.held.map((k) => PROBLEM_WORDS[k]).filter(Boolean).slice(0, 3);
    if (!ps.length) return null;
    return {
      title: { en: `Held back from “${g.en}”`, bn: `“${g.bn}” থেকে আটকে আছে` },
      line: {
        en: `Its four checks point to “${g.en}”, but ${joinWords(ps.map((p) => p.en), false)}.`,
        bn: `চারটি মানদণ্ড অনুযায়ী “${g.bn}”-এ থাকার কথা, কিন্তু ${joinWords(ps.map((p) => p.bn), true)}।`,
      },
    };
  }
  if ("settling" in lift) {
    return {
      title: { en: `On its way to “${g.en}”`, bn: `“${g.bn}”-এর পথে` },
      line: {
        en: "Its checks already point there. It moves up once they hold a little longer.",
        bn: "মানদণ্ডগুলো এরই মধ্যে সেদিকে ইঙ্গিত দিচ্ছে। আরও কিছুদিন ধরে থাকলে উঠে যাবে।",
      },
    };
  }
  const label = CHECKS.find((c) => c.key === lift.check)?.label;
  if (!label) return null;
  return {
    title: { en: `One step from “${g.en}”`, bn: `“${g.bn}” থেকে এক ধাপ দূরে` },
    line: {
      en: `A ${lift.to_word} ${label.en} check would take it there. Today it is ${lift.from_word}.`,
      bn: `${label.bn} মানদণ্ড ${WORD_BN[lift.to_word] ?? lift.to_word} হলে সেখানে উঠবে। আজ এটি ${WORD_BN[lift.from_word] ?? lift.from_word}।`,
    },
  };
}
