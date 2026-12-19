/**
 * The stock report (2026-10-28) — the `report` field of `GET /api/company/:code`,
 * built by `backend/services/stock_report.py` (pure) + `stock_report_service.py`.
 *
 * The page (2026-10-30 rebuild): the answer card (should you buy it today?
 * one answer from three lights), then four chapters, one per question
 * (`REPORT_CHAPTERS`), each a list of plain questions answered with a word,
 * a picture and one line, then Our view. The backend's sections feed those
 * questions.
 *
 * All of it is Premium since 2026-11-01: a free reader sees the price, the
 * chart, one Premium card and the data room; the report sits in the HTML
 * under one lock (`ReportGate`) and opens in place for Premium, today's free
 * report and a report key. The per-field "free" / "Premium" notes below are
 * from the 2026-10-28 plan and say only where a figure comes from now.
 *
 * Every sentence is a {en, bn} pair in the calm-advisor voice (docs/voice.md),
 * Western digits, money as "৳1,234" / "৳45.6".
 *
 * Every section is optional: the backend leaves one out when the stock has no
 * data for it; with no `report` at all the page shows the cover, the data
 * room and the written analysis.
 */

export type Bi = { en: string; bn: string };

/** Colour by meaning: good = green, fair = amber, bad = red, neutral = grey. */
export type Tone = "good" | "fair" | "bad" | "neutral";

/** The eight scorecard checks, in report order. */
export type CheckKey =
  | "red_flags" | "price" | "dividend" | "this_year"
  | "owners" | "cash" | "safety" | "quality";

/** Every section key (the eight checks + the extra sections). */
export type SectionKey =
  | CheckKey
  | "next" | "risks" | "story" | "sector" | "alternatives" | "core" | "liquidity";

/** How sure we are of a fair price (2026-11-22): the level, a short word
 *  ("Reasonably sure") and one plain line with up to three reasons. */
export interface FairSure {
  level: "high" | "medium" | "low";
  word: Bi;
  line: Bi;
}

export interface ScoreCheck {
  key: CheckKey;
  /** "Red flags", "Price today" … (free) */
  label: Bi;
  /** One verdict word: "None", "Low", "Rising", "Fair" … (free) */
  word: Bi;
  tone: Tone;
  /** The number behind the word: "2 things to watch", "7.0× profit, usually 9.8×" (Premium). */
  detail: Bi | null;
}

/** Shared anatomy of every section. */
export interface SectionBase {
  key: SectionKey;
  /** The question, as a reader asks it: "Is the profit real?" (free) */
  title: Bi;
  /** Verdict chip (free). Same word + tone as the scorecard for the eight checks. */
  word: Bi;
  tone: Tone;
  /** A free sentence for the free face — never the Premium answer.
   *  e.g. "We ran 16 checks. No red flags, and 2 things to watch." */
  free_line: Bi | null;
  /** 1–3 "Premium shows you" lines built from counts and kinds, written for
   *  this stock — never the answer itself (free: the closed Premium panel). */
  inside: Bi[];
  /** The answer as one sentence with its number (Premium). */
  headline: Bi;
  /** What it means, 1–3 short paragraphs (Premium). */
  meaning: Bi[];
  /** What to watch next, one line (Premium). */
  watch: Bi | null;
  /** "DSE notice of 27 Oct 2026 · audited accounts FY2021 to FY2025" (free). */
  source: Bi;
}

// ---------------------------------------------------------------- red flags

export type FlagLevel = "red" | "amber" | "pass";

export interface FlagCheck {
  key: string;
  /** "Audit opinion", "Factory", "DSE price query", "Category", "Owners' share (30% rule)" … */
  label: Bi;
  level: FlagLevel;
  /** What we found, one line: "Clean audit opinion", "DSE found the factory closed (25 Jun 2026)". */
  detail: Bi;
  /** The notice behind it, when there is one; `url` = the document itself
   *  (the auditor's report PDF, 2026-11-05). */
  evidence: { title: string; date: string; url?: string | null } | null;
}

