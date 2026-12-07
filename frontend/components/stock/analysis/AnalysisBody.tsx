import { T } from "@/components/i18n/T";
import AnalysisPart from "@/components/stock/analysis/AnalysisPart";
import PeerChecks from "@/components/stock/analysis/PeerChecks";
import ResultsRead from "@/components/stock/analysis/ResultsRead";
import WhatChanged from "@/components/stock/analysis/WhatChanged";
import { partExtra, partPicture } from "@/components/stock/analysis/pictures";
import ReportDepth from "@/components/stock/report/ReportDepth";
import ReportOffer from "@/components/stock/report/ReportOffer";
import type { CompanyDetail } from "@/lib/api";
import { ANALYSIS_ID, PART_ID, type StockAnalysis, type StockReport } from "@/lib/stock-report";

/**
 * "Why we say this", under the chart (2026-11-24, analysis only): the six
 * parts as small cards, one sentence and one picture each, two a row on wide
 * screens, then the short close for a reader on a free analysis. Our
 * conclusion (Buy / Not yet, the buy price, the split), the dates card and
 * the reader's own-shares cards are gone: the stock page tells you what we
 * think of the company and its price, not what to do. All Premium: the page
 * renders it inside `ReportGate`, open, and hides it from a reader without
 * the analysis.
 */
export default function AnalysisBody({
  detail,
  report,
  analysis,
}: {
  detail: CompanyDetail;
  report: StockReport;
  analysis: StockAnalysis;
}) {
  const { profile } = detail;
  const code = profile.trading_code;
  const name = profile.company_name ?? code;
  const depth = [
    ANALYSIS_ID,
    ...(analysis.results_read ? ["an-results"] : []),
    ...((analysis.changes?.length ?? 0) > 0 ? ["an-changes"] : []),
    ...analysis.parts.map((p) => PART_ID(p.key)),
    ...(analysis.peers ? ["an-peers"] : []),
  ];
  return (
    <>
      {/* 2026-11-30 (the stock analysis plan): fresh results first, then
          what changed, then the six parts, then its closest companies. */}
      <ResultsRead r={analysis.results_read} />
      <WhatChanged changes={analysis.changes} />
      <section className="an-why" aria-labelledby="an-why-t">
        <div className="an-why-head">
          <h2 id="an-why-t">
            <T en="Why we say this" bn="মূল্যায়নের ভিত্তি" />
          </h2>
          <p>
            <T
              en="The six things we look at, each in a line and a picture. Every figure is in the numbers at the bottom of the page."
              bn="ছয়টি দিকের মূল্যায়ন, প্রতিটি এক লাইনে ও একটি চিত্রে। সব সংখ্যা পেজের নিচে দেওয়া আছে।"
            />
          </p>
        </div>
        <div className="an-pcs">
          {analysis.parts.map((p) => (
            <AnalysisPart key={p.key} part={p} picture={partPicture(p, report)} extra={partExtra(p, report)} />
          ))}
        </div>
      </section>
      <PeerChecks p={analysis.peers} />
      <ReportOffer code={code} name={name} lines={report.offer} />
      <ReportDepth code={code} chapters={depth} />
    </>
  );
}
