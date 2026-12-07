import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconClipboardCheck } from "@/components/ui/icons";
import { sectorBn } from "@/lib/bn";
import { TIER_LABELS, TIER_LABELS_BN } from "@/lib/constants";
import CheckDots from "./CheckDots";
import type { RankRow } from "./rank-types";

/** How steady a company has been in the top 10, in words ("of" = the days
 *  looked at, since any rule change; under 5 says nothing). */
function steadyLine(s: { days: number; of: number } | undefined): { en: string; bn: string } | null {
  if (!s || s.of < 5) return null;
  if (s.days >= s.of)
    return { en: `In the top 10 on every one of the last ${s.of} trading days`, bn: `গত ${s.of} কার্যদিবসের প্রতিদিন সেরা 10-এ` };
  return { en: `In the top 10 on ${s.days} of the last ${s.of} trading days`, bn: `গত ${s.of} কার্যদিবসের ${s.days} দিন সেরা 10-এ` };
}

/**
 * The 10 strongest businesses on the DSE (2026-12-07, the Premium ranking
 * page), as cards: the rank, the company, its four checks, one plain fact
 * and how steady its place has been. Flat cards in the site's one card shape
 * (a podium was turned down on 2026-11-01). The list below starts at 11.
 */
export default function TopTen({
  rows,
  steady,
  members,
}: {
  rows: RankRow[];
  steady: Record<string, { days: number; of: number }> | null;
  members: string[];
}) {
  if (rows.length === 0) return null;
  const onList = new Set(members.map((c) => c.toUpperCase()));
  return (
    <section className="rkt" id="rk-top" aria-labelledby="rkt-t">
      <div className="rk-sh">
        <h2 id="rkt-t" className="rk-sh-t">
          <T en="The 10 strongest businesses on the DSE" bn="ডিএসইর সবচেয়ে শক্তিশালী 10টি ব্যবসা" />
        </h2>
        <p className="rk-sh-l">
          <T en="Strong on our checks, and steady in their place." bn="আমাদের মানদণ্ডে শক্তিশালী, আর অবস্থানেও স্থির।" />
        </p>
      </div>
      <ol className="rkt-list">
        {rows.map((r) => {
          const s = steadyLine(steady?.[r.code]);
          return (
            <li key={r.code}>
              <Link href={`/stock/${encodeURIComponent(r.code)}`} className="rkt-card">
                <span className="rkt-no nums">{r.rank}</span>
                <span className="rkt-body">
                  <span className="rkt-name">
                    <span className="rkt-name-t">{r.name}</span>
                    {onList.has(r.code.toUpperCase()) && (
                      <span className="rkt-onlist">
                        <IconClipboardCheck size={12} />
                        <T en="On today's Buy List" bn="আজকের কেনার তালিকায়" />
                      </span>
                    )}
                  </span>
                  <span className="rkt-meta">
                    {r.code}
                    {r.sector && (
                      <>
                        {" · "}
                        <T en={r.sector} bn={sectorBn(r.sector)} />
                      </>
                    )}
                    {" · "}
                    <T en={TIER_LABELS[r.tier]} bn={TIER_LABELS_BN[r.tier]} />
                  </span>
                  <CheckDots checks={r.checks} />
                  {r.fact && (
                    <span className="rkt-fact">
                      <T en={r.fact.en} bn={r.fact.bn} />
                    </span>
                  )}
                  {s && (
                    <span className="rkt-steady">
                      <T en={s.en} bn={s.bn} />
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
