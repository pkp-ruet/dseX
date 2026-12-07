import type { ComparePayload } from "@/lib/compare";
import type { TierKey } from "@/lib/constants";
import type {
  AuditorTracker,
  DividendReliability,
  EarningsQuality,
  OwnersReport,
  ResearchSummary,
  ResultsSeason,
  RiskRegister,
} from "@/lib/research-reports";
import type { StockReport } from "@/lib/stock-report";
import type { BuyList, BuyListHome } from "@/lib/buy-list";
import type { BuilderAnswers, BuildResult, KeptPlan, KeptPlans } from "@/lib/portfolio-builder";
import type { SurveyState, Answers as SurveyAnswers, AnswerValue as SurveyAnswerValue } from "@/lib/survey";

/**
 * Backend base URL (no trailing slash).
 * On Vercel, set **`API_URL`** for server-side fetching (recommended for prod).
 * **`NEXT_PUBLIC_API_URL`** is used in the browser and as a server fallback.
 *
 * If neither env var is set, this auto-detects localhost (browser hostname or
 * `NODE_ENV=development` on the server) and points to `http://localhost:8000`.
 * Falls back to the production Render backend otherwise.
 */
export function getApiUrl(): string {
  const raw =
    typeof window === "undefined"
      ? process.env.API_URL || process.env.NEXT_PUBLIC_API_URL
      : process.env.NEXT_PUBLIC_API_URL;
  const explicit = raw?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  // No env var set — pick a sensible default.
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8000";
    }
  } else if (process.env.NODE_ENV === "development") {
    return "http://localhost:8000";
  }
  return "https://dsex.onrender.com";
}

/** Canonical backend Buy/Sell signal (backend/services/signal_service.py).
 *  The single source of truth for action advice — the frontend only renders it.
 *  There is no "Hold": anything neutral arrives as `none` (no chip). */
export interface StockSignalInfo {
  signal: "buy" | "sell" | "none";
  /** Conviction, only meaningful when signal === "buy": "strong" | "normal". */
  strength?: "strong" | "normal" | null;
  reason_key: string;
  reason_en: string;
  reason_bn: string;
  tier: string | null;           // excellent|good|average|weak|unknown
  momentum_grade: string | null; // hot|warm|flat|cold|weak_liquidity|unknown
}

/** Personalized per-holding overlay on GET /api/user/portfolio (else `none`). */
export interface HoldingSignalInfo {
  signal: "buy_more" | "sell" | "trim" | "review" | "none";
  reason_key: string;
  reason_en: string;
  reason_bn: string;
}

export interface ScoreItem {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  market_category: string | null;
  score: number | null;
  ltp: number | null;
  change_pct: number | null;
  eps_yoy_pct: number | null;
  /** Profit so far this year against the same months last year, when a
   *  quarter newer than the audited year is out (read before eps_yoy_pct). */
  interim_eps_yoy_pct?: number | null;
  eps: number | null;
  div_yield_pct: number | null;
  p1_biz?: number | null;
  p2_health?: number | null;
  p3_moat?: number | null;
  p4_val?: number | null;
  p5_div?: number | null;
  last_reported_year?: number | null;
  data_age_years?: number | null;
  stale_data?: boolean | null;
  /** The ranking's row (2026-12-06): each business check's word (a check with no figures is absent). */
  checks?: Partial<Record<"p1_biz" | "p2_health" | "p3_moat" | "p5_div", "strong" | "fair" | "weak">> | null;
  /** Cash paid in how many of the last 5 years (0 = two or fewer). */
  cash_years5?: number | null;
  /** Loans under 5% of the profit it has kept (never set for lenders / insurers). */
  few_loans?: boolean | null;
  /** Serious problems holding its group down (backend grade_rules.PROBLEMS keys). */
  problems?: string[] | null;
  /** What would move it up one group (backend grade_rules.next_step), the ranking's row. */
  lift?: RankLift | null;
  signal?: StockSignalInfo | null;
}

/** What would move a company up one group (2026-12-07, the Premium ranking). */
export type RankLift =
  | { to: string; held: string[] }
  | { to: string; settling: true }
  | { to: string; check: "p1_biz" | "p2_health" | "p3_moat" | "p5_div"; from_word: string; to_word: string };

export interface ScoreTiers {
  excellent?: ScoreItem[];
  good?: ScoreItem[];
  average?: ScoreItem[];
  weak?: ScoreItem[];
  /** Legacy keys served by pre-rename backends — tolerated during rollout;
   *  flattenTiers() is key-agnostic so either generation renders. */
  strong_buy?: ScoreItem[];
  buy?: ScoreItem[];
  keep_watching?: ScoreItem[];
  avoid?: ScoreItem[];
  safe_buy?: ScoreItem[];
  watch?: ScoreItem[];
}

export interface ScoresResponse {
  algorithm: string;
  computed_at: string;
  tiers: ScoreTiers;
  counts: Record<string, number>;
}

/** Flatten all tier buckets into one array, regardless of the backend's key names.
 *  Use this instead of spreading named buckets — tier grouping belongs to getTier(). */
export function flattenTiers(res: ScoresResponse): ScoreItem[] {
  return Object.values(res.tiers ?? {}).flatMap((bucket) => bucket ?? []);
}

export interface CompanyProfile {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  market_category: string | null;
  face_value: number | null;
  total_shares: number | null;
  reserve_surplus_mn: number | null;
  total_loan_mn: number | null;
  paid_up_capital_mn: number | null;
  listing_year?: number | null;
  market_lot?: number | null;
}

export interface LatestPrice {
  ltp: number | null;
  change: number | null;
  change_pct: number | null;
  date: string | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  avg_volume_7d?: number | null;
  ycp: number | null;
  w52_high: number | null;
  w52_low: number | null;
  /** The year's highest / lowest trade as DSE shows it, not adjusted for
   *  dividends or bonus shares. Only the hero's year bar reads these. */
  w52_high_traded?: number | null;
  w52_low_traded?: number | null;
  /** Day's turnover in millions of BDT. */
  value_mn?: number | null;
  /** Number of trades that day. */
  trade_count?: number | null;
  /** False while DSE's official close isn't out yet (the last trade shows). */
  official?: boolean | null;
  /** The market's latest trading day (ISO) — older `date` = no trade since. */
  market_date?: string | null;
}

/** One Good sign / Watch-out, already worded in both languages by the backend
 *  (backend/services/stock_facts.py). */
export interface SignalItem {
  key: string;
  tone: "good" | "watch";
  en: string;
  bn: string;
}

export interface SignalFlags {
  /** English text — kept for the OG card. */
  green: string[];
  red: string[];
  /** What the stock page renders. Absent on responses from an older backend. */
  items?: SignalItem[];
}

/** Text in both languages from the backend. */
export interface BiText {
  en: string;
  bn: string;
}

export interface DividendDeclaration {
  declaration_date: string | null;
  record_date: string | null;
  dividend_pct: number | null;
  dividend_type: string | null;
}

export interface RelatedStock {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  score: number | null;
  ltp: number | null;
  change_pct: number | null;
  pe?: number | null;
  pb?: number | null;
  div_yield_pct?: number | null;
  roe_pct?: number | null;
  eps_yoy_pct?: number | null;
  sub_industry?: string | null;
}

export interface ValuationContext {
  current_pe: number | null;
  current_pb: number | null;
  own_avg_pe: number | null;
  own_avg_pb: number | null;
  sector_median_pe: number | null;
  sector_median_pb: number | null;
  eps: number | null;
  sector_implied_price: number | null;
  /** Which EPS the P/E is on — "last 12 months to Jun 2026" (TTM) or "FY2025". */
  eps_basis?: (BiText & { basis: "ttm" | "fy"; short_en: string; short_bn?: string }) | null;
  /** "5-year average" / "average since listing (2022)". */
  own_avg_pe_label?: (BiText & { short_en: string; short_bn?: string }) | null;
  /** The page's ONE valuation verdict (P4 bands, same as the Buy/Sell signal). */
  verdict?: "cheap" | "fair" | "expensive" | null;
}

export interface SectorContext {
  sector: string | null;
  peer_count: number | null;
  rank_in_sector: number | null;
  sector_avg_score: number | null;
  sector_median_pe: number | null;
}

export interface MomentumSnapshot {
  return_7d_pct: number | null;
  rs_vs_dsex_pct: number | null;
  volume_ratio: number | null;
  avg_turnover_7d_mn: number | null;
  up_days_7d: number | null;
  days_counted: number | null;
  pct_in_52w_range: number | null;
  momentum_grade: string;
  /** A dividend / bonus record date inside the 7-day window; return_7d_pct is adjusted for it. */
  corporate_action?: {
    record_date: string;
    cash_pct: number;
    stock_pct: number;
    raw_return_7d_pct: number;
  } | null;
}

/** Live "value today" box — grounded, price-relative (backend/services/fair_value.py).
 *  Deliberately NOT part of the stored report, so the durable prose never goes stale. */
export interface FairValueMethod {
  name: string;
  label_en: string;
  label_bn: string;
  price: number | null;
}

export interface FairValue {
  low: number | null;
  high: number | null;
  center: number | null;
  today: number | null;
  /** The page's ONE valuation verdict — the same word the Health Check uses. */
  stance: "cheap" | "fair" | "expensive" | null;
  /** What the rough estimate alone would say. */
  estimate_stance?: "cheap" | "fair" | "expensive" | null;
  /** The estimate points elsewhere than the verdict — the box then hides the centre figure. */
  estimates_disagree?: boolean;
  confidence: "low" | "medium" | "high" | null;
  methods: FairValueMethod[];
  basis_en: string | null;
  basis_bn: string | null;
}

/** Light hook shown on the main stock page; full sections load from the sub-page. */
export interface DeepAnalysisTeaser {
  available: boolean;
  trading_code: string | null;
  headline_en: string | null;
  headline_bn: string | null;
  bottom_line_en: string | null;
  bottom_line_bn: string | null;
  as_of_date: string | null;
  data_note_en: string | null;
  data_note_bn: string | null;
}

/** One durable narrative section (bilingual). `body_*` is markdown. */
export interface DeepAnalysisSection {
  key: string;
  title_en: string;
  takeaway_en: string;
  body_en: string;
  title_bn: string;
  takeaway_bn: string;
  body_bn: string;
}

/** Full durable bilingual narrative (deep_analysis collection). */
export interface DeepAnalysisReport {
  trading_code: string;
  company_name: string | null;
  lang: string | null;
  headline_en: string;
  headline_bn: string;
  bottom_line_en: string;
  bottom_line_bn: string;
  sections: DeepAnalysisSection[];
  disclaimer_en: string | null;
  disclaimer_bn: string | null;
  as_of_date: string | null;
  data_note_en: string | null;
  data_note_bn: string | null;
  data_completeness: number | null;
  schema_version: number | null;
  model: string | null;
  generated_at: string | null;
}

/** When the company posted results after its written analysis was built. */
export interface WrittenBeforeResults {
  /** The results post date (ISO). */
  posted: string;
  /** Yearly results (else a quarter). */
  full_year: boolean;
}

/** The written analysis (the data room's tab) + whether it predates the latest results. */
export interface DeepAnalysisResponse {
  report: DeepAnalysisReport;
  written_before_results?: WrittenBeforeResults | null;
}

export interface CompanyDetail {
  profile: CompanyProfile;
  latest_price: LatestPrice;
  score_row: Record<string, number | string | boolean | null> | null;
  signal_flags: SignalFlags;
  financials: Record<string, unknown>[];
  extended_financials: Record<string, unknown>[];
  shareholding: Record<string, unknown> | null;
  shareholding_prev?: Record<string, unknown> | null;
  dividend_declaration: DividendDeclaration | null;
  news: { title: string; post_date: string; body: string }[];
  related_stocks: RelatedStock[];
  momentum: MomentumSnapshot | null;
  signal?: StockSignalInfo | null;
  valuation?: ValuationContext | null;
  sector_context?: SectorContext | null;
  /** Live "value today" box (may be null when there's no sensible basis). */
  fair_value?: FairValue | null;
  /** Deep-analysis teaser (null when no report exists for this code). */
  deep_analysis?: DeepAnalysisTeaser | null;
  /** Bilingual ownership read: who controls the company + who moved since the last report. */
  ownership?: {
    caption: (BiText & { tone: string }) | null;
    change: (BiText & { tone: "positive" | "watch"; key: string }) | null;
  } | null;
  /** Health Check rows whose generic band wording would contradict the numbers. */
  health_overrides?: Record<string, {
    status: "strong" | "fair" | "weak";
    headline: string; oneLine: string; learnMore: string;
    headlineBn: string; oneLineBn: string; learnMoreBn: string;
  }>;
  /** Shown above the peer table when the peers are not the same kind of business. */
  peer_note?: BiText | null;
  /** Daily score / grade timeline + what changed (backend services/score_history.py). */
  score_history?: ScoreHistory | null;
  /** The latest quarterly report in plain words (backend services/results_explainer.py). */
  results_explained?: ResultsExplained | null;
  /** The Numbers tab's chart series (backend services/number_series.py, 2026-12-07). */
  series?: {
    quarters: { fy: number; label?: string; q: number; eps: number }[];
    owners: { date: string; sponsor: number; govt: number; institute: number; foreign: number; public: number }[];
  } | null;
  /** The stock report: cover, scorecard, sections, offer (backend services/stock_report.py;
   *  shape in lib/stock-report.ts). Absent on an older backend — the page falls back. */
  report?: StockReport | null;
}

export type ScoreTierKey = "excellent" | "good" | "average" | "weak" | "unknown";

export interface ScoreChangeReason extends BiText {
  pillar?: string;
  key?: string;
  name_en?: string;
  name_bn?: string;
  /** Score points this pillar moved the score by (before the category / staleness cuts). */
  points?: number;
}

export interface ScoreChange extends BiText {
  date: string;
  /** The day the old grade began — the change is measured from there. */
  since: string;
  from_score: number | null;
  to_score: number | null;
  from_tier: ScoreTierKey;
  to_tier: ScoreTierKey;
  drivers: ScoreChangeReason[];
  notes: ScoreChangeReason[];
  /** False for changes before the pillars were stored: no "why". */
  explained: boolean;
  /** A day we changed the scoring rules — not news about the company. */
  method: boolean;
}

export interface ScoreHistory {
  points: { date: string; score: number; tier: ScoreTierKey }[];
  first_date: string | null;
  last_date: string | null;
  changes: ScoreChange[];
  /** Grade changes, not counting the days we changed the rules. */
  grade_changes: number;
}

export interface ResultsExplained {
  quarter: number | null;
  months: number;
  period_end: string | null;
  post_date: string | null;
  period_en: string;
  period_bn: string;
  eps_cum: number;
  eps_cum_prev: number;
  eps_yoy_pct: number | null;
  eps_q_yoy_pct: number | null;
  level: "good" | "watch" | "bad" | "neutral";
  headline_en: string;
  headline_bn: string;
  lines: (BiText & { key: "profit" | "quarter" | "cash" | "price" | "score"; tone: "good" | "bad" | "neutral" })[];
  meaning_en: string;
  meaning_bn: string;
}

export interface UpcomingDividend {
  trading_code: string;
  company_name: string | null;
  projected_date: string | null;
  record_date: string | null;
  dividend_pct: number | null;
}

export interface DividendsUpcoming {
  upcoming_declarations: UpcomingDividend[];
  upcoming_record_dates: UpcomingDividend[];
}