export interface RedFlagsSection extends SectionBase {
  key: "red_flags";
  /** Every check, red first, then amber, then pass. Red rows are shown FREE
   *  (label + detail); amber rows and all evidence are Premium. */
  checks: FlagCheck[];
  counts: { checks: number; red: number; amber: number; pass: number };
}

// ---------------------------------------------------------------- price

export interface PriceSection extends SectionBase {
  key: "price";
  /** Today's official close (free). */
  today: number;
  /** Fair range (Premium). Null when estimates disagree or there's no basis. */
  fair: { low: number; high: number; center: number; sure?: FairSure } | null;
  /** Each method's price (Premium). */
  methods: { label: Bi; price: number }[];
  /** Today vs the centre, % (negative = below the centre) (Premium). */
  gap_pct: number | null;
  /** Price that leaves a 20% safety margin under the centre (Premium). */
  buy_below: number | null;
  /** The centre if profit fell 20% (Premium). */
  profit_fall: { pct: number; center: number } | null;
  /** Three "if this, then that" prices, 12 months (Premium). Empty when there
   *  is no positive EPS or no P/E history. Always three or none. */
  scenarios: { label: Bi; price: number }[];
  /** P/E now, its usual (own median), the sector median (free — public numbers). */
  pe: { now: number | null; usual: number | null; sector: number | null };
  /** Against a bank deposit (2026-11-05, audit N11): for every ৳100 paid today,
   *  the profit it earns a year and the cash it pays after tax, beside a
   *  one-year FDR after tax. Two plain sentences, no verdict. */
  deposit?: {
    profit_per_100: number | null;
    cash_per_100: number | null;
    fdr_pct: number;
    fdr_net_per_100: number;
    fdr_as_of: string;
    lines: Bi[];
  } | null;
}

// ---------------------------------------------------------------- dividend

export interface DividendSection extends SectionBase {
  key: "dividend";
  /** The latest declaration (free facts, same as the dividend calendar). */
  latest: {
    fy: number | null;
    cash_ps: number | null;
    cash_pct: number | null;
    stock_pct: number | null;
    /** "Final" / "Interim" */
    kind: Bi;
    record_date: string | null;
    buy_by: string | null;
    agm_date: string | null;
    yield_pct: number | null;
    /** True when the record date is still ahead. */
    upcoming: boolean;
  } | null;
  /** The latest full year's cash (interim + final), ৳ a share, and its yield
   *  on today's price, before tax — what "a year" means (2026-11-04). */
  year?: number | null;
  year_cash_ps?: number | null;
  year_yield_pct?: number | null;
  /** "Is it safe?" — the dividend calendar's own rule (dividend_safety). */
  safety?: { level: "safe" | "watch" | "risk"; word: Bi; line_en: string; line_bn: string } | null;
  /** Cash dividend ÷ EPS for the latest year, % (Premium). */
  payout_pct: number | null;
  /** Cash from the business ÷ cash dividend, × (Premium). */
  cash_cover: number | null;
  /** Up to 11 years, oldest first: cash dividend ৳ a share (Premium). */
  history: { year: number; cash_ps: number }[];
  /** Next year's likely cash dividend range at the usual payout (Premium). */
  next_range: { low: number; high: number } | null;
  /** What ৳10,000 at today's price gets (Premium). */
  on_10k: { shares: number; gross: number; net: number } | null;
  /** Tax on cash dividends used in the sums, % (10). */
  tax_pct: number;
  /** Each declaration in the ledger (about the last 14 months), newest first:
   *  fiscal year, kind, cash ৳ a share, bonus %, declared / record / paid days
   *  (paid = DSE's disbursement notice; null until posted). Public facts. */
  payments?: {
    kind: Bi;
    fy: number | null;
    cash_ps: number;
    cash_pct: number;
    stock_pct: number | null;
    declared: string | null;
    record_date: string | null;
    paid: string | null;
    /** The yearly meeting that approves a final dividend, when the notice gave it. */
    agm?: string | null;
  }[];
  /** Past record dates and what a dividend-only buyer kept (Premium), newest first. */
  record_dates: {
    date: string;
    cash_ps: number;
    net_ps: number;
    price_before: number;
    price_after: number;
    /** price_after − price_before */
    move: number;
    /** net_ps + move, plus the bonus shares' value at the new price when there were any. */
    kept_ps: number;
    /** Bonus shares given on that record date, % (null when none). */
    bonus_pct: number | null;
    /** Buy + sell fees at 0.4% a side. */
    fees_ps: number;
  }[];
}

