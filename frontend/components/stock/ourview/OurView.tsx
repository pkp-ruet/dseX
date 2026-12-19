import { T } from "@/components/i18n/T";
import AnalysisBadge from "@/components/stock/analysis/AnalysisBadge";
import PriceViewAlert from "@/components/stock/analysis/PriceViewAlert";
import ResultsRead from "@/components/stock/analysis/ResultsRead";
import { SinceLooked } from "@/components/stock/analysis/WhatChanged";
import ReportDepth from "@/components/stock/report/ReportDepth";
import ReportOffer from "@/components/stock/report/ReportOffer";
import { DateT, tx } from "@/components/stock/report/fmt";
import PlainPictureView, { PlainBadge } from "@/components/stock/ourview/PlainPictures";
import {
  ANALYSIS_ALIASES,
  ANALYSIS_ID,
  PART_ALIASES,
  PART_ID,
  type PartKey,
  type PlainHistory,
  type PlainQuestion,
  type PlainView,
  type StockAnalysis,
  type StockReport,
} from "@/lib/stock-report";

/** A question's anchor, and the old part anchors that land on it (pushes,
 *  old bookmarks, the cover's rows). */
export const QUESTION_ID = (k: PlainQuestion["key"]) => `pq-${k}`;
const OLD_PART: Partial<Record<PlainQuestion["key"], PartKey>> = {
  profit: "profit",
  loans: "finances",
  rivals: "business",
  dividend: "dividend",
  price: "price",
  danger: "safety",
};

function aliases(k: PlainQuestion["key"]): string[] {
  const part = OLD_PART[k];
  return part ? [PART_ID(part), ...PART_ALIASES[part]] : [];
}

function Question({ q, n, code, name, ltp }: { q: PlainQuestion; n: number; code: string; name: string; ltp: number | null }) {
  return (
    <article id={QUESTION_ID(q.key)} className="st-card pv-q stock-anchor" aria-labelledby={`${QUESTION_ID(q.key)}-t`}>
      {aliases(q.key).map((a) => (
        <span key={a} id={a} className="stock-anchor block" aria-hidden="true" />
      ))}
      <h3 id={`${QUESTION_ID(q.key)}-t`} className="pv-q-h">
        <span className="pv-q-n">{n}.</span> {tx(q.q)}
      </h3>
      <PlainBadge tone={q.tone} big>
        {tx(q.answer)}
      </PlainBadge>
      {q.say && <p className="pv-say">{tx(q.say)}</p>}
      <PlainPictureView p={q.picture} tone={q.tone} />
      {q.note && <p className="pv-est">{tx(q.note)}</p>}
      {q.key === "price" && q.picture?.kind === "scale" && (
        <div className="pv-act">
          <PriceViewAlert code={code} name={name} ltp={ltp} />
        </div>
      )}
      {q.you && (
        <div className="pv-you">
          <b>
            <T en="For you" bn="আপনার জন্য" />
          </b>
          {tx(q.you)}
        </div>
      )}
      {q.before && <p className="pv-before">{tx(q.before)}</p>}
    </article>
  );
}

/** How our view has changed (2026-12-14, user: "build all but 4" on
 *  https://claude.ai/artifact/23ZpNruT42iKWVSAPwRuW2): our company and price
 *  words for the last six months, one line saying since when. Only our words,
 *  never a price or a return. */
function ViewHistory({ h }: { h: PlainHistory }) {
  const hasPrice = h.months.some((m) => m.price);
  return (
    <section className="st-card" aria-labelledby="pv-hist-t">
      <h2 id="pv-hist-t" className="st-h">
        <T en="How our view has changed" bn="আমাদের মূল্যায়ন কীভাবে বদলেছে" />
      </h2>
      {h.line && <p className="pv-say">{tx(h.line)}</p>}
      <div className="pv-hist">
        {h.months.map((m) => (
          <span key={m.month} className="pv-hist-m">
            {tx(m.label)}
          </span>
        ))}
        <b className="pv-hist-k">
          <T en="Company" bn="কোম্পানি" />
        </b>
        {h.months.map((m) => (
          <span key={m.month} className="pv-hist-c" data-tone={m.company?.tone ?? "none"}>
            {m.company ? tx(m.company.word) : "–"}
          </span>
        ))}
        {hasPrice && (
          <>
            <b className="pv-hist-k">
              <T en="Price" bn="দাম" />
            </b>
            {h.months.map((m) => (
              <span key={m.month} className="pv-hist-c" data-tone={m.price?.tone ?? "none"}>
                {m.price ? tx(m.price.word) : "–"}
              </span>
            ))}
          </>
        )}
      </div>
      <p className="pv-note">
        <T en="Each month shows our word on its last day." bn="প্রতি মাসের শেষ দিনের মূল্যায়ন দেখানো হয়েছে।" />
      </p>
    </section>
  );
}