/** One declared dividend — priced off the latest close. `kind`/`event_date` are
 *  only set inside the month buckets, where record dates and AGMs share a
 *  timeline. */
export interface CorporateActionEvent {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  market_category: string | null;
  ltp: number | null;
  change_pct: number | null;
  score: number | null;
  tier: TierKey | null;
  dividend_type: string | null;
  /** Cash dividend as a % of face value (DSE convention: 25% of Tk 10 = Tk 2.50). */
  cash_pct: number | null;
  /** Bonus/stock dividend as a % — new shares, not money. */
  stock_pct: number | null;
  cash_per_share: number | null;
  /** Gross cash dividend as a % of today's price. Before tax. */
  yield_pct: number | null;
  face_value: number | null;
  declaration_date: string | null;
  record_date: string | null;
  agm_date: string | null;
  /** Financial period the dividend is for (e.g. year ended 30 Jun 2025). */
  period_end: string | null;
  /** True when a later DSE notice corrected this declaration's dates. */
  amended: boolean;
  is_no_dividend: boolean;
  /** "Is this dividend safe?" (backend/services/dividend_safety.py) — Premium
   *  on the page (screen-only), only for a cash dividend. */
  safety?: {
    level: "safe" | "watch" | "risk";
    word_en: string;
    word_bn: string;
    line_en: string;
    line_bn: string;
  } | null;
  /** "Worth buying for the dividend?" (backend/services/dividend_forecast.py)
   *  — how the price moved across its last record dates against the cash, and
   *  what today's cash leaves after tax and fees. Premium (screen-only). */
  capture?: DividendCapture | null;
  record_days_left: number | null;
  agm_days_left: number | null;
  /** Last normal-market buy day that still settles before the record date. */
  buy_by: string | null;
  buy_days_left: number | null;
  spot_starts: string | null;
  kind?: "record" | "agm";
  event_date?: string;
}

// ---- Sectors ----

/** One company inside a sector page. */
export interface SectorStockRow {
  trading_code: string;
  company_name: string | null;
  market_category: string | null;
  score: number | null;
  tier: TierKey | null;
  ltp: number | null;
  change_pct: number | null;
  pe: number | null;
  pb: number | null;
  eps: number | null;
  eps_yoy_pct: number | null;
  roe_pct: number | null;
  div_yield_pct: number | null;
  mcap_mn: number | null;
  return_7d_pct: number | null;
  /** 7-day return minus DSEX's — positive means it beat the index. */
  rs_vs_dsex_pct: number | null;
  p1_biz: number | null;
  p2_health: number | null;
  p3_moat: number | null;
  p4_val: number | null;
  p5_div: number | null;
  stale_data: boolean | null;
  signal: StockSignalInfo | null;
}

export interface SectorBrief {
  trading_code: string;
  company_name: string | null;
  score: number | null;
  tier: TierKey | null;
  ltp: number | null;
  change_pct: number | null;
}

/** Group-level figures for one sector. Valuation uses medians, not averages. */
export interface SectorSummary {
  sector: string;
  slug: string;
  /** Scoring class: BANK | NBFI | INSURANCE | GENERAL. */
  sector_class: string;
  company_count: number;
  total_mcap_mn: number | null;
  median_score: number | null;
  median_pe: number | null;
  median_pb: number | null;
  median_yield_pct: number | null;
  median_roe_pct: number | null;
  avg_change_pct: number | null;
  avg_return_7d_pct: number | null;
  avg_rs_vs_dsex_pct: number | null;
  buy_signals: number;
  sell_signals: number;
  tier_counts: Record<string, number>;
  top_ranked: SectorBrief | null;
  best_today: SectorBrief | null;
  worst_today: SectorBrief | null;
}

export interface MarketMedians {
  company_count: number;
  median_score: number | null;
  median_pe: number | null;
  median_pb: number | null;
  median_yield_pct: number | null;
  median_roe_pct: number | null;
  avg_change_pct: number | null;
  avg_return_7d_pct: number | null;
  sector_count: number;
}

export interface SectorComparisonRow {
  metric: string;
  label: string;
  sector: number | null;
  market: number | null;
  /** Positive means the sector reads higher than the market median. */
  gap_pct: number | null;
  higher_is_better: boolean;
}

export interface SectorsListData {
  market: MarketMedians;
  sectors: SectorSummary[];
}

export interface SectorDetailData {
  summary: SectorSummary;
  market: MarketMedians;
  comparison: SectorComparisonRow[];
  scoring_note: { label: string; label_bn?: string; en: string; bn: string };
  stocks: SectorStockRow[];
  top_dividend: SectorStockRow[];
  gainers: SectorStockRow[];
  losers: SectorStockRow[];
  week_leaders: SectorStockRow[];
  related_sectors: SectorSummary[];
  /** Our read this month (2026-10-31, Premium — screen-only). Absent from an older backend. */
  read?: SectorRead | null;
}

export interface SectorRead {
  /** Up to three plain sentences: price · profit · money. */
  lines: { key: "price" | "profit" | "money"; tone: "good" | "bad" | "fair" | "neutral"; en: string; bn: string }[];
  /** The highest graded Good-or-better company at a low price for its profit. */
  best: { trading_code: string; company_name: string | null; score: number | null; tier: string | null; ltp: number | null; en: string; bn: string } | null;
  /** Its share of DSE turnover, last 4 weeks against the 4 before. */
  flow: { share_now: number; share_before: number; change_pct: number; word: "in" | "out" | "same" } | null;
  /** How many of its companies have a latest report in the results feed. */
  reported: number;
}

/** A row of the `dividend_declarations` ledger, as stored. */
export interface DividendDeclarationRecord {
  trading_code: string;
  declaration_date: string | null;
  record_date: string | null;
  agm_date: string | null;
  period_end: string | null;
  dividend_type: string | null;
  dividend_pct: number | null;
  cash_pct: number | null;
  stock_pct: number | null;
  title: string | null;
  amended_at?: string | null;
  /** A final that "includes" an interim already paid: this row's cash_pct is the
   *  remainder paid at this record date; this is the year's declared total. */
  declared_total_cash_pct?: number | null;
}

export interface DividendCalendarMonth {
  key: string;
  label: string;
  events: CorporateActionEvent[];
}

export interface DividendCalendarData {
  today: string;
  note_en: string;
  note_bn: string;
  settlement: {
    normal_buy_lead_trading_days: number;
    spot_window_trading_days: number;
  };
  stats: {
    upcoming_record_dates: number;
    record_dates_this_week: number;
    upcoming_agms: number;
    recent_declarations: number;
    cash_payers_upcoming: number;
    top_yield_pct: number | null;
    declarations_tracked: number;
    /** Companies on "Coming next" (have not declared for this year yet). */
    forecast?: number;
  };
  record_dates: CorporateActionEvent[];
  agms: CorporateActionEvent[];
  recent_declarations: CorporateActionEvent[];
  top_cash_dividends: CorporateActionEvent[];
  months: DividendCalendarMonth[];
  /** "Coming next" (2026-10-31): who has not declared for this year yet. */
  forecast?: DividendForecast[];
}

export interface PricePoint {
  date: string;
  ltp: number | null;
  volume: number | null;
  change_pct: number | null;
}

export interface MarketMoverItem {
  trading_code: string;
  company_name: string | null;
  ltp: number | null;
  change: number | null;
  change_pct: number | null;
  volume: number | null;
  value_mn: number | null;
}

export interface MarketMoversData {
  date: string | null;
  gainers: MarketMoverItem[];
  losers: MarketMoverItem[];
  most_traded: MarketMoverItem[];
}

export interface MarketIndexData {
  date: string | null;
  dsex: number | null;
  dsex_change: number | null;
  dsex_change_pct: number | null;
  dses: number | null;
  dses_change: number | null;
  ds30: number | null;
  ds30_change: number | null;
  total_volume: number | null;
  total_value_mn: number | null;
  total_trades: number | null;
  volume_change_pct: number | null;
  turnover_change_pct: number | null;
  up_count: number | null;
  down_count: number | null;
  neutral_count: number | null;
}

// ---- Fetch helpers ----

export class ApiNotFoundError extends Error {
  readonly path: string;
  constructor(path: string) {
    super(`API ${path} returned 404`);
    this.name = "ApiNotFoundError";
    this.path = path;
  }
}

/** Per-attempt budget. A timed-out attempt is NOT retried: with the old 60 s
 *  budget + retry a single slow call could hold a render for ~2 minutes. */
const API_TIMEOUT_MS = 30_000;

function apiFetchSignal(ms: number = API_TIMEOUT_MS): AbortSignal | undefined {
  if (typeof AbortSignal === "undefined") return undefined;
  const ctor = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
  return typeof ctor.timeout === "function" ? ctor.timeout(ms) : undefined;
}

function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
}

/**
 * Tag every cached fetch that depends on scraped market data so we can purge
 * them all together via `revalidateTag('market-data')` after a scrape run.
 * Endpoints that aren't market-data dependent (none currently) should pass
 * `tags: []` explicitly.
 */
const MARKET_DATA_TAG = "market-data";

async function apiFetch<T>(
  path: string,
  revalidate?: number,
  tags: string[] = [MARKET_DATA_TAG],
  /** Longer than API_TIMEOUT_MS for a response that is slow to build cold (the screener). */
  timeoutMs: number = API_TIMEOUT_MS,
): Promise<T> {
  const url = `${getApiUrl()}${path}`;
  const nextOpts: { revalidate: number; tags?: string[] } = {
    revalidate: revalidate !== undefined ? revalidate : 3600,
  };
  if (tags.length) nextOpts.tags = tags;

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // In development every request reads the backend fresh: Next's data
      // cache otherwise keeps a response for up to an hour on disk
      // (.next/cache/fetch-cache), so a backend change stayed invisible
      // locally until the entry expired. Production keeps ISR.
      const res = await fetch(
        url,
        process.env.NODE_ENV === "development"
          ? { signal: apiFetchSignal(timeoutMs), cache: "no-store", headers: internalHeaders() }
          : { signal: apiFetchSignal(timeoutMs), next: nextOpts, headers: internalHeaders() },
      );
      if (res.status === 404) throw new ApiNotFoundError(path);
      if (!res.ok) {
        // 5xx and other non-ok statuses are transient — eligible for retry
        throw new Error(`API ${path} returned ${res.status}`);
      }
      // Awaited here so a truncated / invalid body is retried like a 5xx.
      return (await res.json()) as T;
    } catch (err) {
      // Real 404s are terminal — never retry, never mask. A timeout already
      // spent the whole budget; retrying it only doubles the wait.
      if (err instanceof ApiNotFoundError || isTimeout(err)) throw err;
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`API ${path} failed`);
}

// In the browser `next: { revalidate }` does nothing, so every client component
// that called getScores() re-downloaded the ~250 KB payload. Share one request
// per tab for five minutes (a failed request is dropped so the next call retries).
const CLIENT_SCORES_TTL_MS = 5 * 60_000;
let clientScores: { at: number; promise: Promise<ScoresResponse> } | null = null;

export async function getScores(): Promise<ScoresResponse> {
  if (typeof window === "undefined") {
    return apiFetch<ScoresResponse>("/api/scores", 86400);
  }
  if (!clientScores || Date.now() - clientScores.at > CLIENT_SCORES_TTL_MS) {
    const promise = apiFetch<ScoresResponse>("/api/scores", 86400);
    clientScores = { at: Date.now(), promise };
    promise.catch(() => {
      if (clientScores?.promise === promise) clientScores = null;
    });
  }
  return clientScores.promise;
}

// ---- The rankings page's Premium parts (2026-10-31, the Premium Desk plan step 3) ----

/** One reason in words for a rank move (`rank_history._reason`). */
export interface RankReason {
  en: string;
  bn: string;
  /** A pillar key (`p1_biz` …), a category / accounts note, "score" or "others". */
  kind: string;
}

export interface RankMove {
  code: string;
  from_rank: number;
  to_rank: number;
  /** + = climbed. */
  places: number;
  from_score: number | null;
  to_score: number | null;
  reason: RankReason;
}

export interface RankMovers {
  from: string | null;
  to: string | null;
  /** A rule-change day sits in (or ends) the window: moves start after it. */
  method: boolean;
  total: number;
  climbed_n: number;
  fell_n: number;
  climbed: RankMove[];
  fell: RankMove[];
  grade_changes: number;
}

/** The week's biggest rank moves (≥5 places), with the reason for each. */
export async function getRankMovers(): Promise<RankMovers> {
  return apiFetch<RankMovers>("/api/rankings/movers", 3600);
}

/** A company that moved to a better or lower group this week. */
export interface GroupMove {
  code: string;
  from: string;
  to: string;
  reason: { en: string; bn: string };
}

/** `GET /api/rankings/today`: this week's rank change, and for the Premium
 *  ranking page (2026-12-07) the top 10's steadiness and the week's group moves. */
export interface RankingsToday {
  /** {code: {days, of}} for today's top 10: days in the top 10 of the last 60 (since any rule change). */
  top?: Record<string, { days: number; of: number }> | null;
  /** Settled group changes over the week's window; null on a rule-change day. */
  groups?: { from: string; to: string; up: GroupMove[]; down: GroupMove[] } | null;
  /** Each company's rank change over the week's window (+ = climbed; a code
   *  that kept its place is absent; `new` = not ranked on `from`). Null on a
   *  rule-change day. The ranking page's arrows. */
  moves?: { from: string; to: string; places: Record<string, number>; new: string[] } | null;
}

export async function getRankingsToday(revalidate = 3600): Promise<RankingsToday> {
  return apiFetch<RankingsToday>("/api/rankings/today", revalidate);
}

export interface RankHistory {
  code: string;
  /** Oldest first: date, rank, companies ranked that day. */
  points: { d: string; r: number; n: number }[];
  best: number;
  worst: number;
  first: string;
  signal: { signal: string; strength?: string | null; reason_en: string; reason_bn?: string | null } | null;
}

/** One company's year of ranks + today's signal reason (client, on opening a row). */
export async function getRankHistory(code: string): Promise<RankHistory> {
  const res = await fetch(`${getApiUrl()}/api/rankings/history/${encodeURIComponent(code.toUpperCase())}`);
  if (!res.ok) throw new Error(`Rank history fetch failed: ${res.status}`);
  return res.json() as Promise<RankHistory>;
}

export type RankAlertKind = "top20" | "below_good";
export interface RankAlert {
  id: string;
  code: string;
  kind: RankAlertKind;
  created_at: string | null;
}

export async function apiGetRankAlerts(): Promise<{ alerts: RankAlert[] }> {
  return apiAuthFetch<{ alerts: RankAlert[] }>("/api/user/rank-alerts");
}

export async function apiAddRankAlert(code: string, kind: RankAlertKind): Promise<{ alerts: RankAlert[] }> {
  return apiAuthFetch<{ alerts: RankAlert[] }>("/api/user/rank-alerts", {
    method: "POST",
    body: JSON.stringify({ code, kind }),
  });
}