// ---------------------------------------------------------------- this year

export interface QuarterBar {
  /** 1–4 (4 = the rest of the year, from the yearly notice or audited year). */
  q: number;
  /** "Jul–Sep" / "জুলাই–সেপ্টেম্বর" */
  label: Bi;
  /** EPS of that quarter this year and last year. */
  cur: number | null;
  prev: number | null;
}

export interface ThisYearSection extends SectionBase {
  key: "this_year";
  /** "FY2026" / "2026 অর্থবছর" — the year the bars belong to. */
  fy_label: Bi;
  /** The latest results headline + when it was posted (free). */
  latest: { headline: Bi; posted: string | null } | null;
  /** Quarter by quarter, this year vs last (Premium). */
  quarters: QuarterBar[];
  /** Cash from the business so far this year vs last, ৳ a share (Premium). */
  cash_ytd: { cur: number | null; prev: number | null; label: Bi } | null;
  /** The next results and the number to beat (Premium; the date is free in `next`). */
  next: { what: Bi; date: string | null; approx: boolean; beat: number | null } | null;
}

// ---------------------------------------------------------------- owners

export interface InsiderTrade {
  side: "buy" | "sell";
  /** "Chairman", "Managing director", "A director", "A sponsor", "A corporate director" */
  role: Bi;
  /** The person or company named in the notice, as DSE wrote it. */
  name: string | null;
  shares: number;
  declared: string | null;
  done: string | null;
  status: "declared" | "done";
  /** Price range on DSE between declaration and completion. */
  price_low: number | null;
  price_high: number | null;
  /** shares × the middle of that range, ৳ million. */
  value_mn: number | null;
}

export interface OwnersSection extends SectionBase {
  key: "owners";
  /** Today's split (free). */
  split: {
    as_of: string | null;
    sponsor: number | null;
    institute: number | null;
    foreign: number | null;
    govt: number | null;
    public: number | null;
  } | null;
  /** How many insider trades in the last 12 months (free). */
  trade_counts: { buys: number; sells: number };
  /** The trades, newest first (Premium). */
  trades: InsiderTrade[];
  /** How each group moved (Premium). */
  trend: { group: Bi; from_pct: number; to_pct: number; from_date: string; to_date: string }[];
  /** Sponsors + directors against the 30% rule (free). */
  rule30: { pct: number; ok: boolean } | null;
}

// ---------------------------------------------------------------- cash

export interface CashSection extends SectionBase {
  key: "cash";
  /** Cash from the business for every ৳100 of profit, oldest first (Premium).
   *  basis: "accounts" (audited cash-flow statement) or "notice" (DSE NOCFPS ÷ EPS). */
  years: { year: number; ratio: number; basis: "accounts" | "notice" }[];
  /** Median of the years, ৳ per ৳100 (Premium). */
  usual: number | null;
}

// ---------------------------------------------------------------- safety

export interface SafetySection extends SectionBase {
  key: "safety";
  /** The loans meter's numbers (Premium): loans as a % of saved profit and of
   *  market value, how many times profit pays the interest. Null for lenders. */
  measures?: { saved_pct: number | null; mcap_pct: number | null; cover: number | null; no_loans: boolean } | null;
  /** "Loans", "Loans against saved profit", "Interest cover", "Credit rating", "Category" (Premium values). */
  facts: { label: Bi; value: Bi; tone: Tone }[];
  /** Latest rating notice (free — a public fact). */
  rating: { agency: string; long_term: string; short_term: string | null; outlook: string | null; date: string } | null;
}

