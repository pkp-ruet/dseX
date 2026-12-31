/**
 * The home page's portfolio slide (2026-11-18, user: "make the first slide
 * based on portfolio as its our most used premium feature"). Pure: what a
 * free reader's portfolio check would talk about, counted from the holdings
 * and the scores the home page already has — never a share's name, never
 * what to do (that is the Premium check on /portfolio), and no taka amounts:
 * the home page hides the reader's money until they tap the eye.
 */
import type { CorporateActionEvent, PortfolioHolding, ScoreItem } from "@/lib/api";
import { portfolioTodayMove, type ComputedRow } from "@/lib/portfolio-analysis";
import { shortName } from "@/lib/market-notices";

export interface MoveReason {
  name: string;
  /** Taka, signed. */
  delta: number;
}

/** Which shares moved the portfolio most on the day (2027-01-01): the one that
 *  added the most and the one that took away the most, each only when it moved
 *  at least a taka. Null for a one-share portfolio (the total says it). */
export function moveReasons(
  holdings: PortfolioHolding[],
  priceMap: Map<string, ScoreItem>,
  exMoves?: Record<string, number>,
): { up: MoveReason | null; down: MoveReason | null } | null {
  const byCode = new Map<string, PortfolioHolding[]>();
  for (const h of holdings) {
    const c = h.trading_code.toUpperCase();
    byCode.set(c, [...(byCode.get(c) ?? []), h]);
  }
  if (byCode.size < 2) return null;
  let up: MoveReason | null = null;
  let down: MoveReason | null = null;
  for (const [code, own] of byCode) {
    const delta = portfolioTodayMove(own, priceMap, exMoves)?.delta ?? 0;
    const reason = { name: shortName(priceMap.get(code)?.company_name, code), delta };
    if (delta >= 1 && (!up || delta > up.delta)) up = reason;
    if (delta <= -1 && (!down || delta < down.delta)) down = reason;
  }
  return up || down ? { up, down } : null;
}

export interface CashComing {
  /** Taka before tax, at the shares held now. */
  total: number;
  /** How many shares pay it. */
  shares: number;
  /** The payer when there is one, and the first record date. */
  name: string;
  first: string;
}

/** Announced cash dividends on the reader's own shares whose record date is
 *  still ahead (2027-01-01, Premium like the other dates). */
export function cashComing(
  holdings: PortfolioHolding[],
  events: CorporateActionEvent[],
  todayIso: string,
): CashComing | null {
  const qty = new Map<string, number>();
  for (const h of holdings) {
    const c = h.trading_code.toUpperCase();
    qty.set(c, (qty.get(c) ?? 0) + h.qty);
  }
  const seen = new Map<string, { cash: number; name: string; date: string }>();
  for (const e of events) {
    const code = e.trading_code.toUpperCase();
    const date = e.record_date?.slice(0, 10);
    const cash = (e.cash_per_share ?? 0) * (qty.get(code) ?? 0);
    if (e.is_no_dividend || !date || date < todayIso || !(cash > 0)) continue;
    seen.set(`${code}|${date}`, { cash, name: shortName(e.company_name, code), date });
  }
  const rows = [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (rows.length === 0) return null;
  return { total: rows.reduce((s, r) => s + r.cash, 0), shares: rows.length, name: rows[0].name, first: rows[0].date };
}

/** Holdings priced at today's close, the shape `analyzePortfolio` reads. */
export function computedRows(holdings: PortfolioHolding[], priceMap: Map<string, ScoreItem>): ComputedRow[] {
  return holdings.map((h) => {
    const item = priceMap.get(h.trading_code.toUpperCase());
    const ltp = item?.ltp ?? null;
    const cost = h.qty * h.buy_price;
    const current = ltp != null ? h.qty * ltp : null;
    const pnl = current != null ? current - cost : null;
    return {
      holding: h,
      ltp,
      company_name: item?.company_name ?? null,
      cost_basis: cost,
      current_value: current,
      pnl,
      pnl_pct: pnl != null && cost > 0 ? (pnl / cost) * 100 : null,
    };
  });
}
