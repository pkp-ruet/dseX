/**
 * The fuller home (2026-11-25, plan https://claude.ai/artifact/RX71QgzkFto62nrNpZWZjm,
 * "Build all five"): the words and small rules of the five blocks that came
 * back to the home after the four-block home took every door away — recently
 * opened, the shortcuts, this week on the DSE, today's lists, explore. Pure,
 * no JSX: the signed-in home and the guest home read the same rules.
 *
 * Data: `GET /api/home/today` (`HomeToday`, the same for every reader); the
 * reader's own shares are marked here in the browser.
 */
import type { HomeToday, HomeTodayItem } from "@/lib/api";
import { dayShort } from "@/components/dividend-calendar/dates";
import { daysFrom } from "@/lib/home-dates";

export type Bi = { en: string; bn: string };

/** The shortcuts: pages that are not tabs, in fixed places, the same for
 *  every reader (keys of `lib/places.ts`, so each name is the page's one name).
 *  2026-11-25 (the fuller home): eight icons. 2026-12-06 (the menu plan):
 *  only pages that are not tabs.
 *  2026-12-06, later (user: "Yes, build it" on five icons with today's
 *  number): five, one row on a phone, in the order readers went to them from
 *  the home (page views 26 Nov – 6 Dec, every route off the home: ranking 4.8%
 *  of trips, Results 2.3, Calendar 2.3, Market today 1.5, For you 1.5; Compare
 *  1.1, the builder 0.8 and Sectors 0.2 left — they live in the menu, on every
 *  share's page and lists, and on the portfolio). Each icon shows one short
 *  line under its name that changes daily (`shortcutLines`).
 *  2027-01-01: For you was retired and the Portfolio builder has its place
 *  (readers went there from a link far down the home more often than to three
 *  of the shortcuts). */
export const SHORTCUTS = ["today", "results", "calendar", "ranking", "builder"] as const;
/** Guests and new accounts: somewhere to browse before they have shares. */
export const SHORTCUTS_NO_SHARES = ["today", "results", "calendar", "ranking", "companies"] as const;
export type ShortcutKey = (typeof SHORTCUTS)[number] | (typeof SHORTCUTS_NO_SHARES)[number];

/** Premium pages whose shortcut wears no crown: the calendar's next 7 days
 *  are free, and that is what its number counts. */
export const NO_CROWN: ReadonlySet<ShortcutKey> = new Set(["calendar"]);

export type LineTone = "plain" | "muted";

export interface ShortcutLine {
  /** What the icon says under its name: "DSEX +0.8%", "11 new". */
  text: Bi;
  /** What a screen reader hears after the page's name. */
  say: Bi;
  tone: LineTone;
}

/** One line under each icon, only from what is known today. Market today
 *  takes how many shares rose (2026-12-24: the market line right under the
 *  shortcuts says the DSEX move); the others come from `/api/home/today`. */
export function shortcutLines(
  d: HomeToday | null | undefined,
  index?: { up_count: number | null; down_count: number | null } | null,
  /** The reader has built a plan; their first one is still free. */
  builder?: { kept: boolean; free: boolean },
): Partial<Record<ShortcutKey, ShortcutLine>> {
  const out: Partial<Record<ShortcutKey, ShortcutLine>> = {};
  const rose = index?.up_count ?? 0;
  if (rose + (index?.down_count ?? 0) > 0) {
    out.today = {
      text: { en: `${rose} rose`, bn: `${rose}টি বেড়েছে` },
      say: { en: `${rose} shares rose`, bn: `${rose}টি শেয়ারের দাম বেড়েছে` },
      tone: "plain",
    };
  }
  const res = d?.results?.total ?? 0;
  if (res > 0) {
    out.results = {
      text: { en: `${res} new`, bn: `${res}টি নতুন` },
      say: { en: `${res} results posted in 7 days`, bn: `গত 7 দিনে ${res}টি আর্থিক ফল প্রকাশিত হয়েছে` },
      tone: "plain",
    };
  }
  const divs = (d?.days ?? []).reduce((n, day) => n + day.items.filter((i) => i.kind === "dividend").length, 0);
  if (divs > 0) {
    out.calendar = {
      text: { en: `${divs} this week`, bn: `এ সপ্তাহে ${divs}টি` },
      say: { en: `${divs} dividend record dates this week`, bn: `এ সপ্তাহে ${divs}টি ডিভিডেন্ডের রেকর্ড ডেট` },
      tone: "plain",
    };
  }
  const up = d?.ranking?.climbed ?? 0;
  if (up > 0) {
    out.ranking = {
      text: { en: `${up} moved up`, bn: `${up}টি এগিয়েছে` },
      say: { en: `${up} companies in the top 50 moved up this week`, bn: `এ সপ্তাহে র‍্যাঙ্কিংয়ের শীর্ষ 50-এর ${up}টি কোম্পানি এগিয়েছে` },
      tone: "plain",
    };
  }
  const plan: Bi = builder?.kept
    ? { en: "Open my plan", bn: "আমার প্ল্যান খুলুন" }
    : builder?.free
      ? { en: "First plan free", bn: "প্রথম প্ল্যান ফ্রি" }
      : { en: "Plan your money", bn: "বিনিয়োগ সাজান" };
  out.builder = { text: plan, say: plan, tone: "muted" };
  out.companies = {
    text: { en: "Free", bn: "ফ্রি" },
    say: { en: "every DSE company, free", bn: "ডিএসইর সব কোম্পানি, বিনা খরচে" },
    tone: "muted",
  };
  return out;
}

