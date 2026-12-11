/**
 * The home page's portfolio slide (2026-11-18, user: "make the first slide
 * based on portfolio as its our most used premium feature"). Pure: what a
 * free reader's portfolio check would talk about, counted from the holdings
 * and the scores the home page already has — never a share's name, never
 * what to do (that is the Premium check on /portfolio), and no taka amounts:
 * the home page hides the reader's money until they tap the eye.
 */
import type { PortfolioHolding, ScoreItem } from "@/lib/api";
import { type ComputedRow } from "@/lib/portfolio-analysis";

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
