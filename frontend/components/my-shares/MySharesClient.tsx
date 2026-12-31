"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/ui/Skeleton";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { getStoredUser } from "@/lib/auth";
import { authHref } from "@/lib/next-path";
import { cacheKeys, readCache, writeCache } from "@/lib/swr-cache";
import {
  apiGetPortfolio,
  flattenTiers,
  getScores,
  type PortfolioHolding,
  type ScoreItem,
  type ScoresResponse,
} from "@/lib/api";
import {
  getCachedWatchlist,
  getCachedWatchlistMeta,
  loadWatchlist,
  setWatchlist,
  subscribeWatchlist,
} from "@/lib/watchlist";
import { getCachedAlerts, loadAlerts, subscribeAlerts } from "@/lib/price-alerts";
import { heldQty } from "@/lib/main-holdings";
import {
  WATCH_SORTS,
  buildWatchRows,
  dayCounts,
  sortWatchRows,
  type WatchRow,
  type WatchSort,
} from "@/lib/my-shares";
import { changePct, changeTone, money } from "@/lib/formatters";
import { usePriceTime } from "@/lib/use-price-time";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";
import { stopWatching } from "@/components/watch-rules/store";
import { IconChevronRight, IconClose, IconSearch, IconStar } from "@/components/ui/icons";
import { saveWalk } from "@/lib/share-walk";
import WatchSearch from "@/components/portfolio/WatchSearch";
import ShareWatchlistButton from "@/components/watchlist/ShareWatchlistButton";
import EmptyStateActions from "@/components/watchlist/EmptyStateActions";
import { FREE_COMPARE, compareHref } from "@/lib/compare";

/** A "find one of your shares" field from this many rows. */
const FIND_FROM = 12;
const CODE_RX = /^[A-Z0-9&.-]{1,20}$/;
/** Device-level choices: show owned shares too (default on), and the order. */
const OWNED_KEY = "dsex.watchlist.owned";
const SORT_KEY = "dsex.watchlist.sort";

function flatten(scores: ScoresResponse | null): Map<string, ScoreItem> {
  if (!scores) return new Map();
  return new Map(flattenTiers(scores).map((s) => [s.trading_code.toUpperCase(), s]));
}

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
}

/**
 * The watchlist (`/my`, the Watchlist tab), a plain price list since
 * 2026-12-06 (user: "watchlist is also giving updates. its divided by new and
 * coming up. watchlist should be simple only price updates. also user may
 * want to ignore own stocks price updates here. there must be a toggle to
 * include owned shares or not. other updates should be on updates").
 *
 * Every share they watch (and, while "Shares I own" is on, every share in
 * the main portfolio), each once: name, code, today's price and move, and for
 * a watched share how far it moved since they started watching. A row opens
 * the share's page; the star stops watching it (with Undo). News, dates and
 * "Shares you read" are on Updates, one tap away in the switch above.
 * Until that day the page grouped shares as New · Coming up · Nothing new and
 * opened a sheet per share (`MyShareSheet`, deleted).
 */
