"use client";

import { useMemo, useState } from "react";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import { usePersonalCodesCtx } from "@/components/market-analysis/PersonalCodes";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { RANKING_ANCHOR } from "@/components/ranking/rank-types";
import { trackEvent } from "@/lib/track";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";

export interface YourRankRow {
  code: string;
  rank: number;
  tier: TierKey;
}

/** Chips shown before "+N more". */
const SHOWN = 8;

/**
 * "Your shares on the ranking" (2026-12-07): every share the reader owns or
 * watches, with its rank and group. A reader without Premium sees how many
 * sit in each group, never which ones; the chips are Premium. Nothing for a
 * reader with no ranked shares.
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

  const n: Record<TierKey, number> = { excellent: 0, good: 0, average: 0, weak: 0 };
  for (const m of mine) n[m.tier] += 1;
  const strong = n.excellent + n.good;
  const shown = all ? mine : mine.slice(0, SHOWN);

  return (
    <section className="rky" aria-labelledby="rky-t">
      <div className="rky-head">
        <h2 id="rky-t" className="rky-t">
          <T en="Your shares on the ranking" bn="র‍্যাঙ্কিংয়ে আপনার শেয়ার" />
        </h2>
        <p className="rky-l">
          <T
            en={`${strong} of your ${mine.length} shares are mostly strong or better.${n.weak ? ` ${n.weak} ${n.weak === 1 ? "is" : "are"} mostly weak.` : ""}`}
            bn={`আপনার ${mine.length}টি শেয়ারের ${strong}টি বেশিরভাগ দিকে বা সব দিক থেকে শক্তিশালী।${n.weak ? ` ${n.weak}টি বেশিরভাগ দিকে দুর্বল।` : ""}`}
          />
        </p>
      </div>

      {open ? (
        <ul className="rky-chips">
          {shown.map((m) => (
            <li key={m.code}>
              <Link href={`/stock/${encodeURIComponent(m.code)}`} className="rky-chip">
                <span className="rky-rank nums">#{m.rank}</span>
                <b>{m.code}</b>
                <span className={`rky-dot rky-dot--${m.tier}`} aria-hidden="true" />
                <span className="sr-only">
                  <T en={TIER_LABELS[m.tier]} bn={TIER_LABELS_BN[m.tier]} />
                </span>
                <span className="rky-who">
                  {m.own ? <T en="You own it" bn="আপনার আছে" /> : <T en="You watch it" bn="নজরে রেখেছেন" />}
                </span>
              </Link>
            </li>
          ))}
          {mine.length > SHOWN && (
            <li>
              <button type="button" className="rky-chip rky-more" onClick={() => setAll((v) => !v)}>
                {all ? <T en="Show fewer" bn="কম দেখুন" /> : <T en={`+${mine.length - SHOWN} more`} bn={`আরও ${mine.length - SHOWN}টি`} />}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <div className="rky-free">
          <ul className="rky-counts">
            {(["excellent", "good", "average", "weak"] as TierKey[]).map((t) =>
              n[t] > 0 ? (
                <li key={t}>
                  <span className={`rky-dot rky-dot--${t}`} aria-hidden="true" />
                  <b className="nums">{n[t]}</b> <T en={TIER_LABELS[t].toLowerCase()} bn={TIER_LABELS_BN[t]} />
                </li>
              ) : null,
            )}
          </ul>
          <a
            href={`#${RANKING_ANCHOR}`}
            className="rky-lock"
            onClick={() => trackEvent("premium_lock_tap", { area: "ranking", lock: "ranking-yours", count: mine.length })}
          >
            <IconCrown size={16} />
            <T
              en={`Which ones, and where each ranks of ${total}: Premium`}
              bn={`কোনগুলো, আর ${total}টির মধ্যে প্রতিটির অবস্থান: প্রিমিয়ামে`}
            />
          </a>
        </div>
      )}
    </section>
  );
}