// ---------------------------------------------------------------- quality

export interface QualitySection extends SectionBase {
  key: "quality";
  score: number | null;
  rank: number | null;
  total: number | null;
  /** How many of the five checks score 6 or more. */
  healthy: number;
  checks: number;
}

// ---------------------------------------------------------------- extra sections

export interface NextSection extends SectionBase {
  key: "next";
  /** Dates are free; `expect` is Premium. Soonest first. */
  items: {
    date: string | null;
    /** The date is our estimate from last year's (shown as "around"). */
    approx: boolean;
    kind: "results" | "record" | "agm" | "rating" | "board" | "spot";
    label: Bi;
    expect: Bi | null;
  }[];
}

/** Does the profit come from its business? (2026-11-05, audit N2) Not for
 *  banks, NBFIs and insurers. */
export interface CoreSection extends SectionBase {
  key: "core";
  /** Oldest first: the business's own profit (before interest and tax) and
   *  the whole profit, ৳ crore, and the business's share of every ৳100 (capped
   *  at 100; negative = the business lost money). */
  years: { year: number; business_cr: number; profit_cr: number; share: number }[];
  usual: number | null;
  year: number;
  share: number;
  one_off: boolean;
}

/** Can you sell it when you want to? (2026-11-05, audit N6) */
export interface LiquiditySection extends SectionBase {
  key: "liquidity";
  /** A normal day's trading, 7-day average, ৳ million. */
  turnover_mn: number | null;
  /** Trading days to sell ৳1 lakh / ৳10 lakh at a tenth of a normal day. */
  days_1lakh: number | null;
  days_10lakh: number | null;
  /** Shares not with its owners or the government, % and ৳ million. */
  float_pct: number | null;
  float_mn: number | null;
  last_trade: string | null;
}

export interface RisksSection extends SectionBase {
  key: "risks";
  /** Count free; the risks and their triggers Premium. */
  items: { text: Bi; trigger: Bi | null }[];
}

export interface StorySection extends SectionBase {
  key: "story";
  /** Oldest first. Money in ৳ crore. The numbers are free (public accounts). */
  years: { year: number; revenue_cr: number | null; profit_cr: number | null; margin_pct: number | null; roe_pct: number | null }[];
  /** Yearly growth rates over the span (Premium reading uses them). */
  growth: { years: number; sales_pct: number | null; profit_pct: number | null } | null;
}

export interface SectorSection extends SectionBase {
  key: "sector";
  sector: string;
  peers: number;
  /** Rank 1 = best. The ranks are free; the reading (headline/meaning) Premium. */
  ranks: { label: Bi; rank: number; of: number; value: Bi }[];
}

export interface AlternativesSection extends SectionBase {
  key: "alternatives";
  /** How many (free). */
  count: number;
  /** Names + comparison (Premium). */
  items: { code: string; name: string | null; score: number | null; pe: number | null; why: Bi }[];
}

/** Free banner on the cover when a price run looks rumour-driven. */
export interface RallyWarning {
  level: "red" | "amber";
  /** The warning itself (free). */
  headline: Bi;
  /** The evidence lines (Premium). */
  lines: Bi[];
}

export interface ChartEvent {
  date: string;
  kind: "results" | "dividend" | "record" | "insider_buy" | "insider_sell" | "category" | "rating";
  label: Bi;
  /** For insider trades: completion date, so the chart can shade the span. */
  end?: string | null;
}

