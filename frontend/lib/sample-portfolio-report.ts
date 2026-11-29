import type { GlanceRow, ScoreItem, ScoresResponse, UpcomingResult } from "@/lib/api";
import { flattenTiers } from "@/lib/api";
import { isoLocal, todayDhaka } from "@/lib/dividend-dates";
import { planFromEngine, type AnalysisLang, type ComputedRow, type PortfolioAnalysis } from "@/lib/portfolio-analysis";
import { buildNextMove } from "@/lib/portfolio-next";
import { buildProInsights } from "@/lib/portfolio-pro";
import { buildPortfolioReport, type PortfolioReport, type ReportInput } from "@/lib/portfolio-report";
import { buildPortfolioGuide, type PortfolioGuide } from "@/lib/portfolio-guide";
import { analyzeSample } from "@/lib/sample-portfolio-analysis";
import type { SamplePortfolio } from "@/lib/sample-portfolios";

/** Rows the sample leaves out: a sample has no watcher history, so "What
 *  changed this week?" would only ever say "quiet". (The Sell row left the
 *  areas for "Each of your shares" on 2026-11-11.) */
const SKIP_ROWS = new Set(["changed"]);

export interface SampleReport {
  report: PortfolioReport;
  /** The portfolio guide (2026-11-30), open on the sample. */
  guide: PortfolioGuide;
  rows: ComputedRow[];
  analysis: PortfolioAnalysis;
}

/**
 * The full portfolio check on a sample portfolio (2026-11-02, user: "update
 * sample portfolio. its very old version. design the sample portfolio so it
 * shows most of our analysis"). The same `buildPortfolioReport` the
 * portfolio page runs, on the sample's holdings at today's prices, with the
 * glance rows and the results calendar, and the portfolio guide on top
 * (2026-11-30: no buy ideas — the guide names no share to buy).
 *
 * Built once per language and merged (`mergeLang`), because a few lines come
 * out of the analysis in one language only; the page server-renders both.
 */
export function buildSampleReport(
  portfolio: SamplePortfolio,
  scores: ScoresResponse,
  glance: GlanceRow[],
  results: UpcomingResult[],
): SampleReport {
  const priceMap = new Map<string, ScoreItem>(flattenTiers(scores).map((s) => [s.trading_code.toUpperCase(), s]));
  const glanceMap = new Map(glance.map((g) => [g.code.toUpperCase(), g]));
  const today = isoLocal(todayDhaka());
  const run = (lang: AnalysisLang) => {
    const lines = new Map([...glanceMap].filter(([, g]) => g.price_lines !== undefined).map(([code, g]) => [code, g.price_lines ?? null] as const));
    const { rows, analysis } = analyzeSample(portfolio, priceMap, lang, { lines });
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
      glance: glanceMap,
      results,
      watch: [],
      flips: [],
      today,
    };
    const report = buildPortfolioReport(input);
    return { rows, analysis, report, guide: buildPortfolioGuide(input, report) };
  };
  const en = run("en");
  const bn = run("bn");
  const report = mergeLang(en.report, bn.report);
  const guide = mergeLang(en.guide, bn.guide);
  // A sample has no watcher history: its "What changed this week?" row only says "quiet".
  guide.questions = guide.questions.map((q) => ({ ...q, rows: q.rows.filter((r) => !SKIP_ROWS.has(r.key)) }));
  report.areas = report.areas.map((c) => ({ ...c, rows: c.rows.filter((r) => !SKIP_ROWS.has(r.key)) }));
  const answers = report.areas.reduce((a, c) => a + c.rows.length, 0);
  report.answered += answers - report.outline.answers;
  report.outline = { ...report.outline, answers };
  return { report, guide, rows: en.rows, analysis: en.analysis };
}

type Bi = { en: string; bn: string };
const isBi = (x: unknown): x is Bi =>
  !!x &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  Object.keys(x).length === 2 &&
  typeof (x as Bi).en === "string" &&
  typeof (x as Bi).bn === "string";

/** Two runs of the same report, one per language: every `{en, bn}` pair
 *  takes its English from the first and its Bengali from the second. Where
 *  the two shapes differ the English run wins. */
export function mergeLang<T>(a: T, b: T): T {
  if (isBi(a)) return (isBi(b) ? { en: a.en, bn: b.bn } : a) as T;
  if (Array.isArray(a)) {
    return (Array.isArray(b) && b.length === a.length ? a.map((x, i) => mergeLang(x, b[i])) : a) as T;
  }
  if (a && typeof a === "object") {
    if (!b || typeof b !== "object") return a;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(a as Record<string, unknown>)) out[k] = mergeLang(v, (b as Record<string, unknown>)[k]);
    return out as T;
  }
  return a;
}