/** "৳12.50", "৳21" (no ".00"), like the home's own dates. */
export function cashTk(v: number): string {
  return `৳${v.toFixed(2).replace(/\.00$/, "")}`;
}

const PURPOSE: Record<string, Bi> = {
  q1: { en: "first-quarter results", bn: "প্রথম প্রান্তিকের ফল" },
  q2: { en: "half-year results", bn: "অর্ধবার্ষিক ফল" },
  q3: { en: "third-quarter results", bn: "তৃতীয় প্রান্তিকের ফল" },
  annual: { en: "yearly results", bn: "বার্ষিক ফল" },
};

export type RowTone = "plain" | "soon" | "past";

/** A row of the week strip: the kind word, the line under the name, its tone
 *  and where it opens. A dividend says what it pays and whether there is still
 *  time to buy for it (DSE halts a share on its record date; the last normal
 *  day to buy is three trading days before). */
export function weekRow(it: HomeTodayItem, todayIso: string): { kind: Bi; line: Bi; tone: RowTone; href: string } {
  const code = encodeURIComponent(it.code);
  if (it.kind === "results") {
    const w = (it.purpose && PURPOSE[it.purpose]) || { en: "results", bn: "আর্থিক ফল" };
    return {
      kind: { en: "Results meeting", bn: "ফলের পর্ষদ সভা" },
      line: { en: `The board meets on its ${w.en}`, bn: `${w.bn} নিয়ে পর্ষদ সভা` },
      tone: "plain",
      href: `/stock/${code}#results`,
    };
  }
  const parts: Bi[] = [];
  if (it.cash_ps && it.cash_ps > 0) parts.push({ en: `${cashTk(it.cash_ps)} a share`, bn: `শেয়ারপ্রতি ${cashTk(it.cash_ps)}` });
  if (it.stock_pct && it.stock_pct > 0) parts.push({ en: `${it.stock_pct}% bonus shares`, bn: `${it.stock_pct}% বোনাস শেয়ার` });
  const pays: Bi = parts.length
    ? { en: parts.map((p) => p.en).join(" + "), bn: parts.map((p) => p.bn).join(" + ") }
    : { en: "Dividend", bn: "ডিভিডেন্ড" };
  let buy: Bi | null = null;
  let tone: RowTone = "plain";
  if (it.buy_by) {
    const d = daysFrom(todayIso, it.buy_by);
    const day = dayShort(it.buy_by);
    if (d < 0) {
      buy = { en: `last day to buy was ${day.en}`, bn: `কেনার শেষ দিন ছিল ${day.bn}` };
      tone = "past";
    } else if (d === 0) {
      buy = { en: "last day to buy: today", bn: "কেনার শেষ দিন: আজ" };
      tone = "soon";
    } else if (d === 1) {
      buy = { en: "last day to buy: tomorrow", bn: "কেনার শেষ দিন: আগামীকাল" };
      tone = "soon";
    } else {
      buy = { en: `last day to buy: ${day.en}`, bn: `কেনার শেষ দিন: ${day.bn}` };
    }
  }
  return {
    kind: { en: "Record date", bn: "রেকর্ড ডেট" },
    line: buy ? { en: `${pays.en} · ${buy.en}`, bn: `${pays.bn} · ${buy.bn}` } : pays,
    tone,
    href: `/stock/${code}#dividends`,
  };
}

/** A day's rows with the reader's own shares first (owned, then watched),
 *  the backend's order kept inside each group. */
export function mineFirst(items: HomeTodayItem[], held: ReadonlySet<string>, watched: ReadonlySet<string>): HomeTodayItem[] {
  const rank = (c: string) => (held.has(c) ? 0 : watched.has(c) ? 1 : 2);
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => rank(a.it.code.toUpperCase()) - rank(b.it.code.toUpperCase()) || a.i - b.i)
    .map((x) => x.it);
}

/** The day the strip opens on: today when anything happens today, else the
 *  first day with something on it. */
export function firstDay(days: { items: HomeTodayItem[] }[]): number {
  const i = days.findIndex((d) => d.items.length > 0);
  return i < 0 ? 0 : i;
}