/** One of the answer card's three lights. */
export interface AnswerLight {
  key: "company" | "price" | "risks";
  /** "The company" / "The price" / "Anything wrong" (free). */
  label: Bi;
  /** "Good", "High", "Yes: hard to sell", "Nothing serious" (free). */
  word: Bi;
  tone: Tone;
  /** The chapter it opens: "#ch-company" … */
  href: string;
  /** Why the light is what it is, one sentence with its figures (Premium). */
  why: Bi | null;
  /** The company light only: which checks it is strong and weak on, in
   *  words ("Strong: profit, finances · Weak: price"). Free. */
  note?: Bi | null;
}

/** The answer card (2026-10-30): mirrors the Buy signal's rules exactly. */
export interface StockAnswer {
  decision: "buy" | "wait" | "no_reason" | "avoid" | "unrated";
  /** "Buy", "Not yet", "No reason to buy", "Avoid", "Not rated yet". */
  word: Bi;
  tone: Tone;
  /** One line built from the three light words, no figures (free). */
  line: Bi;
  lights: AnswerLight[];
  /** Which light decided a "not yet" / "no" answer. */
  blocker: "company" | "price" | "risks" | null;
  /** Our buy-below price (Premium). */
  buy_price: number | null;
  /** Our answer over time (2026-11-05, audit N8), from the daily report
   *  snapshots: "Our answer has been “Buy” since 12 Oct. Before that it was
   *  “Not yet”." `changes` = how often it changed in the last 30 days. */
  history?: {
    since: string;
    before: Bi | null;
    first_record: string | null;
    changes: number;
    line: Bi;
  } | null;
}

/** The report's ending (2026-10-30, the full report plan): the case for, the
 *  case against, what would change our answer (the Buy signal's own lines as
 *  prices and events) and our buy price. Premium; `inside` is what a free
 *  reader is told it holds. */
export interface ReportView {
  /** "Our answer: Buy. An excellent company at a low price …" */
  headline: Bi;
  for: Bi[];
  against: Bi[];
  change: Bi[];
  buy_price: number | null;
  inside: Bi[];
}

/** The chapter ids a written read can belong to. */
export type ReadChapter = "ch-company" | "ch-price" | "ch-risks" | "ch-next";

// ---------------------------------------------------------------- the analysis (2026-11-05)

/** The six parts of our analysis, in page order (backend `stock_analysis.PART_ORDER`). */
export type PartKey = "profit" | "finances" | "business" | "dividend" | "price" | "safety";

/** One line of a part's list: ✓ good · ! fair · ✕ bad · i info. */
export interface AnalysisLine {
  tone: Tone | "info";
  text: Bi;
}

/**
 * One part of the analysis (backend `services/stock_analysis.py`), ONE shape
 * for all six: its word (for profit, finances, business and dividend the
 * grade's own check word, so a part never disagrees with the grade), one
 * answer, up to three numbers shown in the open, a short ✓ / ! / ✕ list, an
 * optional watch line, dated callout or note, and its source. The picture is
 * drawn from `series` / `bars` / `ranks` here or from the report's sections.
 */
export interface AnalysisPart {
  key: PartKey;
  name: Bi;
  question: Bi;
  word: Bi;
  tone: Tone;
  /** False when the check had no figures (insurers' business strength). */
  measured: boolean;
  /** Two to five words for the summary's tile. */
  tile: Bi;
  answer: Bi;
  stats: { value: Bi; label: Bi }[];
  checks: AnalysisLine[];
  watch: Bi | null;
  callout: Bi | null;
  note: Bi | null;
  source: Bi | null;
  /** Profit (৳ crore, or ৳ a share when `unit` is "share") or cash dividend
   *  (৳ a share) by year, oldest first. */
  series?: { year: number; value: number }[];
  /** The profit series' unit: "crore" from the accounts, "share" from DSE's table. */
  unit?: "crore" | "share";
  /** Finances: loans against savings, ৳ crore. */
  bars?: { label: Bi; value: number; text: Bi; tone: Tone }[] | null;
  /** Business: its place in its sector. */
  ranks?: { label: Bi; rank: number; of: number; value: Bi }[] | null;
  sector?: string | null;
  peers?: number | null;
  /** Price: where our word turns (2026-11-30). Low under `low_below`, high
   *  over `high_above`; never a buy price. */
  levels?: { low_below: number | null; high_above: number | null; line: Bi } | null;
}

