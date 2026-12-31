"use client";

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { safely } from "@/lib/safe";
import SectionBoundary from "@/components/ui/SectionBoundary";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { usePremium } from "@/lib/premium";
import {
  getScores,
  getMarketState,
  getHomeToday,
  type HomeBundle,
  type PortfolioHolding,
  type HomeToday,
  type ScoreItem,
  type ScoresResponse,
  type MarketStateData,
} from "@/lib/api";
import { loadHomeBundle } from "@/lib/home-bundle";
import { getCachedWatchlist, subscribeWatchlist, primeWatchlist } from "@/lib/watchlist";
import { primeAlerts } from "@/lib/price-alerts";
import { cacheKeys, readCache, writeCache } from "@/lib/swr-cache";
import { getStoredUser } from "@/lib/auth";
import { consumeJustSignedUp } from "@/lib/welcome";
import { portfolioTodayMove } from "@/lib/portfolio-analysis";
import { cashComing, moveReasons } from "@/lib/home-portfolio";
import { visibleFeed } from "@/lib/feed";
import { buildDates } from "@/lib/home-dates";
import { marketSession, isTradingDay, bstDateStr } from "@/lib/market-hours";
import { bnDate } from "@/lib/bn";
import { trackHomeTap } from "@/lib/track";
import { shortcutLines } from "@/lib/home-today";

import PullToRefresh from "@/components/home/personalized/PullToRefresh";
import HomeHeader from "@/components/home/personalized/HomeHeader";
import YourShares from "@/components/home/personalized/YourShares";
import WatchAFew from "@/components/home/personalized/WatchAFew";
import HomeCard from "@/components/home/personalized/HomeCard";
import MarketLine from "@/components/home/personalized/MarketLine";
import PremiumPromoCard from "@/components/home/personalized/PremiumPromoCard";
import Shortcuts from "@/components/home/daily/Shortcuts";
import WeekOnDse from "@/components/home/daily/WeekOnDse";
import BuyListFeature from "@/components/home/daily/BuyListFeature";
import ExploreIntro from "@/components/home/daily/ExploreIntro";

function flatten(scores: ScoresResponse | null): Map<string, ScoreItem> {
  if (!scores) return new Map();
  // A cached copy from an older build may lack `tiers` or a code.
  const all = Object.values(scores.tiers ?? {}).flat();
  return new Map(all.filter((s) => s?.trading_code).map((s) => [s.trading_code.toUpperCase(), s]));
}

/**
 * The signed-in home: four blocks and one card (2026-11-25, step 2 of the
 * simplify review https://claude.ai/artifact/VG8A1sU8F5q9grFDCsrHnb — user
 * decisions the same day: feed rows over story rings, the bottom bar as the
 * one menu, one Premium card). Home owns nothing; each block is a door to
 * one page and says nothing another block says.
 *   1 the band: greeting, ONE button for the reader's money, search (→ Portfolio)
 *   2 New on your shares: the Updates feed's newest rows, the next date (→ Updates)
 *   3 Your shares: what they own and watch, one status each (→ My shares)
 *   4 the market in one line (→ Market today)
 *   + at most one card, only when there's something to do (`HomeCard`)
 * Gone the same day: the icon grid and "What is each one?" (the bottom bar
 * is the menu), the story rings, the swipe slot, Today for you and the plan
 * chip. A brand-new account gets the band, the first-step card and the
 * market line.
 *
 * The fuller home (2026-11-25, later the same day — user: "the homepage looks
 * so small and empty. user has to find everything from menus", then "Build
 * all five" on https://claude.ai/artifact/RX71QgzkFto62nrNpZWZjm). Five
 * blocks came back as doors, never as explanations:
 *   A recently opened shares under the search (this device)
 *   B shortcuts in fixed places (five since 2026-12-06), one daily line each
 *   — the four blocks and the card as above —
 *   C this week on the DSE: record dates and results meetings, five days
 *   D today's lists: Buy List, strongest companies, results this week (since
 *     2026-12-06 the Buy List alone, featured right under the shortcuts:
 *     BuyListFeature; the shortcuts carry the other two numbers)
 *   E explore: the four tabs with every page, and today's read (removed
 *     2026-12-06, the menu plan: the footer under it lists every page, the
 *     menu holds what the tabs don't, and the shortcuts are only non-tabs)
 * C, D and the shortcut numbers read `/api/home/today` (the same for every
 * reader); the reader's own shares are marked here.
 *
 * "New on your shares" left the home the same evening (user: "remove New on
 * your shares from homepage only keep your shares"): Your shares carries one
 * status a share (the next date, else the newest update from 3 days), and
 * every update is on Updates (the bell) and My shares.
 */
