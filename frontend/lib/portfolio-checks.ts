import type { GlanceRow, ScoreItem } from "@/lib/api";
import { isoLocal, todayDhaka } from "@/lib/dividend-dates";
import { analyzePortfolio, planFromEngine, type AnalysisLang, type ComputedRow } from "@/lib/portfolio-analysis";
import { buildNextMove } from "@/lib/portfolio-next";
import { buildProInsights } from "@/lib/portfolio-pro";
import { buildPortfolioReport, type ReportInput } from "@/lib/portfolio-report";
import { buildPortfolioGuide } from "@/lib/portfolio-guide";
import type { Bi, Tone } from "@/lib/stock-report";

/**
 * The portfolio check's summary on any set of shares (2026-12-06: the A–F
 * letter left the page for "3 of 5 checks look fine" and the taka the
 * problems touch). The same report + guide the portfolio page runs, so the
 * builder's before / after and the what-if tool never disagree with it.
 * Shares with no glance row (a new buy) count as having no warnings.
 */
export interface CheckSummary {
  fine: number;
  total: number;
  lookMoney: number;
  value: number;
  word: Bi;
  tone: Tone;
}

export function checkSummary(
  rows: ComputedRow[],
  priceMap: Map<string, ScoreItem>,
  glance: Map<string, GlanceRow>,
  lang: AnalysisLang = "en",
): CheckSummary | null {
  if (!rows.length) return null;
  const lines = new Map(
    [...glance].filter(([, g]) => g.price_lines !== undefined).map(([code, g]) => [code, g.price_lines ?? null] as const),
  );
  const analysis = analyzePortfolio(rows, priceMap, lang, { lines });
  const input: ReportInput = {
    analysis,
    next: {
      en: buildNextMove(analysis, planFromEngine(null, "en"), "en"),
      bn: buildNextMove(analysis, planFromEngine(null, "bn"), "bn"),
    },
    plan: planFromEngine(null, lang),
    lifts: [],
    path: null,
    pro: buildProInsights(analysis, priceMap, lang),
    priceMap,
    glance,
    results: [],
    watch: [],
    flips: [],
    today: isoLocal(todayDhaka()),
  };
  const report = buildPortfolioReport(input);
  const g = buildPortfolioGuide(input, report);
  return { fine: g.fine, total: g.questions.length || 5, lookMoney: g.lookMoney, value: g.value, word: g.word, tone: g.tone };
}
