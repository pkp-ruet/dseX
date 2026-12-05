import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { dayShort } from "@/components/dividend-calendar/dates";
import { IconCheck, IconChevronDown, IconChevronRight } from "@/components/ui/icons";
import { companyShort, money } from "@/lib/formatters";
import { LABEL_RULES, QUESTIONS, type BuyList } from "@/lib/buy-list";

export const HOW_ANCHOR = "bl-how";

function HowLink() {
  return (
    <a href={`#${HOW_ANCHOR}`} className="bl-howlink">
      <T en="How we check" bn="কীভাবে যাচাই করি" />
      <IconChevronRight size={16} />
    </a>
  );
}

/** The three questions as one line of ticks under the header, no box.
 *  Free for every reader. */
export function ChecksLine() {
  return (
    <div className="bl-checks-line">
      <ol aria-label="The three questions every share on the list passed">
        {QUESTIONS.map((q) => (
          <li key={q.short.en}>
            <span className="bl-tick" aria-hidden="true">
              <IconCheck size={12} />
            </span>
            <T en={q.short.en} bn={q.short.bn} />
          </li>
        ))}
      </ol>
      <HowLink />
    </div>
  );
}

/** "How we choose", at the bottom of the page: each question with one plain
 *  line, the full rule folded under it (two columns from 900px), the three
 *  labels, and one line on the limits. Free for every reader. */
export function HowWeChoose({ rules }: { rules: BuyList["rules"] }) {
  return (
    <section id={HOW_ANCHOR} className="bl-how soft-card" aria-labelledby="bl-how-t">
      <h2 id="bl-how-t" className="bl-h2">
        <T en="How we choose" bn="আমরা কীভাবে বাছাই করি" />
      </h2>
      <ol className="bl-qs">
        {QUESTIONS.map((q, i) => (
          <li key={q.title.en}>
            <details className="bl-q">
              <summary>
                <span className="bl-q-n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <b>
                    <T en={q.title.en} bn={q.title.bn} />
                  </b>
                  <T en={q.plain.en} bn={q.plain.bn} />
                </span>
                <span className="bl-q-chev" aria-hidden="true">
                  <IconChevronDown size={16} />
                </span>
              </summary>
              <p className="bl-q-full">
                <T en={q.line.en} bn={q.line.bn} />
              </p>
            </details>
          </li>
        ))}
      </ol>
      <h3 className="bl-h3 bl-how-price">
        <T en="Buy now, in parts, or wait" bn="এখন, ধাপে ধাপে, নাকি অপেক্ষা" />
      </h3>
      <ul className="bl-pc-rules">
        {LABEL_RULES.map((l) => (
          <li key={l.key}>
            <b>
              <T en={l.word.en} bn={l.word.bn} />
            </b>
            <T en={l.rule.en} bn={l.rule.bn} />
          </li>
        ))}
      </ul>
      <div className="bl-how-more">
        <p>
          <T
            en={`Every company that passes is on the list. We never add or cut shares to reach a number. Each business shows its best ${rules.show_per_business ?? 3} first, and the rest are one tap away. Banks, finance companies and insurers move together, so a spread portfolio keeps them under half of the money.`}
            bn={`যে কোম্পানি পাস করে, সে-ই তালিকায় থাকে। কোনো সংখ্যায় পৌঁছাতে আমরা শেয়ার যোগ বা বাদ দিই না। প্রতিটি ব্যবসার সেরা ${rules.show_per_business ?? 3}টি আগে দেখানো হয়, বাকিগুলো এক চাপে দেখা যায়। ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা একসঙ্গে ওঠানামা করে, তাই ছড়ানো পোর্টফোলিওতে এগুলো মোট টাকার অর্ধেকের কম থাকে।`}
          />
        </p>
      </div>
    </section>
  );
}

/**
 * The three answers as three counts under the header (2026-12-06): good
 * price now · fair, buy slowly · wait. Each jumps to its section. Counts
 * only, so free for every reader.
 */
export function LabelCounts({ data }: { data: BuyList }) {
  const n = data.labels ?? { now: 0, parts: 0, wait: 0 };
  const cells: { key: "now" | "parts" | "wait"; label: { en: string; bn: string } }[] = [
    { key: "now", label: { en: "Good price now", bn: "এখন ভালো দাম" } },
    { key: "parts", label: { en: "Fair, buy slowly", bn: "ন্যায্য, ধীরে কিনুন" } },
    { key: "wait", label: { en: "Wait for a better price", bn: "ভালো দামের অপেক্ষা" } },
  ];
  return (
    <nav className="blx-counts" aria-label="The three answers">
      {cells.map((c) => (
        <a key={c.key} href={`#bl-${c.key}`} className={`blx-count blx-count--${c.key}`}>
          <span className={`blx-h2-mark blx-h2-mark--${c.key === "parts" ? "fair" : c.key}`} aria-hidden="true" />
          <b className="nums">{n[c.key] ?? 0}</b>
          <span>
            <T en={c.label.en} bn={c.label.bn} />
          </span>
        </a>
      ))}
    </nav>
  );
}

/**
 * "Close, not yet": strong companies that missed one question. The price that
 * brings one in is its figure, with a bell that sets a price alert there;
 * one waiting on its results shows the day.
 */
export function CloseNotYet({ data }: { data: BuyList }) {
  if (!data.almost.length) return null;
  // Its heading and line are the fold's (BuyListSections, 2026-12-06).
  return (
    <div className="bl-close soft-card">
      <ul className="bl-close-list">
        {data.almost.map((a) => {
          const d = a.fix.date ? dayShort(a.fix.date) : null;
          const price = a.fix.price ?? null;
          return (
            <li key={a.code} className="bl-cl">
              <div className="bl-cl-id">
                <Link prefetch={false} href={`/stock/${a.code}#ch-analysis`} className="bl-al-name">
                  {companyShort(a.name) || a.code}
                </Link>
                <p className="bl-cl-miss">
                  <T en={a.miss.en} bn={a.miss.bn} />
                  {price == null && (
                    <>
                      {" "}
                      <T en={a.fix.en} bn={a.fix.bn} />
                    </>
                  )}
                </p>
              </div>
              {price != null ? (
                <div className="bl-cl-trig nums">
                  <span>
                    <small>
                      <T en="Comes in under" bn="এর নিচে এলে আসবে" />
                    </small>
                    <b>{money(price)}</b>
                  </span>
                  <BuyBelowAlert code={a.code} target={price} ltp={null} compact />
                </div>
              ) : d ? (
                <div className="bl-cl-trig nums">
                  <span>
                    <small>
                      <T en="Results" bn="আর্থিক ফল" />
                    </small>
                    <b>
                      <T en={d.en} bn={d.bn} />
                    </b>
                  </span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
