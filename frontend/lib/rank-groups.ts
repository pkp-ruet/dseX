import type { TierKey } from "@/lib/constants";
import type { ScoreItem } from "@/lib/api";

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
