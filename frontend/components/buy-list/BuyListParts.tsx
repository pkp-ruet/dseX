import { T } from "@/components/i18n/T";
import { IconChevronDown } from "@/components/ui/icons";
import { LABEL_RULES, QUESTIONS } from "@/lib/buy-list";

export const HOW_ANCHOR = "bl-how";

/** What the list is, before its rules (user, 2026-12-14): long-term owning,
 *  never a forecast. */
const IDEA = [
  {
    term: { en: "What it is", bn: "তালিকাটি কী" },
    line: {
      en: "Companies whose business has been strong for years, at a price we think is worth paying if you plan to hold for several years.",
      bn: "যেসব কোম্পানির ব্যবসা বছরের পর বছর ধরে শক্তিশালী, আর যাদের দাম কয়েক বছর ধরে রাখার পরিকল্পনা থাকলে কেনার উপযোগী বলে আমরা মনে করি।",
    },
  },
  {
    term: { en: "What it is not", bn: "তালিকাটি কী নয়" },
    line: {
      en: "A forecast. We never say when a price will rise.",
      bn: "কোনো পূর্বাভাস নয়। কোনো শেয়ারের দাম কবে বাড়বে, তা আমরা কখনো বলি না।",
    },
  },
  {
    term: { en: "How to use it", bn: "যেভাবে ব্যবহার করবেন" },
    line: {
      en: "Read our analysis of a company before you decide, buy over time rather than all at once, and spread your money across businesses.",
      bn: "সিদ্ধান্ত নেওয়ার আগে কোম্পানিটি নিয়ে আমাদের বিশ্লেষণ পড়ুন, একবারে না কিনে ধাপে ধাপে কিনুন, আর বিনিয়োগ কয়েকটি ব্যবসায় ভাগ করে রাখুন।",
    },
  },
];

/** "How we choose", at the bottom of the page: what the list is, then each question with one plain
 *  line, the full rule folded under it (two columns from 900px), the three
 *  labels, and one line on the limits. Free for every reader. */
export function HowWeChoose() {
  return (
    <section id={HOW_ANCHOR} className="bl-how soft-card" aria-labelledby="bl-how-t">
      <h2 id="bl-how-t" className="bl-h2">
        <T en="How we choose" bn="যেভাবে বাছাই করা হয়" />
      </h2>
      <dl className="bl-idea">
        {IDEA.map((d) => (
          <div key={d.term.en}>
            <dt>
              <T en={d.term.en} bn={d.term.bn} />
            </dt>
            <dd>
              <T en={d.line.en} bn={d.line.bn} />
            </dd>
          </div>
        ))}
      </dl>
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
            en="Every company that passes is on the list. We never add or cut shares to reach a number. The list is in order: a good price first, then the steadiest company. A share's number is its place on today's list, not a forecast. Banks, finance companies and insurers move together, so a spread portfolio keeps them under half of the money."
            bn="মানদণ্ডে উত্তীর্ণ প্রতিটি কোম্পানিই তালিকায় থাকে। নির্দিষ্ট কোনো সংখ্যায় পৌঁছাতে শেয়ার যোগ বা বাদ দেওয়া হয় না। তালিকাটি ক্রম অনুযায়ী সাজানো: আগে ভালো দামের শেয়ার, তারপর সবচেয়ে স্থিতিশীল কোম্পানি। শেয়ারের নম্বরটি আজকের তালিকায় তার অবস্থান, কোনো পূর্বাভাস নয়। ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমার শেয়ার সাধারণত একসঙ্গে ওঠানামা করে, তাই বৈচিত্র্যময় পোর্টফোলিওতে এগুলো মোট বিনিয়োগের অর্ধেকের কম রাখা হয়।"
          />
        </p>
      </div>
    </section>
  );
}
