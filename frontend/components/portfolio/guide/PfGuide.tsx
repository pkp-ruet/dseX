"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/Link";
import Sheet from "@/components/ui/Sheet";
import Button from "@/components/ui/Button";
import { tx } from "@/components/report/chip";
import { IconCheck, IconChevronDown, IconChevronRight, IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { takaGroup } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import type { Grade } from "@/lib/portfolio-analysis";
import type { GuideItem, GuideLesson, GuideNext, GuideQuestion, GuideQuestionKey, PortfolioGuide } from "@/lib/portfolio-guide";
import type { Tone } from "@/lib/stock-report";
import { PfQuestion } from "../report/PfArea";

/**
 * The portfolio guide (2026-11-30, plan
 * https://claude.ai/artifact/2yPQa8hweVJTBVvWeovRx6): the five questions, Be
 * careful about, Could be better, Choosing your next share. It describes and
 * asks; it never orders a trade or names a share to buy. Data:
 * `lib/portfolio-guide.ts`. Styles `pfg-*` in `app/styles/portfolio.css`.
 */

/** The five questions' names (the free card shows only these). */
export const QUESTION_NAME: Record<GuideQuestionKey, { en: string; bn: string }> = {
  companies: { en: "Do you own good businesses?", bn: "আপনার কোম্পানিগুলো কি ভালো ব্যবসা?" },
  spread: { en: "Is your money spread out?", bn: "আপনার টাকা কি ছড়িয়ে রাখা?" },
  prices: { en: "Are today's prices fair?", bn: "আজকের দাম কি ন্যায্য?" },
  warnings: { en: "Do you know the warnings?", bn: "সতর্কতাগুলো কি জানেন?" },
  cash: { en: "Does your money earn cash while you wait?", bn: "অপেক্ষার সময় কি আপনার টাকা নগদ আয় করছে?" },
};

function Mark({ tone }: { tone: Tone }) {
  return (
    <span className="pfh-mark" data-tone={tone} aria-hidden="true">
      {tone === "good" ? <IconCheck size={12} /> : tone === "neutral" ? "–" : "!"}
    </span>
  );
}

function GradeRing({ grade }: { grade: Grade }) {
  return (
    <span className={`pfh-grade pf-g-${grade}`} aria-hidden="true">
      {grade}
    </span>
  );
}

/** A lesson, in the page's language (`/learn` English, `/blog` Bengali). */
export function LessonLink({ lesson }: { lesson: GuideLesson }) {
  return (
    <p className="pfg-lesson">
      <T
        en={
          <Link href={lesson.href.en}>
            Lesson: {lesson.title.en} <IconChevronRight size={13} />
          </Link>
        }
        bn={
          <Link href={lesson.href.bn}>
            পাঠ: {lesson.title.bn} <IconChevronRight size={13} />
          </Link>
        }
      />
    </p>
  );
}

// ── 1 · Five questions ──────────────────────────────────────────────────────

/**
 * "Your portfolio in five questions" (`#ch-answer` — the watcher's pushes
 * open it): the grade as a one-line summary, then the five questions careful
 * investors ask, each with the reader's answer and the principle behind it. A
 * tap opens the report's rows behind the question in a sheet.
 */
export function PfQuestions({ guide }: { guide: PortfolioGuide }) {
  const [open, setOpen] = useState<GuideQuestion | null>(null);
  return (
    <section id="ch-answer" className="soft-card pfh pfg-q dash-section" aria-labelledby="pfg-q-t">
      <div>
        <h2 id="pfg-q-t" className="pfh-title">
          <T en="Your portfolio in five questions" bn="পাঁচ প্রশ্নে আপনার পোর্টফোলিও" />
        </h2>
        <p className="pfg-lead">
          <T
            en="The questions careful investors ask. The answers come from your own shares."
            bn="সতর্ক বিনিয়োগকারীরা যে প্রশ্নগুলো করেন। উত্তর এসেছে আপনার নিজের শেয়ার থেকে।"
          />
        </p>
      </div>
      <div className="pfh-head">
        <GradeRing grade={guide.grade} />
        <div className="min-w-0">
          <p className="pfh-word">
            <T en={`Grade ${guide.grade} · `} bn={`গ্রেড ${guide.grade} · `} />
            {tx(guide.word)}
          </p>
          <p className="pfh-line">{tx(guide.line)}</p>
        </div>
      </div>
      <ul className="pfh-checks">
        {guide.questions.map((q) => (
          <li key={q.key}>
            <button
              type="button"
              className="pfh-check"
              onClick={() => {
                setOpen(q);
                trackEvent("pf_open", { what: "question", key: q.key, tone: q.tone });
              }}
            >
              <Mark tone={q.tone} />
              <span className="pfh-check-t">
                <b>{tx(q.title)}</b>
                <span className="pfh-check-d">{tx(q.answer)}</span>
                <span className="pfg-principle">{tx(q.principle)}</span>
              </span>
              <span className="pfh-see">
                <T en="Details" bn="বিস্তারিত" />
                <IconChevronRight size={14} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Sheet open={open != null} onClose={() => setOpen(null)} size="lg" title={open ? tx(open.title) : ""}>
        {open && (
          <div className="pfh-sheet">
            <div className="pfh-sheet-head">
              <p>{tx(open.answer)}</p>
              <p className="pfg-principle">{tx(open.principle)}</p>
            </div>
            {open.rows.map((r) => (
              <PfQuestion key={r.key} row={r} />
            ))}
            <LessonLink lesson={open.lesson} />
          </div>
        )}
      </Sheet>
    </section>
  );
}

/** The same card for a reader without Premium: the grade, how many answers
 *  need a look, and the five questions' names. The answers are Premium. */
export function PfQuestionsLocked({ grade, look }: { grade: Grade; look: number }) {
  return (
    <section className="soft-card pfh" aria-labelledby="pfg-q-free">
      <h2 id="pfg-q-free" className="pfh-title">
        <T en="Your portfolio in five questions" bn="পাঁচ প্রশ্নে আপনার পোর্টফোলিও" />
      </h2>
      <div className="pfh-head">
        <GradeRing grade={grade} />
        <div className="min-w-0">
          <p className="pfh-word">
            <T en={`Grade ${grade}`} bn={`গ্রেড ${grade}`} />
          </p>
          <p className="pfh-line">
            {look === 0 ? (
              <T en="All 5 answers look fine." bn="5টি উত্তরই ঠিক আছে।" />
            ) : (
              <T en={`${look} of the 5 answers need a look.`} bn={`5টির মধ্যে ${look}টি উত্তর দেখা দরকার।`} />
            )}
          </p>
        </div>
      </div>
      <ul className="pfh-checks">
        {(Object.keys(QUESTION_NAME) as GuideQuestionKey[]).map((k) => (
          <li key={k}>
            <a href="#pf-premium" className="pfh-check pfh-check--locked">
              <span className="pfh-mark" data-tone="lock" aria-hidden="true">
                <IconLock size={11} />
              </span>
              <span className="pfh-check-t">
                <T en={QUESTION_NAME[k].en} bn={QUESTION_NAME[k].bn} />
              </span>
              <span className="pfh-prem">
                <T en="Premium" bn="প্রিমিয়াম" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 2 · Be careful about · Could be better ─────────────────────────────────

function Item({ item, onOpenShare, first }: { item: GuideItem; onOpenShare?: (code: string) => void; first: boolean }) {
  return (
    <li className="pfg-item" data-tone={item.tone}>
      <h3 className="pfg-item-t">{tx(item.title)}</h3>
      <dl className="pfg-kv">
        <div>
          <dt><T en="What we see" bn="যা দেখছি" /></dt>
          <dd>{tx(item.see)}</dd>
        </div>
        <div>
          <dt><T en="Why it matters" bn="কেন গুরুত্বপূর্ণ" /></dt>
          <dd>{tx(item.why)}</dd>
        </div>
      </dl>
      <p className="pfg-ask">
        <b><T en="Ask yourself: " bn="নিজেকে জিজ্ঞেস করুন: " /></b>
        {tx(item.ask)}
      </p>
      {item.ways.length > 0 && (
        <details
          className="pfg-ways"
          open={first}
          onToggle={(e) => {
            if ((e.currentTarget as HTMLDetailsElement).open && !first) trackEvent("pf_open", { what: "ways", key: item.key });
          }}
        >
          <summary>
            <span>
              <T en="How investors handle this" bn="বিনিয়োগকারীরা যেভাবে সামলান" />
            </span>
            <IconChevronDown size={14} />
          </summary>
          <p className="pfg-ways-note">
            <T en="None of these is right for everyone. The choice is yours." bn="এর কোনোটিই সবার জন্য ঠিক নয়। সিদ্ধান্ত আপনার।" />
          </p>
          <ol className="pfg-ways-list">
            {item.ways.map((w, i) => (
              <li key={i}>
                <b>{tx(w.title)}</b>
                <span>{tx(w.line)}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className="pfg-foot">
        {onOpenShare &&
          item.codes.slice(0, 3).map((c) => (
            <button key={c} type="button" className="pfg-code" onClick={() => onOpenShare(c)}>
              {c}
              <IconChevronRight size={12} />
            </button>
          ))}
        {item.lesson && <LessonLink lesson={item.lesson} />}
      </div>
    </li>
  );
}

/**
 * "Be careful about" (`#ch-plan`, the old "What to do" anchor) and "Could be
 * better" (`#pf-better`): at most three each. What we see, why it matters, a
 * question, then the ways investors handle it, folded (the first open).
 */
export function PfGuideItems({
  kind,
  items,
  calm,
  onOpenShare,
}: {
  kind: "careful" | "better";
  items: GuideItem[];
  /** Shown when this list is empty and the other is too. */
  calm?: React.ReactNode;
  onOpenShare?: (code: string) => void;
}) {
  const careful = kind === "careful";
  if (!items.length && !calm) return null;
  return (
    <section
      id={careful ? "ch-plan" : "pf-better"}
      className="soft-card pfg dash-section"
      aria-labelledby={careful ? "pfg-c-t" : "pfg-b-t"}
    >
      {careful && <span id="pf-path" className="dash-section" aria-hidden="true" />}
      <div>
        <h2 id={careful ? "pfg-c-t" : "pfg-b-t"} className="pfh-title">
          {careful ? <T en="Be careful about" bn="যেদিকে সতর্ক থাকবেন" /> : <T en="Could be better" bn="আরও ভালো হতে পারে" />}
        </h2>
        {items.length > 0 && (
          <p className="pfg-lead">
            {careful ? (
              <T en="The most money first. We describe; you decide." bn="সবচেয়ে বেশি টাকা যেখানে, সেটি আগে। আমরা দেখাই, সিদ্ধান্ত আপনার।" />
            ) : (
              <T en="Gentle directions, not orders." bn="হালকা দিকনির্দেশ, কোনো নির্দেশ নয়।" />
            )}
          </p>
        )}
      </div>
      {items.length ? (
        <ul className="pfg-list">
          {items.map((it, i) => (
            <Item key={it.key} item={it} onOpenShare={onOpenShare} first={careful && i === 0} />
          ))}
        </ul>
      ) : (
        <p className="pfg-calm">{calm}</p>
      )}
    </section>
  );
}

// ── 3 · Choosing your next share ───────────────────────────────────────────

/** "Choosing your next share": what it could bring, a sensible size, and
 *  where to look. We never name the share. */
export function PfNextShare({ next, children }: { next: GuideNext; children?: React.ReactNode }) {
  // `#pf-whatif` opens the "Try a change yourself" fold passed as children.
  useEffect(() => {
    const go = () => {
      if (window.location.hash !== "#pf-whatif") return;
      const el = document.getElementById("pf-whatif");
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
      }
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return (
    <section id="pf-next" className="soft-card pfg dash-section" aria-labelledby="pfg-n-t">
      <div>
        <h2 id="pfg-n-t" className="pfh-title">
          <T en="Choosing your next share" bn="পরের শেয়ার বাছাই" />
        </h2>
        <p className="pfg-lead">
          <T
            en="What would make your portfolio steadier. We don't pick the share; you do."
            bn="যা আপনার পোর্টফোলিওকে আরও স্থির করবে। শেয়ার আমরা বাছাই করি না, আপনি করেন।"
          />
        </p>
      </div>
      <ul className="pfg-bring">
        {next.bring.map((b) => (
          <li key={b.key}>
            <Mark tone="good" />
            <span>
              <b>{tx(b.title)}</b>
              <span>{tx(b.line)}</span>
            </span>
          </li>
        ))}
        {next.size && (
          <li>
            <Mark tone="good" />
            <span>
              <b>
                <T
                  en={`About ${takaGroup(next.size.low)} to ${takaGroup(next.size.high)}`}
                  bn={`প্রায় ${takaGroup(next.size.low)} থেকে ${takaGroup(next.size.high)}`}
                />
              </b>
              <span>
                <T
                  en="Enough to matter, and small enough that no single share carries your year."
                  bn="প্রভাব ফেলার মতো যথেষ্ট, আবার এত বড় নয় যে একটি শেয়ারই আপনার বছর ঠিক করে দেয়।"
                />
              </span>
            </span>
          </li>
        )}
      </ul>
      <Button href={next.look.href} variant="primary" block onClick={() => trackEvent("pf_open", { what: "next-look", key: next.look.href })}>
        {tx(next.look.label)}
      </Button>
      <p className="pfg-note">
        <T
          en="Before you save a buy, we show what it does to your portfolio."
          bn="কেনা সেভ করার আগে, তা আপনার পোর্টফোলিওতে কী বদলায়, আমরা দেখাই।"
        />
      </p>
      {children}
    </section>
  );
}

const CHECKLIST: { en: string; bn: string }[] = [
  { en: "Do you understand how it makes money?", bn: "এটি কীভাবে আয় করে, তা কি বোঝেন?" },
  { en: "Is the company strong? Its page shows our grade.", bn: "কোম্পানিটি কি শক্তিশালী? এর পেজে আমাদের গ্রেড আছে।" },
  { en: "Does its profit come in as real cash?", bn: "এর মুনাফা কি আসল নগদ টাকা হয়ে আসে?" },
  { en: "Is the price fair for what it earns?", bn: "আয়ের তুলনায় দাম কি ন্যায্য?" },
  { en: "How much of your money will it be?", bn: "এতে আপনার টাকার কত অংশ যাবে?" },
  { en: "Why are you buying it, and what would make you sell?", bn: "কেন কিনছেন, আর কী হলে বিক্রি করবেন?" },
];

/** "Before you buy any share": six questions, free for everyone. */
export function PfChecklist() {
  return (
    <section id="pf-checklist" className="soft-card pfg dash-section" aria-labelledby="pfg-cl-t">
      <div>
        <h2 id="pfg-cl-t" className="pfh-title">
          <T en="Before you buy any share" bn="যেকোনো শেয়ার কেনার আগে" />
        </h2>
        <p className="pfg-lead">
          <T en="Six questions to answer for yourself. Write the answers down." bn="নিজের জন্য ছয়টি প্রশ্নের উত্তর দিন। উত্তরগুলো লিখে রাখুন।" />
        </p>
      </div>
      <ol className="pfg-check">
        {CHECKLIST.map((c) => (
          <li key={c.en}>
            <T en={c.en} bn={c.bn} />
          </li>
        ))}
      </ol>
      <LessonLink
        lesson={{
          title: { en: "How to tell a good company in 10 minutes", bn: "10 মিনিটে ভালো কোম্পানি চিনবেন যেভাবে" },
          href: { en: "/learn/fundamental-analysis", bn: "/blog/good-stock-key-numbers" },
        }}
      />
    </section>
  );
}
