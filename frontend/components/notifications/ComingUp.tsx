"use client";

import { useEffect, useMemo, useState } from "react";
import { T } from "@/components/i18n/T";
import Skeleton from "@/components/ui/Skeleton";
import FeedRow, { type FeedTone } from "@/components/feed/FeedRow";
import { getInsightScores, getWatchlistUpdates, type ScoreItem, type WatchlistUpdates } from "@/lib/api";
import { loadMainHoldings } from "@/lib/main-holdings";
import { getCachedWatchlist, loadWatchlist } from "@/lib/watchlist";
import { getCachedAlerts, loadAlerts } from "@/lib/price-alerts";
import { buildWatchUpdates, whenWords, type UpdateTone, type WatchUpdate } from "@/lib/watch-updates";
import { PremiumGo } from "@/components/premium/FreeWeek";
import { IconLock } from "@/components/ui/icons";
import { PREMIUM_PATH, usePremium } from "@/lib/premium";
import { trackEvent } from "@/lib/track";

/** Rows shown before "Show all". */
const FIRST_ROWS = 5;
const TONE: Record<UpdateTone, FeedTone> = { positive: "good", negative: "bad", watch: "watch", primary: "info", muted: "neutral" };

/**
 * "Coming up" on the Updates page (2026-11-20, the app map): the dates ahead
 * on every share the reader owns or follows — results meetings, the last day
 * to buy before a record date, record dates, AGMs, and price alerts close to
 * their price. It moved here from the watchlist's "Coming up" card, so the
 * dates on your shares have one home. The same rules as before
 * (lib/watch-updates.ts), free facts only. Since 2026-11-25 ("one feed, told
 * once") its rows are the feed's own row (`FeedRow`), under a day-style head.
 *
 * Premium since 2026-12-06 (user: "Lock dates too", after the watchlist
 * became a price list and every update moved to Updates): a reader without
 * Premium (or the free week / 7-day taste) sees how many dates are ahead and
 * of what kind, never which share or which day, and one gold line to
 * Premium. Their own price alerts close to their price stay open (their own
 * rule, like an alert that hit). Screen-only, like every lock.
 */
export default function ComingUp() {
  const { isPremium, sharesOpen } = usePremium();
  const open = isPremium || sharesOpen;
  const [codes, setCodes] = useState<string[] | null>(null);
  const [scores, setScores] = useState<ScoreItem[]>([]);
  const [updates, setUpdates] = useState<WatchlistUpdates | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertsTick, setAlertsTick] = useState(0);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([loadMainHoldings().catch(() => []), loadWatchlist().catch(() => {})]).then(([held]) => {
      if (!live) return;
      const all = new Set<string>([
        ...held.map((h) => h.trading_code.toUpperCase()),
        ...getCachedWatchlist().map((c) => c.toUpperCase()),
      ]);
      setCodes(Array.from(all).sort().slice(0, 100));
    });
    getInsightScores()
      .then((s) => live && setScores(s))
      .catch(() => {});
    loadAlerts()
      .then(() => live && setAlertsTick((n) => n + 1))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!codes) return;
    if (!codes.length) {
      setLoading(false);
      return;
    }
    let live = true;
    getWatchlistUpdates(codes)
      .then((u) => live && setUpdates(u))
      .catch(() => {})
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [codes]);

  const coming = useMemo(() => {
    if (!codes?.length) return [];
    const mine = new Set(codes);
    const rows = scores.filter((r) => mine.has(r.trading_code.toUpperCase()));
    return buildWatchUpdates({ rows, updates, alerts: getCachedAlerts(), news: [], extremes: null }).coming;
    // alertsTick: re-read the alert cache once it has loaded.
  }, [codes, scores, updates, alertsTick]);

  // A free reader's own alerts stay open; every other date is counted.
  const visible = open ? coming : coming.filter((u) => u.kind === "alert_near");
  const locked = open ? [] : coming.filter((u) => u.kind !== "alert_near");

  if (codes && codes.length === 0) return null;
  const busy = loading || !codes;
  const fold = !all && visible.length > FIRST_ROWS + 1;
  const shown = fold ? visible.slice(0, FIRST_ROWS) : visible;

  return (
    <section id="coming" className="nt-day stock-anchor" aria-labelledby="nt-coming">
      <h2 id="nt-coming" className="nt-day-head">
        <T en="Coming up" bn="সামনে যা আছে" />
        {coming.length > 0 && <span className="nt-count">{coming.length}</span>}
      </h2>
      <p className="nt-day-note">
        <T
          en="Dates ahead on the shares you own or follow, soonest first."
          bn="আপনার কেনা ও ওয়াচলিস্টের শেয়ারের সামনের তারিখ, কাছের তারিখ আগে।"
        />
      </p>
      {locked.length > 0 && <LockedDates items={locked} />}
      {coming.length === 0 ? (
        busy ? (
          <div className="nt-list soft-card nt-empty" aria-busy="true">
            <Skeleton width="70%" height={14} />
            <Skeleton width="50%" height={12} className="mt-2" />
          </div>
        ) : (
          <p className="nt-list soft-card nt-empty">
            <T
              en="No record date, AGM or results date ahead on your shares yet."
              bn="আপনার শেয়ারগুলোর সামনে এখনো কোনো রেকর্ড ডেট, এজিএম বা ফলের তারিখ নেই।"
            />
          </p>
        )
      ) : shown.length === 0 ? null : (
        <ul className="nt-list soft-card">
          {shown.map((u) => (
            <FeedRow
              key={u.id}
              href={u.href}
              kind={u.label}
              tone={TONE[u.tone]}
              code={u.code}
              when={whenWords(u)}
              title={u.title}
              body={u.line ?? null}
            />
          ))}
        </ul>
      )}
      {fold && (
        <button type="button" className="nt-more" onClick={() => setAll(true)}>
          <T en={`Show all ${visible.length}`} bn={`সব ${visible.length}টি দেখুন`} />
        </button>
      )}
    </section>
  );
}