export interface StockAnalysis {
  grade: {
    word: Bi;
    tone: Tone;
    score: number | null;
    rank: number | null;
    total: number | null;
    /** "One of the 10 strongest companies on the DSE". */
    line: Bi | null;
    /** "Strong: profit, finances · Weak: price". */
    checks: Bi | null;
  };
  /** Three or four short sentences that sum the company up (no longer shown). */
  summary: Bi | null;
  parts: AnalysisPart[];
  /** One line of our view: the company, then today's price (2026-11-24). Older
   *  backends send none. */
  lead?: Bi | null;
  /** The cover's four rows: the company, its dividend, today's price, problems. */
  verdict?: VerdictRow[];
  /** Up to three good things, one sentence each. */
  good?: Bi[];
  /** Up to two things to watch, the most serious first. */
  watch?: { tone: "bad" | "fair"; text: Bi }[];
  /** How many things we found before the short lists are cut (2026-11-30):
   *  the Premium card counts them, never naming one. */
  tally?: { good: number; watch: number; serious: number; small: number };
  /** What changed in our analysis, newest first (2026-11-30, from the daily
   *  snapshots, the grade history, results posts and the dividend ledger). */
  changes?: AnalysisChange[];
  /** Our read of the latest results while they are fresh (2026-11-30). */
  results_read?: ResultsRead | null;
  /** The four checks beside its closest companies in its DSE sector. */
  peers?: PeerChecks | null;
  /** "Our view" in plain words (2026-12-07, backend `plain_view.py`). Older
   *  backends send none; the page then falls back to the six parts. */
  plain?: PlainView | null;
}

/** The plain view's tones: green, yellow, red, grey (we can't say). */
export type PlainTone = "good" | "okay" | "bad" | "none";

export type PlainPicture =
  /** Its place among companies in the same business (No. 2 of 32). */
  | { kind: "place"; rank: number; of: number; label: Bi }
  /** A few years as bars; `unit` tk shows ৳ over each bar. `next` = our
   *  estimate for next year, drawn as a dashed bar (the dividend). */
  | { kind: "years"; unit: "tk" | "none"; bars: { year: number; value: number; bad: boolean }[]; next?: { low: number; high: number } }
  /** Two bars side by side (profit vs cash, loans vs saved money). */
  | { kind: "bars"; year?: number; rows: { label: Bi; share: number; text: Bi; tone: PlainTone | "neutral" }[] }
  /** Its place on size / profit / growth among companies like it. */
  | { kind: "ranks"; rows: { label: Bi; rank: number; of: number; tone: PlainTone }[] }
  /** Cheap · okay · costly, with today's price on it. */
  | { kind: "scale"; low: number; high: number; today: number | null }
  /** The problems we found, worst first. */
  | { kind: "list"; items: { tone: PlainTone; text: Bi }[]; fine: Bi | null }
  /** Hard · Slowly · Yes · Easily, with the answer's step marked (selling). */
  | { kind: "steps"; steps: Bi[]; at: number };

export interface PlainQuestion {
  key: "profit" | "growth" | "cash" | "loans" | "rivals" | "dividend" | "price" | "danger" | "sell";
  q: Bi;
  /** The big answer: Yes / No / Okay or one short word. */
  answer: Bi;
  tone: PlainTone;
  say: Bi | null;
  picture: PlainPicture | null;
  /** What it means for the reader's own money. */
  you: Bi | null;
  /** What it was a year ago, where we know it. */
  before: Bi | null;
  /** A boxed line under the picture: next year's dividend, roughly. */
  note?: Bi | null;
}

