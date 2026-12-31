"use client";

import { useMemo } from "react";
import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { NotificationItem, PortfolioHolding, ScoreItem } from "@/lib/api";
import { changePct, money } from "@/lib/formatters";
import { FEED_KIND, dhakaDay } from "@/lib/feed";
import { daysFrom, whenWord, type Bi, type DateItem } from "@/lib/home-dates";
import { shortName } from "@/lib/market-notices";
import { IconBriefcase, IconChevronRight, IconStar } from "@/components/ui/icons";
import { initialsOf } from "@/lib/initials";
import { saveWalk } from "@/lib/share-walk";
import MonthLine from "@/components/home/personalized/MonthLine";

/** Shares shown before "Full watchlist". */
const ROWS = 5;
/** A feed row counts as this share's news for this many days. */
const NEWS_DAYS = 3;

interface Row {
  code: string;
  name: string;
  initials: string;
  qty: number;
  value: number | null;
  price: number | null;
  change: number | null;
  status: { text: Bi; tone: "info" | "good" | "watch" | "bad" } | null;
  /** Sorts the rows with a status: dates soonest first, then news newest first. */
  order: string;
}

/**
 * "Your shares" (2026-11-25, step 2 of the simplify review — the third of
 * the home's four blocks): shares with a date or news first (2026-12-24, so a
 * small holding's results are never hidden under five big ones), then the ones
 * the reader owns (most money first), then the ones they watch, five at most. Each row: the company, "You own
 * it" or "You watch it", today's price and move, and at most one plain status
 * — the next date on the share this week (Premium since 2026-12-06), else the newest open feed row from
 * the last three days (the same row Updates shows; a free reader's hidden ones
 * never name the share here either). No money since 2026-11-25: the row reads
 * like My shares' row (the money is on the portfolio and the band's button).
 * The last month's small line stands where the initials were (2027-01-01);
 * a share without one keeps its initials.
 * Every row opens the share's page; the foot opens My shares. Data already on
 * the page: no request of its own.
 */
