import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { dayShort } from "@/components/dividend-calendar/dates";
import { IconChevronDown, IconChevronRight } from "@/components/ui/icons";
import { companyShort, money } from "@/lib/formatters";
import { LABEL_RULES, QUESTIONS, type BuyList } from "@/lib/buy-list";

export const HOW_ANCHOR = "bl-how";

export function HowLink() {
  return (
    <a href={`#${HOW_ANCHOR}`} className="bl-howlink">
      <T en="How we check" bn="যেভাবে যাচাই করা হয়" />
      <IconChevronRight size={16} />
    </a>
  );
}

/** "How we choose", at the bottom of the page: each question with one plain
 *  line, the full rule folded under it (two columns from 900px), the three
 *  labels, and one line on the limits. Free for every reader. */
export function HowWeChoose({ rules }: { rules: BuyList["rules"] }) {
  return (
    <section id={HOW_ANCHOR} className="bl-how soft-card" aria-labelledby="bl-how-t">
      <h2 id="bl-how-t" className="bl-h2">
        <T en="How we choose" bn="যেভাবে বাছাই করা হয়" />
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
            bn={`মানদণ্ডে উত্তীর্ণ প্রতিটি কোম্পানিই তালিকায় থাকে। নির্দিষ্ট কোনো সংখ্যায় পৌঁছাতে শেয়ার যোগ বা বাদ দেওয়া হয় না। প্রতিটি ব্যবসার সেরা ${rules.show_per_business ?? 3}টি আগে দেখানো হয়, বাকিগুলো এক ট্যাপে দেখা যায়। ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমার শেয়ার সাধারণত একসঙ্গে ওঠানামা করে, তাই বৈচিত্র্যময় পোর্টফোলিওতে এগুলো মোট বিনিয়োগের অর্ধেকের কম রাখা হয়।`}
          />
        </p>
      </div>
    </section>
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
                      <T en="Comes in under" bn="এর নিচে নামলে তালিকায় আসবে" />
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