export default function MySharesClient() {
  const { isLoading, isLoggedIn } = useAuth();
  const { bn } = useLang();
  const L = (en: string, b: string) => (bn ? b : en);
  const userId = getStoredUser()?.user_id ?? null;
  const priceTime = usePriceTime(isLoggedIn);

  const [holdings, setHoldings] = useState<PortfolioHolding[] | null>(() =>
    userId ? readCache<PortfolioHolding[]>(cacheKeys.portfolio(userId)) : null,
  );
  const [watchCodes, setWatchCodes] = useState<string[]>(() => getCachedWatchlist());
  const [watchReady, setWatchReady] = useState(false);
  const [alertsTick, setAlertsTick] = useState(0);
  const [prices, setPrices] = useState<Map<string, ScoreItem>>(() => flatten(readCache<ScoresResponse>(cacheKeys.scores)));
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [sharedCodes, setSharedCodes] = useState<string[]>([]);
  const [withOwned, setWithOwned] = useState(true);
  const [sort, setSort] = useState<WatchSort>("az");

  // The reader's choices on this device.
  useEffect(() => {
    if (readPref(OWNED_KEY) === "0") setWithOwned(false);
    const s = readPref(SORT_KEY);
    if (s === "az" || s === "up" || s === "down") setSort(s);
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    let live = true;
    apiGetPortfolio()
      .then((r) => {
        if (!live) return;
        setHoldings(r.holdings ?? []);
        if (userId) writeCache(cacheKeys.portfolio(userId), r.holdings ?? []);
      })
      .catch(() => {
        if (!live) return;
        setHoldings((h) => h ?? []);
        setFailed(true);
      });
    const syncW = () => setWatchCodes(getCachedWatchlist());
    loadWatchlist()
      .then(syncW)
      .catch(() => {})
      .finally(() => live && setWatchReady(true));
    const offW = subscribeWatchlist(syncW);
    loadAlerts()
      .then(() => live && setAlertsTick((n) => n + 1))
      .catch(() => {});
    const offA = subscribeAlerts(() => setAlertsTick((n) => n + 1));
    getScores()
      .then((s) => {
        if (!live) return;
        setPrices(flatten(s));
        writeCache(cacheKeys.scores, s);
      })
      .catch(() => {});

    // ?codes=A,B is a list someone shared.
    const qs = new URLSearchParams(window.location.search);
    setSharedCodes(
      (qs.get("codes") ?? "")
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter((c) => CODE_RX.test(c))
        .slice(0, 50),
    );
    return () => {
      live = false;
      offW();
      offA();
    };
  }, [isLoggedIn, userId]);

  const held = useMemo(() => heldQty(holdings ?? []), [holdings]);
  const alerted = useMemo(
    () =>
      getCachedAlerts()
        .filter((a) => a.is_active)
        .map((a) => a.trading_code.toUpperCase()),
    // alertsTick: re-read the alert cache once it has loaded or changed.
    [alertsTick],
  );
  const watchedSet = useMemo(
    () => new Set([...watchCodes.map((c) => c.toUpperCase()), ...alerted]),
    [watchCodes, alerted],
  );

  const rows = useMemo(
    () =>
      buildWatchRows({
        held,
        listed: watchCodes,
        alerted,
        meta: getCachedWatchlistMeta(),
        prices,
        withOwned,
      }),
    [held, watchCodes, alerted, prices, withOwned],
  );
  const q = rows.length >= FIND_FROM ? query.trim().toLowerCase() : "";
  const shown = useMemo(() => {
    const list = q ? rows.filter((r) => r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) : rows;
    return sortWatchRows(list, sort);
  }, [rows, q, sort]);
  const counts = dayCounts(rows);

  // "Compare your shares side by side": the shown shares, five at most.
  const compareCodes = useMemo(
    () => sortWatchRows(rows, "az").map((r) => r.code).slice(0, Math.min(5, FREE_COMPARE)),
    [rows],
  );

  const ready = holdings != null && (watchReady || watchCodes.length > 0);
  const ownsAny = held.size > 0;
  const ownedOnly = ownsAny && [...held.keys()].filter((c) => !watchedSet.has(c)).length;

  function toggleOwned() {
    const next = !withOwned;
    setWithOwned(next);
    writePref(OWNED_KEY, next ? "1" : "0");
    trackEvent("watchlist_owned_toggle", { on: next ? 1 : 0 });
  }

  function pickSort(s: WatchSort) {
    setSort(s);
    writePref(SORT_KEY, s);
  }

  async function stop(code: string) {
    const undo = await stopWatching(code);
    toast({
      tone: "neutral",
      message: <T en={`You stopped watching ${code}`} bn={`${code}-এ নজর রাখা বন্ধ করেছেন`} />,
      action: { label: <T en="Undo" bn="ফিরিয়ে আনুন" />, onClick: () => void undo() },
    });
  }

  function dismissShared() {
    setSharedCodes([]);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("codes");
      window.history.replaceState(null, "", url.toString());
    } catch {}
  }

  async function importShared() {
    const merged = Array.from(new Set([...watchCodes.map((c) => c.toUpperCase()), ...sharedCodes]));
    await setWatchlist(merged);
    dismissShared();
  }

  if (isLoading) return <WatchSkeleton />;

  if (!isLoggedIn) {
    return (
      <section className="soft-card pf-empty mx-auto mt-4 w-full max-w-md">
        <h2 className="pf-empty-title">
          <T en="Sign in to see your watchlist" bn="ওয়াচলিস্ট দেখতে সাইন ইন করুন" />
        </h2>
        <p className="pf-empty-text">
          <T
            en="Today's price on every share you watch, in one list."
            bn="নজরে রাখা প্রতিটি শেয়ারের আজকের দাম এক তালিকায় দেখুন।"
          />
        </p>
        <div className="pf-empty-actions">
          <Button href={authHref("/login", "/my")} variant="primary">
            <T en="Sign in" bn="সাইন ইন" />
          </Button>
          <Button href={authHref("/register", "/my")} variant="quiet">
            <T en="Create an account" bn="অ্যাকাউন্ট খুলুন" />
          </Button>
        </div>
      </section>
    );
  }

  const newShared = sharedCodes.filter((c) => !watchedSet.has(c) && !held.has(c));

  return (
    <div className="my">
      {newShared.length > 0 && (
        <div className="soft-card pf-note">
          <p className="pf-note-text">
            <T
              en={`Someone shared a list of ${newShared.length} ${newShared.length === 1 ? "share" : "shares"}: ${newShared.slice(0, 5).join(", ")}${newShared.length > 5 ? "…" : ""}. Watch them too?`}
              bn={`কেউ ${newShared.length}টি শেয়ারের একটি তালিকা পাঠিয়েছেন: ${newShared.slice(0, 5).join(", ")}${newShared.length > 5 ? "…" : ""}। এগুলোতেও নজর রাখবেন?`}
            />
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" onClick={importShared}>
              <T en="Watch them" bn="নজর রাখুন" />
            </Button>
            <Button type="button" variant="quiet" size="sm" onClick={dismissShared}>
              <T en="No, thanks" bn="না, ধন্যবাদ" />
            </Button>
          </div>
        </div>
      )}

      {!ready ? (
        <WatchListSkeleton />
      ) : (
        <section className="wl" aria-labelledby="wl-h">
          <h2 id="wl-h" className="sr-only">
            <T en="Your watchlist" bn="আপনার ওয়াচলিস্ট" />
          </h2>

          {failed && (
            <p className="form-error">
              <T
                en="We couldn't load your portfolio just now, so the shares you own may be missing. Try again in a moment."
                bn="এই মুহূর্তে আপনার পোর্টফোলিও আনা যায়নি, তাই কেনা শেয়ারগুলো বাদ পড়তে পারে। একটু পরে আবার চেষ্টা করুন।"
              />
            </p>
          )}

          {/* One bar: the owned-shares switch, the order. */}
          {(ownsAny || rows.length > 1) && (
            <div className="wl-bar">
              {ownsAny ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={withOwned}
                  className="wl-switch"
                  onClick={toggleOwned}
                >
                  <span className="wl-switch-track" aria-hidden="true">
                    <span className="wl-switch-dot" />
                  </span>
                  <span className="wl-switch-text">
                    <T en="Include shares I own" bn="আমার কেনা শেয়ারও দেখান" />
                    {ownedOnly ? <span className="wl-switch-n">{ownedOnly}</span> : null}
                  </span>
                </button>
              ) : (
                <span />
              )}
              {rows.length > 1 && (
                <label className="wl-sort">
                  <span className="sr-only">{L("Order", "সাজানো")}</span>
                  <select value={sort} onChange={(e) => pickSort(e.target.value as WatchSort)} className="input-field">
                    {WATCH_SORTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {bn ? s.bn : s.en}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {rows.length === 0 ? (
            <div className="soft-card pf-empty">
              <h3 className="pf-empty-title">
                {ownsAny && !withOwned ? (
                  <T en="You don't watch any share yet" bn="আপনি এখনো কোনো শেয়ারে নজর রাখছেন না" />
                ) : (
                  <T en="Your watchlist is empty" bn="আপনার ওয়াচলিস্ট খালি" />
                )}
              </h3>
              <p className="pf-empty-text">
                <T
                  en="Find a share below and tap Watch, or tap the star on any share's page. Its price will show here every day."
                  bn="নিচে শেয়ার খুঁজে নজরে রাখুন, অথবা যেকোনো শেয়ারের পেজে তারকা চিহ্নে ট্যাপ করুন। প্রতিদিনের দাম এখানে দেখা যাবে।"
                />
              </p>
              <EmptyStateActions />
            </div>
          ) : (
            <>
              <p className="wl-sum">
                <span>
                  <T
                    en={`${rows.length} ${rows.length === 1 ? "share" : "shares"}`}
                    bn={`${rows.length}টি শেয়ার`}
                  />
                  {counts.up + counts.down > 0 && (
                    <>
                      {" · "}
                      <span className="text-positive">
                        <T en={`${counts.up} up`} bn={`${counts.up}টি বেড়েছে`} />
                      </span>
                      {", "}
                      <span className="text-negative">
                        <T en={`${counts.down} down`} bn={`${counts.down}টি কমেছে`} />
                      </span>
                    </>
                  )}
                </span>
                <span className="wl-time">
                  {priceTime?.kind === "today" && priceTime.time ? (
                    <T en={`Prices at ${priceTime.time}`} bn={`${priceTime.time}-এর দাম`} />
                  ) : priceTime ? (
                    <T en="Today's prices aren't in yet" bn="আজকের দাম এখনো আসেনি" />
                  ) : (
                    <T en="Change from the day before" bn="আগের দিনের তুলনায়" />
                  )}
                </span>
              </p>

              {rows.length >= FIND_FROM && (
                <div className="pf-search">
                  <label htmlFor="wl-find" className="sr-only">
                    {L("Find one of your shares", "আপনার একটি শেয়ার খুঁজুন")}
                  </label>
                  <span className="pf-search-icon">
                    <IconSearch size={16} />
                  </span>
                  <input
                    id="wl-find"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={L("Find one of your shares", "আপনার একটি শেয়ার খুঁজুন")}
                    autoComplete="off"
                    enterKeyHint="search"
                    className="input-field"
                  />
                  {query && (
                    <button type="button" className="pf-search-clear" onClick={() => setQuery("")} aria-label={L("Clear search", "খোঁজা মুছুন")}>
                      <IconClose size={16} />
                    </button>
                  )}
                </div>
              )}

              {shown.length === 0 ? (
                <p className="wl-none">
                  <T en="None of your shares match." bn="আপনার কোনো শেয়ার মেলেনি।" />
                </p>
              ) : (
                <ul className="soft-card wl-list">
                  {shown.map((r) => (
                    <Row key={r.code} r={r} bn={bn} onStop={stop} onOpen={() => saveWalk("watchlist", shown.map((x) => x.code))} />
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      <div className="my-tools">
        <WatchSearch priceMap={prices} watched={watchedSet} owned={new Set(held.keys())} />
        {rows.length > 0 && (
          <div className="my-links">
            {compareCodes.length >= 2 && (
              <Link href={compareHref(compareCodes)} className="ms-go" data-card="my-compare">
                <T en="Compare your shares side by side" bn="আপনার শেয়ার পাশাপাশি তুলনা করুন" />
                <IconChevronRight size={16} />
              </Link>
            )}
            <ShareWatchlistButton codes={rows.map((r) => r.code)} />
            <Link href="/lists?mine=1" className="ms-go" data-card="my-on-lists">
              <T en="Which of your shares are on our lists" bn="আমাদের তালিকায় থাকা আপনার শেয়ার" />
              <IconChevronRight size={16} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/** THE row: name, code, today's price and move; a star to stop watching. */
function Row({ r, bn, onStop, onOpen }: { r: WatchRow; bn: boolean; onStop: (code: string) => void; onOpen: () => void }) {
  return (
    <li className="wl-item">
      <Link href={`/stock/${r.code}`} className="wl-row" data-card="watchlist-row" onClick={onOpen}>
        <span className="wl-who" title={r.name}>
          <span className="wl-name">{r.code}</span>
          {r.owned && (
            <span className="wl-sub">
              <span className="wl-own">
                <T en="You own it" bn="আপনার আছে" />
              </span>
            </span>
          )}
        </span>
        <span className="wl-px">
          <b>{money(r.ltp)}</b>
          <span className={changeTone(r.change)}>{changePct(r.change)}</span>
        </span>
        {r.since != null && (
          <span className="wl-since">
            <span className={changeTone(r.since)}>{changePct(r.since)}</span>{" "}
            <T en="since you started watching" bn="নজর রাখার পর থেকে" />
          </span>
        )}
      </Link>
      {r.onList ? (
        <button
          type="button"
          className="wl-star"
          aria-pressed="true"
          aria-label={bn ? `${r.code}-এ নজর রাখা বন্ধ করুন` : `Stop watching ${r.code}`}
          title={bn ? "নজর রাখা বন্ধ করুন" : "Stop watching"}
          onClick={() => onStop(r.code)}
        >
          <IconStar size={20} />
        </button>
      ) : (
        <span className="wl-star-gap" aria-hidden="true" />
      )}
    </li>
  );
}

function WatchListSkeleton() {
  return (
    <div className="soft-card wl-list" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="wl-row">
          <span className="wl-who">
            <Skeleton width="55%" height={16} />
            <Skeleton width="35%" height={12} className="mt-1" />
          </span>
          <span className="wl-px">
            <Skeleton width={56} height={14} />
          </span>
        </div>
      ))}
    </div>
  );
}

function WatchSkeleton() {
  return (
    <div className="my">
      <WatchListSkeleton />
    </div>
  );
}
