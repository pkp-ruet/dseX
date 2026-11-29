import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { tx } from "@/components/stock/report/fmt";
import type { PeerChecks as Peers } from "@/lib/stock-report";

const HEADS = [
  { key: "profit", en: "Profit", bn: "মুনাফা" },
  { key: "finances", en: "Finances", bn: "আর্থিক" },
  { key: "business", en: "Business", bn: "ব্যবসা" },
  { key: "dividend", en: "Dividend", bn: "ডিভিডেন্ড" },
];

/**
 * "Is there a stronger company in this business?" (2026-11-30, the stock
 * analysis plan, step 3): this company beside its closest companies in its
 * DSE sector by market value, each with its group and our four checks. A
 * grid on wide screens, one card a company on phones. Part of the open
 * analysis. Never a word about buying.
 */
export default function PeerChecks({ p }: { p: Peers | null | undefined }) {
  if (!p || p.rows.length < 3) return null;
  return (
    <section id="an-peers" className="stock-anchor soft-card an-card" aria-labelledby="an-peers-t">
      <h2 id="an-peers-t" className="an-sec-h">
        <T en="Against its closest companies" bn="সবচেয়ে কাছের কোম্পানিগুলোর সঙ্গে তুলনা" />
      </h2>
      <p className="an-sec-sub">{tx(p.line)}</p>
      <div className="an-pr" role="table" aria-label="Our four checks beside its closest companies">
        <div className="an-pr-row an-pr-head" role="row">
          <span role="columnheader">
            <T en="Company" bn="কোম্পানি" />
          </span>
          {HEADS.map((h) => (
            <span key={h.key} role="columnheader">
              <T en={h.en} bn={h.bn} />
            </span>
          ))}
        </div>
        {p.rows.map((r) => (
          <div key={r.code} className="an-pr-row" role="row" data-self={r.self || undefined}>
            <span className="an-pr-co" role="cell">
              {r.self ? (
                <b>{r.name}</b>
              ) : (
                <Link href={`/stock/${r.code}#ch-analysis`}>{r.name}</Link>
              )}
              <span className="an-pr-g" data-tone={r.tone}>
                {r.code} · {tx(r.group)}
              </span>
            </span>
            {HEADS.map((h) => {
              const c = r.checks.find((x) => x.key === h.key);
              return (
                <span key={h.key} className="an-pr-c" role="cell" data-tone={c?.tone}>
                  <span className="an-pr-k">
                    <T en={h.en} bn={h.bn} />
                  </span>
                  {c ? tx(c.word) : "--"}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
