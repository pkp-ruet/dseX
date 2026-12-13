import { T } from "@/components/i18n/T";
import { IconChevronRight, IconClipboardCheck } from "@/components/ui/icons";
import { tx } from "@/components/stock/report/fmt";
import type { PlainView } from "@/lib/stock-report";

/**
 * Two ways into the Analysis tab (2026-12-14, user: "i dont want anyone to
 * miss the analysis section because its hidden under a tab. a noob user may
 * not find it"). Plain `<a href="#analysis">`: `StockTabs` catches a same-page
 * link into a hidden tab, opens it and scrolls to the tab bar, so a free
 * reader lands on the locked question list first, never straight on the
 * Premium card. `data-from` names the pointer in the `stock_tab` event.
 */

/** Under the cover card (not inside it: a screenshot of the card carries no
 *  buttons). Shown to every reader of a graded share. One short line on a
 *  light blue tint (user, same day: "make it more visible", then "make it
 *  short and simple so regular user dont find it disturbing everytime"). */
export function ReadAnalysisLink({ plain }: { plain: PlainView | null | undefined }) {
  const n = plain?.questions.length ?? 0;
  if (!n) return null;
  return (
    <a href="#analysis" data-from="cover" className="cv-read">
      <IconClipboardCheck size={20} />
      <span className="cv-read-t">
        <T en={`Our analysis: ${n} questions answered`} bn={`আমাদের এনালাইসিস: ${n}টি প্রশ্নের উত্তর`} />
      </span>
      <IconChevronRight size={16} />
    </a>
  );
}

/** The end of the Numbers tab: what a reader asks after the charts. */
export function AnalysisNext({ plain }: { plain: PlainView | null | undefined }) {
  const qs = plain?.questions ?? [];
  if (!qs.length) return null;
  return (
    <section className="st-card san" aria-labelledby="san-t">
      <h2 id="san-t" className="st-h">
        <T en="What do these numbers mean?" bn="এই সংখ্যাগুলোর মানে কী?" />
      </h2>
      <p className="pv-say">
        <T
          en={`Our analysis answers ${qs.length} questions about this company in plain words, such as:`}
          bn={`আমাদের এনালাইসিসে এই কোম্পানি নিয়ে ${qs.length}টি প্রশ্নের সহজ উত্তর আছে, যেমন:`}
        />
      </p>
      <ul className="san-qs">
        {qs.slice(0, 3).map((q) => (
          <li key={q.key}>{tx(q.q)}</li>
        ))}
      </ul>
      <a href="#analysis" data-from="numbers" className="btn-primary btn-block">
        <T en="Open the analysis" bn="এনালাইসিস দেখুন" />
      </a>
    </section>
  );
}