const DATE_WORDS: Record<string, { en: [string, string]; bn: string }> = {
  board: { en: ["results meeting", "results meetings"], bn: "ফলের সভা" },
  record: { en: ["record date", "record dates"], bn: "রেকর্ড ডেট" },
  agm: { en: ["AGM", "AGMs"], bn: "এজিএম" },
};

/** "2 results meetings, 1 record date and 1 AGM": counts by kind, never a share. */
function datesPhrase(items: WatchUpdate[]): { en: string; bn: string } {
  const n = new Map<string, number>();
  for (const u of items) n.set(u.kind, (n.get(u.kind) ?? 0) + 1);
  const parts = [...n.entries()]
    .filter(([k]) => DATE_WORDS[k])
    .sort((a, b) => b[1] - a[1]);
  const en = parts.map(([k, c]) => `${c} ${DATE_WORDS[k].en[c === 1 ? 0 : 1]}`);
  const bn = parts.map(([k, c]) => `${c}টি ${DATE_WORDS[k].bn}`);
  const join = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
  return { en: join(en, "and"), bn: join(bn, "ও") };
}

/** The dates ahead for a reader without Premium: counted, never named. */
function LockedDates({ items }: { items: WatchUpdate[] }) {
  const n = items.length;
  const kinds = datesPhrase(items);
  useEffect(() => {
    trackEvent("premium_lock_view", { area: "notifications", lock: "coming-up", n });
  }, [n]);
  return (
    <div className="nt-lock nt-lock--dates">
      <p className="nt-lock-k">
        <IconLock size={16} />
        <T en="Premium" bn="প্রিমিয়াম" />
      </p>
      <p className="nt-lock-h">
        <T
          en={`${n} ${n === 1 ? "date" : "dates"} ahead on your shares`}
          bn={`আপনার শেয়ারে সামনে ${n}টি তারিখ`}
        />
      </p>
      {kinds.en && (
        <p className="nt-lock-kinds">
          <T en={`${kinds.en}.`} bn={`${kinds.bn}।`} />
        </p>
      )}
      <p className="nt-lock-line">
        <T
          en="Premium shows which shares and which days, the last day to buy for each dividend, and reminds you before each one."
          bn="কোন শেয়ারে কোন দিন, আর প্রতিটি ডিভিডেন্ডের জন্য কেনার শেষ দিন কবে, প্রিমিয়াম তা দেখায় এবং প্রতিটির আগে মনে করিয়ে দেয়।"
        />
      </p>
      <PremiumGo
        src="coming-up"
        href={`${PREMIUM_PATH}?src=coming-up#pay`}
        short
        size="sm"
        onClick={() => trackEvent("premium_lock_tap", { area: "notifications", lock: "coming-up", n })}
      >
        <T en="See the dates" bn="তারিখগুলো দেখুন" />
      </PremiumGo>
    </div>
  );
}