export async function apiRemoveRankAlert(id: string): Promise<{ alerts: RankAlert[] }> {
  return apiAuthFetch<{ alerts: RankAlert[] }>(`/api/user/rank-alerts/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function getAllCodes(): Promise<string[]> {
  return apiFetch<string[]>("/api/companies/codes", 86400);
}

export async function getCompanyDetail(code: string): Promise<CompanyDetail> {
  return apiFetch<CompanyDetail>(`/api/company/${code.toUpperCase()}`, 86400);
}

/** Full durable deep-analysis narrative + live value box for the /analysis sub-page.
 *  Throws ApiNotFoundError (404) when no report has been written for the code. */
export async function getDeepAnalysis(code: string): Promise<DeepAnalysisResponse> {
  return apiFetch<DeepAnalysisResponse>(`/api/company/${code.toUpperCase()}/analysis`, 86400);
}

/** Every trading code that has a deep-analysis report (for static params + sitemap). */
export async function getDeepAnalysisCodes(): Promise<string[]> {
  return apiFetch<string[]>("/api/deep-analysis/codes", 86400);
}

export async function getMarketMovers(): Promise<MarketMoversData> {
  return apiFetch<MarketMoversData>("/api/market-movers", 86400);
}

export async function getMarketIndex(): Promise<MarketIndexData> {
  return apiFetch<MarketIndexData>("/api/market-index", 86400);
}

export async function getDividendsUpcoming(): Promise<DividendsUpcoming> {
  return apiFetch<DividendsUpcoming>("/api/dividends/upcoming", 86400);
}

/** Sector hub: one summary per sector + market-wide medians. */
export async function getSectors(): Promise<SectorsListData> {
  return apiFetch<SectorsListData>("/api/sectors", 86400);
}

/** Slugs that have a sector page — for generateStaticParams and the sitemap. */
export async function getSectorSlugs(): Promise<string[]> {
  return apiFetch<string[]>("/api/sectors/slugs", 86400);
}

/** One sector's detail. Throws ApiNotFoundError (404) for an unknown slug. */
export async function getSectorDetail(slug: string): Promise<SectorDetailData> {
  return apiFetch<SectorDetailData>(`/api/sector/${slug}`, 86400);
}

/** Record dates, AGMs and recent declarations for /dividend-calendar. */
export async function getDividendCalendar(): Promise<DividendCalendarData> {
  return apiFetch<DividendCalendarData>("/api/dividend-calendar", 86400);
}

export interface DividendCapture {
  /** Past record dates read (1–3). */
  events: number;
  avg_drop: number;
  avg_cash: number;
  /** Today's cash a share after 10% tax and a round trip of fees. */
  keep: number;
  level: "good" | "watch" | "bad";
  word_en: string;
  word_bn: string;
  line_en: string;
  line_bn: string;
}

/** One "Coming next" row: `last_*` are free facts; the window, the expected
 *  cash and the reasons are Premium (screen-only). */
export interface DividendForecast {
  trading_code: string;
  company_name: string | null;
  last_declared: string;
  last_record_date: string | null;
  last_cash_pct: number;
  last_cash_per_share: number;
  last_stock_pct: number | null;
  face_value: number;
  period_end: string | null;
  next_period_end: string | null;
  window_start: string;
  window_end: string;
  /** A yearly-results board meeting DSE has posted. */
  meeting: string | null;
  late: boolean;
  /** Last year's record date a year on — where the income card puts it. */
  expected_record: string | null;
  kind: "estimate" | "same" | "may_skip" | "unknown";
  expected_pct: number | null;
  expected_cash_per_share: number | null;
  change_pct: number | null;
  word_en: string;
  word_bn: string;
  tone: "good" | "bad" | "neutral";
  when_en: string;
  when_bn: string;
  why_en: string;
  why_bn: string;
}

/** "Remind me" on the dividend calendar (Premium; 403
 *  `limit_reached:dividend_reminders` for free readers). */
export async function apiGetDividendReminders(): Promise<{ codes: string[] }> {
  return apiAuthFetch<{ codes: string[] }>("/api/user/dividend-reminders");
}

export async function apiAddDividendReminder(code: string): Promise<{ codes: string[] }> {
  return apiAuthFetch<{ codes: string[] }>(`/api/user/dividend-reminders/${encodeURIComponent(code)}`, { method: "POST" });
}

export async function apiRemoveDividendReminder(code: string): Promise<{ codes: string[] }> {
  return apiAuthFetch<{ codes: string[] }>(`/api/user/dividend-reminders/${encodeURIComponent(code)}`, { method: "DELETE" });
}

/** Watch rules (THE Premium line, step 4; backend routers/watch_rules.py). */
export interface WatchRule {
  code: string;
  kind: string;
  value?: number;
  /** Past the reader's cap (shared with armed price alerts): kept, not checked. */
  paused?: boolean;
  /** "Keep on": stays on before older rules when a free reader is past the cap. */
  keep?: boolean;
}

export interface WatchRulesState {
  rules: WatchRule[];
  /** The cap (rules + armed price alerts); null = no cap. */
  limit: number | null;
  used: number;
  armed_alerts: number;
}

export async function apiGetWatchRules(): Promise<WatchRulesState> {
  return apiAuthFetch<WatchRulesState>("/api/user/watch-rules");
}

/** Replace one share's rules (a 403 `limit_reached:alerts` past the cap). */
export async function apiSetWatchRules(code: string, rules: { kind: string; value?: number }[]): Promise<WatchRulesState> {
  return apiAuthFetch<WatchRulesState>(`/api/user/watch-rules/${encodeURIComponent(code)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rules }),
  });
}

/** Mark one rule "keep on" (or not). Never adds a rule, so never hits the cap. */
export async function apiKeepWatchRule(code: string, kind: string, keep: boolean): Promise<WatchRulesState> {
  return apiAuthFetch<WatchRulesState>("/api/user/watch-rules/keep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, kind, keep }),
  });
}

/** One company's latest quarterly report — the free part of the explainer
 *  (backend services/results_explainer.py `feed_row`). */
export interface LatestResultRow {
  code: string;
  name: string;
  sector: string | null;
  price: number | null;
  change_pct: number | null;
  score: number | null;
  post_date: string;
  quarter: number | null;
  /** 3, 6, 9 — or 12 for a full year read from the yearly notice. */
  months: number;
  /** True for a full year (2026-10-28; absent from an older backend). */
  full_year?: boolean;
  period_end: string | null;
  level: "good" | "watch" | "bad" | "neutral";
  eps_yoy_pct: number | null;
  /** Profit per share so far this year, and the same months last year
   *  (absent from a backend older than 2026-10-28). */
  eps_cum?: number | null;
  eps_cum_prev?: number | null;
  headline_en: string;
  headline_bn: string;
  profit_en: string | null;
  profit_bn: string | null;
  /** What the report means, one sentence (Premium on /results since 2026-10-29 — screen-only). */
  meaning_en?: string | null;
  meaning_bn?: string | null;
  /** Better or worse than the year's own pace (2026-10-31, Premium — screen-only).
   *  Null for a first quarter, a year without its 9 months, or a pace set by a loss. */
  pace?: ResultPace | null;
}

export interface ResultPace {
  word: "above" | "below" | "in_line";
  /** What the latest 3 months would have been at the year's pace, and what they were. */
  expected: number;
  quarter: number;
  headline_en: string;
  headline_bn: string;
  en: string;
  bn: string;
}

export interface LatestResults {
  as_of: string | null;
  counts: Record<LatestResultRow["level"], number>;
  results: LatestResultRow[];
}

/** One results meeting from a DSE board-meeting notice (2026-10-29,
 *  `morning_brief.calendar_row`). The date is free; `expect_*` (what the
 *  report is measured against) is Premium — a screen-only lock. */
export interface UpcomingResult {
  code: string;
  name: string;
  /** Meeting day, YYYY-MM-DD (Dhaka). */
  date: string;
  /** Days from today: 0 = today. */
  days: number;
  purpose: "q1" | "q2" | "q3" | "annual";
  period_end: string | null;
  label_en: string;
  label_bn: string;
  expect_en: string[];
  expect_bn: string[];
  better_above: number | null;
  weaker_below: number | null;
}

export interface UpcomingResults {
  as_of: string;
  meetings: UpcomingResult[];
}

/** Results meetings in the next two weeks, soonest first. */
export async function getUpcomingResults(): Promise<UpcomingResults> {
  return apiFetch<UpcomingResults>("/api/results/upcoming", 900);
}

/** The reader's before-the-bell brief for today (Premium; the morning job). */
export interface MorningBriefItem {
  kind: "results" | "board_today" | "buy_by" | "record" | "board_week";
  code: string | null;
  level: string;
  title_en: string;
  title_bn: string;
  url: string;
}

export interface MorningBrief {
  day: string;
  items: MorningBriefItem[];
  made_at: string | null;
}

/** Every company's latest quarterly results, newest first (`/results`). */
export async function getLatestResults(revalidate = 900): Promise<LatestResults> {
  return apiFetch<LatestResults>("/api/results", revalidate);
}

/** Every declaration stored for one company, newest first (raw ledger rows —
 *  no price/score enrichment, unlike the calendar's events). */
export async function getDividendHistory(code: string): Promise<DividendDeclarationRecord[]> {
  return apiFetch<DividendDeclarationRecord[]>(
    `/api/company/${code.toUpperCase()}/dividend-history`,
    86400,
  );
}

// ---- Market Intelligence ----

export interface MarketSignalItem {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  ltp: number | null;
  change_pct: number | null;
  volume: number | null;
  value_mn: number | null;
  avg_volume_7d: number | null;
  volume_ratio: number | null;
  score: number | null;
}

export interface SectorStrengthItem {
  sector: string;
  avg_change_pct: number;
  count: number;
}

export interface MarketSummary {
  date: string | null;
  avg_change_pct: number | null;
  gainers: number;
  losers: number;
  flat: number;
  total: number;
}

export interface MarketIntelSignals {
  accumulation_radar?: MarketSignalItem[];
  resilience_leaders?: MarketSignalItem[];
  floor_watch?: MarketSignalItem[];
  volume_breakouts?: MarketSignalItem[];
  momentum_leaders?: MarketSignalItem[];
  quality_laggards?: MarketSignalItem[];
  volume_divergence?: MarketSignalItem[];
  dividend_capture?: MarketSignalItem[];
  hidden_gems?: MarketSignalItem[];
  sector_strength?: SectorStrengthItem[];
}

export interface MarketIntelligenceData {
  market_condition: "falling" | "rising" | "sideways" | "unknown";
  market_summary: MarketSummary;
  signals: MarketIntelSignals;
}

export async function getMarketIntelligence(): Promise<MarketIntelligenceData> {
  return apiFetch<MarketIntelligenceData>("/api/market-intelligence", 86400);
}

// ---- DSE Today ----

export interface DseTodayTableItem {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  ltp: number | null;
  change_pct: number | null;
  volume: number | null;
  value_mn: number | null;
}

export interface DseTodayNewsItem {
  trading_code: string;
  company_name: string | null;
  title: string;
  body: string | null;
  post_date: string | null;
}

export interface DseTodayIntelligence {
  market_condition: "falling" | "rising" | "sideways" | "unknown";
  sector_strength: SectorStrengthItem[];
}

export interface DseTodayData {
  header: MarketIndexData;
  movers: MarketMoversData;
  intelligence: DseTodayIntelligence;
  table: DseTodayTableItem[];
  news: DseTodayNewsItem[];
}

export async function getDseToday(): Promise<DseTodayData> {
  return apiFetch<DseTodayData>("/api/dse-today", 86400);
}

/** Every story from the latest news day, market-wide (same item shape as the
 *  dse-today bundle). Powers the /todays-news page. */
export async function getTodaysNews(revalidate = 900): Promise<DseTodayNewsItem[]> {
  return apiFetch<DseTodayNewsItem[]>("/api/news/today", revalidate);
}

// ---- Premium research reports (2026-11-05) ----

export async function getResearchSummary(): Promise<ResearchSummary> {
  return apiFetch("/api/research/summary", 3600);
}

/** `GET /api/buy-list` — the Buy List page in one bundle (2026-11-08). */
export async function getBuyList(revalidate = 900): Promise<BuyList> {
  return apiFetch("/api/buy-list", revalidate);
}

/** One thing on a day of the home's week strip (`backend/services/home_today.py`). */
export interface HomeTodayItem {
  kind: "dividend" | "results";
  code: string;
  name: string;
  /** Dividend: cash a share (taka) and / or bonus shares (%), the last day to buy. */
  cash_ps?: number | null;
  stock_pct?: number | null;
  yield_pct?: number | null;
  type?: string | null;
  buy_by?: string | null;
  /** Results meeting: q1 / q2 / q3 / annual. */
  purpose?: UpcomingResult["purpose"] | null;
  label_en?: string;
  label_bn?: string;
}

/** `GET /api/home/today` — the home's daily public part (2026-11-25): the same
 *  answer for every reader; the browser marks the reader's own shares. Each
 *  part is null when its source failed. */
export interface HomeToday {
  as_of: string;
  /** The next five trading days: dividend record dates inside the calendar's
   *  free week, and results meetings. */
  days: { date: string; items: HomeTodayItem[] }[] | null;
  /** Reports posted in the last 7 days, by the /results levels. */
  results: {
    since: string;
    total: number;
    levels: Record<"good" | "watch" | "bad" | "neutral", number>;
    codes: string[];
  } | null;
  ranking: {
    total: number;
    top: { rank: number; code: string; name: string }[];
    /** Inside the top 50, climbed most this week. */
    climbers: { rank: number; code: string; name: string; places: number }[];
    /** How many companies in the top 50 rose this week (2026-12-06; absent
     *  from an older backend). */
    climbed?: number;
  } | null;
  buy_list: {
    count: number;
    universe: number;
    week_joined: number;
    /** How many shares carry each label (2026-12-06; absent from an older backend). */
    labels?: { now: number; parts: number; wait: number } | null;
    top: { code: string; name: string }[];
    free_pick: { code: string; name: string } | null;
  } | null;
}

// The free company list (/stocks): public facts + public-fact warnings, no
// score (our grade is Premium on every list since 2026-12-06).
export type DirectoryWarnKey = "z_category" | "going_concern" | "loss" | "no_dividend";
export interface DirectoryItem {
  code: string;
  name: string;
  sector: string | null;
  cat: string | null;
  ltp: number | null;
  chg: number | null;
  /** Market value, ৳ crore. */
  mcap: number | null;
  pe: number | null;
  yld: number | null;
  warn: DirectoryWarnKey | null;
}
export interface DirectoryWarning {
  key: DirectoryWarnKey;
  en: string;
  bn: string;
  line_en: string;
  line_bn: string;
}
export interface CompanyDirectory {
  as_of: string | null;
  count: number;
  warn_counts: Record<DirectoryWarnKey, number>;
  warnings: DirectoryWarning[];
  items: DirectoryItem[];
}

export async function getCompanyDirectory(): Promise<CompanyDirectory> {
  return apiFetch("/api/companies/directory", 3600);
}

export async function getHomeToday(revalidate = 900): Promise<HomeToday> {
  return apiFetch("/api/home/today", revalidate);
}

export async function getRiskRegister(): Promise<RiskRegister> {
  return apiFetch("/api/research/risks", 3600);
}

export async function getAuditorTracker(): Promise<AuditorTracker> {
  return apiFetch("/api/research/auditors", 3600);
}

export async function getOwnersReport(): Promise<OwnersReport> {
  return apiFetch("/api/research/owners", 3600);
}

export async function getEarningsQuality(): Promise<EarningsQuality> {
  return apiFetch("/api/research/earnings-quality", 3600);
}

export async function getDividendReliability(): Promise<DividendReliability> {
  return apiFetch("/api/research/dividends", 3600);
}

