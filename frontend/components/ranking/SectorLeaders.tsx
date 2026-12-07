import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import PremiumOnly from "@/components/premium/PremiumOnly";
import { sectorBn } from "@/lib/bn";
import { sectorSlug } from "@/lib/sector";

export interface SectorLead {
  sector: string;
  total: number;
  /** The sector's best-ranked company. */
  best: { code: string; name: string; rank: number };
}

/** Sectors shown; the rest are on the sectors page. */
const SHOWN = 8;
/** A sector needs this many ranked companies to be listed. */
const MIN_COMPANIES = 3;

/** Each DSE sector's best-ranked company, the sectors whose No. 1 ranks
 *  highest first. Pure, for the server page. */
export function sectorLeads(rows: { code: string; name: string; rank: number; sector: string | null }[]): SectorLead[] {
  const by = new Map<string, SectorLead>();
  for (const r of rows) {
    if (!r.sector) continue;
    const s = by.get(r.sector);
    if (!s) by.set(r.sector, { sector: r.sector, total: 1, best: { code: r.code, name: r.name, rank: r.rank } });
    else {
      s.total += 1;
      if (r.rank < s.best.rank) s.best = { code: r.code, name: r.name, rank: r.rank };
    }
  }
  return [...by.values()].filter((s) => s.total >= MIN_COMPANIES).sort((a, b) => a.best.rank - b.best.rank);
}

/**
 * "No. 1 in each business" (side card, 2026-12-08): each sector's
 * best-ranked company and its place overall. Which company is Premium; a
 * free reader sees the sectors with a lock.
 */
export default function SectorLeaders({ leads }: { leads: SectorLead[] }) {
  if (leads.length === 0) return null;
  return (
    <section className="rk-side" aria-labelledby="rks-t">
      <h2 id="rks-t" className="rk-side-t">
        <T en="No. 1 in each business" bn="প্রতিটি ব্যবসার সেরা" />
      </h2>
      <ul className="rks-list">
        {leads.slice(0, SHOWN).map((s) => (
          <li key={s.sector}>
            <PremiumOnly
              fallback={
                <Link href={`/sector/${sectorSlug(s.sector)}`} className="rks-row">
                  <span className="rks-co">
                    <b>
                      <T en={s.sector} bn={sectorBn(s.sector)} />
                    </b>
                  </span>
                  <span className="rks-lock">
                    <IconCrown size={12} />
                    <T en="Premium" bn="প্রিমিয়াম" />
                  </span>
                </Link>
              }
            >
              <a href={`#rk-${encodeURIComponent(s.best.code)}`} className="rks-row">
                <span className="rks-co">
                  <b>{s.best.name}</b>
                  <span>
                    <T en={s.sector} bn={sectorBn(s.sector)} />
                  </span>
                </span>
                <span className="rks-rank nums">
                  <T en={`#${s.best.rank} overall`} bn={`সব মিলিয়ে #${s.best.rank}`} />
                </span>
              </a>
            </PremiumOnly>
          </li>
        ))}
      </ul>
      <Link href="/sectors" className="rk-side-link">
        <T en="See every business" bn="সব সেক্টর দেখুন" />
      </Link>
    </section>
  );
}