/** Our words month by month (2026-12-14): the company word from the daily
 *  score snapshots, the price word from the report's own (about 4 months). */
export interface PlainHistory {
  /** "We have rated the company Good since 15 Aug 2026. …" */
  line: Bi | null;
  months: {
    month: string;
    label: Bi;
    company: { word: Bi; tone: PlainTone } | null;
    price: { word: Bi; tone: PlainTone } | null;
  }[];
}

export interface PlainView {
  /** "A good, safe company. The price is okay now." */
  line: Bi | null;
  /** "Good for: a dividend every year" (none for weaker companies). */
  good_for: Bi | null;
  good: Bi[];
  worries: Bi[];
  /** "6 of 8 look good" (questions we could answer). */
  count: { good: number; total: number };
  questions: PlainQuestion[];
  /** "Is this share for you?": yes if …, no if … */
  suits: { yes: Bi | null; no: Bi | null };
  /** When will our view change (up to three lines). */
  change: Bi[];
  /** The cover's four rows in the same words (tone in the plain scale). */
  cover: (Omit<VerdictRow, "tone"> & { tone: PlainTone })[];
  /** How our view has changed; null under two months of stored days. */
  history?: PlainHistory | null;
}

/** "Why did the price move?" (2026-12-07, backend `price_moves.py`). */
export interface PriceMoves {
  as_of: string;
  periods: {
    key: "d" | "w" | "m" | "y";
    from: string;
    /** The share's move in %, on today's footing. */
    share: number;
    /** DSEX over the same days (null when we have no index days). */
    market: number | null;
    line: Bi;
  }[];
}

/** A plain tone as the report's tone (CSS speaks good / fair / bad / neutral). */
export const PLAIN_TO_TONE: Record<PlainTone | "neutral", Tone> = {
  good: "good",
  okay: "fair",
  bad: "bad",
  none: "neutral",
  neutral: "neutral",
};

/** One dated change in our analysis (backend `analysis_changes.py`). */
export interface AnalysisChange {
  date: string;
  kind: "price" | "group" | "problem" | "problem_gone" | "results" | "dividend";
  tone: Tone;
  text: Bi;
}

/** Our read of the latest results (backend `stock_analysis._results_read`). */
export interface ResultsRead {
  /** The day the results were posted (ISO). */
  posted: string;
  /** "Results for the 9 months to September". */
  title: Bi;
  /** The one-line headline (free: DSE's own figures). */
  headline: Bi;
  /** Profit a share this time, and the same months a year earlier. */
  eps: number | null;
  eps_prev: number | null;
  /** Where we said it would read as better / weaker (vs a year earlier). */
  better_at: number | null;
  weaker_at: number | null;
  /** Better / About the same / Weaker, and the sentence on where it landed. */
  word: Bi;
  tone: Tone;
  landed: Bi | null;
  meaning: Bi | null;
  /** What it moved in our analysis (changes on or after the posting day). */
  moved: Bi[];
}

/** The four checks beside the closest companies (backend `stock_analysis._peers`). */
export interface PeerChecks {
  line: Bi;
  rows: {
    code: string;
    name: string;
    self: boolean;
    group: Bi;
    tone: Tone;
    checks: { key: string; word: Bi; tone: Tone }[];
  }[];
}

/** One row of the cover's verdict (backend `stock_analysis._verdict`). */
export interface VerdictRow {
  key: "company" | "dividend" | "price" | "problems";
  label: Bi;
  word: Bi;
  tone: Tone;
  line: Bi | null;
  /** For a reader without the analysis: a counted or public fact, never the
   *  word (2026-11-30). Older backends send none. */
  hint?: Bi | null;
  /** The question the lock answers ("Is it safe?"). */
  ask?: Bi | null;
}

/**
 * Buy / Sell split (2026-11-22, backend `services/buy_sell_split.py`): the six
 * parts of our analysis weighed (company 50 · price 30 · safety 20), placed
 * inside our answer's band so it never disagrees with it (Buy 70–95 · Not yet
 * 45–65 · No reason to buy 30–40 · Avoid 5–25, steps of 5). Premium, in the
 * conclusion card. Never a chance of a gain.
 */