export async function getResultsSeason(season?: string): Promise<ResultsSeason> {
  const q = season ? `?season=${encodeURIComponent(season)}` : "";
  return apiFetch(`/api/research/results-season${q}`, 3600);
}

/** Flatten all tiers into a single array, including pillar scores. Used by insight pages. */
export async function getInsightScores(): Promise<ScoreItem[]> {
  const res = await getScores();
  return flattenTiers(res);
}

export interface WatchlistNewsItem {
  trading_code: string;
  title: string;
  post_date: string;
  body: string;
}

export async function getWatchlistNews(codes: string[]): Promise<WatchlistNewsItem[]> {
  if (!codes.length) return [];
  const res = await fetch(`${getApiUrl()}/api/news/multi?codes=${encodeURIComponent(codes.join(","))}`);
  if (!res.ok) return [];
  return res.json() as Promise<WatchlistNewsItem[]>;
}

// ---- Market Analysis ----

export interface NearExtremeItem {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  ltp: number | null;
  w52_high: number | null;
  w52_low: number | null;
  gap_pct: number | null;
  change_pct: number | null;
}

export interface NearExtremesData {
  near_high: NearExtremeItem[];
  near_low: NearExtremeItem[];
  date: string | null;
}

export async function getNearExtremes(): Promise<NearExtremesData> {
  return apiFetch<NearExtremesData>("/api/market/near-extremes", 86400);
}

export interface Range52wItem {
  trading_code: string;
  w52_high: number | null;
  w52_low: number | null;
}