/**
 * The "Our view" tab (2026-12-07, user: "the whole page language and design
 * should be very easy to understand"; mockup
 * https://claude.ai/artifact/3DsWF7nvRPXSge7H34vRDL): one line of our view,
 * good things and worries, nine questions each answered Yes / Okay / No in
 * the same shape (question, big answer, a short sentence, one picture, a
 * "For you" line, last year), who the share suits and when our view would
 * change. Premium, like the whole analysis: the page renders it inside
 * `ReportGate`. Never Buy or Sell (the stock page is analysis only).
 */
export default function OurView({
  plain,
  analysis,
  report,
  code,
  name,
  ltp,
}: {
  plain: PlainView;
  analysis: StockAnalysis;
  report: StockReport;
  code: string;
  name: string;
  ltp: number | null;
}) {
  const updated = report.updated;
  const qs = plain.questions;
  return (
    <div className="st-stack">
      <section id={ANALYSIS_ID} className="st-card pv-top stock-anchor" aria-labelledby="pv-top-t">
        {ANALYSIS_ALIASES.map((a) => (
          <span key={a} id={a} className="stock-anchor block" aria-hidden="true" />
        ))}
        <p className="pv-eyebrow">
          <AnalysisBadge />
          {/* The analysis is rebuilt every close, so its date is the price day;
              the results it reads have their own date (2026-12-19 review: "29 Oct"
              alone read as an analysis weeks behind the price). */}
          {(report.as_of || updated) && (
            <span>
              <T en="Our analysis · " bn="আমাদের বিশ্লেষণ · " />
              {report.as_of ? <DateT iso={report.as_of} /> : <DateT iso={updated!.date} />}
              {report.as_of && updated && updated.date !== report.as_of && (
                <>
                  <T en=" · last changed " bn=" · সর্বশেষ বদল " />
                  <DateT iso={updated.date} />
                  {", "}
                  {tx(updated.reason)}
                </>
              )}
            </span>
          )}
        </p>
        <h2 id="pv-top-t" className="pv-line">
          {plain.line ? tx(plain.line) : <T en="Our analysis" bn="আমাদের বিশ্লেষণ" />}
        </h2>
        {plain.good_for && <p className="pv-for">{tx(plain.good_for)}</p>}
        <SinceLooked code={code} changes={analysis.changes} />
        <div className="pv-gw">
          {plain.good.length > 0 && (
            <div>
              <h3 className="pv-k">
                <T en="Good things" bn="ভালো দিক" />
              </h3>
              <ul className="pv-pts">
                {plain.good.map((g, i) => (
                  <li key={i} data-tone="good">
                    <i aria-hidden="true">✓</i>
                    <span>{tx(g)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {plain.worries.length > 0 && (
            <div>
              <h3 className="pv-k">
                <T en="Worries" bn="উদ্বেগের দিক" />
              </h3>
              <ul className="pv-pts">
                {plain.worries.map((g, i) => (
                  <li key={i} data-tone="okay">
                    <i aria-hidden="true">!</i>
                    <span>{tx(g)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {plain.history && <ViewHistory h={plain.history} />}

      <ResultsRead r={analysis.results_read} />

      <section className="st-card" aria-labelledby="pv-list-t">
        <h2 id="pv-list-t" className="st-h">
          <T en={`${qs.length} questions, ${qs.length} answers`} bn={`${qs.length}টি প্রশ্ন, ${qs.length}টি উত্তর`} />
        </h2>
        <ol className="pv-list-q">
          {qs.map((q, i) => (
            <li key={q.key}>
              <a href={`#${QUESTION_ID(q.key)}`}>
                <span className="pv-n">{i + 1}</span>
                <span className="pv-lq">{tx(q.q)}</span>
                <PlainBadge tone={q.tone}>{tx(q.answer)}</PlainBadge>
              </a>
            </li>
          ))}
        </ol>
        <p className="pv-count">
          <T
            en={`${plain.count.good} of ${plain.count.total} look good · tap a question for the answer`}
            bn={`${plain.count.total}টির মধ্যে ${plain.count.good}টি ভালো · উত্তর দেখতে প্রশ্নে চাপুন`}
          />
        </p>
      </section>

      {qs.map((q, i) => (
        <Question key={q.key} q={q} n={i + 1} code={code} name={name} ltp={ltp} />
      ))}

      {(plain.suits.yes || plain.suits.no) && (
        <section className="st-card" aria-labelledby="pv-suits-t">
          <h2 id="pv-suits-t" className="st-h">
            <T en="Is this share for you?" bn="শেয়ারটি কি আপনার জন্য?" />
          </h2>
          <ul className="pv-pts">
            {plain.suits.yes && (
              <li data-tone="good">
                <i aria-hidden="true">✓</i>
                <span>
                  <b>
                    <T en="Yes, " bn="হ্যাঁ, " />
                  </b>
                  {tx(plain.suits.yes)}
                </span>
              </li>
            )}
            {plain.suits.no && (
              <li data-tone="bad">
                <i aria-hidden="true">✕</i>
                <span>
                  <b>
                    <T en="No, " bn="না, " />
                  </b>
                  {tx(plain.suits.no)}
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      {plain.change.length > 0 && (
        <section className="st-card" aria-labelledby="pv-change-t">
          <h2 id="pv-change-t" className="st-h">
            <T en="When would our analysis change?" bn="কোন পরিস্থিতিতে আমাদের মূল্যায়ন বদলাবে?" />
          </h2>
          <ul className="pv-change">
            {plain.change.map((c, i) => (
              <li key={i}>{tx(c)}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="pv-not-advice">
        <T
          en="This is our reading of the company's public figures, not advice to buy or sell."
          bn="এটি কোম্পানির প্রকাশিত তথ্য থেকে আমাদের মূল্যায়ন, কেনা বা বেচার পরামর্শ নয়।"
        />
      </p>
      <ReportOffer code={code} name={name} lines={report.offer} />
      <ReportDepth code={code} chapters={[ANALYSIS_ID, ...qs.map((q) => QUESTION_ID(q.key))]} />
    </div>
  );
}

/**
 * What a reader without the analysis sees of "Our view" (2026-12-07): the
 * questions with a gold lock where the answer goes, and how many look
 * good — never which. Shown above the one Premium card.
 */
export function OurViewLocked({ plain }: { plain: PlainView }) {
  return (
    <section className="st-card pv-locked" aria-labelledby="pv-lk-t">
      <h2 id="pv-lk-t" className="st-h">
        <T
          en={`${plain.questions.length} questions we answer about this company`}
          bn={`এই কোম্পানি নিয়ে ${plain.questions.length}টি প্রশ্নের উত্তর`}
        />
      </h2>
      <ol className="pv-list-q">
        {plain.questions.map((q, i) => (
          <li key={q.key}>
            <a href="#ch-premium">
              <span className="pv-n">{i + 1}</span>
              <span className="pv-lq">{tx(q.q)}</span>
              <span className="pv-lock">
                <T en="Premium" bn="প্রিমিয়াম" />
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className="pv-count">
        <T
          en={`${plain.count.good} of ${plain.count.total} answers look good. Premium shows which, and why.`}
          bn={`${plain.count.total}টির মধ্যে ${plain.count.good}টি উত্তর ভালো। কোনগুলো আর কেন, তা প্রিমিয়ামে দেখুন।`}
        />
      </p>
    </section>
  );
}
