"use client";

import { authHref } from "@/lib/next-path";
import Link from "@/components/ui/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getScores,
  getAllQuotes,
  getRange52w,
  getWatchlistNews,
  getDividendsUpcoming,
  getDividendCalendar,
  getMarketIndex,
  getUpcomingResults,
  getWatchlistGlance,
  flattenTiers,
  type ScoreItem,
  type LivePrice,
  type Quote,
  type ScoresResponse,
  type PortfolioHolding,
  type Range52wItem,
  type WatchlistNewsItem,
  type DividendsUpcoming,
  type DividendCalendarData,
  apiGetPortfolio,
  apiUpdateHolding,
  apiDeleteHolding,
  apiGetPortfolioHistory,
  apiGetWatchEvents,
  apiPortfolioAction,
  apiDeleteLogEntry,
  apiGetNotifications,
  MAIN_PORTFOLIO_ID,
  type NotificationItem,
  type NotificationsFeed,
  type PortfolioLogEntry,
  type PortfolioResponse,
  type CorporateActionSuggestion,
  type PortfolioSettings,
  type PortfolioListItem,
  type PortfolioHistory,
  type PortfolioWatchEvent,
  type GlanceRow,
  type UpcomingResult,
} from "@/lib/api";
import { companyShort, money, takaGroup } from "@/lib/formatters";
import { signalInfoFromApi, portfolioTodayMove, analyzePortfolio, planFromEngine, type SignalInfo } from "@/lib/portfolio-analysis";
import { cacheKeys, readCache, writeCache } from "@/lib/swr-cache";
import { getStoredUser } from "@/lib/auth";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/ui/Skeleton";
import Sheet from "@/components/ui/Sheet";
import PlanCard from "@/components/portfolio-builder/PlanCard";
import StartChoices from "@/components/portfolio-builder/StartChoices";
import AllocationChart from "./AllocationChart";
import SectorBreakdownChart from "./SectorBreakdownChart";
import { OpenScope, PageLockScope } from "@/components/premium/LockScope";
import { Locked } from "@/components/premium/AnswerLock";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import Chip from "@/components/ui/Chip";
import PfCard from "./PfCard";
import {
  IconArrowRight,
  IconArrowUp,
  IconChevronDown,
  IconClipboardCheck,
  IconCrown,
  IconChevronRight,
  IconClose,
  IconLock,
  IconPlus,
  IconSearch,
  IconTune,
} from "@/components/ui/icons";
import { buildProInsights, buildPremiumStakes } from "@/lib/portfolio-pro";
import { usePremium, isLimitError, MAX_HOLDINGS, PREMIUM_PATH } from "@/lib/premium";
import { moneyMade, DEFAULT_PORTFOLIO_SETTINGS } from "@/lib/portfolio-ledger";
import { savePremiumContext } from "@/lib/premium-context";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";
import { showLimitNotice } from "@/components/premium/LimitNotice";
import MoneyMadeCard from "./MoneyMadeCard";
import ValueHistoryCard from "./ValueHistoryCard";
import CorrectionsCard from "./CorrectionsCard";
import HistoryCard from "./HistoryCard";
import WhatIfCard from "./WhatIfCard";
import PortfolioSwitcher from "./PortfolioSwitcher";
import PortfolioSettingsSheet from "./PortfolioSettingsSheet";
import PfTabs, { isTabHash, viewOfHash, type PfView } from "./PfTabs";
import DividendIncomeCard from "./DividendIncomeCard";
import PortfolioHero from "./PortfolioHero";
import AddHoldingModal from "./AddHoldingModal";
import BuySellModal from "./BuySellModal";
import PortfolioNews from "./PortfolioNews";
import PortfolioPromo from "./report/PortfolioPromo";
import { PfAttention, PfAttentionLocked, PfGlance, PfGlanceLocked, PfNextSection, PfTopic, PfWhyHead, type PfSellAlert } from "./guide/PfGuide";
import { PfShareUpdates } from "./report/PfShareViews";
import WatchButton from "@/components/watch-rules/WatchButton";
import PfFirstNote from "./report/PfFirstNote";
import { WATCH_KINDS, visibleFeed } from "@/lib/feed";
import { getCachedWatchlist, loadWatchlist, subscribeWatchlist } from "@/lib/watchlist";
import { buildNextMove } from "@/lib/portfolio-next";
import { buildPortfolioReport, type ReportInput } from "@/lib/portfolio-report";
import { buildPortfolioGuide } from "@/lib/portfolio-guide";
import { SAMPLE_PORTFOLIOS } from "@/lib/sample-portfolios";
import { isoLocal, todayDhaka } from "@/lib/dividend-dates";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";
import { safeDecode, safelyThen } from "@/lib/safe";
import SectionBoundary from "@/components/ui/SectionBoundary";
import { useLang } from "@/context/LangContext";

const pidKey = (uid: string) => `dsex.portfolio.pid.${uid}`;
const nudgeKey = (uid: string) => `dsex.portfolio.nudge3.${uid}`;
const lastSeenKey = (uid: string) => `dsex.portfolio.lastseen.${uid}`;
/** "That's all my shares" tapped, per portfolio (the setup card). */
const setupKey = (uid: string, pid: string) => `dsex.portfolio.setupDone.${uid}.${pid}`;
/** The setup card shows while a new portfolio has fewer shares than this… */
const SETUP_UNTIL = 3;
/** …and its first share was added within this many days. */
const SETUP_DAYS = 14;
/** Only surface a "since last visit" delta when the prior visit is at least this old. */
const LAST_SEEN_MIN_AGE_MS = 60 * 60 * 1000;

function flattenScores(scores: ScoresResponse | null): Map<string, ScoreItem> {
  if (!scores) return new Map();
  return new Map(flattenTiers(scores).map((s) => [s.trading_code.toUpperCase(), s]));
}

interface ComputedRow {
  holding: PortfolioHolding;
  ltp: number | null;
  company_name: string | null;
  cost_basis: number;
  current_value: number | null;
  pnl: number | null;
  pnl_pct: number | null;
  /** Today's move, % (DSE's change on the official close). */
  today_pct: number | null;
  signal: SignalInfo;
  w52_high: number | null;
  w52_low: number | null;
}

function compute(
  holding: PortfolioHolding,
  priceMap: Map<string, LivePrice>,
  ranges: Map<string, Range52wItem>,
): ComputedRow {
  const item = priceMap.get(holding.trading_code);
  const range = ranges.get(holding.trading_code);
  const ltp = item?.ltp ?? null;
  const cost_basis = holding.qty * holding.buy_price;
  const current_value = ltp != null ? holding.qty * ltp : null;
  const pnl = current_value != null ? current_value - cost_basis : null;
  const pnl_pct = pnl != null && cost_basis > 0 ? (pnl / cost_basis) * 100 : null;
  return {
    holding,
    ltp,
    company_name: item?.company_name ?? null,
    cost_basis,
    current_value,
    pnl,
    pnl_pct,
    today_pct:
      item?.change_pct != null && Number.isFinite(item.change_pct) && item.change_pct > -100 ? item.change_pct : null,
    signal: signalInfoFromApi(holding.signal),
    w52_high: range?.w52_high ?? null,
    w52_low: range?.w52_low ?? null,
  };
}

/** How the share list sorts (2026-12-06): four chips, and every column header from 900px. */
type SortKey = "value" | "today" | "gain" | "az" | "price" | "qty" | "paid";

/** The sort menu on phones and tablets (from 900px the table headers sort too). */
const SORT_MENU: { key: SortKey; dir: "asc" | "desc"; en: string; bn: string }[] = [
  { key: "value", dir: "desc", en: "Biggest value", bn: "মূল্যে সবচেয়ে বড়" },
  { key: "today", dir: "desc", en: "Rose most today", bn: "আজ সবচেয়ে বেশি বেড়েছে" },
  { key: "today", dir: "asc", en: "Fell most today", bn: "আজ সবচেয়ে বেশি কমেছে" },
  { key: "gain", dir: "desc", en: "Most gain", bn: "সবচেয়ে বেশি লাভ" },
  { key: "gain", dir: "asc", en: "Most loss", bn: "সবচেয়ে বেশি লোকসান" },
  { key: "az", dir: "asc", en: "A to Z", bn: "নাম অনুযায়ী" },
];

const SORT_KEY = "dsex.portfolio.sort";

/** From this many stocks the list gets a search field and filter chips. */
const FILTER_FROM = 8;

// No Buy more / Sell chips here (2026-11-01): the holding's signal shows only
// in the Premium chapters below.
type HoldFilter = "all" | "loss";

const FILTERS: { key: HoldFilter; en: string; bn: string }[] = [
  { key: "all", en: "All", bn: "সব" },
  { key: "loss", en: "In loss", bn: "লোকসানে" },
];

function matchesFilter(row: ComputedRow, f: HoldFilter): boolean {
  switch (f) {
    case "loss":
      return row.pnl != null && row.pnl < 0;
    default:
      return true;
  }
}

function sortValue(row: ComputedRow, key: SortKey): string | number | null {
  switch (key) {
    case "az":
      return row.company_name ?? row.holding.trading_code;
    case "qty":
      return row.holding.qty;
    case "paid":
      return row.holding.buy_price;
    case "price":
      return row.ltp;
    case "today":
      return row.today_pct;
    case "value":
      return row.current_value;
    case "gain":
      return row.pnl;
  }
}

/** The ONE loading shape for this page — the hero and the stock list — used
 *  for the auth check and the data fetch alike, so the page never flips
 *  between two placeholders. */
function PortfolioSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading portfolio" role="status">
      <div className="pt-1">
        <Skeleton width={150} height={14} className="mb-3" />
        <Skeleton width="60%" height={48} className="mb-3" />
        <Skeleton width="45%" height={16} />
      </div>
      <div className="soft-card pf-answers">
        <div className="pf-answer-grid pf-answer-grid--two">
          {[0, 1].map((i) => (
            <div key={i} className="pf-answer">
              <Skeleton width={70} height={12} />
              <Skeleton width="70%" height={20} />
            </div>
          ))}
        </div>
      </div>
      <div className="soft-card pf-holds">
        {[0, 1, 2].map((i) => (
          <div key={i} className="pf-hold">
            <div className="pf-hold-main">
              <div className="pf-hold-top">
                <div className="flex flex-col gap-2">
                  <Skeleton width={i % 2 ? "45%" : "60%"} height={16} />
                  <Skeleton width="35%" height={12} />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Skeleton width={90} height={16} />
                  <Skeleton width={70} height={12} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The portfolio (`/portfolio`) in three tabs (2026-12-06): Holdings — the
 * money card and a table of every share with its price, today's move, what
 * was paid, where the price sits this year, value and gain, no tap needed;
 * the dots on a row open its actions (Bought more / Sold / fix / remove /
 * watch) — · Check — our analysis: the guide, each share's view and the
 * updates on the shares — · Activity — entries to confirm, history, news.
 * `?share=CODE` opens a share's actions (`&src=sell` its view in Check),
 * `?add=CODE` the add dialog on that share.
 */
export default function PortfolioClient() {
  const { isLoading, isLoggedIn } = useAuth();

  // SWR hydrate. Per-user data is cached; scores + codes are shared.
  const userId = getStoredUser()?.user_id ?? null;
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(() => {
    if (!userId) return [];
    return readCache<PortfolioHolding[]>(cacheKeys.portfolio(userId)) ?? [];
  });
  const [priceMap, setPriceMap] = useState<Map<string, ScoreItem>>(() => {
    const cached = readCache<ScoresResponse>(cacheKeys.scores);
    return flattenScores(cached);
  });
  const [quotes, setQuotes] = useState<Quote[]>(() => readCache<Quote[]>(cacheKeys.quotes) ?? []);
  // Codes to search when adding a share: every listed one, mutual funds included.
  const allCodes = useMemo(() => quotes.map((q) => q.code.toUpperCase()), [quotes]);
  // Name and price of every holding: the scores, else the quote (2026-12-17: mutual
  // funds have no score, so a fund showed no name, price or value).
  const livePrices = useMemo(() => {
    const m = new Map<string, LivePrice>();
    for (const q of quotes) {
      m.set(q.code.toUpperCase(), { ltp: q.ltp, change_pct: q.chg, company_name: q.name });
    }
    for (const [code, s] of priceMap) m.set(code, s);
    return m;
  }, [quotes, priceMap]);
  const [ranges, setRanges] = useState<Map<string, Range52wItem>>(new Map());
  const [dividends, setDividends] = useState<DividendsUpcoming | null>(
    () => readCache<DividendsUpcoming>(cacheKeys.dividends),
  );
  // Upcoming record dates with cash-per-share — sizes each dividend to the
  // user's position in taka. Only the record_dates slice is kept/cached.
  const [calendar, setCalendar] = useState<Pick<DividendCalendarData, "record_dates"> | null>(
    () => readCache<Pick<DividendCalendarData, "record_dates">>(cacheKeys.dividendCalendar),
  );
  const [news, setNews] = useState<WatchlistNewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(() => {
    if (!userId) return true;
    return readCache<PortfolioHolding[]>(cacheKeys.portfolio(userId)) === null;
  });
  const [error, setError] = useState<string | null>(null);
  const [dsexPct, setDsexPct] = useState<number | null>(null);
  // The page follows the one navbar language switch (docs/voice.md).
  const { lang } = useLang();
  const [lastSeen, setLastSeen] = useState<{ value: number; ts: string } | null>(null);
  const wroteLastSeen = useRef(false);

  // Which portfolio is open (main unless the reader picked another), plus the
  // history log, waiting corporate actions, cost rates and the list.
  const [pid, setPid] = useState<string>(MAIN_PORTFOLIO_ID);
  const [log, setLog] = useState<PortfolioLogEntry[]>([]);
  const [suggestions, setSuggestions] = useState<CorporateActionSuggestion[]>([]);
  const [settings, setSettings] = useState<PortfolioSettings>(DEFAULT_PORTFOLIO_SETTINGS);
  const [portfolios, setPortfolios] = useState<PortfolioListItem[]>([]);
  const [history, setHistory] = useState<PortfolioHistory | null>(null);
  // "What to buy next" from the recommendation engine (null → no card).
  const [watchEvents, setWatchEvents] = useState<PortfolioWatchEvent[]>([]);
  // The report's per-share reads (warnings, dividend safety, fair value,
  // profit change, next date) and the results calendar.
  const [glance, setGlance] = useState<Map<string, GlanceRow>>(new Map());
  const [results, setResults] = useState<UpcomingResult[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isMain = pid === MAIN_PORTFOLIO_ID;

  // The shares the reader watches (the Activity tab reads their news), the
  // Updates feed (each share's "N new" and its sheet's list), and a share to
  // open or to add from a link (?share=CODE · ?add=CODE, from My shares).
  const [watchCodes, setWatchCodes] = useState<string[]>(() => getCachedWatchlist());
  const [feed, setFeed] = useState<NotificationsFeed | null>(null);
  const [addInitial, setAddInitial] = useState<string | undefined>(undefined);
  const pending = useRef<{ share: string | null; add: string | null; sell?: boolean }>({ share: null, add: null });

  useEffect(() => {
    if (!isLoggedIn) return;
    const sync = () => setWatchCodes(getCachedWatchlist());
    loadWatchlist().then(sync).catch(() => {});
    apiGetNotifications().then(setFeed).catch(() => {});
    const qs = new URLSearchParams(window.location.search);
    pending.current = {
      share: qs.get("share")?.toUpperCase() ?? null,
      add: qs.get("add")?.toUpperCase() ?? null,
      sell: qs.get("src") === "sell",
    };
    return subscribeWatchlist(sync);
  }, [isLoggedIn]);

  function applyHoldings(next: PortfolioHolding[], nextLog?: PortfolioLogEntry[]) {
    setHoldings(next);
    if (nextLog) setLog(nextLog);
    if (userId && isMain) writeCache(cacheKeys.portfolio(userId), next);
  }

  /** A full portfolio response (GET, or an action endpoint that returns the whole state). */
  function applyResponse(res: PortfolioResponse) {
    applyHoldings(res.holdings, res.log ?? []);
    setSuggestions(res.suggestions ?? []);
    if (res.settings) setSettings(res.settings);
    if (res.portfolios) setPortfolios(res.portfolios);
  }

  // Restore the last-open portfolio for this reader (My shares is always the main one).
  useEffect(() => {
    if (!userId) return;
    try {
      const saved = localStorage.getItem(pidKey(userId));
      if (saved && saved !== MAIN_PORTFOLIO_ID) {
        setPid(saved);
        setDataLoading(true);
      }
    } catch {}
  }, [userId]);

  function selectPortfolio(next: string) {
    if (next === pid) return;
    setPid(next);
    setDataLoading(true);
    setHistory(null);
    setLog([]);
    setSuggestions([]);
    try {
      if (userId) localStorage.setItem(pidKey(userId), next);
    } catch {}
  }

  // Prior-visit snapshot (value + timestamp) powering the "since your last visit" line.
  useEffect(() => {
    if (!userId) return;
    try {
      const raw = localStorage.getItem(lastSeenKey(userId));
      setLastSeen(raw ? JSON.parse(raw) : null);
    } catch {
      setLastSeen(null);
    }
  }, [userId]);

  // Add-stock sheet
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"buy" | "add">("add");

  // Buy / Sell a specific holding — written to the history log.
  const [tx, setTx] = useState<{
    mode: "buy" | "sell";
    holding: PortfolioHolding;
    ltp: number | null;
    companyName: string | null;
  } | null>(null);

  function openTx(mode: "buy" | "sell", row: ComputedRow) {
    setTx({ mode, holding: row.holding, ltp: row.ltp, companyName: row.company_name });
  }

  // Privacy mode — blur personal amounts. Read after mount (SSR-safe).
  const [privacy, setPrivacy] = useState(false);
  useEffect(() => {
    try {
      setPrivacy(localStorage.getItem("dsex.portfolio.privacy") === "1");
    } catch {}
  }, []);
  function togglePrivacy() {
    setPrivacy((p) => {
      const next = !p;
      try {
        localStorage.setItem("dsex.portfolio.privacy", next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  // Inline edit state
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ price: "", qty: "" });
  const [editSaving, setEditSaving] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit Portfolio picker modal (select a holding → edit qty/price)
  const [editPickerOpen, setEditPickerOpen] = useState(false);
  const [pickerCode, setPickerCode] = useState("");
  const [pickerForm, setPickerForm] = useState({ price: "", qty: "" });
  const [pickerSaving, setPickerSaving] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    Promise.allSettled([
      apiGetPortfolio(pid),
      getScores(),
      getAllQuotes(),
      getDividendsUpcoming(),
      getMarketIndex(),
      getDividendCalendar(),
    ])
      .then(([p, s, c, d, m, cal]) => {
        if (cancelled) return;
        if (p.status === "fulfilled") {
          applyResponse(p.value);
        } else if (pid !== MAIN_PORTFOLIO_ID && (p.reason as { status?: number })?.status === 404) {
          // The saved portfolio was deleted elsewhere — fall back to the main one.
          selectPortfolio(MAIN_PORTFOLIO_ID);
          return;
        }
        if (m.status === "fulfilled") {
          setDsexPct(m.value.dsex_change_pct ?? null);
        }
        if (s.status === "fulfilled") {
          setPriceMap(flattenScores(s.value));
          writeCache(cacheKeys.scores, s.value);
        }
        if (c.status === "fulfilled") {
          setQuotes(c.value);
          writeCache(cacheKeys.quotes, c.value);
        }
        if (d.status === "fulfilled") {
          setDividends(d.value);
          writeCache(cacheKeys.dividends, d.value);
        }
        if (cal.status === "fulfilled") {
          const trimmed = { record_dates: cal.value.record_dates ?? [] };
          setCalendar(trimmed);
          writeCache(cacheKeys.dividendCalendar, trimmed);
        }
        if (p.status === "rejected") {
          // The portfolio itself failed: never show it as empty. With shares
          // from the last visit on this device, show those and say so;
          // without, the error card.
          const known = userId && pid === MAIN_PORTFOLIO_ID ? readCache<PortfolioHolding[]>(cacheKeys.portfolio(userId)) : null;
          if (known && known.length) {
            toast({
              message: (
                <T
                  en="We couldn't refresh your portfolio, so these are your shares from your last visit. Please try again in a moment."
                  bn="পোর্টফোলিও এখন হালনাগাদ করা যায়নি, তাই আগেরবার দেখা আপনার শেয়ারগুলো দেখানো হচ্ছে। একটু পরে আবার চেষ্টা করুন।"
                />
              ),
              tone: "error",
              duration: 8000,
            });
          } else {
            setError(String(p.reason));
          }
        }
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, pid]);

  // What the watcher spotted (all the reader's stocks, any portfolio), and
  // the results meetings in the next two weeks.
  useEffect(() => {
    if (!isLoggedIn) return;
    apiGetWatchEvents()
      .then((r) => setWatchEvents(r.events ?? []))
      .catch(() => {});
    getUpcomingResults()
      .then((r) => setResults(r.meetings ?? []))
      .catch(() => {});
  }, [isLoggedIn]);

  // Value history — refetched when the holdings change shape (codes or share counts).
  const historyKey = useMemo(
    () => holdings.map((h) => `${h.trading_code}:${h.qty}`).sort().join(","),
    [holdings],
  );
  useEffect(() => {
    if (!isLoggedIn || !historyKey) return;
    let cancelled = false;
    apiGetPortfolioHistory(pid)
      .then((h) => !cancelled && setHistory(h))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, pid, historyKey]);

  // 52-week ranges + news for the held codes — refetch when the set changes.
  const holdingCodesKey = useMemo(
    () => holdings.map((h) => h.trading_code).sort().join(","),
    [holdings],
  );
  useEffect(() => {
    const codes = holdingCodesKey ? holdingCodesKey.split(",") : [];
    if (codes.length === 0) {
      setRanges(new Map());
      setGlance(new Map());
      return;
    }
    let cancelled = false;
    // The glance takes 100 codes a request.
    const chunks: string[][] = [];
    for (let i = 0; i < codes.length; i += 100) chunks.push(codes.slice(i, i + 100));
    Promise.all(chunks.map((c) => getWatchlistGlance(c).catch(() => [] as GlanceRow[]))).then((parts) => {
      if (!cancelled) setGlance(new Map(parts.flat().map((g) => [g.code.toUpperCase(), g])));
    });
    getRange52w(codes).then((items) => {
      if (cancelled) return;
      setRanges(new Map(items.map((it) => [it.trading_code.toUpperCase(), it])));
    });
    return () => {
      cancelled = true;
    };
  }, [holdingCodesKey]);

  // News on the shares they own and watch (the Activity tab; since
  // 2026-11-25 watched shares' news lives here, not on a watchlist page).
  const newsCodesKey = useMemo(
    () => [...new Set([...holdings.map((h) => h.trading_code.toUpperCase()), ...watchCodes.map((c) => c.toUpperCase())])].sort().join(","),
    [holdings, watchCodes],
  );
  useEffect(() => {
    const codes = newsCodesKey ? newsCodesKey.split(",") : [];
    if (codes.length === 0) {
      setNews([]);
      setNewsLoading(false);
      return;
    }
    let cancelled = false;
    setNewsLoading(true);
    getWatchlistNews(codes)
      .then((items) => {
        if (!cancelled) setNews(items);
      })
      .finally(() => {
        if (!cancelled) setNewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [newsCodesKey]);

  const rows = useMemo(
    () => holdings.map((h) => compute(h, livePrices, ranges)),
    [holdings, livePrices, ranges],
  );

  const todayMove = useMemo(() => portfolioTodayMove(holdings, livePrices), [holdings, livePrices]);

  // Biggest value first unless the reader picked another order (kept on this device).
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "value", dir: "desc" });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SORT_KEY) ?? "null");
      if (saved && typeof saved.key === "string" && (saved.dir === "asc" || saved.dir === "desc")) setSort(saved);
    } catch {}
  }, []);
  /** Pick an order; the same one again turns it round. */
  function setSortTo(next: { key: SortKey; dir: "asc" | "desc" }) {
    setSort(next);
    try {
      localStorage.setItem(SORT_KEY, JSON.stringify(next));
    } catch {}
    trackEvent("pf_sort", { key: next.key, dir: next.dir });
  }
  /** A column header: its order; the same one again turns it round. */
  function pickSort(key: SortKey) {
    setSortTo(
      sort.key === key
        ? { key, dir: sort.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "az" ? "asc" : "desc" },
    );
  }

  const sortedRows = useMemo(() => {
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      // Nulls always sink to the bottom regardless of direction.
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "string" && typeof vb === "string") return va.localeCompare(vb) * dir;
      return ((va as number) - (vb as number)) * dir;
    });
  }, [rows, sort]);

  const summary = useMemo(() => {
    let totalInvested = 0;
    let totalValue = 0;
    let hasPrice = false;
    for (const r of rows) {
      totalInvested += r.cost_basis;
      if (r.current_value != null) {
        totalValue += r.current_value;
        hasPrice = true;
      }
    }
    const pnl = hasPrice ? totalValue - totalInvested : null;
    const pnl_pct = pnl != null && totalInvested > 0 ? (pnl / totalInvested) * 100 : null;
    return { totalInvested, totalValue: hasPrice ? totalValue : null, pnl, pnl_pct };
  }, [rows]);

  // The stock page's price lines per held code (glance), so "did you pay a
  // fair price?" uses the stock page's own rule once they have loaded.
  const priceLines = useMemo(
    // A backend without the field yet leaves the code out (the fallback method).
    () => new Map([...glance].filter(([, g]) => g.price_lines !== undefined).map(([code, g]) => [code, g.price_lines ?? null] as const)),
    [glance],
  );
  const analysis = useMemo(
    () => analyzePortfolio(rows, priceMap, lang, { lines: priceLines }),
    [rows, priceMap, lang, priceLines],
  );
  // Cash dividends logged on each holding since it was added (the loss
  // chapter takes them off the price that gives the money back).
  const divReceived = useMemo(() => {
    const added = new Map(holdings.map((h) => [h.trading_code.toUpperCase(), (h.added_at ?? "").slice(0, 10)]));
    const out = new Map<string, number>();
    for (const e of log) {
      if (e.kind !== "dividend" || e.status !== "applied" || !e.code) continue;
      const code = e.code.toUpperCase();
      const since = added.get(code);
      if (since == null || (e.record_date ?? e.date) < since) continue;
      out.set(code, (out.get(code) ?? 0) + (e.amount ?? 0));
    }
    return out;
  }, [holdings, log]);
  // The guide (2026-11-30) names no share to buy: the recommendation engine
  // is no longer asked here, so the report runs on an empty plan, no grade
  // lifts and no grade path.
  const rebalance = useMemo(() => planFromEngine(null, lang), [lang]);
  const nextBoth = useMemo(
    () => ({
      en: buildNextMove(analysis, planFromEngine(null, "en"), "en"),
      bn: buildNextMove(analysis, planFromEngine(null, "bn"), "bn"),
    }),
    [analysis],
  );
  const proInsights = useMemo(() => buildProInsights(analysis, priceMap, lang), [analysis, priceMap, lang]);
  const { isPremium, state: planState } = usePremium();
  // An extra portfolio kept from a free month that has ended: readable, not editable.
  const readOnly = !isMain && !isPremium;
  const made = useMemo(() => moneyMade(holdings, livePrices, log, settings), [holdings, livePrices, log, settings]);

  // Updates on the stocks in the open portfolio only — chapter 2 is about these.
  const heldUpper = useMemo(
    () => new Set(holdings.map((h) => h.trading_code.toUpperCase())),
    [holdings],
  );
  const myWatch = useMemo(
    () => watchEvents.filter((e) => typeof e.code === "string" && heldUpper.has(e.code.toUpperCase())),
    [watchEvents, heldUpper],
  );
  // Each share's updates: the Updates feed's own rows the reader may see
  // (a free reader's counted ones never name a share), newest first.
  const feedOf = useMemo(() => {
    const by = new Map<string, NotificationItem[]>();
    if (!feed) return by;
    for (const i of visibleFeed(feed.items, feed.premium).shown) {
      if (!i.code || i.kind === "letter" || i.kind === "brief") continue;
      const code = i.code.toUpperCase();
      by.set(code, [...(by.get(code) ?? []), i]);
    }
    return by;
  }, [feed]);

  // Search + filter chips, shown from FILTER_FROM stocks. A filter whose chip
  // has gone (its count fell to 0) falls back to "All".
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<HoldFilter>("all");
  const showFilters = holdings.length >= FILTER_FROM;
  const filterCounts = useMemo(() => {
    const counts: Record<HoldFilter, number> = { all: rows.length, loss: 0 };
    for (const r of rows) {
      for (const f of FILTERS) if (f.key !== "all" && matchesFilter(r, f.key)) counts[f.key]++;
    }
    return counts;
  }, [rows]);
  const activeFilter: HoldFilter = showFilters && filterCounts[filter] > 0 ? filter : "all";
  const q = showFilters ? query.trim().toLowerCase() : "";
  const visibleRows = useMemo(() => {
    if (activeFilter === "all" && !q) return sortedRows;
    return sortedRows.filter((r) => {
      const code = r.holding.trading_code.toUpperCase();
      if (!matchesFilter(r, activeFilter)) return false;
      return !q || code.toLowerCase().includes(q) || (r.company_name ?? "").toLowerCase().includes(q);
    });
  }, [sortedRows, activeFilter, q]);

  // A tap on a share opens its whole story in a sheet (2026-11-23; it was a
  // drawer that opened in the list).
  const [sheetId, setSheetId] = useState<string | null>(null);
  // Buy / Sell: which share to pick (the pick sheet further down).
  const [tradeMode, setTradeMode] = useState<"buy" | "sell" | null>(null);

  // Which tab is open (2026-12-06): Holdings · Check · Activity. The hash
  // names it (#check, #activity), and an old #anchor (#pf-premium, #dividends,
  // #pf-corrections …) opens the tab it lives in and scrolls to it.
  const [view, setView] = useState<PfView>("holdings");
  const [jump, setJump] = useState<{ id: string; n: number } | null>(null);
  function pickView(v: PfView) {
    setView(v);
    setJump((j) => ({ id: "pf-tabs-top", n: (j?.n ?? 0) + 1 }));
    trackEvent("pf_tab", { view: v });
    try {
      const url = new URL(window.location.href);
      url.hash = v === "holdings" ? "" : v;
      window.history.replaceState(null, "", url.toString());
    } catch {}
  }
  useEffect(() => {
    if (dataLoading || holdings.length === 0) return;
    const follow = () => {
      const h = window.location.hash;
      if (!h) return;
      setView(viewOfHash(h));
      if (!isTabHash(h)) setJump((j) => ({ id: safeDecode(h.slice(1)), n: (j?.n ?? 0) + 1 }));
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [dataLoading, holdings.length > 0]);
  useEffect(() => {
    if (!jump) return;
    // Two frames: the panel shows, then its contents lay out.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById(jump.id);
        if (!el) return;
        // A tab switch only brings the bar back when the page sits below it.
        if (jump.id === "pf-tabs-top" && el.getBoundingClientRect().top >= 0) return;
        el.scrollIntoView({ block: "start" });
      }),
    );
    return () => cancelAnimationFrame(raf);
  }, [jump, view]);

  // Counted as Premium's the same way the Updates feed locks them (a fired
  // rule is open to every reader).
  const lockedWatchCount = useMemo(() => myWatch.filter((e) => WATCH_KINDS.has(e.kind) && !e.free).length, [myWatch]);

  // The reader's own stakes for the page's one Premium lock, in taka.
  const proStakes = useMemo(
    // The week's free events are open above the lock, so they aren't stakes.
    () => buildPremiumStakes(analysis, proInsights, lockedWatchCount, lang),
    [analysis, proInsights, lockedWatchCount, lang],
  );

  // Moment of value: the reader just reached 3 stocks — tell them what Premium
  // adds, once. Opens /premium (Premium is bought there).
  const prevCount = useRef<number | null>(null);
  useEffect(() => {
    if (dataLoading) return;
    const n = holdings.length;
    const before = prevCount.current;
    prevCount.current = n;
    if (before == null || !userId || !isMain || planState !== "free") return;
    if (before >= 3 || n < 3) return;
    try {
      if (localStorage.getItem(nudgeKey(userId))) return;
      localStorage.setItem(nudgeKey(userId), "1");
    } catch {}
    trackEvent("premium_nudge", { area: "portfolio", why: "third_holding" });
    toast({
      message: lang === "bn"
        ? `আপনার পোর্টফোলিওতে এখন ${n}টি শেয়ার। প্রিমিয়াম প্রতিদিন প্রতিটির ওপর নজর রাখে।`
        : `You now have ${n} shares in your portfolio. Premium keeps an eye on every one of them each day.`,
      duration: 8000,
      action: {
        label: lang === "bn" ? "দেখুন" : "See Premium",
        onClick: () => {
          savePremiumContext({
            from: "portfolio",
            label: lang === "bn" ? "প্রতিটি শেয়ারের ওপর প্রতিদিনের নজরদারি" : "A daily check on every share you own",
            stakes: proStakes,
          });
          window.location.href = PREMIUM_PATH;
        },
      },
    });
  }, [holdings.length, dataLoading, userId, isMain, planState, lang, proStakes]);

  async function runAction(verb: "apply" | "dismiss" | "undo", id: string) {
    try {
      applyResponse(await apiPortfolioAction(verb, id, pid));
      toast({
        message:
          verb === "apply" ? (
            <T en="Added to your holding" bn="আপনার শেয়ারে যোগ হয়েছে" />
          ) : verb === "undo" ? (
            <T en="Undone" bn="আগের অবস্থায় ফেরানো হয়েছে" />
          ) : (
            <T en="Hidden" bn="লুকানো হয়েছে" />
          ),
        tone: verb === "dismiss" ? "neutral" : "success",
      });
    } catch (err) {
      if (isLimitError(err, "portfolios")) return showLimitNotice("portfolios");
      // The backend refuses an undo it can't make exact (a trade logged after
      // the bonus, or fewer shares now than it added) with a 400.
      if (verb === "undo" && (err as { status?: number })?.status === 400) {
        toast({
          message: (
            <T
              en="This bonus can't be undone here, because the share count has changed since. Edit the holding's share count and price instead."
              bn="এরপর শেয়ারের সংখ্যা বদলে যাওয়ায় এই বোনাস এখান থেকে ফেরানো যাবে না। এর বদলে শেয়ারের সংখ্যা ও দাম সম্পাদনা করুন।"
            />
          ),
          tone: "error",
        });
        return;
      }
      toast({ message: <T en="We couldn't save that. Please try again." bn="সেভ করা যায়নি। আবার চেষ্টা করুন।" />, tone: "error" });
    }
  }

  async function removeLogEntry(id: string) {
    try {
      applyResponse(await apiDeleteLogEntry(id, pid));
    } catch (err) {
      if (isLimitError(err, "portfolios")) return showLimitNotice("portfolios");
      toast({ message: <T en="We couldn't remove it. Please try again." bn="সরানো যায়নি। আবার চেষ্টা করুন।" />, tone: "error" });
    }
  }

  // Snapshot this visit's value once data has settled, so the *next* visit can
  // show the change since now. Written once per mount.
  useEffect(() => {
    if (dataLoading || !userId || wroteLastSeen.current || summary.totalValue == null) return;
    wroteLastSeen.current = true;
    try {
      localStorage.setItem(
        lastSeenKey(userId),
        JSON.stringify({ value: summary.totalValue, ts: new Date().toISOString() }),
      );
    } catch {}
  }, [dataLoading, userId, summary.totalValue]);

  const valueDelta = useMemo(() => {
    if (!lastSeen || summary.totalValue == null) return null;
    if (Date.now() - Date.parse(lastSeen.ts) < LAST_SEEN_MIN_AGE_MS) return null;
    return { delta: summary.totalValue - lastSeen.value, since: lastSeen.ts };
  }, [lastSeen, summary.totalValue]);

  // The report (2026-10-30): the answer, four chapters, the plan and the
  // questions for the Premium card — all from what the page already holds.
  const reportInput = useMemo<ReportInput>(
    () => ({
      analysis,
      next: nextBoth,
      plan: rebalance,
      lifts: [],
      pro: proInsights,
      priceMap,
      glance,
      results,
      watch: myWatch,
      // Buy more / Sell marks are retired on this page (2026-11-30).
      flips: [],
      today: isoLocal(todayDhaka()),
      sinceLast: valueDelta,
      feePct: settings.fee_pct,
      divReceived,
      path: null,
      divTaxPct: settings.div_tax_pct,
    }),
    [analysis, nextBoth, rebalance, proInsights, priceMap, glance, results, myWatch, valueDelta, settings.fee_pct, settings.div_tax_pct, divReceived],
  );
  // The report and guide read several secondary feeds (watch events, results,
  // glance, the dividend log). If odd data in one of them makes a builder
  // throw, it is reported and the builder runs again without them, so the
  // page still shows (2026-12-15: one event with no day blanked the page).
  const leanInput = useMemo<ReportInput>(
    () => ({ ...reportInput, watch: [], results: [], glance: new Map(), divReceived: new Map(), sinceLast: null }),
    [reportInput],
  );
  const report = useMemo(
    () => safelyThen(() => buildPortfolioReport(reportInput), () => buildPortfolioReport(leanInput), "portfolio:report"),
    [reportInput, leanInput],
  );
  // The guide (2026-11-30): five questions, be careful about, could be
  // better, choosing your next share, and each share's observation.
  const guide = useMemo(
    () => safelyThen(() => buildPortfolioGuide(reportInput, report), () => buildPortfolioGuide(leanInput, report), "portfolio:guide"),
    [reportInput, leanInput, report],
  );
  // Sell alerts on the shares in this portfolio, newest first (they sit in
  // "Needs your attention", inside the card about that share).
  const sellAlerts = useMemo<PfSellAlert[]>(
    () =>
      sortedRows
        .flatMap((r) => {
          const code = r.holding.trading_code.toUpperCase();
          const item = (feedOf.get(code) ?? []).find((i) => i.kind === "sell");
          return item ? [{ code, item }] : [];
        })
        .sort((x, y) => Date.parse(y.item.at) - Date.parse(x.item.at)),
    [sortedRows, feedOf],
  );
  // The Updates feed's rows on the shares in this portfolio, newest first.
  const heldUpdates = useMemo(
    () =>
      [...feedOf.entries()]
        .filter(([c]) => heldUpper.has(c))
        .flatMap(([, items]) => items)
        .sort((x, y) => Date.parse(y.at) - Date.parse(x.at)),
    [feedOf, heldUpper],
  );
  const sheetSrc = rows.find((r) => r.holding.id === sheetId) ?? null;
  /** Close the share's sheet, then act on its row (the next dialog opens on its own). */
  function sheetFor(act: (r: ComputedRow) => void) {
    const r = sheetSrc;
    setSheetId(null);
    if (r) act(r);
  }
  /** A share's view in the Check tab ("{CODE} details" in the guide's notes, a sell alert). */
  function openShareByCode(code: string) {
    setView("check");
    setJump((j) => ({ id: `pf-s-${code.toUpperCase()}`, n: (j?.n ?? 0) + 1 }));
  }

  // ?share=CODE opens that share's sheet; ?add=CODE the add dialog on it
  // (My shares' "I own it"), ?add=new an empty one. Once the portfolio is in,
  // on the main portfolio.
  useEffect(() => {
    const p = pending.current;
    if ((!p.share && !p.add) || dataLoading || !isMain) return;
    if (p.share) {
      const r = rows.find((x) => x.holding.trading_code.toUpperCase() === p.share);
      // A sell alert opens the share's view in Check; "Buy or sell" its actions.
      if (r && p.sell) openShareByCode(p.share);
      else if (r) setSheetId(r.holding.id);
    }
    if (p.add) {
      // `?add=new` (My shares' "Add my shares") opens the dialog empty.
      setAddInitial(p.add === "NEW" ? undefined : p.add);
      openAdd();
    }
    pending.current = { share: null, add: null };
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("share");
      url.searchParams.delete("add");
      window.history.replaceState(null, "", url.toString());
    } catch {}
  }, [dataLoading, rows, isMain]);

  const bn = lang === "bn";
  // The analysis is Premium (2026-11-02): a free reader's chips skip its
  // chapters and point at the one Premium card instead.
  const reportOpen = usePremiumOpen();
  const statementHref = isMain ? "/portfolio/statement" : `/portfolio/statement?pid=${encodeURIComponent(pid)}`;

  const existingCodes = useMemo(
    () => new Set(holdings.map((h) => h.trading_code)),
    [holdings],
  );

  // No free cap on shares since 2026-11-02 (was 7): every account holds up to
  // MAX_HOLDINGS (100) shares a portfolio; buying more of one held always works.
  function openAdd(mode: "buy" | "add" = "add") {
    if (holdings.length >= MAX_HOLDINGS) {
      toast({
        message: lang === "bn"
          ? `একটি পোর্টফোলিওতে সর্বোচ্চ ${MAX_HOLDINGS}টি শেয়ার রাখা যায়। নতুন যোগ করতে একটি বাদ দিন।`
          : `A portfolio can hold up to ${MAX_HOLDINGS} shares. Remove one to add another.`,
      });
      return;
    }
    setAddMode(mode === "buy" ? "buy" : "add");
    setAddOpen(true);
  }

  // Finish adding your shares (2026-11-30, user: after the first share the page
  // "directly show the analysis based on that single share"). A portfolio
  // started in the last SETUP_DAYS with fewer than SETUP_UNTIL shares shows one
  // card asking for the rest, and holds back the check (on one share every
  // answer is a warning) until it has them or the reader taps "That's all my
  // shares". The tap is kept on this device, per portfolio.
  const [setupDone, setSetupDone] = useState(false);
  useEffect(() => {
    if (!userId) return;
    try {
      setSetupDone(localStorage.getItem(setupKey(userId, pid)) === "1");
    } catch {
      setSetupDone(false);
    }
  }, [userId, pid]);
  const startedRecently = useMemo(() => {
    if (holdings.length === 0) return false;
    const first = Math.min(...holdings.map((h) => Date.parse(h.added_at) || Date.now()));
    return Date.now() - first < SETUP_DAYS * 86_400_000;
  }, [holdings]);
  const settingUp =
    !readOnly && !dataLoading && !setupDone && startedRecently && holdings.length > 0 && holdings.length < SETUP_UNTIL;

  function finishSetup() {
    setSetupDone(true);
    trackEvent("pf_setup", { action: "done", n: holdings.length });
    try {
      if (userId) localStorage.setItem(setupKey(userId, pid), "1");
    } catch {}
  }

  function startEdit(h: PortfolioHolding) {
    setEditId(h.id);
    setRowError(null);
    setEditForm({ price: String(h.buy_price), qty: String(h.qty) });
  }

  async function handleEditSave() {
    if (!editId) return;
    setRowError(null);
    const price = parseFloat(editForm.price);
    const qty = parseInt(editForm.qty, 10);
    if (isNaN(price) || price <= 0) return setRowError("Invalid price.");
    if (isNaN(qty) || qty <= 0) return setRowError("Invalid qty.");
    setEditSaving(true);
    try {
      const res = await apiUpdateHolding(editId, { buy_price: price, qty }, pid);
      applyHoldings(res.holdings);
      setEditId(null);
    } catch (err: unknown) {
      setRowError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setEditSaving(false);
    }
  }

  function openEditPicker() {
    if (holdings.length === 0) return;
    const first = holdings[0];
    setPickerCode(first.trading_code);
    setPickerForm({ price: String(first.buy_price), qty: String(first.qty) });
    setPickerError(null);
    setEditPickerOpen(true);
  }

  function selectPickerCode(code: string) {
    setPickerCode(code);
    setPickerError(null);
    const h = holdings.find((x) => x.trading_code === code);
    if (h) setPickerForm({ price: String(h.buy_price), qty: String(h.qty) });
  }

  async function savePicker() {
    const h = holdings.find((x) => x.trading_code === pickerCode);
    if (!h) return;
    setPickerError(null);
    const price = parseFloat(pickerForm.price);
    const qty = parseInt(pickerForm.qty, 10);
    if (isNaN(price) || price <= 0) return setPickerError("Invalid price.");
    if (isNaN(qty) || qty <= 0) return setPickerError("Invalid qty.");
    setPickerSaving(true);
    try {
      const res = await apiUpdateHolding(h.id, { buy_price: price, qty }, pid);
      applyHoldings(res.holdings);
      setEditPickerOpen(false);
    } catch (err: unknown) {
      setPickerError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setPickerSaving(false);
    }
  }

  function handleDelete(id: string) {
    setConfirmDeleteId(id);
  }

  async function confirmDelete() {
    const id = confirmDeleteId;
    if (!id) return;
    const removedCode = holdings.find((x) => x.id === id)?.trading_code ?? null;
    setConfirmDeleteId(null);
    setBusyId(id);
    setRowError(null);
    try {
      const res = await apiDeleteHolding(id, pid);
      applyHoldings(res.holdings);
      setEditId(null);
      // Keep the Edit Portfolio picker in sync when the selected stock is removed.
      if (editPickerOpen && removedCode === pickerCode) {
        if (res.holdings.length === 0) {
          setEditPickerOpen(false);
        } else {
          const next = res.holdings[0];
          setPickerCode(next.trading_code);
          setPickerForm({ price: String(next.buy_price), qty: String(next.qty) });
        }
      }
    } catch (err: unknown) {
      setRowError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading) {
    return <PortfolioSkeleton />;
  }

  if (!isLoggedIn) {
    return (
      <section className="soft-card pf-empty mx-auto mt-4 w-full max-w-md">
        <h2 className="pf-empty-title">
          <T en="Sign in to see your portfolio" bn="পোর্টফোলিও দেখতে সাইন ইন করুন" />
        </h2>
        <p className="pf-empty-text">
          <T
            en="Your shares, your profit or loss and your dividends, all in one place."
            bn="আপনার শেয়ার, মুনাফা-লোকসান আর ডিভিডেন্ড, সবকিছু এক জায়গায় দেখুন।"
          />
        </p>
        <div className="pf-empty-actions">
          <Button href={authHref("/login", "/portfolio")} variant="primary">
            <T en="Sign in" bn="সাইন ইন" />
          </Button>
          <Button href={authHref("/register", "/portfolio")} variant="quiet">
            <T en="Create an account" bn="অ্যাকাউন্ট খুলুন" />
          </Button>
        </div>
      </section>
    );
  }

  if (dataLoading) {
    return <PortfolioSkeleton />;
  }

  if (error) {
    return (
      <ErrorState
        size="inline"
        title={<T en="We couldn't load your portfolio" bn="পোর্টফোলিও এখন লোড করা যাচ্ছে না" />}
        reload
        className="mt-4"
      />
    );
  }

  const editingHolding = holdings.find((h) => h.id === editId) ?? null;

  const bnCls = bn ? "font-bn" : "";
  const L = (en: string, b: string) => (bn ? b : en);

  // The share list (2026-12-06, the three tabs): each share's price, today's
  // move, value and gain in taka and %, nothing from our analysis. Phones: two
  // lines; from 900px a table whose headers sort.
  const signedTk = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${takaGroup(Math.abs(v))}`;
  const signedPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
  const toneOf = (v: number | null) => (v == null ? "pf-flat" : v > 0 ? "pf-up" : v < 0 ? "pf-down" : "pf-flat");

  /** Where today's price sits in its year, as a small bar (from 900px). */
  const yearBar = (row: ComputedRow) => {
    if (row.ltp == null || row.w52_high == null || row.w52_low == null || row.w52_high <= row.w52_low) return "—";
    const pos = Math.max(0, Math.min(1, (row.ltp - row.w52_low) / (row.w52_high - row.w52_low)));
    return (
      <span
        className="pfr-year"
        title={L(`Low ${money(row.w52_low)} · High ${money(row.w52_high)}`, `সর্বনিম্ন ${money(row.w52_low)} · সর্বোচ্চ ${money(row.w52_high)}`)}
      >
        <span className="pfr-year-bar" aria-hidden="true">
          <i style={{ left: `${(pos * 100).toFixed(1)}%` }} />
        </span>
        <span className="sr-only">
          {L(
            `${Math.round(pos * 100)}% of the way from its yearly low to its high`,
            `বছরের সর্বনিম্ন থেকে সর্বোচ্চের ${Math.round(pos * 100)}% পথে`,
          )}
        </span>
      </span>
    );
  };

  const ownedRow = (row: ComputedRow) => {
    const code = row.holding.trading_code;
    const name = companyShort(row.company_name) || code;
    const qty = row.holding.qty.toLocaleString("en-IN");
    const today = row.today_pct;
    return (
      <article key={row.holding.id} className="pf-hold">
        <div className="pfr">
          <span className="pfr-who">
            <span className="pfr-name">
              <Link href={`/stock/${code}`} className="pfr-name-t" title={name}>
                {code}
              </Link>
            </span>
            <span className={`pfr-sub ${bnCls}`}>
              <span className="pfr-m">
                <span className="pv">{bn ? `${qty}টি শেয়ার` : `${qty} shares`}</span>
                {L(" · paid ", " · কেনা ")}
                <span className="pv">{money(row.holding.buy_price)}</span>
                {L(" · now ", " · এখন ")}
                {row.ltp != null ? money(row.ltp) : "—"}
                {today != null && (
                  <>
                    {" "}
                    <span className={toneOf(today)}>{signedPct(today)}</span>
                  </>
                )}
              </span>
            </span>
          </span>
          <span className="pfr-d pv">{qty}</span>
          <span className="pfr-d pv">{money(row.holding.buy_price)}</span>
          <span className="pfr-d">{row.ltp != null ? money(row.ltp) : "—"}</span>
          <span className={`pfr-d ${toneOf(today)}`}>{today != null ? signedPct(today) : "—"}</span>
          <span className="pfr-d">{yearBar(row)}</span>
          <span className="pfr-val">
            <b className="pv">{row.current_value != null ? takaGroup(row.current_value) : "—"}</b>
            <span className={`pfr-gain pv ${toneOf(row.pnl)}`}>
              {row.pnl != null ? (
                <>
                  <span>{signedTk(row.pnl)}</span>
                  {row.pnl_pct != null && <span> ({signedPct(row.pnl_pct)})</span>}
                </>
              ) : (
                "—"
              )}
            </span>
          </span>
        </div>
      </article>
    );
  };

  /** The list's last row: the whole portfolio. */
  const totalRow = (
    <div className="pfr pfr-total">
      <span className="pfr-who">
        <span className="pfr-name">
          <span className="pfr-name-t">{L("Total", "মোট")}</span>
        </span>
        {todayMove && (
          <span className={`pfr-sub pfr-m ${bnCls}`}>
            {L("Today ", "আজ ")}
            <span className={`pv ${toneOf(todayMove.delta)}`}>
              {signedTk(todayMove.delta)} ({signedPct(todayMove.pct)})
            </span>
          </span>
        )}
      </span>
      <span className="pfr-d" />
      <span className="pfr-d pv">{takaGroup(summary.totalInvested)}</span>
      <span className="pfr-d" />
      <span className={`pfr-d ${toneOf(todayMove?.pct ?? null)}`}>{todayMove ? signedPct(todayMove.pct) : "—"}</span>
      <span className="pfr-d" />
      <span className="pfr-val">
        <b className="pv">{summary.totalValue != null ? takaGroup(summary.totalValue) : "—"}</b>
        <span className={`pfr-gain pv ${toneOf(summary.pnl)}`}>
          {summary.pnl != null ? (
            <>
              <span>{signedTk(summary.pnl)}</span>
              {summary.pnl_pct != null && <span> ({signedPct(summary.pnl_pct)})</span>}
            </>
          ) : (
            "—"
          )}
        </span>
      </span>
    </div>
  );

  /** A column header that sorts (from 900px). */
  const headCell = (key: SortKey | null, en: string, b: string) => {
    if (!key) return <span className="pfr-h">{L(en, b)}</span>;
    const on = sort.key === key;
    return (
      <button
        type="button"
        className="pfr-h pfr-h-btn"
        data-on={on ? "1" : undefined}
        aria-pressed={on}
        onClick={() => pickSort(key)}
      >
        {L(en, b)}
        {on && <span aria-hidden="true">{sort.dir === "asc" ? " ↑" : " ↓"}</span>}
      </button>
    );
  };

  /** Finish adding your shares: one card, the check waits (see settingUp). */
  const setupCard = (where: string) => (
      <section className={`soft-card pf-setup pf-block ${bnCls}`} lang={bn ? "bn" : undefined} aria-labelledby={`pf-setup-t-${where}`}>
        <h2 id={`pf-setup-t-${where}`} className="pf-setup-t">
          {holdings.length === 1
            ? L("You've added 1 share. Add the rest.", "1টি শেয়ার যোগ হয়েছে। বাকিগুলো যোগ করুন।")
            : L(`You've added ${holdings.length} shares. Add the rest.`, `${holdings.length}টি শেয়ার যোগ হয়েছে। বাকিগুলো যোগ করুন।`)}
        </h2>
        <p className="pf-setup-codes">
          {holdings.map((h) => h.trading_code.toUpperCase()).join(" · ")}
        </p>
        <p className="pf-setup-text">
          {L(
            "Add every share you own, and we check the whole portfolio: how strong the companies are, how your money is spread and what to watch. On one or two shares, almost every answer would be a warning.",
            "সব শেয়ার যোগ করুন, আমরা পুরো পোর্টফোলিও যাচাই করব: কোম্পানিগুলো কতটা শক্তিশালী, বিনিয়োগ কীভাবে ছড়ানো, কোন দিকে খেয়াল রাখবেন। মাত্র এক-দুটি শেয়ার দিয়ে যাচাই করলে প্রায় সব উত্তরই সতর্কতা হয়ে দাঁড়ায়।",
          )}
        </p>
        <div className="pf-setup-actions">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => {
              trackEvent("pf_setup", { action: "add", n: holdings.length });
              openAdd();
            }}
          >
            <IconPlus size={20} />
            <span>{L("Add another share", "আরেকটি শেয়ার যোগ করুন")}</span>
          </Button>
          <Button type="button" variant="link" size="md" onClick={finishSetup}>
            {L("That's all my shares", "আমার শেয়ার এগুলোই")}
          </Button>
        </div>
      </section>
  );

  // Buy / Sell (2026-12-06, user: "for buy/sell use separate button from
  // table … add a share, buy, sell 3 options separately"): pick which share,
  // then the usual buy / sale dialog. One share skips the pick.
  function startTrade(mode: "buy" | "sell") {
    trackEvent("pf_trade_start", { mode, n: rows.length });
    if (rows.length === 1) return openTx(mode, rows[0]);
    setTradeMode(mode);
  }
  const tradeSheet = (
    <Sheet
      open={tradeMode != null}
      onClose={() => setTradeMode(null)}
      title={
        tradeMode === "sell"
          ? L("Which share did you sell?", "কোন শেয়ার বিক্রি করেছেন?")
          : L("Which share did you buy more of?", "কোন শেয়ার আরও কিনেছেন?")
      }
    >
      <div className={`pft-pick ${bnCls}`}>
        <ul className="pft-pick-list">
          {sortedRows.map((r) => {
            const code = r.holding.trading_code;
            return (
              <li key={r.holding.id}>
                <button
                  type="button"
                  className="pft-pick-row"
                  onClick={() => {
                    const mode = tradeMode ?? "buy";
                    setTradeMode(null);
                    openTx(mode, r);
                  }}
                >
                  <span className="min-w-0">
                    <b>{companyShort(r.company_name) || code}</b>
                    <span className="pv">
                      {code}
                      {" · "}
                      {bn ? `${r.holding.qty.toLocaleString("en-IN")}টি শেয়ার` : `${r.holding.qty.toLocaleString("en-IN")} shares`}
                    </span>
                  </span>
                  <span className="pft-pick-price">{r.ltp != null ? money(r.ltp) : "—"}</span>
                  <IconChevronRight size={16} />
                </button>
              </li>
            );
          })}
        </ul>
        {tradeMode === "buy" && (
          <p className="pft-pick-note">
            {L("Bought a share you don't have here yet? ", "এখানে নেই এমন শেয়ার কিনেছেন? ")}
            <button
              type="button"
              className="pft-pick-link"
              onClick={() => {
                setTradeMode(null);
                openAdd();
              }}
            >
              {L("Add a share", "শেয়ার যোগ করুন")}
            </button>
          </p>
        )}
      </div>
    </Sheet>
  );

  // A share's actions (2026-12-06): log a buy or a sale, fix it, remove it,
  // watch it. Its numbers sit in the table and our view of it in Check.
  const actRow = rows.find((r) => r.holding.id === sheetId) ?? null;
  const actName = actRow ? companyShort(actRow.company_name) || actRow.holding.trading_code : "";
  const shareSheet = (
    <Sheet open={actRow != null} onClose={() => setSheetId(null)} title={actName}>
      {actRow && (
        <div className={`pfa ${bnCls}`}>
          <p className="pfa-sub pv">
            <b>{actRow.holding.trading_code}</b>
            {" · "}
            {bn
              ? `${actRow.holding.qty.toLocaleString("en-IN")}টি শেয়ার`
              : `${actRow.holding.qty.toLocaleString("en-IN")} shares`}
            {L(" · paid ", " · কেনা ")}
            {money(actRow.holding.buy_price)}
          </p>
          <div className="pfa-two">
            <Button type="button" variant="primary" onClick={() => sheetFor((r) => openTx("buy", r))}>
              {L("Bought more", "আরও কিনেছি")}
            </Button>
            <Button type="button" variant="quiet" onClick={() => sheetFor((r) => openTx("sell", r))}>
              {L("Sold", "বিক্রি করেছি")}
            </Button>
          </div>
          <div className="pfa-list">
            <WatchButton code={actRow.holding.trading_code} name={actName} ltp={actRow.ltp} />
            <Button type="button" variant="quiet" size="sm" onClick={() => sheetFor((r) => startEdit(r.holding))}>
              {L("Fix a mistake", "ভুল ঠিক করুন")}
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={() => sheetFor((r) => handleDelete(r.holding.id))}>
              {L("Remove", "সরান")}
            </Button>
          </div>
          <div className="pfa-links">
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => sheetFor((r) => openShareByCode(r.holding.trading_code))}
            >
              {L("Our view of it, in Check", "আমাদের মূল্যায়ন দেখুন যাচাই ট্যাবে")}
              <IconChevronRight size={16} />
            </Button>
            <Button href={`/stock/${actRow.holding.trading_code}`} variant="link" size="sm">
              {L(`Open the ${actRow.holding.trading_code} page`, `${actRow.holding.trading_code}-এর পেজ খুলুন`)}
              <IconChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );

  return (
    <div className="flex flex-col" data-privacy={privacy ? "on" : "off"}>
      {/* Top row: which portfolio — only when there is more than one
          (one portfolio gets a quiet "+ Another portfolio" under the money card). */}
      {portfolios.length > 1 && (
        <div className="pf-topbar mb-4">
          <div className="min-w-0 flex-1">
            <SectionBoundary where="portfolio:PortfolioSwitcher">
              <PortfolioSwitcher
                portfolios={portfolios.length ? portfolios : [{ id: MAIN_PORTFOLIO_ID, name: "My portfolio", count: holdings.length }]}
                active={pid}
                lang={lang}
                onSelect={selectPortfolio}
                onChanged={(list, select) => {
                  setPortfolios(list);
                  if (select) selectPortfolio(select);
                }}
              />
            </SectionBoundary>
          </div>
        </div>
      )}

      {readOnly && (
        <div className="soft-card pf-note mb-4">
          <span className="pf-note-icon"><IconLock size={16} /></span>
          <p className={`pf-note-text ${bnCls}`}>
            {L(
              "This extra portfolio is read-only now. Premium lets you change it again.",
              "এই বাড়তি পোর্টফোলিওটি এখন শুধু দেখা যাবে; কোনো পরিবর্তন করতে প্রিমিয়াম প্রয়োজন।",
            )}
          </p>
        </div>
      )}

      {rowError && <p className="form-error mb-3">{rowError}</p>}

      {holdings.length === 0 ? (
        <div className="flex flex-col gap-4">
          {isMain && !readOnly ? (
            // Two equal ways to start (2026-11-25, "Compare and Builder Homes"):
            // add the shares you own, or let the builder plan your money.
            <section className={`soft-card pf-empty pf-rise ${bnCls}`} lang={bn ? "bn" : undefined}>
              <h2 className="pf-empty-title">{L("Start your portfolio", "আপনার পোর্টফোলিও শুরু করুন")}</h2>
              <p className="pf-empty-text">
                {L(
                  "After that, this page shows your profit and loss, dividends, news and what to do with each share, every day.",
                  "এরপর প্রতিদিন এই পেজে দেখবেন আপনার লাভ-লোকসান, ডিভিডেন্ড, খবর আর প্রতিটি শেয়ারের করণীয়।",
                )}
              </p>
              <StartChoices onAdd={openAdd} from="portfolio" />
              <p className="pf-empty-text">
                {L("Not sure yet? ", "এখনো নিশ্চিত নন? ")}
                <Link href="/sample-portfolio/diversified" className="font-semibold text-primary">
                  {L("See a sample portfolio", "নমুনা পোর্টফোলিও দেখুন")}
                </Link>
              </p>
            </section>
          ) : (
          <section className={`soft-card pf-empty pf-rise ${bnCls}`} lang={bn ? "bn" : undefined}>
            <h2 className="pf-empty-title">{L("Start tracking your portfolio", "আপনার পোর্টফোলিও শুরু করুন")}</h2>
            <p className="pf-empty-text">
              {L(
                "Add the shares you own once. After that, this page shows your profit and loss, dividends, news and what to do with each share, every day.",
                "শেয়ারগুলো একবার যোগ করুন। এরপর প্রতিদিন এই পেজে দেখবেন আপনার লাভ-লোকসান, ডিভিডেন্ড, খবর আর প্রতিটি শেয়ারের করণীয়।",
              )}
            </p>
            <ol className="pf-steps">
              {[
                [L("Find your share", "শেয়ার খুঁজুন"), L("Type the code, such as GP or BATBC.", "কোড লিখুন, যেমন GP বা BATBC।")],
                [L("Enter the price and number", "দাম ও সংখ্যা দিন"), L("What you paid, and how many shares you bought.", "কত দামে কিনেছেন, আর কতগুলো শেয়ার।")],
                [L("See how your portfolio is doing", "পোর্টফোলিওর অবস্থা দেখুন"), L("Your profit, how many of our 5 checks look fine, and what needs a look, after every close.", "প্রতিদিন বাজার বন্ধের পর আপনার মুনাফা, 5টি মানদণ্ডের কয়টিতে অবস্থা ভালো, আর কোথায় নজর দেওয়া দরকার।")],
              ].map(([t, d], i) => (
                <li key={i} className="pf-step">
                  <span className="pf-step-n">{i + 1}</span>
                  <span>
                    <p className="pf-step-t">{t}</p>
                    <p className="pf-step-d">{d}</p>
                  </span>
                </li>
              ))}
            </ol>
            <div className="pf-empty-actions">
              <Button type="button" variant="primary" size="lg" onClick={() => openAdd()}>
                {L("Add your first share", "প্রথম শেয়ার যোগ করুন")}
              </Button>
              <Button href="/sample-portfolio/diversified" variant="quiet" size="lg">
                {L("See a sample portfolio", "নমুনা পোর্টফোলিও দেখুন")}
              </Button>
            </div>
          </section>
          )}

          {/* A reader who sold everything still has their records */}
          <SectionBoundary where="portfolio:CorrectionsCard">
            <CorrectionsCard
              log={log}
              suggestions={suggestions}
              holdings={holdings}
              lang={lang}
              readOnly={readOnly}
              onAction={runAction}
            />
          </SectionBoundary>
          <SectionBoundary where="portfolio:MoneyMadeCard">
            <MoneyMadeCard made={made} settings={settings} lang={lang} onEditSettings={() => setSettingsOpen(true)} />
          </SectionBoundary>
          <SectionBoundary where="portfolio:HistoryCard">
            <HistoryCard
              log={log}
              lang={lang}
              readOnly={readOnly}
              statementHref={statementHref}
              onRemove={removeLogEntry}
            />
          </SectionBoundary>
        </div>
      ) : (
        // Three tabs (2026-12-06, mockup
        // https://claude.ai/artifact/WHEpvsV2E1HALHgP1eK1VX — user: the page
        // "feels so complex, hard to find everything … basic things like all
        // shares, price, gain/loss should be very easy to find. and our
        // analysis part should be separate and clean"). Holdings = your money
        // and your shares, free for everyone. Check = our analysis (the
        // portfolio guide, Premium; a free reader gets the grade, the five
        // questions locked and the one Premium card). Activity = entries to
        // confirm, history and news. Every panel stays in the HTML; an old
        // #anchor opens its tab (`viewOfHash`).
        <PageLockScope anchor="pf-premium">
          <span id="pf-tabs-top" className="dash-section block" aria-hidden="true" />
          <PfTabs view={view} onChange={pickView} waiting={suggestions.length} />

          {/* ── Holdings ── */}
          <div
            id="pf-panel-holdings"
            role="tabpanel"
            aria-labelledby="pf-tab-holdings"
            className="pf-panel"
            hidden={view !== "holdings"}
          >
            <section id="pf-money" className="dash-section" aria-label={L("Your money", "আপনার টাকা")}>
              <SectionBoundary where="portfolio:PortfolioHero">
                <PortfolioHero
                  totalInvested={summary.totalInvested}
                  totalValue={summary.totalValue}
                  pnl={summary.pnl}
                  pnlPct={summary.pnl_pct}
                  todayMove={todayMove}
                  dsexPct={dsexPct}
                  holdingsCount={holdings.length}
                  privacy={privacy}
                  onTogglePrivacy={togglePrivacy}
                  lang={lang}
                  name={isMain ? undefined : portfolios.find((p) => p.id === pid)?.name}
                  foot={
                    portfolios.length <= 1 ? (
                      <PortfolioSwitcher
                        compact
                        portfolios={portfolios.length ? portfolios : [{ id: MAIN_PORTFOLIO_ID, name: "My portfolio", count: holdings.length }]}
                        active={pid}
                        lang={lang}
                        onSelect={selectPortfolio}
                        onChanged={(list, select) => {
                          setPortfolios(list);
                          if (select) selectPortfolio(select);
                        }}
                      />
                    ) : undefined
                  }
                />
              </SectionBoundary>
            </section>

            {settingUp && setupCard("h")}
            {!settingUp && <PfFirstNote uid={userId} />}

            {/* Your shares: price, today, value, gain. Add a share · Buy · Sell over the table. */}
            <section id="pf-shares" className="dash-section pf-block flex flex-col gap-3" aria-labelledby="pf-shares-h">
              {/* Buy · Sell: one action bar of its own (Add a share and Buy merged the same day) (2026-12-06,
                  user: the chips row "looking noisy … a separate good stand out
                  design for add/buy/sell buttons"). */}
              {!readOnly && (
                <div className="pf-acts" role="group" aria-label={L("Your shares: buy, sell", "আপনার শেয়ার: কেনা, বিক্রি")}>
                  <button type="button" className={`pf-act ${bnCls}`} data-kind="buy" onClick={() => openAdd("buy")}>
                    <span className="pf-act-ic" aria-hidden="true"><IconPlus size={20} /></span>
                    <span className="pf-act-t">{L("Buy", "কিনেছি")}</span>
                    <span className="pf-act-d">{L("A new share, or more of one you own", "নতুন শেয়ার, বা আগের শেয়ার আরও")}</span>
                  </button>
                  <button type="button" className={`pf-act ${bnCls}`} data-kind="sell" onClick={() => startTrade("sell")}>
                    <span className="pf-act-ic" aria-hidden="true"><IconArrowUp size={20} /></span>
                    <span className="pf-act-t">{L("Sell", "বিক্রি করেছি")}</span>
                    <span className="pf-act-d">{L("Some or all of a share", "কিছু বা সব শেয়ার")}</span>
                  </button>
                </div>
              )}

              {/* The list's heading with one quiet sort menu (the table headers sort too) */}
              <div className="pf-hold-bar">
                <h2 id="pf-shares-h" className={`pfh-title ${bnCls}`} lang={bn ? "bn" : undefined}>
                  {L("Your shares", "আপনার শেয়ারগুলো")}
                  <span className="pf-count">{holdings.length}</span>
                </h2>
                {holdings.length > 1 && (
                  <label className={`pf-sortsel ${bnCls}`}>
                    <IconTune size={16} />
                    <span className="sr-only">{L("Sort your shares", "শেয়ারগুলো সাজান")}</span>
                    <select
                      id="pf-sort"
                      value={`${sort.key}:${sort.dir}`}
                      onChange={(e) => {
                        const [key, dir] = e.target.value.split(":") as [SortKey, "asc" | "desc"];
                        setSortTo({ key, dir });
                      }}
                    >
                      {SORT_MENU.some((o) => o.key === sort.key && o.dir === sort.dir) ? null : (
                        <option value={`${sort.key}:${sort.dir}`}>{L("Your order", "আপনার ক্রমে")}</option>
                      )}
                      {SORT_MENU.map((o) => (
                        <option key={`${o.key}:${o.dir}`} value={`${o.key}:${o.dir}`}>
                          {bn ? o.bn : o.en}
                        </option>
                      ))}
                    </select>
                    <IconChevronDown size={16} />
                  </label>
                )}
              </div>

              {/* Search + filter chips once the list is long (FILTER_FROM stocks) */}
              {showFilters && (
                <div className="pf-find">
                  <div className="pf-search">
                    <label htmlFor="pf-search" className="sr-only">{L("Find a share", "শেয়ার খুঁজুন")}</label>
                    <span className="pf-search-icon"><IconSearch size={16} /></span>
                    <input
                      id="pf-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={L("Find by name or code", "নাম বা কোড দিয়ে খুঁজুন")}
                      autoComplete="off"
                      enterKeyHint="search"
                      className={`input-field ${bnCls}`}
                    />
                    {query && (
                      <button type="button" className="pf-search-clear" onClick={() => setQuery("")} aria-label={L("Clear search", "খোঁজা মুছুন")}>
                        <IconClose size={16} />
                      </button>
                    )}
                  </div>
                  <div className="pf-filters" role="group" aria-label={L("Show", "দেখান")}>
                    {FILTERS.filter((f) => f.key === "all" || filterCounts[f.key] > 0).map((f) => (
                      <Chip key={f.key} active={activeFilter === f.key} onClick={() => setFilter(f.key)}>
                        <span className={bnCls}>{bn ? f.bn : f.en}</span>
                        <span className="pf-num">{filterCounts[f.key]}</span>
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div id="pf-holds" className={`dash-section soft-card pf-holds pf-rise ${bnCls}`}>
                <div className="pfr pfr-head">
                  {headCell("az", "Share", "শেয়ার")}
                  {headCell("qty", "Shares", "সংখ্যা")}
                  {headCell("paid", "You paid", "কেনার দাম")}
                  {headCell("price", "Price today", "আজকের দাম")}
                  {headCell("today", "Today", "আজ")}
                  {headCell(null, "This year", "এ বছর")}
                  {headCell("value", "Value", "মূল্য")}
                  {headCell("gain", "Gain", "লাভ-ক্ষতি")}
                </div>
                {visibleRows.length === 0 && (
                  <div className={`pf-holds-none ${bnCls}`}>
                    <p>{L("No shares match.", "কোনো শেয়ার মেলেনি।")}</p>
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      {L("Show all", "সব দেখুন")}
                    </Button>
                  </div>
                )}
                {visibleRows.map(ownedRow)}
                {holdings.length > 1 && visibleRows.length === rows.length && totalRow}
              </div>
              {!readOnly && holdings.length > 1 && (
                <div className="pf-hold-foot">
                  <Button type="button" onClick={openEditPicker} variant="link" size="sm">
                    {L("Edit portfolio", "পোর্টফোলিও সম্পাদনা")}
                  </Button>
                </div>
              )}
            </section>

            {/* The builder's plan (money to add), under the shares. */}
            {!settingUp && isMain && !readOnly && (
              <div className="pf-block">
                <SectionBoundary where="portfolio:PlanCard">
                  <PlanCard heldCodes={new Set(holdings.map((h) => h.trading_code.toUpperCase()))} />
                </SectionBoundary>
              </div>
            )}

            {/* The way into the check: how many checks look fine, the money behind the rest, one clear button. */}
            {!settingUp && (
              <button
                type="button"
                className={`pf-checkline pf-block ${reportOpen ? "" : "pf-checkline--free"} ${bnCls}`}
                data-all={guide.look === 0 ? "" : undefined}
                onClick={() => pickView("check")}
              >
                <span className="pf-cl-top">
                  <span className="pf-checkline-g" aria-hidden="true">
                    {guide.fine}/{guide.questions.length || 5}
                  </span>
                  <span className="pf-checkline-t">
                    <span className="pf-cl-eye">
                      <IconClipboardCheck size={16} />
                      {L("Your portfolio check", "আপনার পোর্টফোলিও যাচাই")}
                    </span>
                    <b>
                      {guide.look === 0
                        ? L(`All ${guide.questions.length || 5} checks look fine`, `${guide.questions.length || 5}টি মানদণ্ডেই অবস্থা ভালো`)
                        : L(
                            `${guide.fine} of ${guide.questions.length || 5} checks look fine`,
                            `${guide.questions.length || 5}টি মানদণ্ডের ${guide.fine}টিতে অবস্থা ভালো`,
                          )}
                    </b>
                    <span>
                      {[
                        guide.lookMoney > 0 ? L(`${takaGroup(guide.lookMoney)} needs a look`, `${takaGroup(guide.lookMoney)}-এ নজর দেওয়া দরকার`) : null,
                        !reportOpen
                          ? null
                          : guide.attention.length > 0
                            ? L(
                                `${guide.attention.length} ${guide.attention.length === 1 ? "thing needs" : "things need"} your attention`,
                                `${guide.attention.length}টি বিষয়ে মনোযোগ দরকার`,
                              )
                            : guide.better.length > 0
                              ? L(
                                  `${guide.better.length} ${guide.better.length === 1 ? "thing" : "things"} could be better`,
                                  `${guide.better.length}টি বিষয় আরও ভালো হতে পারে`,
                                )
                              : guide.lookMoney > 0
                                ? null
                                : L("Nothing needs your attention", "আলাদা মনোযোগের মতো কিছু নেই"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </span>
                {guide.questions.length > 0 && (
                  <span className="pf-cl-bars" aria-hidden="true">
                    {guide.questions.map((q) => (
                      <i key={q.key} data-tone={q.tone === "bad" ? "bad" : q.tone === "fair" ? "fair" : "good"} />
                    ))}
                  </span>
                )}
                <span className="pf-cl-go">
                  {reportOpen ? (
                    <>
                      {L("Open your check", "যাচাই খুলুন")}
                      <IconArrowRight size={20} />
                    </>
                  ) : (
                    <>
                      <IconCrown size={16} />
                      {L("See why, with Premium", "কারণ দেখুন প্রিমিয়ামে")}
                    </>
                  )}
                </span>
              </button>
            )}

            {/* Your money in numbers: facts, free (they sat inside the analysis until now). */}
            <section className="pf-block pf-numbers" aria-labelledby="pf-numbers-t">
              <h2 id="pf-numbers-t" className={`pft-why-t ${bnCls}`}>{L("Your money in numbers", "সংখ্যায় আপনার টাকা")}</h2>
              <SectionBoundary where="portfolio:ValueHistoryCard">
                <ValueHistoryCard history={history} lang={lang} />
              </SectionBoundary>
              <SectionBoundary where="portfolio:AllocationChart">
                <AllocationChart analysis={analysis} lang={lang} />
              </SectionBoundary>
              <SectionBoundary where="portfolio:SectorBreakdownChart">
                <SectorBreakdownChart analysis={analysis} lang={lang} />
              </SectionBoundary>
              <span id="dividends" className="dash-section" aria-hidden="true" />
              <SectionBoundary where="portfolio:DividendIncomeCard">
                <DividendIncomeCard rows={rows} priceMap={priceMap} dividends={dividends} calendar={calendar} lang={lang} />
              </SectionBoundary>
              <span id="made" className="dash-section" aria-hidden="true" />
              <SectionBoundary where="portfolio:MoneyMadeCard">
                <MoneyMadeCard made={made} settings={settings} lang={lang} onEditSettings={() => setSettingsOpen(true)} />
              </SectionBoundary>
            </section>
          </div>

          {/* ── Check: our analysis ── */}
          <div
            id="pf-panel-check"
            role="tabpanel"
            aria-labelledby="pf-tab-check"
            className="pf-panel"
            hidden={view !== "check"}
          >
            {settingUp ? (
              <>
                <span id="pf-premium" className="dash-section block" aria-hidden="true" />
                {setupCard("c")}
              </>
            ) : (
              <>
                {/* A free reader: the grade, the questions' names, what needs
                    attention counted (the kinds, never the share) and the one
                    Premium card. A Premium reader keeps the #pf-premium anchor
                    (the watcher's teaser push lands there). */}
                {reportOpen ? (
                  <span id="pf-premium" className="dash-section block" aria-hidden="true" />
                ) : (
                  <div className="pl-free pf-top2">
                    <div className="pfn-free-col">
                      <SectionBoundary where="portfolio:PfGlanceLocked">
                        <PfGlanceLocked guide={guide} />
                      </SectionBoundary>
                      <SectionBoundary where="portfolio:PfAttentionLocked">
                        <PfAttentionLocked guide={guide} />
                      </SectionBoundary>
                    </div>
                    <SectionBoundary where="portfolio:PortfolioPromo">
                      <PortfolioPromo
                        findings={report.findings}
                        promo={report.promo}
                        guide={{
                          careful: guide.careful.length,
                          better: guide.better.length,
                          look: guide.look,
                          n: holdings.length,
                          checks: guide.questions.reduce((a, q) => a + q.rows.length, 0),
                        }}
                        sampleHref={`/sample-portfolio/${SAMPLE_PORTFOLIOS.diversified.slug}`}
                      />
                    </SectionBoundary>
                  </div>
                )}
                {/* 1 Your check · 2 Needs your attention · 3 The five checks
                    (2026-12-06, the simpler check: one fact, said once). */}
                <Locked>
                  <OpenScope>
                    <SectionBoundary where="portfolio:PfGlance">
                      <PfGlance guide={guide} />
                    </SectionBoundary>
                    <div className="pf-block">
                      <SectionBoundary where="portfolio:PfAttention">
                        <PfAttention guide={guide} alerts={sellAlerts} codes={holdings.map((h) => h.trading_code)} />
                      </SectionBoundary>
                    </div>
                    <div className="pf-block pft-all-sec">
                      <PfWhyHead />
                      {guide.questions.map((q) => (
                        <SectionBoundary key={q.key} where="portfolio:PfTopic">
                          <PfTopic q={q} guide={guide} />
                        </SectionBoundary>
                      ))}
                    </div>
                  </OpenScope>
                </Locked>

                {/* 4 Your next step (Premium), with the six questions to ask
                    before any buy and "Try a change yourself" behind a button. */}
                <div className="pf-block">
                  <SectionBoundary where="portfolio:PfNextSection">
                    <PfNextSection
                      gated
                      next={guide.next}
                      tool={<WhatIfCard rows={rows} priceMap={priceMap} allCodes={allCodes} lang={lang} glance={glance} />}
                    />
                  </SectionBoundary>
                </div>
              </>
            )}
          </div>

          {/* ── Activity: your records ── */}
          <div
            id="pf-panel-activity"
            role="tabpanel"
            aria-labelledby="pf-tab-activity"
            className="pf-panel"
            hidden={view !== "activity"}
          >
            <section className="pft dash-section" aria-labelledby="pf-rec-t">
              <span id="ch-money" className="dash-section" aria-hidden="true" />
              <h2 id="pf-rec-t" className={`pft-why-t ${bnCls}`}>{L("Your records", "আপনার হিসাব")}</h2>
              <span id="pf-corrections" className="dash-section" aria-hidden="true" />
              <SectionBoundary where="portfolio:CorrectionsCard">
                <CorrectionsCard
                  log={log}
                  suggestions={suggestions}
                  holdings={holdings}
                  lang={lang}
                  readOnly={readOnly}
                  onAction={runAction}
                />
              </SectionBoundary>
              <SectionBoundary where="portfolio:HistoryCard">
                <HistoryCard
                  log={log}
                  lang={lang}
                  readOnly={readOnly}
                  statementHref={statementHref}
                  onRemove={removeLogEntry}
                />
              </SectionBoundary>
              <SectionBoundary where="portfolio:PfShareUpdates">
                <PfShareUpdates items={heldUpdates} />
              </SectionBoundary>
              <PfCard
                title={L("News on your shares", "আপনার শেয়ারের খবর")}
                note={L("Announcements from the companies you own.", "আপনার কোম্পানিগুলোর প্রকাশিত ঘোষণা।")}
                lang={lang}
                dataCard="news"
              >
                <span id="pf-news" />
                <span id="news" />
                <SectionBoundary where="portfolio:PortfolioNews">
                  <PortfolioNews
                    news={news}
                    loading={newsLoading}
                    names={new Map(rows.map((r) => [r.holding.trading_code.toUpperCase(), r.company_name]))}
                    lang={lang}
                  />
                </SectionBoundary>
              </PfCard>
            </section>
          </div>

          {shareSheet}
          {tradeSheet}
        </PageLockScope>
      )}

      {/* Add stock — bottom-sheet on mobile, centered modal on desktop */}
      {addOpen && (
        <AddHoldingModal
          mode={addMode}
          allCodes={allCodes}
          priceMap={livePrices}
          existingCodes={existingCodes}
          initialCode={addInitial}
          watchCodes={watchCodes}
          onClose={() => {
            setAddOpen(false);
            setAddInitial(undefined);
          }}
          onAdded={applyHoldings}
          pid={pid}
          lang={lang}
        />
      )}

      {/* Buy / Sell a holding — both written to the history; a sale keeps its profit */}
      {tx && (
        <BuySellModal
          mode={tx.mode}
          holding={tx.holding}
          ltp={tx.ltp}
          companyName={tx.companyName}
          onClose={() => setTx(null)}
          onDone={applyHoldings}
          pid={pid}
          lang={lang}
        />
      )}

      <PortfolioSettingsSheet
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaved={setSettings}
      />

      {/* Edit holding — the shared Sheet (bottom sheet on phones, dialog from 640px) */}
      <Sheet
        open={editingHolding != null}
        onClose={() => setEditId(null)}
        dismissible={!editSaving}
        title={editingHolding ? L(`Edit ${editingHolding.trading_code}`, `${editingHolding.trading_code} বদলান`) : ""}

        footer={
          editingHolding && (
            <div className="flex flex-col gap-2">
              <Button type="button" onClick={handleEditSave} disabled={editSaving} variant="primary" block>
                {editSaving ? L("Saving…", "সেভ হচ্ছে…") : L("Save changes", "সেভ করুন")}
              </Button>
              <Button
                type="button"
                variant="danger"
                block
                onClick={() => handleDelete(editingHolding.id)}
                disabled={busyId === editingHolding.id || editSaving}
              >
                {busyId === editingHolding.id ? L("Removing…", "সরানো হচ্ছে…") : L("Remove this share", "এই শেয়ার সরান")}
              </Button>
            </div>
          )
        }
      >
        <div className={`flex flex-col gap-4 ${bnCls}`}>
          <p className="text-sm text-text-muted">
            {L(
              "Fixing a mistake? Change it here. If you bought or sold shares, use “Bought more” or “Sold” instead, so your history stays right.",
              "ভুল সংশোধন করতে এখানে বদলান। শেয়ার কিনে বা বিক্রি করে থাকলে “আরও কিনেছি” বা “বিক্রি করেছি” ব্যবহার করুন, তাতে লেনদেনের ইতিহাস ঠিক থাকবে।",
            )}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pf-1" className="text-sm font-semibold text-text-main">{L("Shares", "শেয়ারের সংখ্যা")}</label>
              <input
                id="pf-1"
                type="number"
                value={editForm.qty}
                min="1"
                step="1"
                inputMode="numeric"
                onChange={(e) => setEditForm((f) => ({ ...f, qty: e.target.value }))}
                className="input-field w-full py-3 text-lg tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pf-2" className="text-sm font-semibold text-text-main">{L("Price you paid (৳)", "কেনার গড় দাম (৳)")}</label>
              <input
                id="pf-2"
                type="number"
                value={editForm.price}
                min="0.01"
                step="0.01"
                inputMode="decimal"
                onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))}
                className="input-field w-full py-3 text-lg tabular-nums"
              />
            </div>
          </div>
          {rowError && <p className="form-error">{rowError}</p>}
        </div>
      </Sheet>

      {/* Edit portfolio — pick a stock, then fix its shares / price */}
      <Sheet
        open={editPickerOpen}
        onClose={() => setEditPickerOpen(false)}
        dismissible={!pickerSaving}
        title={L("Edit your shares", "শেয়ারের তথ্য সম্পাদনা")}

        footer={
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={savePicker} disabled={pickerSaving} variant="primary" block>
              {pickerSaving ? L("Saving…", "সেভ হচ্ছে…") : L("Save changes", "সেভ করুন")}
            </Button>
            <Button
              type="button"
              variant="danger"
              block
              onClick={() => {
                const h = holdings.find((x) => x.trading_code === pickerCode);
                if (h) handleDelete(h.id);
              }}
              disabled={pickerSaving || busyId !== null}
            >
              {busyId !== null ? L("Removing…", "সরানো হচ্ছে…") : L(`Remove ${pickerCode}`, `${pickerCode} সরান`)}
            </Button>
          </div>
        }
      >
        <div className={`flex flex-col gap-4 ${bnCls}`}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pf-3" className="text-sm font-semibold text-text-main">{L("Share", "শেয়ার")}</label>
            <select
              id="pf-3"
              value={pickerCode}
              onChange={(e) => selectPickerCode(e.target.value)}
              className="input-field w-full py-2.5 text-base"
            >
              {holdings.map((h) => (
                <option key={h.id} value={h.trading_code}>
                  {h.trading_code}
                  {livePrices.get(h.trading_code)?.company_name ? ` · ${livePrices.get(h.trading_code)?.company_name}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pf-4" className="text-sm font-semibold text-text-main">{L("Shares", "শেয়ারের সংখ্যা")}</label>
              <input
                id="pf-4"
                type="number"
                value={pickerForm.qty}
                min="1"
                step="1"
                inputMode="numeric"
                onChange={(e) => setPickerForm((f) => ({ ...f, qty: e.target.value }))}
                className="input-field w-full py-3 text-lg tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pf-5" className="text-sm font-semibold text-text-main">{L("Price you paid (৳)", "কেনার গড় দাম (৳)")}</label>
              <input
                id="pf-5"
                type="number"
                value={pickerForm.price}
                min="0.01"
                step="0.01"
                inputMode="decimal"
                onChange={(e) => setPickerForm((f) => ({ ...f, price: e.target.value }))}
                className="input-field w-full py-3 text-lg tabular-nums"
              />
            </div>
          </div>
          {pickerError && <p className="form-error">{pickerError}</p>}
        </div>
      </Sheet>

      {/* Remove a stock — confirm first */}
      <Sheet
        open={confirmDeleteId != null}
        onClose={() => setConfirmDeleteId(null)}
        title={L("Remove this share?", "এই শেয়ার সরাবেন?")}
        footer={
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={confirmDelete} variant="danger" block>
              {L("Remove", "সরান")}
            </Button>
            <Button type="button" variant="quiet" block onClick={() => setConfirmDeleteId(null)}>
              {L("Cancel", "বাতিল")}
            </Button>
          </div>
        }
      >
        <p className={`text-sm text-text-main ${bnCls}`}>
          {L(
            `${holdings.find((x) => x.id === confirmDeleteId)?.trading_code ?? "This stock"} comes off your portfolio. This can’t be undone. If you sold the shares, use “Sold” instead so the profit is kept.`,
            `${holdings.find((x) => x.id === confirmDeleteId)?.trading_code ?? "এই শেয়ার"} আপনার পোর্টফোলিও থেকে সরে যাবে, আর তা ফেরানো যাবে না। শেয়ার বিক্রি করে থাকলে “বিক্রি করেছি” ব্যবহার করুন, তাতে মুনাফার হিসাব থেকে যাবে।`,
          )}
        </p>
      </Sheet>
    </div>
  );
}