export interface BuySellSplit {
  buy: number;
  sell: number;
  factors: {
    key: PartKey;
    name: Bi;
    word: Bi;
    tone: Tone;
    /** Its weight out of 100. */
    weight: number;
    side: "for" | "against" | "even";
  }[];
  /** "For buying: price, safety and profit. Against it: dividend record." */
  line: Bi;
}

/** The analysis's anchors (and the old ones that land there — pushes, the
 *  results feed, stories and old bookmarks link to them). */
export const ANALYSIS_ID = "ch-analysis";
export const CONCLUSION_ID = "ch-conclusion";
export const DATES_ID = "an-dates";
export const PART_ID = (k: PartKey) => `an-${k}`;
export const PART_ALIASES: Record<PartKey, string[]> = {
  profit: ["results", "rp-this_year", "rp-story", "rp-cash", "rp-core"],
  finances: ["rp-safety"],
  business: ["rp-quality", "rp-sector"],
  dividend: ["rp-dividend", "rp-shares"],
  price: ["ch-price", "rp-price", "v-price", "v-fair"],
  safety: ["ch-risks", "rp-red_flags", "red-flags", "signals", "rp-owners", "rp-liquidity", "rp-risks"],
};
export const DATES_ALIASES = ["ch-next", "rp-next"];
export const CONCLUSION_ALIASES = ["ch-answer", "ch-view", "rp-alternatives", "rp-you", "rp-fit"];
/** Since 2026-11-24 the dates card and our conclusion are gone (the page is
 *  analysis only): their anchors — the watcher's pushes, old bookmarks — land
 *  on the "In short" card. */
export const ANALYSIS_ALIASES = [
  "ch-company", "ch-report", "ch-verdict", "health", "score-history",
  CONCLUSION_ID, ...CONCLUSION_ALIASES, DATES_ID, ...DATES_ALIASES,
];

export interface StockReport {
  version: 1;
  /** The answer card. Older backends send none; the page then skips the card. */
  answer?: StockAnswer;
  /** Our analysis (2026-11-05): the grade, a few sentences, six parts. The
   *  page's report is built from it; older backends send none. */
  analysis?: StockAnalysis | null;
  /** Buy / Sell split for the conclusion card (Premium); older backends send none. */
  split?: BuySellSplit | null;
  /** One written read per chapter: its answers put together, 2–3 plain
   *  sentences (Premium). */
  reads?: Partial<Record<ReadChapter, Bi>>;
  /** Where the report ends: Our view (Premium). */
  view?: ReportView | null;
  /** Date of the data (latest price day). */
  as_of: string;
  /** Dateline: when the report last changed and why (free). */
  updated: { date: string; reason: Bi } | null;
  /** Three lines: a strength, a price read, a watch-out (Premium). */
  summary: Bi[];
  /** Free description of the summary: "A strength, a price read and a watch-out". */
  summary_kinds: Bi;
  scorecard: ScoreCheck[];
  warning: RallyWarning | null;
  events: ChartEvent[];
  /** "Why did the price move?" (2026-12-07); older backends send none. */
  moves?: PriceMoves | null;
  sections: {
    red_flags?: RedFlagsSection;
    price?: PriceSection;
    dividend?: DividendSection;
    this_year?: ThisYearSection;
    owners?: OwnersSection;
    cash?: CashSection;
    safety?: SafetySection;
    quality?: QualitySection;
    next?: NextSection;
    risks?: RisksSection;
    story?: StorySection;
    sector?: SectorSection;
    alternatives?: AlternativesSection;
    core?: CoreSection;
    liquidity?: LiquiditySection;
  };
  /** The offer's lines: what Premium shows on THIS share, from counts (free). */
  offer: Bi[];
}

