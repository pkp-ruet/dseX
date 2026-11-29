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
            en={`At most ${rules.sector_cap} from one sector and ${rules.financial_cap} banks, finance companies and insurers together. We never fill the list to reach a number.`}
            bn={`এক সেক্টর থেকে সর্বোচ্চ ${rules.sector_cap}টি, আর ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা মিলিয়ে সর্বোচ্চ ${rules.financial_cap}টি। সংখ্যা পূরণ করতে আমরা কখনো তালিকা ভরাই না।`}
          />
        </p>
      </div>
    </section>
  );
}

/** "Also passed today": shares that passed all three but were left out to keep
 *  the list spread. One line and their names, nothing more (2026-11-30). */
export function AlsoPassed({ data }: { data: BuyList }) {
  if (!data.also.length) return null;
  return (
    <section className="bl-also soft-card" aria-labelledby="bl-also-t">
      <h2 id="bl-also-t" className="bl-h3">
        <T en="Also passed today" bn="আজ আরও যারা পাস করেছে" />
      </h2>
      <p className="bl-note">
        <T
          en="Left out only to keep the list spread across businesses."
          bn="শুধু তালিকা নানা ব্যবসায় ছড়িয়ে রাখতে বাদ রাখা হয়েছে।"
        />
      </p>
      <p className="bl-also-links">
        {data.also.map((a) => (
          <Link key={a.code} prefetch={false} href={`/stock/${a.code}#ch-analysis`} className="bl-al-link">
            {companyShort(a.name) || a.code} ›
          </Link>
        ))}
      </p>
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
  return (
    <section className="bl-close soft-card" aria-labelledby="bl-close-t">
      <div className="bl-close-head">
        <h2 id="bl-close-t" className="bl-h3">
          <T en="Close, not yet" bn="কাছাকাছি, এখনো নয়" />
        </h2>
        <p className="bl-note">
          <T
            en="Strong companies one step away, and what would bring them in."
            bn="এক ধাপ দূরের শক্তিশালী কোম্পানি, আর কী হলে তালিকায় আসবে।"
          />
        </p>
      </div>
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
    </section>
  );
}