/** Client-side bulk 52-week ranges for a small set of codes (portfolio rows). */
export async function getRange52w(codes: string[]): Promise<Range52wItem[]> {
  if (!codes.length) return [];
  try {
    const res = await fetch(`${getApiUrl()}/api/market/52w?codes=${encodeURIComponent(codes.join(","))}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: Range52wItem[] };
    return data.items ?? [];
  } catch {
    return [];
  }
}

// ---- Market State (the "complete picture of the market right now" page) ----

export type MoodTone = "up" | "down" | "weak" | "steady";
export type CellTone = "pos" | "neg" | "neutral";

/** The four plain bands the mood is built from (shown as "why we say this"). */
export interface MarketMoodBands {
  breadth: "up" | "down" | "mixed";
  price: "low" | "high" | "middle";
  value: "cheap" | "expensive" | "normal";
  trend: "up" | "down" | "flat";
  feeling: string;
}

export interface MarketMood {
  label: string;
  tone: MoodTone;
  sentence: string;
  sentence2: string;
  bands?: MarketMoodBands;
  /** Bengali twins (2026-10-27); absent from an older backend. */
  label_bn?: string;
  sentence_bn?: string;
  sentence2_bn?: string;
}

export type MarketQuestionKey = "price" | "breadth" | "value" | "activity";

export interface MarketQuestion {
  key?: MarketQuestionKey;
  q: string;
  a: string;
  extra?: string | null;
  /** Bengali twins (2026-10-28); absent from an older backend. */
  q_bn?: string;
  a_bn?: string;
  extra_bn?: string | null;
  tone: CellTone;
}

export interface MarketSectorRow {
  name: string;
  /** Set only when `/sector/[slug]` exists for this sector. */
  slug?: string | null;
  status: string;
  /** Bengali twin of `status` (2026-10-28). */
  status_bn?: string;
  tone: CellTone;
  ret_1w: number;
  ret_1m: number | null;
  /** Today's average move over the sector's companies that traded today
   *  (2026-11-05, the market page's Today tab); absent from an older backend. */
  ret_1d?: number | null;
  count: number;
}

/** One-trading-week movement of the quality buckets (from the daily snapshots). */
export interface MarketQualityTrend {
  healthy_delta_1w: number | null;
  median_score_delta_1w: number | null;
  since: string | null;
}

export interface MarketQuality {
  total: number;
  strong: number;
  good: number;
  soso: number;
  risky: number;
  median_score: number | null;
  trend?: MarketQualityTrend;
}

export interface MarketHistoryIndexPoint {
  date: string;
  dsex: number | null;
  turnover_mn: number | null;
}

export interface MarketHistoryDailyPoint {
  date: string;
  cheap_pct: number | null;
  healthy_pct: number | null;
  median_score: number | null;
  advancing_pct: number | null;
  dsex: number | null;
}

export interface MarketHistory {
  /** DSEX + turnover per trading day, oldest first (≈ a year at most). */
  index: MarketHistoryIndexPoint[];
  /** The stored daily market snapshots, oldest first. */
  daily: MarketHistoryDailyPoint[];
}

export interface MarketNewName {
  trading_code: string;
  company_name: string | null;
}

/** What changed against the previous trading day's stored snapshot. */
export interface MarketSinceYesterday {
  prev_date: string | null;
  healthy_now: number;
  healthy_delta: number | null;
  median_score_delta: number | null;
  cheap_delta: number | null;
  breadth_rank: { better_than: number; of: number } | null;
  sectors_up: string[];
  sectors_down: string[];
  new_near_high: MarketNewName[];
  new_near_low: MarketNewName[];
  new_unusual: MarketNewName[];
}

export interface MarketTurningStock {
  trading_code: string;
  company_name: string | null;
  sector?: string | null;
  gap_pct: number;
  last_price?: number | null;
}

export interface MarketDividendEvent {
  trading_code: string;
  company_name: string | null;
  sector?: string | null;
  /** Record date for `kind === "record"`, declaration date for `"declared"`. */
  date: string;
  /** Cash dividend as % of face value (the DSE convention). */
  dividend_pct: number | null;
  stock_pct?: number | null;
  cash_per_share?: number | null;
  yield_pct?: number | null;
  /** Last normal-market buy day that still lands on the register. */
  buy_by?: string | null;
  buy_days_left?: number | null;
  record_days_left?: number | null;
  kind: "record" | "declared";
  last_price?: number | null;
}

export interface MarketUnusualStock {
  trading_code: string;
  company_name: string | null;
  sector?: string | null;
  volume_ratio: number;
  change_pct: number | null;
  last_price?: number | null;
}

export interface MarketChanceStock {
  trading_code: string;
  company_name: string | null;
  sector: string;
  score?: number;
  pe?: number;
  div_yield_pct?: number;
  ret_1w?: number;
  ret_1m?: number | null;
  last_price?: number | null;
}

/** The raw numbers behind the mood — rendered as "why we say this". */
export interface MarketStats {
  advancing_pct: number | null;
  up: number;
  down: number;
  neutral: number;
  price_pos_pct: number | null;
  dsex: number | null;
  dsex_change_pct: number | null;
  year_high: number | null;
  year_low: number | null;
  week_change_pct: number | null;
  cheap_pct: number | null;
  cheap_n: number;
  cheap_total: number;
  median_pe: number | null;
  turnover_mn: number | null;
  turnover_avg_mn: number | null;
  turnover_ratio: number | null;
  turnover_band: "busy" | "quiet" | "normal" | null;
  feeling_score: number;
  feeling_word: string;
}

export interface MarketStateData {
  date: string | null;
  /** Plain-Bangla "আজকের বাজার এক নজরে" paragraph (template-rendered on the backend). */
  summary_bn?: string | null;
  /** English twin of `summary_bn` (2026-10-27). */
  summary_en?: string | null;
  mood: MarketMood;
  now: {
    questions: MarketQuestion[];
    sectors: MarketSectorRow[];
    quality: MarketQuality;
  };
  since_yesterday?: MarketSinceYesterday | null;
  history?: MarketHistory | null;
  next: {
    unusual: MarketUnusualStock[];
    near_high: MarketTurningStock[];
    near_low: MarketTurningStock[];
    dividends: MarketDividendEvent[];
  };
  chances: {
    income: MarketChanceStock[];
    rising: MarketChanceStock[];
    fallen: MarketChanceStock[];
  };
  /** Things to watch out for (2026-10-31): the caution list + the Z-risk watch. */
  watch_out?: MarketWatchOut | null;
  stats: MarketStats;
}

export async function getMarketState(revalidate = 900): Promise<MarketStateData> {
  return apiFetch<MarketStateData>("/api/market/state", revalidate);
}


/** A share running hard with no company news (services/caution_list.py).
 *  Free: who and how much; `headline` + `lines` are Premium (screen-only). */
export interface CautionItem {
  code: string;
  name: string;
  sector: string | null;
  level: "red" | "amber";
  pct: number;
  /** 20 (about a month) or 60 (about three months) trading days. */
  days: number;
  since: string;
  ltp: number | null;
  headline: BiText;
  lines: BiText[];
}

/** A company not yet in Z that looks close to it (services/z_risk.py).
 *  Free: who; the reasons are Premium (screen-only). */
export interface ZRiskItem {
  code: string;
  name: string;
  sector: string | null;
  category: string | null;
  level: "red" | "amber";
  reasons: (BiText & { key: "late_year" | "factory_closed" | "losses" | "old_accounts"; level: "red" | "amber" })[];
}

export interface MarketWatchOut {
  caution: CautionItem[];
  z_risk: ZRiskItem[];
  /** What a move to Z means for a holder (Premium). */
  z_means: BiText | null;
}

/** Client-side price history fetch (no Next.js cache) */
/** Shares side by side (`/compare-stocks`). Client-side, no cache: the backend
 *  keeps each set of codes for 300s. */
export async function getComparison(codes: string[]): Promise<ComparePayload> {
  const res = await fetch(`${getApiUrl()}/api/compare?codes=${encodeURIComponent(codes.join(","))}`);
  if (!res.ok) throw new Error(`Compare fetch failed: ${res.status}`);
  return res.json() as Promise<ComparePayload>;
}

export async function getPriceHistory(code: string, range: "1y" | "2y" | "3y" | "5y" | "all" = "1y"): Promise<PricePoint[]> {
  const res = await fetch(`${getApiUrl()}/api/company/${code.toUpperCase()}/prices?range=${range}`);
  if (!res.ok) throw new Error(`Price history fetch failed: ${res.status}`);
  return res.json() as Promise<PricePoint[]>;
}

// ---------------------------------------------------------------------------
// Auth types & helpers (client-side only)
// ---------------------------------------------------------------------------

import { type AuthUser, getToken, logout, setToken } from "@/lib/auth";

export interface RegisterPayload {
  email?: string;
  phone?: string;
  password: string;
  display_name?: string;
}

export interface LoginPayload {
  email?: string;
  phone?: string;
  password: string;
}

export interface AuthApiResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

/** Server-side fetches carry the shared secret so the backend's request limits
 *  (backend/services/rate_limit.py) skip them: an ISR rebuild after a purge
 *  comes from a few Vercel addresses and would trip the per-address limits.
 *  `REVALIDATE_SECRET` is server-only — never sent from the browser. */
function internalHeaders(): Record<string, string> | undefined {
  if (typeof window !== "undefined") return undefined;
  const key = process.env.REVALIDATE_SECRET;
  return key ? { "x-internal-key": key } : undefined;
}

const CREDENTIAL_PATH = /^\/api\/auth\/(login|register|google)\b/;

async function apiAuthFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${getApiUrl()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  // A 401 from sign in / sign up / Google means "wrong details", not "your
  // session ended" — those go through to the error below with the server's words.
  if (res.status === 401 && !CREDENTIAL_PATH.test(path)) {
    logout();
    throw new Error("AUTH_EXPIRED");
  }
  if (!res.ok) {
    let detail = `API ${path} returned ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {}
    const err = new Error(detail) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export async function apiRegister(payload: RegisterPayload): Promise<AuthApiResponse> {
  return apiAuthFetch<AuthApiResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiLogin(payload: LoginPayload): Promise<AuthApiResponse> {
  return apiAuthFetch<AuthApiResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiGoogleSignIn(idToken: string): Promise<AuthApiResponse> {
  return apiAuthFetch<AuthApiResponse>("/api/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken }),
  });
}

export async function apiGetMe(): Promise<{ user: AuthUser }> {
  return apiAuthFetch<{ user: AuthUser }>("/api/auth/me");
}

/** Add a password (a Google-only account, with a fresh Google confirm) or
 *  change one (the current password, or the Google confirm). A refusal is a
 *  403 whose message is the reason: `current_password`, `confirm_google`,
 *  `google_mismatch` or `google_invalid`. `access_token` comes back after a
 *  change, which signed out every earlier sign-in. */
export interface SetPasswordResponse {
  ok: true;
  changed: boolean;
  user: AuthUser;
  access_token?: string;
}

export async function apiSetPassword(body: {
  new_password: string;
  current_password?: string;
  google_id_token?: string;
}): Promise<SetPasswordResponse> {
  return apiAuthFetch<SetPasswordResponse>("/api/auth/password", {
    method: "POST",
    body: JSON.stringify(body),
  });
}


// Premium payments (bKash / Nagad Send Money, or a bank transfer by NPSB /
// BEFTN — backend services/payments.py)
export type PayMethod = "bkash" | "nagad" | "bank";
export type BankTransfer = "npsb" | "beftn";
export interface PayMethodInfo {
  key: PayMethod;
  /** The bKash / Nagad number, or the bank account number. */
  number: string;
  /** Bank only. */
  bank_name?: string;
  branch?: string | null;
  account_name?: string | null;
  routing?: string | null;
}
export interface PremiumPlansResponse {
  plans: { key: string; amount: number; days: number }[];
  /** Only methods that are set up on the backend. */
  methods: PayMethodInfo[];
}
export interface PremiumPayment {
  id: string;
  plan: string;
  amount: number;
  days: number;
  method: PayMethod;
  /** bKash / Nagad: the number it came from. Null on a bank transfer. */
  sender: string | null;
  /** Bank transfer only. */
  transfer?: BankTransfer | null;
  account_last4?: string | null;
  reference?: string | null;
  status: "pending" | "accepted" | "revoked";
  /** False while a payment waits for an admin before its days are added. */
  granted: boolean;
  created_at: string | null;
  reviewed_at: string | null;
}

export async function getPremiumPlans(): Promise<PremiumPlansResponse> {
  const res = await fetch(`${getApiUrl()}/api/premium/plans`);
  if (!res.ok) throw new Error(`Plans fetch failed: ${res.status}`);
  return res.json() as Promise<PremiumPlansResponse>;
}

export async function apiSubmitPayment(body: {
  plan: string;
  method: PayMethod;
  sender?: string;
  transfer?: BankTransfer;
  account_last4?: string;
  reference?: string;
}): Promise<{ payment: PremiumPayment; user: AuthUser }> {
  return apiAuthFetch("/api/user/premium/payments", { method: "POST", body: JSON.stringify(body) });
}

/** The free week: all of Premium for 7 days, once (backend `free_week_service.start`).
 *  409 `free_week_used`, 403 `free_week_device`. */
export async function apiStartFreeWeek(body: { src: string; device: string }): Promise<{ ok: boolean; premium_until: string; user: AuthUser }> {
  return apiAuthFetch("/api/user/premium/trial", { method: "POST", body: JSON.stringify(body) });
}

export async function apiGetMyPayments(): Promise<{ ref_code: string; items: PremiumPayment[] }> {
  return apiAuthFetch("/api/user/premium/payments");
}

export interface AdminPayment extends Omit<PremiumPayment, "method" | "sender"> {
  /** bkash / nagad from the pay box; an admin-recorded payment may also be cash / bank / other. */
  method: string;
  /** Empty on an admin-recorded payment with no sender number. */
  sender: string | null;
  user_id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  ref_code: string;
  reason: string | null;
  /** Admin corrections of the plan, oldest first. */
  plan_changes?: { from: string; to: string; at: string | null }[];
  premium_until_after: string | null;
  /** Recorded by an admin from "Give Premium", not submitted by the reader. */
  manual?: boolean;
  note?: string | null;
  created_by?: string | null;
}
export interface AdminPaymentsResponse {
  items: AdminPayment[];
  counts: { pending: number; accepted: number; revoked: number };
  /** Taka this Dhaka calendar month, by status. */
  month: { pending: number; accepted: number };
}


export async function apiGetAdminPayments(status: string): Promise<AdminPaymentsResponse> {
  return apiAuthFetch(`/api/admin/payments?status=${encodeURIComponent(status)}`);
}

export async function apiAcceptPayment(id: string): Promise<{ ok: boolean }> {
  return apiAuthFetch(`/api/admin/payments/${id}/accept`, { method: "POST" });
}

/** Correct the plan of a pending / accepted payment — amount and days follow
 *  it, and granted days move by the difference. */
export async function apiChangePaymentPlan(
  id: string,
  plan: string,
): Promise<{ ok: boolean; plan: string; amount: number; days: number }> {
  return apiAuthFetch(`/api/admin/payments/${id}/plan`, {
    method: "POST",
    body: JSON.stringify({ plan }),
  });
}

export interface AdminUserHit {
  user_id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  created_at: string | null;
  premium_until: string | null;
  is_premium: boolean;
  premium_source: string | null;
  paid_plan: string | null;
  payments: number;
}

/** Accounts by email, phone or name (admin). */
export async function apiAdminSearchUsers(q: string): Promise<{ items: AdminUserHit[] }> {
  return apiAuthFetch(`/api/admin/users/search?q=${encodeURIComponent(q)}`);
}

/** Give an account Premium and record the taka as an accepted payment. */
export async function apiAdminManualPayment(body: {
  user_id: string;
  plan: string;
  days?: number;
  amount?: number;
  method: string;
  sender?: string;
  note?: string;
}): Promise<{ ok: boolean; id: string; plan: string; amount: number; days: number; premium_until: string }> {
  return apiAuthFetch("/api/admin/payments/manual", { method: "POST", body: JSON.stringify(body) });
}

export async function apiRevokePayment(id: string, reason: string): Promise<{ ok: boolean }> {
  return apiAuthFetch(`/api/admin/payments/${id}/revoke`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

/** Per-code watchlist metadata: when the user followed it and the official
 *  close that day. Codes followed before this existed have no entry. */
export interface WatchlistMetaEntry {
  added_at: string;
  price_at_add: number | null;
}
export type WatchlistMeta = Record<string, WatchlistMetaEntry>;

export interface WatchlistResponse {
  codes: string[];
  meta?: WatchlistMeta;
}

export async function apiGetWatchlist(): Promise<WatchlistResponse> {
  return apiAuthFetch<WatchlistResponse>("/api/user/watchlist");
}

export async function apiSetWatchlist(codes: string[]): Promise<WatchlistResponse> {
  return apiAuthFetch<WatchlistResponse>("/api/user/watchlist", {
    method: "PUT",
    body: JSON.stringify({ codes }),
  });
}

/** `restore` carries the meta of codes being re-added after an undo so the
 *  server keeps the original "added on" date + price instead of re-stamping. */
export async function apiAddToWatchlist(
  codes: string[],
  restore?: WatchlistMeta,
): Promise<WatchlistResponse> {
  return apiAuthFetch<WatchlistResponse>("/api/user/watchlist/add", {
    method: "PATCH",
    body: JSON.stringify(restore ? { codes, meta: restore } : { codes }),
  });
}

export async function apiRemoveFromWatchlist(codes: string[]): Promise<WatchlistResponse> {
  return apiAuthFetch<WatchlistResponse>("/api/user/watchlist/remove", {
    method: "PATCH",
    body: JSON.stringify({ codes }),
  });
}

export async function apiVisitWatchlist(): Promise<{ previous_visit_at: string | null }> {
  return apiAuthFetch<{ previous_visit_at: string | null }>("/api/user/watchlist/visit", {
    method: "POST",
  });
}

// ---------------------------------------------------------------------------
// Notifications (web push)
// ---------------------------------------------------------------------------

export interface NotificationPrefs {
  daily_digest: boolean;
  watchlist_alerts: boolean;
  dividends: boolean;
  price_extremes: boolean;
  /** Present on newer backends: price-target hits + portfolio signal flips. */
  price_alerts?: boolean;
  portfolio_signals?: boolean;
  /** Premium watcher on held stocks (record dates, results, category, big drops, yearly lows). */
  portfolio_watch?: boolean;
  /** Premium: the before-the-bell brief on held + followed stocks (2026-10-29). */
  morning_brief?: boolean;
  /** Digest copy language — Bengali by default. */
  language?: "bn" | "en";
}

export interface NotificationState {
  push_enabled: boolean;
  notification_prefs: NotificationPrefs;
  this_device_registered: boolean;
  configured: boolean;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function apiGetNotificationState(endpoint?: string): Promise<NotificationState> {
  const q = endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : "";
  return apiAuthFetch<NotificationState>(`/api/notifications/me${q}`);
}

export async function apiSubscribePush(sub: PushSubscriptionPayload): Promise<NotificationState> {
  return apiAuthFetch<NotificationState>("/api/notifications/subscribe", {
    method: "POST",
    body: JSON.stringify(sub),
  });
}

export async function apiUnsubscribePush(endpoint: string): Promise<NotificationState> {
  return apiAuthFetch<NotificationState>("/api/notifications/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ endpoint }),
  });
}

export async function apiUpdateNotificationPrefs(
  prefs?: Partial<NotificationPrefs>,
  pushEnabled?: boolean,
): Promise<NotificationState> {
  return apiAuthFetch<NotificationState>("/api/notifications/prefs", {
    method: "POST",
    body: JSON.stringify({ prefs, push_enabled: pushEnabled }),
  });
}

/** Result of fanning a push out to a user's devices. */
export interface PushSendResult {
  sent: number;
  expired: number;
  failed: number;
}

/** Fire a real test push to all of the current user's registered devices. */
export async function apiSendTestPush(): Promise<PushSendResult> {
  return apiAuthFetch<PushSendResult>("/api/notifications/test", { method: "POST" });
}

// ---------------------------------------------------------------------------
// Recommendation engine — "Picked for you" + "What to buy next"
// (backend services/recommend.py; one engine for every personal suggestion).
// "Picked for you" runs in explore mode since 2026-11-08: strong companies to
// read about (any price, never one the reader owns or follows, never one on
// today's Buy List); "What to buy next" keeps the Buy check.
// ---------------------------------------------------------------------------

/** A plain {en, bn} pair — every sentence the engine writes comes in both. */
export interface BiText {
  en: string;
  bn: string;
}

/** What ties a pick to the reader: one they own and could add to, one they
 *  follow, a stronger company than a weak one of theirs, the same business as
 *  a good one, a strength their stocks share, a sector they don't have, or
 *  simply one of today's strongest. */
export type ForYouKind =
  | "add_more" | "watched" | "upgrade" | "similar" | "style" | "new_area" | "top";

export interface ForYouItem {
  code: string;
  name: string | null;
  sector: string | null;
  price: number | null;
  change_pct: number | null;
  score: number | null;
  tier: string;
  /** Picked for you: strong all round. What to buy next: the Buy signal's "strong" conviction. */
  strong: boolean;
  kind: ForYouKind;
  /** The reader's own stock this pick is tied to ("Like GP", "Stronger than X"). */
  anchor: string | null;
  tag_en: string;
  tag_bn: string;
  why_en: string;
  why_bn: string;
  /** 2–3 number lines. */
  points: BiText[];
  /** One honest thing to watch. */
  watch: BiText | null;
  signal_reason_en: string | null;
  signal_reason_bn: string | null;
  /** Its strengths on the screener's six questions ("Very good company", …). */
  strengths: BiText[];
  div_yield_pct: number | null;
  conviction: number | null;
  rank_score: number;
  /** Not in the reader's list on the previous day. */
  new: boolean;
  // The case (2026-11-05, the /picked-for-you page): the same parts for every
  // pick. Optional while a backend from before it is still deployed.
  sector_bn?: string | null;
  /** The company's group in the ranking's words ("Mostly strong"). */
  group?: BiText;
  /** Only on "What to buy next"; null on Picked for you (no price verdict there). */
  price_word?: "very_low" | "low" | "fair" | null;
  /** Two or three words for the dashboard's tile. */
  keywords?: (BiText & { tone: "good" | "neutral" })[];
  /** The same four facts for every pick: company · price · profit · cash. */
  facts?: ForYouFact[];
  /** Our fair-price range, only when it agrees with the pick (never on Picked for you). */
  fair?: { low: number; high: number } | null;
  /** Each safety check it passed, with its own figure. */
  checks?: { key: string; label: BiText; value: BiText }[];
}

export interface ForYouFact {
  key: "company" | "price" | "profit" | "cash";
  label: BiText;
  value: BiText;
  note: BiText | null;
  tone: "good" | "neutral" | "watch";
}

export interface ForYouFunnel {
  rated: number;
  /** Left after the first check: a Buy signal today (buy mode) or mostly strong or better (Picked for you). */
  buys: number;
  /** …that pass every safety check. */
  passed: number;
  checks: { key: string; en: string; bn: string; left: number }[];
}

/** How a pick on "Based on your shares" is tied to the reader (backend services/for_you.py). */
export type ForYouPickKind = "stronger" | "like" | "like_other" | "new_business" | "steady_payer" | "starter";
/** The reader's share a group came from: owned, followed, read about, or a gap in their money. */
export type ForYouRel = "own" | "follow" | "read" | "gap";

/** One company on "Based on your shares" (2026-11-18). */
export interface ForYouPick {
  code: string;
  name: string | null;
  sector: string | null;
  sector_bn?: string | null;
  price: number | null;
  change_pct: number | null;
  score: number | null;
  tier: string;
  /** The company's group in the ranking's words ("Mostly strong"). */
  group?: BiText;
  /** Strong all round. */
  strong: boolean;
  kind: ForYouPickKind;
  /** The reader's share it came from ("Stronger than ACI"), null for a gap or the starter list. */
  anchor: string | null;
  rel: ForYouRel | null;
  /** The group it sits in (`ForYouGroup.key`). */
  group_key: string | null;
  tag_en: string;
  tag_bn: string;
  /** Why it fits the reader, in words about their own share. */
  why_en: string;
  why_bn: string;
  /** What it has in common with their share (never a repeat of the sentence). */
  chips: (BiText & { tone: "good" | "neutral" })[];
  /** The small line over the chips ("In common with GP"), null when none. */
  chips_label?: BiText | null;
  conviction: number | null;
  /** Not in the reader's list on the previous day. */
  new: boolean;
}

/** One of the reader's shares (or a gap in their money) and what it led to. */
export interface ForYouGroup {
  key: string;
  rel: ForYouRel;
  anchor: string | null;
  anchor_name: string | null;
  /** Days the reader opened the share's page this month (read groups). */
  days: number | null;
  /** The reason a free reader sees: about their own share, never a pick's name. */
  line: BiText;
  n: number;
  codes: string[];
  /** Each pick's business, shown on a free reader's locked rows. */
  sectors: BiText[];
}

export interface ForYou {
  as_of: string | null;
  /** personal = tied to the reader's shares; generic = no shares yet (the starter list). */
  mode: "personal" | "generic";
  based_on: { held: number; watched: number; read?: number };
  traits?: unknown[];
  funnel: ForYouFunnel;
  groups?: ForYouGroup[];
  items: ForYouPick[];
  /** Strong, well-known companies to start with — free for every reader. */
  starter?: ForYouPick[];
  /** How many picks are new since the previous day. */
  new: number;
  /** The whole list counted — the home bundle carries only the top three items. */
  counts?: { total: number; new: number; own: number; strong: number };
  /** Set when few (or no) stocks pass every check — the bar is never lowered. */
  note: BiText | null;
  /** Companies hidden with "Not for me". */
  hidden?: number;
  buy_list?: { count: number; fits: { code: string; name: string | null }[]; fits_total: number };
}

/** The whole list counted, from `counts` when the backend sends it. */
export function forYouCounts(d: ForYou): { total: number; new: number; own: number; strong: number } {
  if (d.counts) return d.counts;
  return {
    total: d.items.length,
    new: d.items.filter((i) => i.new).length,
    own: 0,
    strong: d.items.filter((i) => i.strong).length,
  };
}

export async function apiGetForYou(): Promise<ForYou> {
  return apiAuthFetch<ForYou>("/api/user/for-you");
}

/** "Not for me": hide a company from the reader's list for 90 days (`undo` puts it back). */
export async function apiHideForYou(code: string, undo = false): Promise<{ hidden: string[] }> {
  return apiAuthFetch<{ hidden: string[] }>(`/api/user/for-you/hide/${encodeURIComponent(code)}`, {
    method: undo ? "DELETE" : "POST",
  });
}

export type BuyNextKind = "swap" | "dividend" | "new_sector" | "spread" | "fit" | "add_more";

export interface BuyNextPick extends Omit<ForYouItem, "kind"> {
  kind: BuyNextKind;
  /** The holding this one could replace (swap ideas only). */
  replaces: string | null;
  /** Example size: whole shares at today's price. */
  suggest: { shares: number; amount: number; target_pct: number } | null;
}

export interface BuyNext {
  as_of: string | null;
  funnel: ForYouFunnel;
  gaps: (BiText & { key: string })[];
  picks: BuyNextPick[];
  /** Buy signals today, and how many of them pass every check. */
  buys: number;
  passed: number;
  /** Set when there are gaps but nothing fills them — never a lower bar. */
  none_reason: BiText | null;
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

export interface PortfolioHolding {
  id: string;
  trading_code: string;
  buy_price: number;
  qty: number;
  added_at: string;
  /** Server-computed Buy More / Sell (else none) — present on GET /api/user/portfolio
   *  (mutation responses return bare holdings; refetch after edits). */
  signal?: HoldingSignalInfo | null;
}

/** One row of the portfolio's history log (`backend/services/portfolio_ledger.py`). */
export type PortfolioLogEntry =
  | { id: string; kind: "buy"; code: string; date: string; qty: number; price: number }
  | { id: string; kind: "sell"; code: string; date: string; qty: number; price: number; avg_cost: number }
  | {
      id: string; kind: "bonus"; code: string; date: string; record_date: string; pct: number;
      qty_before?: number; shares_added?: number; avg_before?: number;
      status: "applied" | "undone" | "dismissed"; auto: boolean;
    }
  | {
      id: string; kind: "dividend"; code: string; date: string; record_date: string; cash_ps: number;
      qty?: number; amount?: number;
      status: "applied" | "undone" | "dismissed"; auto: boolean;
    };

/** An older bonus issue / cash dividend the holding was owed, waiting for the reader's OK. */
export interface CorporateActionSuggestion {
  id: string;
  kind: "bonus" | "dividend";
  code: string;
  record_date: string;
  pct?: number;
  cash_ps?: number;
  auto: boolean;
}

export interface PortfolioSettings {
  /** Brokerage + levies, % of trade value, one side. */
  fee_pct: number;
  /** Tax withheld on cash dividends, %. */
  div_tax_pct: number;
}

export interface PortfolioListItem {
  id: string;
  name: string;
  count: number;
}

export const MAIN_PORTFOLIO_ID = "main";

export interface PortfolioResponse {
  holdings: PortfolioHolding[];
  /** Newer backends only — every field below is optional so an older API never blanks the page. */
  pid?: string;
  name?: string;
  log?: PortfolioLogEntry[];
  suggestions?: CorporateActionSuggestion[];
  settings?: PortfolioSettings;
  portfolios?: PortfolioListItem[];
}

function pidQuery(pid?: string | null): string {
  return pid && pid !== MAIN_PORTFOLIO_ID ? `?pid=${encodeURIComponent(pid)}` : "";
}

export async function apiGetPortfolio(pid?: string | null): Promise<PortfolioResponse> {
  return apiAuthFetch<PortfolioResponse>(`/api/user/portfolio${pidQuery(pid)}`);
}

export async function apiAddHolding(
  data: { trading_code: string; buy_price: number; qty: number },
  pid?: string | null,
): Promise<{ holding: PortfolioHolding; holdings: PortfolioHolding[]; log?: PortfolioLogEntry[] }> {
  return apiAuthFetch(`/api/user/portfolio/holdings${pidQuery(pid)}`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function apiUpdateHolding(
  id: string,
  data: { buy_price?: number; qty?: number },
  pid?: string | null,
): Promise<{ holding: PortfolioHolding; holdings: PortfolioHolding[] }> {
  return apiAuthFetch(`/api/user/portfolio/holdings/${encodeURIComponent(id)}${pidQuery(pid)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function apiDeleteHolding(id: string, pid?: string | null): Promise<{ holdings: PortfolioHolding[] }> {
  return apiAuthFetch(`/api/user/portfolio/holdings/${encodeURIComponent(id)}${pidQuery(pid)}`, {
    method: "DELETE",
  });
}

/** Sell some or all shares — the sale's profit is kept in the log. */
export async function apiSellHolding(
  id: string,
  data: { qty: number; price: number },
  pid?: string | null,
): Promise<{ holdings: PortfolioHolding[]; log: PortfolioLogEntry[]; entry: PortfolioLogEntry }> {
  return apiAuthFetch(`/api/user/portfolio/holdings/${encodeURIComponent(id)}/sell${pidQuery(pid)}`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function apiDeleteLogEntry(entryId: string, pid?: string | null): Promise<PortfolioResponse> {
  return apiAuthFetch(`/api/user/portfolio/log/${encodeURIComponent(entryId)}${pidQuery(pid)}`, {
    method: "DELETE",
  });
}

export async function apiPortfolioAction(
  verb: "apply" | "dismiss" | "undo",
  id: string,
  pid?: string | null,
): Promise<PortfolioResponse> {
  return apiAuthFetch(`/api/user/portfolio/actions/${encodeURIComponent(id)}/${verb}${pidQuery(pid)}`, {
    method: "POST",
  });
}

export async function apiPutPortfolioSettings(data: Partial<PortfolioSettings>): Promise<{ settings: PortfolioSettings }> {
  return apiAuthFetch("/api/user/portfolio/settings", { method: "PUT", body: JSON.stringify(data) });
}

export interface PortfolioHistoryPoint {
  date: string;
  value: number;
  cost?: number;
}

export interface PortfolioHistory {
  /** One row per trading day the daily job ran — grows forward, never backfilled. */
  snapshots: PortfolioHistoryPoint[];
  /** Today's shares priced over the last ~4 months (adjusted closes). */
  replay: PortfolioHistoryPoint[];
  dsex: PortfolioHistoryPoint[];
}

export async function apiGetPortfolioHistory(pid?: string | null): Promise<PortfolioHistory> {
  return apiAuthFetch<PortfolioHistory>(`/api/user/portfolio/history${pidQuery(pid)}`);
}

export interface PortfolioWatchEvent {
  id: string;
  kind: "record" | "results" | "grade" | "category" | "drop" | "low52" | "red_flag" | "answer" | "buylist" | "breakeven" | "price_view" | "sell" | "buy_now";
  code: string;
  level: "good" | "watch" | "bad";
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  day: string;
  created_at: string;
  /** This trading week's free event — open to a free reader (one a week). */
  free?: boolean;
}

export async function apiGetWatchEvents(): Promise<{ events: PortfolioWatchEvent[] }> {
  return apiAuthFetch<{ events: PortfolioWatchEvent[] }>("/api/user/portfolio/watch-events");
}

export async function apiCreatePortfolio(name: string): Promise<{ portfolio: PortfolioListItem; portfolios: PortfolioListItem[] }> {
  return apiAuthFetch("/api/user/portfolio/portfolios", { method: "POST", body: JSON.stringify({ name }) });
}

export async function apiRenamePortfolio(pid: string, name: string): Promise<{ portfolios: PortfolioListItem[] }> {
  return apiAuthFetch(`/api/user/portfolio/portfolios/${encodeURIComponent(pid)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export async function apiDeletePortfolio(pid: string): Promise<{ portfolios: PortfolioListItem[] }> {
  return apiAuthFetch(`/api/user/portfolio/portfolios/${encodeURIComponent(pid)}`, { method: "DELETE" });
}

export interface PortfolioSignalEvent {
  trading_code: string;
  signal: "buy_more" | "sell" | "trim" | "review" | "none";
  prev_signal: string | null;
  changed_at: string | null;
}

/** Recent Buy More / Sell flips on the user's holdings (in-app bell). */
export async function apiGetSignalEvents(): Promise<{ events: PortfolioSignalEvent[] }> {
  return apiAuthFetch<{ events: PortfolioSignalEvent[] }>("/api/user/portfolio/signal-events");
}

// ---------------------------------------------------------------------------
// Logged-in homepage bundle — everything personal in ONE request
// ---------------------------------------------------------------------------

export interface HomeBundle {
  generated_at: string;
  holdings: PortfolioHolding[];
  watchlist: WatchlistResponse;
  alerts: PriceAlert[];
  market_index: MarketIndexData | null;
  near_extremes: NearExtremesData | null;
  /** Calendar record-date rows (cash per share worked out) for the user's codes. */
  dividend_cash: CorporateActionEvent[];
  /** The day's move on the reader's stocks whose record date fell since the
   *  previous close, with the dividend / bonus taken out (2026-11-04). */
  ex_moves?: Record<string, number>;
  /** Results meetings on the reader's stocks in the next two weeks (2026-10-29). */
  results_soon?: UpcomingResult[];
  /** "New on your shares" (2026-11-25): the Updates feed's own newest rows
   *  (a letter's parts and a brief's items left out). The stories, the icon
   *  grid's badges, the swipe slot and Today for you left the home the same
   *  day, and with them `for_you`, `news`, `dividends`, `movers`, `research`,
   *  `buy_list`, `calendar`, `rank_moves`, `new_results`, `brief`,
   *  `week_watch` and `screener`. */
  feed?: HomeFeed | null;
}

export interface HomeFeed {
  items: NotificationItem[];
  unread: number;
  has_shares: boolean;
  /** The "your shares" layer is open: Premium or the 7-day taste. */
  premium: boolean;
}

export interface WeekWatch {
  total: number;
  kinds: { kind: PortfolioWatchEvent["kind"]; count: number }[];
  codes: string[];
  /** How many of them are bad news (Z category, big fall, weak results…). */
  bad: number;
  /** Worst first, at most 8. */
  items: PortfolioWatchEvent[];
  /** The week's free event(s), open to a free reader whatever the cut above. */
  free_items?: PortfolioWatchEvent[];
}

/** Use one of the month's report keys on a share (403 `limit_reached:report_keys` when spent). */
export async function apiOpenReportKey(code: string): Promise<{ status: "ok" | "open" | "premium"; report_keys: import("@/lib/auth").ReportKeys }> {
  return apiAuthFetch(`/api/user/report-keys/${encodeURIComponent(code)}`, { method: "POST" });
}

/** Auth-only (2026-11-30). The newest Dhaka day before today on which this
 *  reader opened the share's page, or null — "since you last looked at it". */
export async function apiGetStockRead(code: string): Promise<{ last: string | null }> {
  return apiAuthFetch(`/api/user/stock-read/${encodeURIComponent(code)}`);
}

/** Auth-only (2026-11-30). Shares this reader opened in the last 60 days, each
 *  with what changed in our analysis since their last look (My shares). */
export async function apiGetReadShares(): Promise<{ items: import("@/lib/last-read").ReadShare[] }> {
  return apiAuthFetch("/api/user/read-shares");
}

/** Auth-only. The dashboard paints from this + `/api/scores` + `/api/market/state`. */
export async function apiGetHomeBundle(): Promise<HomeBundle> {
  return apiAuthFetch<HomeBundle>("/api/user/home");
}

// ---------------------------------------------------------------------------
// Notifications (2026-11-06, replaced the Desk) — `/notifications` + the bell
// ---------------------------------------------------------------------------

/** One line of the Friday letter. */
export interface LetterLine {
  en: string;
  bn: string;
  tone: "good" | "bad" | "neutral";
  url?: string;
  code?: string;
  /** Which share the watcher caught, and what (THE Premium line, step 3):
   *  hidden from a free reader; the count line beside it is free. */
  premium?: boolean;
}

export interface LetterPart {
  key: "shares" | "market" | "risks" | "lists" | "dates" | "reads";
  title_en: string;
  title_bn: string;
  /** The reader's own shares — free; the other three parts are Premium. */
  free: boolean;
  lines: LetterLine[];
}

/** One row of the reader's notifications (backend `notifications.build_feed`). */
export interface NotificationItem {
  id: string;
  /** A watcher kind, or `alert` (a price alert hit), `brief` (9 AM), `letter` (Friday),
   *  `screen` (a saved screen changed: who joined or left and why, Premium). */
  kind: PortfolioWatchEvent["kind"] | "alert" | "brief" | "letter" | "screen" | "rule" | "plan";
  code: string | null;
  level: "good" | "watch" | "bad" | "neutral" | "info";
  /** When it came (ISO). */
  at: string;
  title_en: string;
  title_bn: string;
  body_en: string | null;
  body_bn: string | null;
  url: string;
  /** The week's one watcher event a free reader sees in full (THE Premium
   *  line, step 3); the others are counted by kind. */
  free?: boolean;
  /** A fired watch rule (kind `rule`): which rule (THE Premium line, step 4). */
  rule?: string | null;
  /** The rule was past the reader's cap: the page says only that it fired. */
  paused?: boolean;
  /** A sell alert (kind `sell`, 2026-12-05): the company got worse, the
   *  price went high, or one share grew past a quarter of a portfolio. */
  sell_kind?: "worse" | "price" | "size" | null;
  /** Came after the reader last opened the list. */
  new: boolean;
  /** A brief with several items. */
  items?: { title_en: string; title_bn: string; url: string; level: string }[];
  /** A letter: its week and parts. */
  week?: string;
  parts?: LetterPart[];
}

export interface NotificationsFeed {
  items: NotificationItem[];
  unread: number;
  seen_at: string | null;
  has_shares: boolean;
  premium: boolean;
}

export async function apiGetNotifications(): Promise<NotificationsFeed> {
  return apiAuthFetch<NotificationsFeed>("/api/user/notifications");
}

export async function apiGetUnreadNotifications(): Promise<{ unread: number }> {
  return apiAuthFetch<{ unread: number }>("/api/user/notifications/unread");
}

export async function apiMarkNotificationsSeen(): Promise<{ seen_at: string }> {
  return apiAuthFetch<{ seen_at: string }>("/api/user/notifications/seen", { method: "POST" });
}

// ---------------------------------------------------------------------------
// Price alerts
// ---------------------------------------------------------------------------

export interface PriceAlert {
  id: string;
  trading_code: string;
  target_price: number;
  direction: "above" | "below";
  is_active: boolean;
  created_at: string | null;
  triggered_at: string | null;
  triggered_price: number | null;
}

export interface AlertsResponse {
  alerts: PriceAlert[];
}

export async function apiGetAlerts(): Promise<AlertsResponse> {
  return apiAuthFetch<AlertsResponse>("/api/user/alerts");
}

export async function apiCreateAlert(data: {
  trading_code: string;
  target_price: number;
}): Promise<{ alert: PriceAlert; alerts: PriceAlert[] }> {
  return apiAuthFetch("/api/user/alerts", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function apiUpdateAlert(
  id: string,
  data: { target_price: number },
): Promise<{ alert: PriceAlert; alerts: PriceAlert[] }> {
  return apiAuthFetch(`/api/user/alerts/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function apiRearmAlert(
  id: string,
): Promise<{ alert: PriceAlert; alerts: PriceAlert[] }> {
  return apiAuthFetch(`/api/user/alerts/${id}/rearm`, {
    method: "POST",
  });
}

export async function apiDeleteAlert(id: string): Promise<{ alerts: PriceAlert[] }> {
  return apiAuthFetch(`/api/user/alerts/${id}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Visit tracking
// ---------------------------------------------------------------------------

export async function apiAuthPing(
  path?: string,
  extra?: { standalone?: boolean; platform?: string },
): Promise<void> {
  const token = getToken();
  if (!token) return;
  const body: Record<string, unknown> = {};
  if (path) body.path = path;
  if (extra?.standalone) body.standalone = true;
  if (extra?.platform) body.platform = extra.platform;
  const hasBody = Object.keys(body).length > 0;
  try {
    const res = await fetch(`${getApiUrl()}/api/auth/ping`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
      },
      ...(hasBody ? { body: JSON.stringify(body) } : {}),
    });
    // Sliding sign-in: a token older than a day comes back renewed. Store it
    // only if the reader is still on the token we sent (not signed out or
    // signed in as someone else while the ping was in flight).
    if (res.ok) {
      const data = (await res.json()) as { access_token?: string };
      if (data.access_token && getToken() === token) setToken(data.access_token);
    }
  } catch {
    // fire-and-forget
  }
}

export async function apiTrackStockVisit(code: string): Promise<void> {
  if (!code) return;
  try {
    await fetch(`${getApiUrl()}/api/stock-visit/${code.toUpperCase()}`, {
      method: "POST",
      keepalive: true,
    });
  } catch {
    // fire-and-forget
  }
}

// ---------------------------------------------------------------------------
// Popular stocks
// ---------------------------------------------------------------------------

export interface PopularStockItem {
  rank: number;
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  visits_total: number;
  ltp: number | null;
  change_pct: number | null;
  score: number | null;
  tier: string | null;
}

export interface PopularStocksResponse {
  as_of: string;
  items: PopularStockItem[];
}

export async function getPopularStocks(): Promise<PopularStocksResponse> {
  return apiFetch<PopularStocksResponse>("/api/popular-stocks", 86400);
}

// ---------------------------------------------------------------------------
// Trending Stocks (7-day momentum composite; endpoint remains /api/top-20)
// ---------------------------------------------------------------------------

export interface Top20Item {
  rank: number;
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  ltp: number | null;
  return_7d_pct: number | null;
  rs_vs_dsex_pct: number | null;
  volume_ratio: number | null;
  avg_turnover_7d_mn: number | null;
  up_days_7d: number;
  days_counted: number;
  pct_in_52w_range: number | null;
  composite_score: number;
  rationale: string;
}

export interface Top20Response {
  generated_at: string;
  as_of_date: string | null;
  market_condition: "rising" | "falling" | "sideways" | "unknown" | string;
  dsex_7d_change_pct: number | null;
  universe_size: number;
  items: Top20Item[];
}

export async function getTop20(): Promise<Top20Response> {
  return apiFetch<Top20Response>("/api/top-20", 86400);
}

// ---------------------------------------------------------------------------
// TopStockBD Tips — ~10 plain-English fundamental tips, refreshed daily
// (only the admin page reads them since TopStock AI was removed, 2026-11-23)
// ---------------------------------------------------------------------------

export interface DailyTipFact {
  label: string;
  value: string;
}

export interface DailyTip {
  category: string;
  text: string;
  facts?: DailyTipFact[];
  why?: string | null;
  /** `why` in everyday Bengali. */
  why_bn?: string | null;
  conviction?: number;
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  metric_label: string | null;
  metric_value: number | null;
  ltp: number | null;
}

// ---------------------------------------------------------------------------
// Feedback (reviews)
// ---------------------------------------------------------------------------

export interface FeedbackSubmit {
  rating?: number; // 1-5, optional — comment-only feedback is allowed
  comment?: string;
  source?: "homepage" | "popup" | "payment";
  page?: string;
}

/** Public — works logged-in or logged-out. Sends the bearer token when present
 *  so the admin view can attribute the review to a user. */
export async function apiSubmitFeedback(
  payload: FeedbackSubmit,
): Promise<{ ok: boolean; id?: string }> {
  const token = getToken();
  const res = await fetch(`${getApiUrl()}/api/feedback`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Feedback failed: ${res.status}`;
    try {
      const b = await res.json();
      if (typeof b?.detail === "string") detail = b.detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json() as Promise<{ ok: boolean; id?: string }>;
}

export interface AdminFeedbackItem {
  id: string;
  rating: number | null;
  comment: string | null;
  source: string;
  page: string | null;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  /** Approved for public display on the landing page. */
  featured: boolean;
  created_at: string;
}

export interface AdminFeedbackStats {
  total: number;
  average: number | null;
  distribution: Record<string, number>; // "1".."5" -> count
  with_comment: number;
  featured: number;
}

export interface AdminFeedbackResponse {
  stats: AdminFeedbackStats;
  items: AdminFeedbackItem[];
}

export async function apiGetAdminFeedback(): Promise<AdminFeedbackResponse> {
  return apiAuthFetch<AdminFeedbackResponse>("/api/admin/feedback");
}

/** Reviews and finished survey answers since this admin last opened each tab. */
export interface AdminFeedbackUnseen {
  reviews: number;
  survey: number;
  total: number;
  reviews_since: string;
  survey_since: string;
}

export async function apiGetFeedbackUnseen(): Promise<AdminFeedbackUnseen> {
  return apiAuthFetch<AdminFeedbackUnseen>("/api/admin/feedback/unseen");
}

export async function apiMarkFeedbackSeen(what: "reviews" | "survey"): Promise<{ ok: boolean }> {
  return apiAuthFetch("/api/admin/feedback/seen", { method: "POST", body: JSON.stringify({ what }) });
}

// ---------------------------------------------------------------------------
// The reader survey (backend/routers/survey.py, lib/survey.ts)
// ---------------------------------------------------------------------------

export async function apiGetSurvey(): Promise<SurveyState> {
  return apiAuthFetch<SurveyState>("/api/user/survey");
}

/** shown · later · never — the pop-up's own state on the account. */
export async function apiSurveyEvent(action: "shown" | "later" | "never"): Promise<{ state: string; shows: number }> {
  return apiAuthFetch("/api/user/survey/event", { method: "POST", body: JSON.stringify({ action }) });
}

export interface SurveySaveBody {
  /** Answers to merge in; null clears one. */
  answers: Record<string, SurveyAnswerValue | null>;
  step: number;
  finish?: boolean;
  contact?: boolean;
  lang?: "en" | "bn";
  device?: { mobile: boolean; browser: string; standalone: boolean; width: number };
  from_path?: string;
}

export async function apiSaveSurvey(body: SurveySaveBody): Promise<{ status: string; answers: SurveyAnswers; step: number }> {
  return apiAuthFetch("/api/user/survey", { method: "PATCH", body: JSON.stringify(body) });
}

export interface AdminSurveyChoice { key: string | number; n: number; pct: number | null; by: Record<string, number> }
export interface AdminSurveyQuestion { n: number; n_by: Record<string, number>; choices: AdminSurveyChoice[] }
export interface AdminSurveyFunnel { shown: number; started: number; finished: number }
export interface AdminSurveyRenew {
  segment: string; ends_on: string | null; plan: string | null; worth: string | null;
  continue: string | null; next_plan: string | null; stay: string[]; ended_why: string | null;
  renewed: boolean; contact: boolean; name: string | null; email: string | null; phone: string | null;
}
export interface AdminSurveyText {
  segment: string; at: string | null; lang: string | null;
  device: { mobile?: boolean; browser?: string; standalone?: boolean; width?: number };
  years: string | null; problems: string[]; like_text: string | null; problem_text: string | null; wish_text: string | null;
  contact: boolean; name: string | null; email: string | null; phone: string | null;
}
export interface AdminSurveyResponse {
  round: string;
  everyone_from: string;
  closes_on: string;
  generated_at: string;
  funnel: AdminSurveyFunnel & { by: Record<string, AdminSurveyFunnel> };
  stops: Record<string, number>;
  very_disappointed_pct: number | null;
  questions: Record<string, AdminSurveyQuestion>;
  price: {
    n_good: number; n_high: number; wont_pay: number; good_mid: number | null; high_mid: number | null;
    rows: { price: number; good_pct: number | null; too_pct: number | null }[];
    by_segment: Record<string, { n: number; good_mid: number | null; high_mid: number | null }>;
  };
  renew: AdminSurveyRenew[];
  said_yes: number;
  said_yes_renewed: number;
  texts: AdminSurveyText[];
  rows: Record<string, string | number | boolean>[];
  columns: string[];
}

export async function apiGetAdminSurvey(): Promise<AdminSurveyResponse> {
  return apiAuthFetch<AdminSurveyResponse>("/api/admin/survey");
}

/** Approve / un-approve one review for public display on the landing page.
 *  Nothing a user writes goes public until it is featured here. */
export async function apiFeatureFeedback(
  id: string,
  featured: boolean,
): Promise<{ ok: boolean; id: string; featured: boolean }> {
  return apiAuthFetch(`/api/admin/feedback/${id}/feature`, {
    method: "POST",
    body: JSON.stringify({ featured }),
  });
}

// ---------------------------------------------------------------------------
// Public trust signals (landing page)
// ---------------------------------------------------------------------------

export interface Testimonial {
  name: string | null;
  rating: number | null;
  comment: string;
  date: string | null;
}

export interface TrustStats {
  user_count: number;
  review_count: number;
  review_average: number | null;
  testimonials: Testimonial[];
}

/** Real, checkable numbers for the landing page's trust block. Carries no
 *  performance or accuracy claim — by design.
 *
 *  Revalidates daily to keep the landing page on its own 1-day ISR cadence (the
 *  route inherits the shortest revalidate among its fetches). It also carries
 *  the `market-data` tag, so the scraper's revalidate hook refreshes it with
 *  everything else, and an admin publishing a review can purge it the same way. */
export async function getTrust(): Promise<TrustStats> {
  return apiFetch<TrustStats>("/api/trust", 86400);
}

// ---------------------------------------------------------------------------
// Admin analytics (the short page, 2026-11-13 — backend usage_analytics_service)
// ---------------------------------------------------------------------------

export interface AdminGroupFigures {
  accounts: number;
  active_7d: number;
  active_7d_pct: number;
  active_30d: number;
  median_days: number;   // active days in 30, among readers active in 30
  follow_pct: number;
  portfolio_pct: number;
  push_pct: number;
  at_cap?: number;       // free only: at the free watchlist cap
}

export interface AdminEnding {
  name: string | null;
  contact: string | null;
  plan: "paid" | "gifted" | "free_week";
  until: string;         // YYYY-MM-DD (Dhaka)
  days_left: number;
  seen_7d: boolean;
  push: boolean;
}

/** GET /api/admin/analytics — the whole short page. */
export interface AdminAnalyticsResponse {
  generated_at: string;
  build_seconds?: number;
  admins_left_out: number;
  tiles: {
    accounts: number;
    new_today: number;
    new_7d: number;
    active_today: number;
    active_7d: number;
    active_30d: number;
    premium: number;
    paying: number;
    given: number;
    /** On the free week now (free_week.py). Missing on an older backend. */
    free_week?: number;
    money_month: number;
    payments_month: number;
  };
  growth: { date: string; signups: number; active: number }[]; // 30 Dhaka days, oldest first
  came_back: { eligible: number; returned: number; pct: number };
  premium: {
    paying: number;
    given: number;
    /** The free week: started, on it now, ended without buying, bought a plan, where starts came from. */
    free_week?: {
      started: number;
      on_now: number;
      started_7d: number;
      ended: number;
      bought: number;
      bought_pct: number;
      sources: { src: string; n: number }[];
    };
    pending: number;
    lapsed_30d: number;
    money_month: number;
    month_payments: number;
    money_total: number;
    payments: number;
    buyers: number;
    repeat_buyers: number;
    new_buyers_30d: number;
    /** Paying members by the plan they bought last (1 month, 6 months, 1 year, ৳99 month, other). */
    plans?: { key: string; label: string; members: number }[];
    /** What happened when each bought plan ran out (renewed, moved up / down, lapsed). */
    renewals?: { wait_days: number; plans: AdminRenewalRow[]; total: AdminRenewalRow };
    ending: AdminEnding[];  // Premium ending in the next 14 days
  };
  groups: { free: AdminGroupFigures; premium: AdminGroupFigures };
  areas: { key: string; label: string; free: number; premium: number; free_pct: number; premium_pct: number }[];
  stocks: { code: string; users: number; views: number }[];
}

/** One plan's renewals: each payment of that plan, by what came after it ran out. */
export interface AdminRenewalRow {
  key: string;
  label: string;
  renewed: number;   // paid again for the same length
  up: number;        // paid again for a longer plan
  down: number;      // paid again for a shorter plan
  early: number;     // of those, paid before the plan ran out
  lapsed: number;    // ended more than wait_days ago, no payment since
  waiting: number;   // ended within wait_days, no payment yet
  running: number;   // still running, no payment after it yet
  kept: number;      // renewed + up + down
  decided: number;   // kept + lapsed
  rate: number | null; // kept / decided, in %
  to: { key: string; label: string; n: number }[]; // which plan they paid for next
}

export async function apiGetAdminAnalytics(fresh = false): Promise<AdminAnalyticsResponse> {
  return apiAuthFetch<AdminAnalyticsResponse>(`/api/admin/analytics${fresh ? "?fresh=true" : ""}`);
}

// ---------------------------------------------------------------------------
// Admin — Email campaigns (re-engagement)
// ---------------------------------------------------------------------------

export type CampaignSegment = "portfolio" | "watchlist" | "cold";

export interface CampaignAudience {
  inactive_days: number;
  eligible: number;
  by_segment: Record<CampaignSegment, number>;
  opted_out: number;
  no_email: number;
}

export async function apiGetCampaignAudience(inactiveDays: number): Promise<CampaignAudience> {
  return apiAuthFetch<CampaignAudience>(`/api/admin/campaigns/audience?inactive_days=${inactiveDays}`);
}

/** Returns the rendered email HTML (text) for an in-iframe preview. */
export async function apiPreviewCampaign(segment: CampaignSegment): Promise<string> {
  const token = getToken();
  const res = await fetch(
    `${getApiUrl()}/api/admin/campaigns/preview?segment=${encodeURIComponent(segment)}`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  if (res.status === 401) { logout(); throw new Error("AUTH_EXPIRED"); }
  if (!res.ok) throw new Error(`Preview failed: ${res.status}`);
  return res.text();
}

export interface CampaignTestResult { ok: boolean; to: string; message_id: string; }

export async function apiSendTestEmail(
  segment: CampaignSegment,
  toEmail?: string,
): Promise<CampaignTestResult> {
  return apiAuthFetch<CampaignTestResult>("/api/admin/campaigns/test", {
    method: "POST",
    body: JSON.stringify({ segment, to_email: toEmail || undefined }),
  });
}

export interface CampaignSendResult { campaign_id: string; eligible: number; started: boolean; }

export async function apiSendCampaign(payload: {
  name?: string;
  segments?: CampaignSegment[];
  inactive_days: number;
  limit?: number;
}): Promise<CampaignSendResult> {
  return apiAuthFetch<CampaignSendResult>("/api/admin/campaigns/send", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface CampaignStats {
  campaign_id: string;
  status: string;
  eligible: number | null;
  sent: number;
  failed: number;
  opened: number;
}

export async function apiGetCampaignStats(campaignId: string): Promise<CampaignStats> {
  return apiAuthFetch<CampaignStats>(`/api/admin/campaigns/${encodeURIComponent(campaignId)}/stats`);
}

// ---------------------------------------------------------------------------
// Admin — Daily market email (one shared email, auto-selected audience)
// ---------------------------------------------------------------------------

export interface DailyBuy {
  code: string;
  name: string | null;
  change_pct: number | null;
  strength: string | null;
  /** True when this code wasn't on yesterday's buy list. */
  is_new: boolean;
}

/** One block of today's mail and whether it found anything to say. */
export interface DailyBlock {
  key: string;
  label: string;
  detail: string;
  ok: boolean;
}

export interface DailyAudience {
  eligible: number;
  in_cooldown: number;
  ready: number;
  selected: number;
  cap: number;
  lapsed_days: number;
  cooldown_days: number;
}

export interface DailyOverview {
  campaign_id: string;
  date_label: string;
  subject: string;
  preheader: string;
  mood: string;
  buys: DailyBuy[];
  buys_total: number;
  blocks: DailyBlock[];
  audience: DailyAudience;
  already_sent: number;
}

export async function apiGetDailyEmail(cap = 300): Promise<DailyOverview> {
  return apiAuthFetch<DailyOverview>(`/api/admin/campaigns/daily?cap=${cap}`);
}

/** Returns the rendered daily-email HTML (text) for an in-iframe preview. */
export async function apiPreviewDailyEmail(): Promise<string> {
  const token = getToken();
  const res = await fetch(`${getApiUrl()}/api/admin/campaigns/daily/preview`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) { logout(); throw new Error("AUTH_EXPIRED"); }
  if (!res.ok) throw new Error(`Preview failed: ${res.status}`);
  return res.text();
}

export async function apiSendDailyTest(toEmail?: string): Promise<CampaignTestResult> {
  return apiAuthFetch<CampaignTestResult>("/api/admin/campaigns/daily/test", {
    method: "POST",
    body: JSON.stringify({ to_email: toEmail || undefined }),
  });
}

export interface DailySendResult { campaign_id: string; will_send: number; started: boolean; }

export async function apiSendDailyEmail(payload: { subject?: string; cap?: number }): Promise<DailySendResult> {
  return apiAuthFetch<DailySendResult>("/api/admin/campaigns/daily/send", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// Admin — Score Adjustments
// ---------------------------------------------------------------------------

export interface ScoreAdjustment {
  trading_code: string;
  pct: number;
  reason: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export async function apiAdminListScoreAdjustments(): Promise<{ adjustments: ScoreAdjustment[] }> {
  return apiAuthFetch<{ adjustments: ScoreAdjustment[] }>("/api/admin/score-adjustments");
}

export interface AdminScoreRow {
  trading_code: string;
  company_name: string | null;
  sector: string | null;
  score: number | null;
  base_score: number | null;
  adjustment_pct: number;
  reason: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export async function apiAdminListScores(): Promise<{ items: AdminScoreRow[] }> {
  return apiAuthFetch<{ items: AdminScoreRow[] }>("/api/admin/scores");
}

async function adminMutate<T>(path: string, init: RequestInit): Promise<T> {
  const token = getToken();
  if (!token) throw new Error("AUTH_EXPIRED");
  const res = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401) {
    logout();
    throw new Error("AUTH_EXPIRED");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.detail || body?.error || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiAdminUpsertScoreAdjustment(payload: {
  trading_code: string;
  pct: number;
  reason?: string | null;
}): Promise<{ adjustment: ScoreAdjustment }> {
  return adminMutate<{ adjustment: ScoreAdjustment }>("/api/admin/score-adjustment", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiAdminDeleteScoreAdjustment(trading_code: string): Promise<{ deleted: boolean }> {
  return adminMutate<{ deleted: boolean }>(
    `/api/admin/score-adjustment?trading_code=${encodeURIComponent(trading_code)}`,
    { method: "DELETE" },
  );
}

// ---------------------------------------------------------------------------
// Admin — Daily Tips curation (remove / restore a stock from the tip list)
// ---------------------------------------------------------------------------

export interface AdminTipExclude {
  trading_code: string;
  company_name: string | null;
  reason: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export interface AdminDailyTipsState {
  date: string | null;
  tips: DailyTip[];
  excludes: AdminTipExclude[];
}

export async function apiAdminGetDailyTips(): Promise<AdminDailyTipsState> {
  return apiAuthFetch<AdminDailyTipsState>("/api/admin/daily-tips");
}

async function adminEditTips(
  method: "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<AdminDailyTipsState> {
  const token = getToken();
  if (!token) throw new Error("AUTH_EXPIRED");
  const res = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (res.status === 401) {
    logout();
    throw new Error("AUTH_EXPIRED");
  }
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b?.detail || b?.error || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<AdminDailyTipsState>;
}

/** Remove a stock from the tips (blacklist + regenerate). Revalidates homepage. */
export async function apiAdminExcludeTip(trading_code: string, reason?: string): Promise<AdminDailyTipsState> {
  return adminEditTips("POST", "/api/admin/edit-tips", { trading_code, reason: reason || null });
}

/** Restore a previously-excluded stock. Revalidates homepage. */
export async function apiAdminRestoreTip(trading_code: string): Promise<AdminDailyTipsState> {
  return adminEditTips("DELETE", `/api/admin/edit-tips?trading_code=${encodeURIComponent(trading_code)}`);
}

// ---- Watchlist glance board (Premium screen; the payload ships to everyone) ----

export interface GlanceRisk {
  key: string;
  en: string;
  bn: string;
}

export interface GlanceRow {
  code: string;
  name: string;
  price: number | null;
  change_pct: number | null;
  score: number | null;
  /** The yearly high / low (optional: older backends don't send them). */
  hi52?: number | null;
  lo52?: number | null;
  fair: {
    low: number | null;
    high: number | null;
    /** null when the yardsticks disagree with the verdict. */
    center: number | null;
    stance: "cheap" | "fair" | "expensive" | null;
    confidence: "low" | "medium" | "high" | null;
    /** Price vs the estimate's centre, %: below 0 = under the estimate. */
    gap_pct: number | null;
    estimates_disagree: boolean;
  } | null;
  signal: {
    signal: "buy" | "sell" | "none";
    strength: "strong" | "normal" | null;
    reason_key: string | null;
    reason_en: string | null;
    reason_bn: string | null;
    /** Set only when the stock is held back for sitting near its yearly high. */
    buy_below: number | null;
  };
  event: {
    kind: "record" | "agm";
    date: string;
    days_left: number | null;
    buy_by?: string | null;
    buy_days_left?: number | null;
    cash_per_share?: number | null;
    yield_pct?: number | null;
    stock_pct?: number | null;
    more: number;
  } | null;
  risks: GlanceRisk[];
  /** This year's profit against last year's, % (the portfolio report). */
  profit_change_pct?: number | null;
  /** "Is it safe?" for its cash dividend (the dividend calendar's rule). */
  safety?: {
    level: "safe" | "watch" | "risk";
    word_en: string;
    word_bn: string;
    line_en: string;
    line_bn: string;
  } | null;
  /** The stock report's warning signs: counts, and the serious ones in words. */
  warnings?: { red: number; amber: number; items: GlanceRisk[] } | null;
  /** Where the stock page's price word turns, on today's figures: "low" at or
   *  under `low_below`, "high" over `high_above` (null = no price reaches that
   *  word). Null for a loss-maker. (2026-11-05) */
  price_lines?: PriceLines | null;
}

export interface PriceLines {
  low_below: number | null;
  high_above: number | null;
}

export async function getWatchlistGlance(codes: string[]): Promise<GlanceRow[]> {
  if (!codes.length) return [];
  const res = await fetch(`${getApiUrl()}/api/watchlist/glance?codes=${encodeURIComponent(codes.join(","))}`);
  if (!res.ok) throw new Error(`glance ${res.status}`);
  const data = (await res.json()) as { rows: GlanceRow[] };
  return data.rows ?? [];
}

/** The glance rows for a server-rendered page (the sample portfolios), with
 *  the page's ISR cache instead of a fresh read. */
export async function getGlanceCached(codes: string[], revalidate = 3600): Promise<GlanceRow[]> {
  if (!codes.length) return [];
  const data = await apiFetch<{ rows: GlanceRow[] }>(`/api/watchlist/glance?codes=${encodeURIComponent(codes.join(","))}`, revalidate);
  return data.rows ?? [];
}

/** A dividend-calendar row on a followed code (free fields only). */
export type WatchCalendarRow = Pick<
  CorporateActionEvent,
  | "trading_code" | "company_name" | "dividend_type" | "cash_pct" | "stock_pct" | "cash_per_share"
  | "yield_pct" | "declaration_date" | "record_date" | "agm_date" | "amended" | "is_no_dividend"
>;

/** Everything new and coming on the followed codes (backend
 *  services/watchlist_updates.py, 2026-10-30). Free facts only — the watchlist
 *  page is the same for every reader; the free cap is the catch. */
export interface WatchlistUpdates {
  as_of: string;
  /** The last trading day in the prices (absent from an older backend). */
  price_date?: string | null;
  /** Reports posted in the last 30 days (no "what it means"). */
  results: LatestResultRow[];
  /** Results meetings in the next two weeks (no "what to expect"). */
  coming_results: Pick<UpcomingResult, "code" | "name" | "date" | "days" | "purpose" | "period_end" | "label_en" | "label_bn">[];
  record_dates: WatchCalendarRow[];
  agms: WatchCalendarRow[];
  /** Dividends declared in the last 45 days. */
  declared: WatchCalendarRow[];
  /** Grade changes in the last 30 days, newest first. */
  grades: Record<string, { date: string; from_tier: TierKey; to_tier: TierKey; from_score: number | null; to_score: number | null }[]>;
  ranges: Record<string, { hi: number | null; lo: number | null }>;
}

export async function getWatchlistUpdates(codes: string[]): Promise<WatchlistUpdates | null> {
  if (!codes.length) return null;
  const res = await fetch(`${getApiUrl()}/api/watchlist/updates?codes=${encodeURIComponent(codes.join(","))}`);
  if (!res.ok) throw new Error(`watchlist updates ${res.status}`);
  return (await res.json()) as WatchlistUpdates;
}

// ---------------------------------------------------------------------------
// The stock screener (backend services/screener.py, rebuilt 2026-11-01,
// Premium since 2026-11-14): goals, filters on public figures and our own
// analysis. `GET /api/screener` ships every scored company's figures; the page
// filters, counts and sorts them in the browser (lib/screener.ts). Anyone sees
// how many shares match; which ones is Premium (screen-only). Saving a screen
// is Premium (403 limit_reached:custom_lists).
// ---------------------------------------------------------------------------

export type ScreenerUnit = "taka" | "pct" | "x" | "crore" | "lakh" | "paid" | "days";

export interface ScreenerFilterDef {
  key: string;
  group: string;
  /** range = a figure between two bounds · set = one of some values. */
  kind: "range" | "set";
  /** Plain name, on the filter sheet and in the menu. */
  name_en: string;
  name_bn: string;
  /** Column head and chip. */
  short_en: string;
  short_bn: string;
  help_en: string;
  help_bn: string;
  unit: ScreenerUnit;
  /** The market word, shown small after the plain name ("P/E"). */
  term: string | null;
  decimals: number;
  /** A figure that can go either way (today's change, profit change). */
  signed: boolean;
  /** Higher is the better end, so the column sorts high to low first. */
  high_good: boolean;
  /** Our own analysis (a gold chip): no other DSE site has it. */
  ours: boolean;
  /** False = not offered in "Add a filter" (today's change, our score: they still sort). */
  menu: boolean;
  presets: { min: number | null; max: number | null; en: string; bn: string }[];
  options: { value: string; en: string; bn: string }[];
}

export interface ScreenerFilter {
  key: string;
  min?: number | null;
  max?: number | null;
  in?: string[];
}

export interface ScreenerSpec {
  v: 2;
  filters: ScreenerFilter[];
  sort: string;
  dir: "asc" | "desc";
  /** On a saved screen made on the one-page screener (2026-11-14): the lists
   *  picked, the reader's own filters and the safety switch, so it reopens as
   *  it was made. `filters` is what runs. */
  lists?: string[];
  own?: ScreenerFilter[];
  safe?: boolean;
}

export interface ScreenerReady {
  id: string;
  title_en: string;
  title_bn: string;
  blurb_en: string;
  blurb_bn: string;
  spec: ScreenerSpec;
  /** The figure a card shows beside each share. */
  metric: string;
  /** One of "our lists" (2026-11-14): a tile, Premium. The others only load from `?ready=` (old links). */
  goal?: boolean;
  /** A simple list on public figures alone (2026-11-23: 52-week high, lowest P/E …): a tile. Premium like our lists (2026-11-24). */
  basic?: boolean;
}

export interface ScreenerUniverse {
  groups: { key: string; en: string; bn: string }[];
  filters: ScreenerFilterDef[];
  ready: ScreenerReady[];
  max_filters: number;
  /** The price day the figures are from. */
  as_of: string | null;
  /** Filter keys (then lo52, hi52, low_below, high_above, buy_by), in the order each row carries its figures. */
  cols: string[];
  /** [code, name, figure per `cols` …] — one per scored company. */
  rows: (string | number | null)[][];
  /** Who joined and left each list with a card this week (2026-11-23), by
   *  list id; absent on an older backend, and for a list with nothing stored
   *  before today. */
  changes?: Record<string, ScreenerListChange>;
}

/** One list's week: against the last close before the week began (`since`). */
export interface ScreenerListChange {
  since: string;
  /** Codes on the list today that weren't on it then, in the list's order. */
  joined: string[];
  /** On it then, gone today, with the filter it fails now in words. */
  left: { code: string; name: string; en: string; bn: string }[];
  /** Today swapped most of the list at once (our rules changed): no changes shown. */
  rebuilt?: boolean;
}

/** How long the screener page waits for `/api/screener`: a cold backend builds
 *  every company's facts plus four lookups (cash behind profit, owners'
 *  trades, record dates, warnings) before it answers. */
const SCREENER_TIMEOUT_MS = 120_000;

/** The whole screener for the server render (ISR). */
export async function getScreener(): Promise<ScreenerUniverse> {
  return apiFetch("/api/screener", 900, [MARKET_DATA_TAG], SCREENER_TIMEOUT_MS);
}

/** A share on a saved-screen card or a homepage card. */
export interface ScreenerStock {
  code: string;
  name: string | null;
  price: number | null;
  change_pct: number | null;
  /** The figure that put it there ("Yield 7.2%"), on the homepage card. */
  metric?: BiText | null;
}

export interface SavedCustomList {
  id: string;
  name: string;
  /** A screener spec, or the old checks of a screen saved before 2026-11-01. */
  spec: ScreenerSpec | { checks: { key: string; value: unknown }[]; sort?: string };
  summary: { key: string; en: string; bn: string }[];
  alerts: boolean;
  /** Who joined / left at the last check, each with why in one line (screens saved after 2026-11-14). */
  joined: { code: string; name: string; why_en?: string | null; why_bn?: string | null }[];
  left: { code: string; name: string; why_en?: string | null; why_bn?: string | null }[];
  changed_on: string | null;
  created_at: string | null;
  updated_at: string | null;
  passed?: number;
  top?: ScreenerStock[];
  /** Its sector left the DSE list — the reader has to edit it. */
  broken?: boolean;
  /** Saved before the 2026-11-01 screener: it opens as the closest filters,
   *  and `dropped` names the old checks no public figure covers. */
  legacy?: boolean;
  filters_spec?: ScreenerSpec;
  dropped?: { key: string; en: string; bn: string }[];
}

/** One ready-made screen, run — the homepage "Find stocks your way" card. */
export interface ScreenerReadyCard {
  id: string;
  title_en: string;
  title_bn: string;
  blurb_en: string;
  blurb_bn: string;
  /** Its filters in words. */
  words: { key: string; en: string; bn: string }[];
  passed: number;
  universe: number;
  top: ScreenerStock[];
}

/** A saved screen as of its last daily check (no live run). */
export interface ScreenerSaved {
  id: string;
  name: string;
  /** Companies passing at the last check; null before the first one. */
  passed: number | null;
  checked_on: string | null;
  /** Who joined at that check. */
  new_today: { code: string; name: string }[];
}

export async function apiGetCustomLists(): Promise<{ lists: SavedCustomList[]; can_save: boolean }> {
  return apiAuthFetch("/api/user/custom-lists");
}

export async function apiCreateCustomList(name: string, spec: ScreenerSpec, alerts = true): Promise<{ list: SavedCustomList }> {
  return apiAuthFetch("/api/user/custom-lists", { method: "POST", body: JSON.stringify({ name, spec, alerts }) });
}

export async function apiUpdateCustomList(
  id: string,
  patch: { name?: string; spec?: ScreenerSpec; alerts?: boolean },
): Promise<{ list: SavedCustomList }> {
  return apiAuthFetch(`/api/user/custom-lists/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
}

export async function apiDeleteCustomList(id: string): Promise<{ ok: boolean }> {
  return apiAuthFetch(`/api/user/custom-lists/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Portfolio builder (2026-11-23, signed in only; types in lib/portfolio-builder.ts)
// ---------------------------------------------------------------------------

/** Build a plan and keep it. A free reader's second build is
 *  `403 limit_reached:portfolio_builder`. */
export async function apiBuildPortfolio(answers: BuilderAnswers): Promise<BuildResult> {
  return apiAuthFetch("/api/user/portfolio-builder", { method: "POST", body: JSON.stringify(answers) });
}

export async function apiGetBuilderPlans(): Promise<KeptPlans> {
  return apiAuthFetch("/api/user/portfolio-builder");
}

export async function apiGetBuilderPlan(id: string): Promise<KeptPlan> {
  return apiAuthFetch(`/api/user/portfolio-builder/${encodeURIComponent(id)}`);
}
