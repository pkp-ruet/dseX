import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import PremiumOnly from "@/components/premium/PremiumOnly";
import { sectorBn } from "@/lib/bn";
import { sectorSlug } from "@/lib/sector";
import type { TierKey } from "@/lib/constants";

export interface SectorLead {
  sector: string;
  total: number;
  counts: Record<TierKey, number>;
  /** The sector's best-ranked company. */
  best: { code: string; name: string; rank: number };
}

const ORDER: TierKey[] = ["excellent", "good", "average", "weak"];
/** Sectors shown; the rest are on the sectors page. */
const SHOWN = 8;
/** A sector needs this many ranked companies to get a card. */
const MIN_COMPANIES = 3;

/** One card per DSE sector, from the ranked rows: most strong companies
 *  first, then the biggest sectors. Pure, for the server page. */
export function sectorLeads(rows: { code: string; name: string; rank: number; sector: string | null; tier: TierKey }[]): SectorLead[] {
  const by = new Map<string, SectorLead>();
  for (const r of rows) {
    if (!r.sector) continue;
    let s = by.get(r.sector);
    if (!s) {
      s = { sector: r.sector, total: 0, counts: { excellent: 0, good: 0, average: 0, weak: 0 }, best: { code: r.code, name: r.name, rank: r.rank } };
      by.set(r.sector, s);
    }
    s.total += 1;
    s.counts[r.tier] += 1;
    if (r.rank < s.best.rank) s.best = { code: r.code, name: r.name, rank: r.rank };
  }
  return [...by.values()]
    .filter((s) => s.total >= MIN_COMPANIES)
    .sort((a, b) => b.counts.excellent + b.counts.good - (a.counts.excellent + a.counts.good) || b.total - a.total || a.sector.localeCompare(b.sector));
}

/**
 * "Best in each business" (2026-12-07, the Premium ranking page): how many
 * companies in each sector are mostly strong or better, as one bar, and its
 * No. 1. The counts are free; which company is No. 1 is Premium.
 */
export default function SectorLeaders({ leads }: { leads: SectorLead[] }) {
  if (leads.length === 0) return null;
  return (
    <section className="rks" aria-labelledby="rks-t">
      <div className="rk-sh">
        <h2 id="rks-t" className="rk-sh-t">
          <T en="Best in each business" bn="প্রতিটি ব্যবসার সেরা" />
        </h2>
        <p className="rk-sh-l">
          <T en="How many strong companies each sector has, and its No. 1." bn="প্রতিটি সেক্টরে কতটি শক্তিশালী কোম্পানি আছে, আর কোনটি সেরা।" />
        </p>
      </div>
      <ul className="rks-grid">
        {leads.slice(0, SHOWN).map((s) => {
          const strong = s.counts.excellent + s.counts.good;
          return (
            <li key={s.sector}>
              <Link href={`/sector/${sectorSlug(s.sector)}`} className="rks-card">
                <span className="rks-name">
                  <T en={s.sector} bn={sectorBn(s.sector)} />
                </span>
                <span className="rks-bar" aria-hidden="true">
                  {ORDER.map((t) => (
                    <span key={t} className={`rkh-bar--${t}`} style={{ flexGrow: s.counts[t] }} />
                  ))}
                </span>
                <span className="rks-count nums">
                  <T
                    en={`${strong} of ${s.total} mostly strong or better`}
                    bn={`${s.total}টির মধ্যে ${strong}টি শক্তিশালী`}
                  />
                </span>
                <PremiumOnly
                  fallback={
                    <span className="rks-lock">
                      <IconCrown size={12} />
                      <T en="Its No. 1: Premium" bn="সেরা কোম্পানি: প্রিমিয়ামে" />
                    </span>
                  }
                >
                  <span className="rks-best">
                    <T en="No. 1:" bn="সেরা:" /> <b>{s.best.name}</b>{" "}
                    <span className="rks-best-r nums">
                      <T en={`(#${s.best.rank} overall)`} bn={`(সব মিলিয়ে #${s.best.rank})`} />
                    </span>
                  </span>
                </PremiumOnly>
              </Link>
            </li>
          );
        })}
      </ul>
      {leads.length > SHOWN && (
        <p className="rks-all">
          <Link href="/sectors" className="rk-link">
            <T en="See every sector" bn="সব সেক্টর দেখুন" />
          </Link>
        </p>
      )}
    </section>
  );
}
