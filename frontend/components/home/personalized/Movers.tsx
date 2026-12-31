import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { HomeMover, HomeToday } from "@/lib/api";
import { changePct } from "@/lib/formatters";

function Side({ title, rows, lang }: { title: string; rows: HomeMover[]; lang: Lang }) {
  if (rows.length === 0) return null;
  return (
    <div className="hm-mv-side">
      <h3 className="hm-mv-h">{title}</h3>
      <ul className="hm-mv-list">
        {rows.map((m) => {
          const warn = lang === "bn" ? m.warn_bn : m.warn_en;
          return (
            <li key={m.code}>
              <Link href={`/stock/${encodeURIComponent(m.code)}`} className="hm-mv-row" title={m.name} data-card="mover">
                <span className="hm-mv-top">
                  <span className="hm-mv-code">{m.code}</span>
                  <span className={`nums ${m.change_pct > 0 ? "text-positive" : "text-negative"}`}>{changePct(m.change_pct)}</span>
                </span>
                {warn && <span className="hm-mv-warn">{warn}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The shares that rose and fell most at the latest close, under the market
 * line (2027-01-01, the homepage mockup). The warning is the free company
 * list's own public-fact one, so nothing Premium shows here. Data:
 * `/api/home/today` `movers`. No hooks: the guest home renders it on the server.
 */
export default function Movers({ data, lang }: { data: NonNullable<HomeToday["movers"]>; lang: Lang }) {
  const bn = lang === "bn";
  return (
    <div className={`hm-mv ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined}>
      <Side title={bn ? "সবচেয়ে বেশি বেড়েছে" : "Rose most"} rows={data.up} lang={lang} />
      <Side title={bn ? "সবচেয়ে বেশি কমেছে" : "Fell most"} rows={data.down} lang={lang} />
    </div>
  );
}
