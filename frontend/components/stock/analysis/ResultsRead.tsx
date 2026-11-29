import { T } from "@/components/i18n/T";
import { DateT, ToneChip, tx } from "@/components/stock/report/fmt";
import type { ResultsRead as Read } from "@/lib/stock-report";

/**
 * Our read of the latest results (2026-11-30, the stock analysis plan, step
 * 3): for three weeks after a company posts results, the analysis opens with
 * them. DSE's own figures, where they landed against our lines (above +10%
 * against a year earlier reads better, under −25% weaker: the results page's
 * lines), what it means, and what it moved in our analysis. Part of the open
 * analysis.
 */
export default function ResultsRead({ r }: { r: Read | null | undefined }) {
  if (!r) return null;
  return (
    <section id="an-results" className="stock-anchor soft-card an-card an-rr" aria-labelledby="an-rr-t">
      <p className="an-eyebrow">
        <span>
          <T en="Posted " bn="প্রকাশ " />
          <DateT iso={r.posted} />
        </span>
      </p>
      <div className="an-rr-h">
        <h2 id="an-rr-t" className="an-sec-h">
          {tx(r.title)}
        </h2>
        <ToneChip word={r.word} tone={r.tone} />
      </div>
      <p className="an-rr-head">{tx(r.headline)}</p>
      {r.landed && <p className="an-rr-line">{tx(r.landed)}</p>}
      {r.meaning && <p className="an-rr-line">{tx(r.meaning)}</p>}
      {r.moved.length > 0 && (
        <div className="an-rr-moved">
          <h3 className="an-k">
            <T en="What it moved in our analysis" bn="এতে আমাদের বিশ্লেষণে যা বদলেছে" />
          </h3>
          <ul className="an-pts">
            {r.moved.map((m, i) => (
              <li key={i}>
                <span className="an-mk" data-tone="info" aria-hidden="true">•</span>
                <span>{tx(m)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