export default function YourShares({
  lang,
  holdings,
  watchlist,
  priceMap,
  exMoves,
  shown,
  dates,
  lines,
  todayIso,
}: {
  lang: Lang;
  holdings: PortfolioHolding[] | null;
  watchlist: string[];
  priceMap: Map<string, ScoreItem>;
  exMoves: Record<string, number> | undefined;
  /** The feed rows a reader may see (`visibleFeed(...).shown`). */
  shown: NotificationItem[];
  dates: DateItem[];
  /** A month of closes a code (bundle `lines`). */
  lines?: Record<string, number[]>;
  todayIso: string;
}) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);

  const { rows, total, day } = useMemo(() => {
    const qty = new Map<string, number>();
    for (const h of holdings ?? []) {
      const c = h.trading_code.toUpperCase();
      qty.set(c, (qty.get(c) ?? 0) + h.qty);
    }
    const watched = watchlist.map((c) => c.toUpperCase()).filter((c) => !qty.has(c));
    const make = (code: string): Row => {
      const s = priceMap.get(code);
      const q = qty.get(code) ?? 0;
      const price = s?.ltp ?? null;
      const date = dates.find((d) => d.code === code);
      const newsAt = shown.findIndex(
        (i) => i.code === code && i.kind !== "letter" && daysFrom(dhakaDay(i.at), todayIso) <= NEWS_DAYS,
      );
      const news = newsAt >= 0 ? shown[newsAt] : undefined;
      let status: Row["status"] = null;
      let order = "";
      if (date) {
        order = `0 ${date.iso}`;
        const w = whenWord(todayIso, date.iso);
        status = { text: { en: `${w.en} · ${date.what.en}`, bn: `${w.bn} · ${date.what.bn}` }, tone: daysFrom(todayIso, date.iso) <= 1 ? "watch" : "info" };
      } else if (news) {
        order = `1 ${String(newsAt).padStart(4, "0")}`;
        const k = FEED_KIND[news.kind] ?? { en: "Update", bn: "খবর" };
        const tone = news.level === "good" ? "good" : news.level === "bad" ? "bad" : news.level === "watch" ? "watch" : "info";
        status = { text: { en: `New: ${k.en}`, bn: `নতুন: ${k.bn}` }, tone };
      }
      return {
        code,
        name: shortName(s?.company_name, code),
        initials: initialsOf(s?.company_name, code),
        qty: q,
        value: q > 0 && price != null ? q * price : null,
        price,
        change: exMoves?.[code] ?? s?.change_pct ?? null,
        status,
        order,
      };
    };
    const owned = [...qty.keys()].map(make).sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || a.code.localeCompare(b.code));
    const all = [...owned, ...watched.map(make)];
    // Stable: inside each half the order above (money, then watched) holds.
    const active = all.filter((r) => r.status).sort((a, b) => a.order.localeCompare(b.order));
    const sorted = [...active, ...all.filter((r) => !r.status)];
    const day = { up: 0, flat: 0, down: 0 };
    for (const r of all) {
      if (r.change == null || isNaN(r.change)) continue;
      if (r.change > 0) day.up += 1;
      else if (r.change < 0) day.down += 1;
      else day.flat += 1;
    }
    return { rows: sorted.slice(0, ROWS), total: all.length, day };
  }, [holdings, watchlist, priceMap, exMoves, shown, dates, todayIso]);

  if (total === 0) return null;

  const moved = day.up + day.flat + day.down;
  const hasOwn = (holdings ?? []).length > 0;
  const hasWatch = watchlist.length > 0;
  const how = hasOwn && hasWatch ? { en: "own or watch", bn: "কেনা ও নজরে রাখা" } : hasOwn ? { en: "own", bn: "আপনার কেনা" } : { en: "watch", bn: "নজরে রাখা" };
  const tone = (c: number | null) => (c == null || isNaN(c) || c === 0 ? "flat" : c > 0 ? "up" : "down");

  return (
    <section className={`hm-shares ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined} data-card="your-shares">
      <div className="hm-head">
        <div className="hm-head-txt">
          <h2 className="hm-head-h">{bn ? "আপনার শেয়ার" : "Your shares"}</h2>
          <p className="hm-head-note">
            {bn ? `${how.bn} ${total}টি শেয়ার` : `${total} ${total === 1 ? "share" : "shares"} you ${how.en}`}
          </p>
        </div>
        <Link href="/my" className="hm-sh-headlink">
          {bn ? "পুরো ওয়াচলিস্ট" : "Full watchlist"}
          <IconChevronRight size={16} />
        </Link>
      </div>
      <div className="hm-tcard">
        {moved > 0 && (
          <div className="hm-sh-day">
            <p className="hm-sh-day-txt">
              <span className="hm-sh-day-k">{bn ? "আজ" : "Today"}</span>
              <span className="text-positive">{bn ? `${day.up}টি বেড়েছে` : `${day.up} up`}</span>
              {day.flat > 0 && <span className="text-text-muted">{bn ? `${day.flat}টি একই` : `${day.flat} same`}</span>}
              <span className="text-negative">{bn ? `${day.down}টি কমেছে` : `${day.down} down`}</span>
              {lines && Object.keys(lines).length > 0 && (
                <span className="hm-sh-day-k">{bn ? "রেখায় গত 1 মাসের দাম" : "Lines show the last month"}</span>
              )}
            </p>
            <span className="hm-sh-bar" aria-hidden>
              {day.up > 0 && <span className="hm-sh-bar-up" style={{ flexGrow: day.up }} />}
              {day.flat > 0 && <span className="hm-sh-bar-flat" style={{ flexGrow: day.flat }} />}
              {day.down > 0 && <span className="hm-sh-bar-down" style={{ flexGrow: day.down }} />}
            </span>
          </div>
        )}
        <ul className="hm-slist">
          {rows.map((r) => (
            <li key={r.code}>
              <Link
                href={`/stock/${encodeURIComponent(r.code)}`}
                className="hm-srow2 hm-srow2--tile"
                onClick={() => saveWalk("home", rows.map((x) => x.code))}
              >
                {(lines?.[r.code]?.length ?? 0) > 1 ? (
                  <MonthLine closes={lines![r.code]} change={r.change} />
                ) : (
                  <span className={`hm-sh-tile hm-sh-tile--${tone(r.change)}`} aria-hidden>
                    {r.initials}
                  </span>
                )}
                <span className="hm-srow2-txt">
                  <span className="hm-srow2-name">{r.name}</span>
                  <span className="hm-srow2-sub hm-sh-sub">
                    <span className="hm-sh-code">{r.code}</span>
                    <span className="hm-sh-mark">
                      {r.qty > 0 ? <IconBriefcase size={12} /> : <IconStar size={12} />}
                      {r.qty > 0 ? (bn ? "আপনার আছে" : "You own it") : bn ? "নজরে রাখছেন" : "You watch it"}
                    </span>
                  </span>
                  {r.status && <span className={`hm-st hm-st--${r.status.tone}`}>{pick(r.status.text)}</span>}
                </span>
                <span className="hm-srow2-num nums">
                  <span className="hm-srow2-val">{money(r.price)}</span>
                  <span className={`hm-sh-mv hm-sh-mv--${tone(r.change)}`}>{changePct(r.change)}</span>
                </span>
                <span className="hm-chev" aria-hidden>
                  <IconChevronRight size={16} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/my" className="hm-dmore hm-ours-all hm-sh-foot">
          <span>
            {bn ? "পুরো ওয়াচলিস্ট দেখুন" : "See full watchlist"}
            {total > rows.length && (
              <span className="hm-sh-foot-n">{bn ? ` · আরও ${total - rows.length}টি শেয়ার` : ` · ${total - rows.length} more ${total - rows.length === 1 ? "share" : "shares"}`}</span>
            )}
          </span>
          <IconChevronRight size={16} />
        </Link>
      </div>
    </section>
  );
}
