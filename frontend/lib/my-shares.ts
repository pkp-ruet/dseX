/**
 * The watchlist (`/my`): a plain price list (2026-12-06, user: "watchlist
 * should be simple only price updates. also user may want to ignore own
 * stocks price updates here. there must be a toggle to include owned shares
 * or not. other updates should be on updates").
 *
 * Every share the reader watches (the watchlist, plus any share with an armed
 * price alert: an alert is a way of watching) and, while the toggle is on,
 * every share in the main portfolio. Each once, with today's price and move,
 * and for a watched share how far it moved since they started watching. News
 * and dates live on Updates. Pure.
 */
import type { ScoreItem, WatchlistMeta } from "@/lib/api";
import { companyShort } from "@/lib/formatters";

export interface WatchRow {
  code: string;
  name: string;
  /** In the main portfolio. */
  owned: boolean;
  /** On the watchlist (a share can be both owned and watched). */
  onList: boolean;
  ltp: number | null;
  change: number | null;
  /** % since they started watching (watched shares with a stored price only). */
  since: number | null;
}

export type WatchSort = "az" | "up" | "down";
export const WATCH_SORTS: { key: WatchSort; en: string; bn: string }[] = [
  { key: "az", en: "A to Z", bn: "কোড অনুযায়ী" },
  { key: "up", en: "Rose most today", bn: "আজ সবচেয়ে বেড়েছে" },
  { key: "down", en: "Fell most today", bn: "আজ সবচেয়ে কমেছে" },
];

export function buildWatchRows({
  held,
  listed,
  alerted,
  meta,
  prices,
  withOwned,
}: {
  /** Shares held per code, upper case (`heldQty`). */
  held: Map<string, number>;
  /** The watchlist's codes, any case. */
  listed: string[];
  /** Codes with an armed price alert, any case. */
  alerted: string[];
  meta: WatchlistMeta;
  prices: Map<string, ScoreItem>;
  /** The toggle: show the shares they own too. */
  withOwned: boolean;
}): WatchRow[] {
  const onList = new Set(listed.map((c) => c.toUpperCase()));
  const watched = new Set([...onList, ...alerted.map((c) => c.toUpperCase())]);
  const codes = new Set<string>(watched);
  if (withOwned) for (const c of held.keys()) codes.add(c);
  const metaUp = new Map(Object.entries(meta).map(([k, v]) => [k.toUpperCase(), v]));
  return [...codes].map((code) => {
    const s = prices.get(code);
    const ltp = s?.ltp ?? null;
    const at = metaUp.get(code)?.price_at_add ?? null;
    const since = watched.has(code) && ltp != null && at != null && at > 0 ? ((ltp - at) / at) * 100 : null;
    return {
      code,
      name: companyShort(s?.company_name) || code,
      owned: held.has(code),
      onList: onList.has(code),
      ltp,
      change: s?.change_pct ?? null,
      since,
    };
  });
}

export function sortWatchRows(rows: WatchRow[], sort: WatchSort): WatchRow[] {
  // The list shows codes only (2026-12-06), so A to Z follows the code.
  const byName = (a: WatchRow, b: WatchRow) => a.code.localeCompare(b.code);
  const out = [...rows];
  if (sort === "az") return out.sort(byName);
  // A share with no move today sorts last either way.
  const dir = sort === "up" ? -1 : 1;
  return out.sort((a, b) => {
    if (a.change == null && b.change == null) return byName(a, b);
    if (a.change == null) return 1;
    if (b.change == null) return -1;
    return dir * (a.change - b.change) || byName(a, b);
  });
}

/** Rose / fell / same today, over the rows with a move. */
export function dayCounts(rows: WatchRow[]): { up: number; down: number; flat: number } {
  let up = 0;
  let down = 0;
  let flat = 0;
  for (const r of rows) {
    if (r.change == null) continue;
    if (r.change > 0) up++;
    else if (r.change < 0) down++;
    else flat++;
  }
  return { up, down, flat };
}
