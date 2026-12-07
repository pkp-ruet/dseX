"use client";

import { useMemo, useState } from "react";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import { usePersonalCodesCtx } from "@/components/market-analysis/PersonalCodes";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { RANKING_ANCHOR, type RankRow } from "@/components/ranking/rank-types";
import { trackEvent } from "@/lib/track";
import { Marks } from "./RankList";

export type YourRankRow = Pick<RankRow, "code" | "rank" | "checks">;

/** Rows shown before "Show all". */
const SHOWN = 6;

/**
 * "Your shares on the ranking" (side card): every share the reader owns or
 * watches, owned first, with its rank and its four checks. A reader without
 * Premium sees how many of their shares are ranked, never where. Nothing for
 * a reader with no ranked shares.
 */
export default function YourRanks({ rows, total }: { rows: YourRankRow[]; total: number }) {
  const open = usePremiumOpen();
  const { portfolio, watchlist } = usePersonalCodesCtx();
  const [all, setAll] = useState(false);

  const mine = useMemo(() => {
    const out: (YourRankRow & { own: boolean })[] = [];
    for (const r of rows) {
      const c = r.code.toUpperCase();
      if (portfolio.has(c)) out.push({ ...r, own: true });
      else if (watchlist.has(c)) out.push({ ...r, own: false });
    }
    return out.sort((a, b) => Number(b.own) - Number(a.own) || a.rank - b.rank);
  }, [rows, portfolio, watchlist]);

  if (mine.length === 0) return null;
  const shown = all ? mine : mine.slice(0, SHOWN);

  return (
    <section className="rk-side" aria-labelledby="rky-t">
      <h2 id="rky-t" className="rk-side-t">
        <T en="Your shares on the ranking" bn="র‍্যাঙ্কিংয়ে আপনার শেয়ার" />
      </h2>
      {open ? (
        <>
          <ul className="rky-list">
            {shown.map((m) => (
              <li key={m.code}>
                <a href={`#rk-${encodeURIComponent(m.code)}`} className="rky-row">
                  <span className="rky-rank nums">#{m.rank}</span>
                  <span className="rky-co">
                    <b>{m.code}</b>
                    <span>{m.own ? <T en="You own it" bn="আপনার আছে" /> : <T en="You watch it" bn="নজরে রেখেছেন" />}</span>
                  </span>
                  <span className="rky-marks">
                    <Marks checks={m.checks} small />
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {mine.length > SHOWN && (
            <button type="button" className="rk-side-link" onClick={() => setAll((v) => !v)}>
              {all ? <T en="Show fewer" bn="কম দেখুন" /> : <T en={`Show all ${mine.length}`} bn={`সব ${mine.length}টি দেখুন`} />}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="rk-side-l">
            <T
              en={`${mine.length} of your shares are on the ranking.`}
              bn={`আপনার ${mine.length}টি শেয়ার র‍্যাঙ্কিংয়ে আছে।`}
            />
          </p>
          <a
            href={`#${RANKING_ANCHOR}`}
            className="rky-lock"
            onClick={() => trackEvent("premium_lock_tap", { area: "ranking", lock: "ranking-yours", count: mine.length })}
          >
            <IconCrown size={16} />
            <T en={`Where each ranks of ${total}: Premium`} bn={`${total}টির মধ্যে প্রতিটির অবস্থান: প্রিমিয়ামে`} />
          </a>
        </>
      )}
      {open && (
        <Link href="/my" className="rk-side-link">
          <T en="Open your watchlist" bn="ওয়াচলিস্ট খুলুন" />
        </Link>
      )}
    </section>
  );
}