export default function PersonalizedHome() {
  const { user } = useAuth();
  const { lang } = useLang();
  const { isPremium, sharesOpen } = usePremium();
  const bn = lang === "bn";

  // SWR hydrate from localStorage for an instant first paint. Background
  // fetches below refresh + rewrite.
  const userId = getStoredUser()?.user_id ?? null;

  const [bundle, setBundle] = useState<HomeBundle | null>(() =>
    userId ? readCache<HomeBundle>(cacheKeys.homeBundle(userId)) : null,
  );
  const [bundleSettled, setBundleSettled] = useState(false);
  const [codes, setCodes] = useState<string[]>(() => getCachedWatchlist());
  const [priceMap, setPriceMap] = useState<Map<string, ScoreItem>>(() =>
    flatten(readCache<ScoresResponse>(cacheKeys.scores)),
  );
  const [marketState, setMarketState] = useState<MarketStateData | null>(
    () => readCache<MarketStateData>(cacheKeys.marketState),
  );
  // The home's daily public part (week strip, today's lists, shortcut numbers).
  const [today, setToday] = useState<HomeToday | null>(() => readCache<HomeToday>(cacheKeys.homeToday));
  // True only on the first render right after signup (one-shot flag).
  const [isNewUser, setIsNewUser] = useState(false);

  useEffect(() => {
    if (consumeJustSignedUp()) setIsNewUser(true);
  }, []);

  // FOUR requests: the personal bundle, the scores, the market state and the
  // home's daily public part (the same answer for every reader). The
  // bundle also feeds the shared watchlist + alerts stores, so the navbar
  // badge needs no request of its own.
  const runFetches = useCallback(
    (isAlive: () => boolean = () => true) => {
      const jobs: Promise<unknown>[] = [
        loadHomeBundle()
          .then((fresh) => {
            if (!isAlive()) return;
            // The portfolio read failed: keep the last known shares (never the
            // new-account screen for a reader who owns shares).
            const known = fresh.holdings_failed && userId ? readCache<PortfolioHolding[]>(cacheKeys.portfolio(userId)) : null;
            const b = known ? { ...fresh, holdings: known, holdings_failed: false } : fresh;
            setBundle(b);
            primeWatchlist(b.watchlist);
            primeAlerts(b.alerts ?? []);
            if (userId && !b.holdings_failed) {
              writeCache(cacheKeys.homeBundle(userId), b);
              // Keep the per-piece caches the portfolio / watchlist pages read warm.
              if (!fresh.holdings_failed) writeCache(cacheKeys.portfolio(userId), b.holdings);
            }
            if (b.market_index) writeCache(cacheKeys.marketIndex, b.market_index);
            if (b.near_extremes) writeCache(cacheKeys.extremes, b.near_extremes);
          })
          .catch(() => {})
          .finally(() => isAlive() && setBundleSettled(true)),
        getScores()
          .then((s) => {
            if (!isAlive()) return;
            setPriceMap(flatten(s));
            writeCache(cacheKeys.scores, s);
          })
          .catch(() => {}),
        getMarketState()
          .then((d) => {
            if (!isAlive()) return;
            setMarketState(d);
            writeCache(cacheKeys.marketState, d);
          })
          .catch(() => {}),
        getHomeToday()
          .then((d) => {
            if (!isAlive()) return;
            setToday(d);
            writeCache(cacheKeys.homeToday, d);
          })
          .catch(() => {}),
      ];
      return Promise.allSettled(jobs);
    },
    [userId],
  );

  useEffect(() => {
    let alive = true;
    runFetches(() => alive);
    const unsub = subscribeWatchlist(() => setCodes(getCachedWatchlist()));
    return () => {
      alive = false;
      unsub();
    };
  }, [runFetches]);

  // holdings: null while unknown, [] once we know there are none.
  // A failed read with nothing known stays unknown (null), not "no shares".
  const holdings = bundle ? (bundle.holdings_failed ? null : bundle.holdings) : bundleSettled ? [] : null;
  const marketIndex = bundle?.market_index ?? null;
  const hasWatchlist = codes.length > 0;
  const hasPortfolio = (holdings?.length ?? 0) > 0;
  const isBrandNew = holdings !== null && !hasPortfolio && !hasWatchlist;

  // A new account's "watch a few shares" card stays for the whole visit: the
  // first tap must not take the other four away.
  const [startedNew, setStartedNew] = useState(false);
  useEffect(() => {
    if (bundleSettled && isBrandNew) setStartedNew(true);
  }, [bundleSettled, isBrandNew]);
  const showStart = isBrandNew || (startedNew && !hasPortfolio);

  const isoToday = bstDateStr();
  // Short, so the date line has room for the market state and the price time.
  const dateStr = bn
    ? bnDate(isoToday, true).replace(/\s\d{4}$/, "")
    : new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  // The portfolio's move today (the money button shows it).
  const todayMove = hasPortfolio
    ? safely(() => portfolioTodayMove(holdings!, priceMap, bundle?.ex_moves), null, "home:today-move")
    : null;
  const reasons = hasPortfolio
    ? safely(() => moveReasons(holdings!, priceMap, bundle?.ex_moves), null, "home:move-reasons")
    : null;
  // Dates and cash ahead on their own shares are Premium.
  const cash =
    hasPortfolio && (isPremium || sharesOpen)
      ? safely(() => cashComing(holdings!, bundle?.dividend_cash ?? [], isoToday), null, "home:cash-coming")
      : null;
  // Before the open (or on a non-trading day) the prices are the previous close.
  const when = marketSession() === "pre" || !isTradingDay() ? "last" : "today";

  // The feed rows this reader may see, and this week's dates: "New on your
  // shares" and the share rows read the same two lists.
  const feed = bundle?.feed;
  const shownFeed = useMemo(
    () => safely(() => (feed ? visibleFeed(feed.items, feed.premium).shown : []), [], "home:feed"),
    [feed],
  );
  const resultsSoon = bundle?.results_soon ?? [];
  const ownDividends = bundle?.dividend_cash ?? [];
  const dates = useMemo(
    () => safely(() => buildDates(isoToday, resultsSoon, ownDividends), [], "home:dates"),
    [isoToday, resultsSoon, ownDividends],
  );

  // The reader's own codes, for H / ★ in the week strip.
  const held = useMemo(() => [...new Set((holdings ?? []).map((h) => h.trading_code.toUpperCase()))], [holdings]);
  const watched = useMemo(() => codes.map((c) => c.toUpperCase()).filter((c) => !held.includes(c)), [codes, held]);
  // A day-old copy from the device would show yesterday's week as today's.
  const todayFresh = today && today.as_of === isoToday ? today : null;
  const builderKept = (user?.builder?.count ?? 0) > 0;
  const builderFree = !user?.builder?.free_used;
  const shortcutText = useMemo(
    () => safely(() => shortcutLines(todayFresh, marketIndex, { kept: builderKept, free: builderFree && !isPremium }), {}, "home:shortcuts"),
    [todayFresh, marketIndex, builderKept, builderFree, isPremium],
  );

  const shares = !isBrandNew && (
    <SectionBoundary where="home:YourShares">
      <YourShares
        lang={lang}
        holdings={holdings}
        watchlist={codes}
        priceMap={priceMap}
        exMoves={bundle?.ex_moves}
        shown={shownFeed}
        // The dates ahead on their shares are Premium (2026-12-06).
        dates={isPremium || sharesOpen ? dates : []}
        lines={bundle?.lines}
        todayIso={isoToday}
      />
    </SectionBoundary>
  );

  const marketLine = (
    <div className="hm-mline">
      <SectionBoundary where="home:MarketLine">
        <MarketLine
          index={marketIndex}
          mood={marketState?.mood ?? null}
          history={marketState?.history ?? null}
          movers={todayFresh?.movers}
          lang={lang}
        />
      </SectionBoundary>
    </div>
  );

  // One delegated listener: any link tapped inside a `[data-card]` wrapper
  // records which card it came from. No per-component wiring.
  function onTap(e: MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link) return;
    const card = link.closest("[data-card]")?.getAttribute("data-card");
    if (card) trackHomeTap(card, link.getAttribute("href") ?? undefined);
  }

  return (
    <PullToRefresh onRefresh={() => runFetches()}>
      <div className="hm pb-4" onClickCapture={onTap}>
        {/* The hero panel (2026-12-06, user: "this top part is looking so
            flat"): greeting, money and search on one soft blue panel
            (`.hm-hero`, home.css). Recently opened shares live in the search
            pop-up only since the same day. */}
        <div className="hm-top hm-hero">
          <SectionBoundary where="home:HomeHeader">
            <HomeHeader
              name={user?.display_name}
              dateStr={dateStr}
              isNew={isNewUser}
              holdings={holdings}
              priceMap={priceMap}
              todayMove={todayMove}
              reasons={reasons}
              cash={cash}
              when={when}
              lang={lang}
            />
          </SectionBoundary>
        </div>

        {/* Order (2027-01-01, user: "Move and swap"): the market in one
            line, the reader's own shares, the shortcuts under them, then the
            Buy List and the rest: most readers come for their own shares. A new account starts with five shares to
            watch, and its own shares appear right under them. */}
        {showStart && (
          <SectionBoundary where="home:WatchAFew">
            <WatchAFew lang={lang} codes={codes} priceMap={priceMap} />
          </SectionBoundary>
        )}
        {!showStart && marketLine}

        {shares}

        <SectionBoundary where="home:Shortcuts">
          <Shortcuts lang={lang} lines={shortcutText} crowns={!isPremium} hasShares={!showStart} />
        </SectionBoundary>

        {showStart && marketLine}

        {/* The Buy List, featured near the top (2026-12-06). */}
        <SectionBoundary where="home:BuyListFeature">
          <BuyListFeature lang={lang} data={todayFresh?.buy_list} premium={isPremium} />
        </SectionBoundary>

        {todayFresh?.days && (
          <SectionBoundary key={todayFresh.as_of} where="home:WeekOnDse">
            <WeekOnDse
              lang={lang}
              days={todayFresh.days}
              nextUp={todayFresh.next_up}
              latest={todayFresh.latest_results}
              todayIso={isoToday}
              held={held}
              watched={watched}
            />
          </SectionBoundary>
        )}

        {!isBrandNew && (
          <SectionBoundary where="home:HomeCard">
            <HomeCard
              lang={lang}
              hasShares={hasPortfolio || hasWatchlist}
              holdings={holdings}
            />
          </SectionBoundary>
        )}

        {/* Introduces the Explore tab where readers already are (2026-12-06),
            the portfolio builder first (2027-01-01). */}
        <SectionBoundary where="home:ExploreIntro">
          <ExploreIntro
            lang={lang}
            today={todayFresh}
            builderKept={builderKept}
            builderFree={builderFree}
            showBuilder={showStart}
          />
        </SectionBoundary>

        <SectionBoundary where="home:PremiumPromoCard">
          <PremiumPromoCard lang={lang} hasPortfolio={hasPortfolio} />
        </SectionBoundary>

      </div>
    </PullToRefresh>
  );
}
