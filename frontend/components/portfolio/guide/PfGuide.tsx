"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { ToneChip, tx } from "@/components/report/chip";
import { IconAlert, IconCheck, IconChevronDown, IconChevronRight, IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { OpenScope } from "@/components/premium/LockScope";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { takaGroup } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import type { Grade } from "@/lib/portfolio-analysis";
import type { PfRow } from "@/lib/portfolio-report";
import type { GuideItem, GuideLesson, GuideNext, GuideQuestion, GuideQuestionKey, PortfolioGuide } from "@/lib/portfolio-guide";
import type { Bi, Tone } from "@/lib/stock-report";
import { PfFigures, PfPictureView } from "../report/PfArea";

/**
 * The portfolio guide, laid out open (2026-11-30, user: "the whole portfolio
 * analysis is hide under buttons … user has to click to see everything";
 * plan https://claude.ai/artifact/FxdreTXNUbQM7xYdJTcFJD). Four rules:
 *  1. Read it by scrolling: no sheet, no fold, except a list over 6 rows.
 *  2. One topic, one place: each question's section holds its answer, its
 *     checks, its numbers and its "be careful" notes together.
 *  3. Space follows trouble: a fine check is one line, a check that needs a
 *     look gets its points, its watch line and why it matters.
 *  4. The glance card jumps to a section; it never opens anything.
 *
 * It still describes and asks; it never orders a trade or names a share to
 * buy (the guide's rules, `lib/portfolio-guide.ts`). Styles `pfg-*` / `pft-*`
 * in `app/styles/portfolio.css`.
 */

/** The five questions' names (the free glance card shows only these). */
export const QUESTION_NAME: Record<GuideQuestionKey, { en: string; bn: string }> = {
  companies: { en: "Do you own good businesses?", bn: "আপনার কোম্পানিগুলো কি ভালো ব্যবসা?" },
  spread: { en: "Is your money spread out?", bn: "আপনার টাকা কি ছড়িয়ে রাখা?" },
  prices: { en: "Are today's prices fair?", bn: "আজকের দাম কি ন্যায্য?" },
  warnings: { en: "Do you know the warnings?", bn: "সতর্কতাগুলো কি জানেন?" },
  cash: { en: "Does your money earn cash while you wait?", bn: "অপেক্ষার সময় কি আপনার টাকা নগদ আয় করছে?" },
};

/** A section's answer word, from its tone. */
const TOPIC_WORD: Record<Tone, Bi> = {
  good: { en: "Looks fine", bn: "ঠিক আছে" },
  fair: { en: "Worth a look", bn: "দেখে নিন" },
  bad: { en: "Needs a look", bn: "দেখা দরকার" },
  neutral: { en: "Hard to say", bn: "বলা কঠিন" },
};

/** Rows a list shows before "Show all"; 6 stay open (one hidden row isn't worth a tap). */
const SHORT = 5;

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
            Lesson: {lesson.title.en} <IconChevronRight size={12} />
          </Link>
        }
        bn={
          <Link href={lesson.href.bn}>
            পাঠ: {lesson.title.bn} <IconChevronRight size={12} />
          </Link>
        }
      />
    </p>
  );
}

const isLook = (t: Tone) => t === "bad" || t === "fair";

// ── 1 · At a glance ────────────────────────────────────────────────────────

/**
 * "At a glance" (`#ch-answer` — the watcher's pushes open it): the grade in
 * one line, then the five questions with the reader's answer, one line each.
 * A tap scrolls to that question's section below; nothing opens.
 */
export function PfGlance({ guide }: { guide: PortfolioGuide }) {
  const careful = guide.careful.length;
  const better = guide.better.length;
  return (
    <section id="ch-answer" className="soft-card pfh dash-section" aria-labelledby="pfg-q-t">
      <h2 id="pfg-q-t" className="pfh-title">
        <T en="At a glance" bn="এক নজরে" />
      </h2>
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
            <a href={`#${q.id}`} className="pfh-check" onClick={() => trackEvent("pf_open", { what: "glance", key: q.key, tone: q.tone })}>
              <Mark tone={q.tone} />
              <span className="pfh-check-t">
                <b>{tx(q.title)}</b>
                <span className="pfh-check-d">{tx(q.answer)}</span>
              </span>
              <span className="pfh-see">
                <T en="See" bn="দেখুন" />
                <IconChevronDown size={16} />
              </span>
            </a>
          </li>
        ))}
      </ul>
      {(careful > 0 || better > 0) && (
        <p className="pfg-count">
          {careful > 0 && (
            <span data-tone="fair">
              <T
                en={`${careful} thing${careful === 1 ? "" : "s"} to be careful about`}
                bn={`${careful}টি বিষয়ে সতর্ক থাকুন`}
              />
            </span>
          )}
          {better > 0 && (
            <span data-tone="neutral">
              <T en={`${better} could be better`} bn={`${better}টি আরও ভালো হতে পারে`} />
            </span>
          )}
        </p>
      )}
    </section>
  );
}

/** The same card for a reader without Premium: the grade, how many answers
 *  need a look, and the five questions' names. The answers are Premium. */
export function PfGlanceLocked({ grade, look }: { grade: Grade; look: number }) {
  return (
    <section className="soft-card pfh" aria-labelledby="pfg-q-free">
      <h2 id="pfg-q-free" className="pfh-title">
        <T en="At a glance" bn="এক নজরে" />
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
                <IconLock size={12} />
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

// ── 2 · Why we say this: the five sections ─────────────────────────────────

/**
 * The heading over the five sections. A reader who sees our answers reads
 * "Why we say this"; a free reader sees only the numbers under it.
 */
export function PfWhyHead() {
  const open = usePremiumOpen();
  return (
    <div className="pft-why">
      {/* Old links: "Be careful about" and "Could be better" lived in cards. */}
      <span id="ch-plan" className="dash-section" aria-hidden="true" />
      <span id="pf-path" className="dash-section" aria-hidden="true" />
      <span id="pf-better" className="dash-section" aria-hidden="true" />
      <h2 className="pft-why-t">
        {open ? <T en="Why we say this" bn="কেন এমন বলছি" /> : <T en="Your money in numbers" bn="সংখ্যায় আপনার টাকা" />}
      </h2>
      <p className="pft-why-sub">
        {open ? (
          <T
            en="The five questions, one by one: the answer, what we checked, and what to be careful about."
            bn="পাঁচটি প্রশ্ন, একে একে: উত্তর, কী যাচাই করেছি, আর কোথায় সতর্ক থাকবেন।"
          />
        ) : (
          <T en="Where your money sits and the cash it earns, free." bn="আপনার টাকা কোথায় আছে আর কত নগদ আয় করছে, ফ্রি।" />
        )}
      </p>
    </div>
  );
}

/** A list of figures: up to 5 rows, then "Show all N" (6 stay open). */
function Figures({ row }: { row: PfRow }) {
  const [all, setAll] = useState(false);
  const n = row.figures.length;
  if (!n) return null;
  const folds = n > SHORT + 1;
  const shown = folds && !all ? row.figures.slice(0, SHORT) : row.figures;
  return (
    <div className="pft-figs">
      <PfFigures figures={shown} />
      {folds && (
        <button type="button" className="pft-all" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? <T en="Show fewer" bn="কম দেখান" /> : <T en={`Show all ${n}`} bn={`সব ${n}টি দেখুন`} />}
          <span className="pft-all-chev" data-open={all ? "" : undefined}>
            <IconChevronDown size={16} />
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * One check inside a section. Space follows trouble: a fine check is its
 * question and its answer in one paragraph (+ its figures); a check that needs
 * a look adds its word, what it found share by share, a watch line and why it
 * matters. Keeps the old `#pf-q-<key>` anchor.
 */
function Check({ row, figures }: { row: PfRow; figures: boolean }) {
  const look = isLook(row.tone);
  return (
    <li id={`pf-q-${row.key}`} className="pft-check dash-section" data-tone={row.tone}>
      <Mark tone={row.tone} />
      <div className="pft-check-body">
        {look ? (
          <>
            <div className="pft-check-head">
              <h4 className="pft-check-t">{tx(row.title)}</h4>
              {row.word && <ToneChip word={row.word} tone={row.tone} />}
            </div>
            {row.headline && <p className="pft-check-a">{tx(row.headline)}</p>}
          </>
        ) : (
          <p className="pft-check-a">
            <b className="pft-check-t pft-check-t--in">{tx(row.title)}</b> {tx(row.headline)}
          </p>
        )}
        {look && row.points.length > 0 && (
          <ul className="pfq-points">
            {row.points.slice(0, 4).map((p, i) => (
              <li key={i}>{tx(p)}</li>
            ))}
          </ul>
        )}
        {look && row.watch && (
          <p className="pfq-watch">
            <span className="pfq-watch-icon" aria-hidden="true">
              <IconAlert size={16} />
            </span>
            <span>{tx(row.watch)}</span>
          </p>
        )}
        {look && row.meaning[0] && <p className="pft-check-why">{tx(row.meaning[0])}</p>}
        {figures && <Figures row={row} />}
      </div>
    </li>
  );
}

/** A note that belongs to the section: what we see, why it matters, a
 *  question for the reader and the ways investors handle it, all open. */
function Note({ item, onOpenShare }: { item: GuideItem; onOpenShare?: (code: string) => void }) {
  const careful = isLook(item.tone);
  return (
    <li className="pfg-item" data-tone={item.tone}>
      <span className="pfg-item-k">
        {careful ? <T en="Be careful" bn="সতর্ক থাকুন" /> : <T en="Could be better" bn="আরও ভালো হতে পারে" />}
      </span>
      <h4 className="pfg-item-t">{tx(item.title)}</h4>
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
        <div className="pfg-ways">
          <p className="pfg-ways-t">
            <T en="How investors handle this" bn="বিনিয়োগকারীরা যেভাবে সামলান" />
          </p>
          <ol className="pfg-ways-list">
            {item.ways.map((w, i) => (
              <li key={i}>
                <b>{tx(w.title)}</b>
                <span>{tx(w.line)}</span>
              </li>
            ))}
          </ol>
          <p className="pfg-ways-note">
            <T en="None of these is right for everyone. The choice is yours." bn="এর কোনোটিই সবার জন্য ঠিক নয়। সিদ্ধান্ত আপনার।" />
          </p>
        </div>
      )}
      {((onOpenShare && item.codes.length > 0) || item.lesson) && (
        <div className="pfg-foot">
          {onOpenShare &&
            item.codes.slice(0, 3).map((c) => (
              <button key={c} type="button" className="pfg-code" onClick={() => onOpenShare(c)}>
                <T en={`${c} details`} bn={`${c}-এর বিস্তারিত`} />
                <IconChevronRight size={12} />
              </button>
            ))}
          {item.lesson && <LessonLink lesson={item.lesson} />}
        </div>
      )}
    </li>
  );
}

/**
 * One question's section (`#pf-t-<key>`): the question on the canvas, then
 * one card with our answer, every check and the notes that belong here, then
 * the free numbers cards passed as `children` (where your money sits, the
 * dividends).
 *
 * `gated` (the portfolio page): the card sits in `Locked`, so only a reader
 * who may see our answers sees it; a section with no numbers is all Premium.
 * `numbersBelow`: the numbers cards already show each share's figure and the
 * picture, so the checks leave theirs out (the spread section).
 */
export function PfTopic({
  q,
  gated = false,
  numbersBelow = false,
  onOpenShare,
  children,
}: {
  q: GuideQuestion;
  gated?: boolean;
  numbersBelow?: boolean;
  onOpenShare?: (code: string) => void;
  children?: ReactNode;
}) {
  const pic = numbersBelow ? null : (q.rows.find((r) => r.picture)?.picture ?? null);
  const lessons = new Set([...q.careful, ...q.better].map((n) => n.lesson?.href.en));
  const card = (
    <div className="soft-card pft-card">
      <div className="pft-ans">
        <ToneChip word={TOPIC_WORD[q.tone]} tone={q.tone} />
        <p className="pft-ans-t">{tx(q.answer)}</p>
      </div>
      {pic && (
        <div className="pfq-pic">
          <PfPictureView pic={pic} />
        </div>
      )}
      {q.rows.length > 0 && (
        <div className="pft-block">
          <p className="pft-k">
            <T en="What we checked" bn="যা যাচাই করেছি" />
          </p>
          <ul className="pft-checks">
            {q.rows.map((r) => (
              <Check key={r.key} row={r} figures={!numbersBelow} />
            ))}
          </ul>
        </div>
      )}
      {(q.careful.length > 0 || q.better.length > 0) && (
        <ul className="pfg-list">
          {[...q.careful, ...q.better].map((it) => (
            <Note key={it.key} item={it} onOpenShare={onOpenShare} />
          ))}
        </ul>
      )}
      <div className="pft-foot">
        <p className="pfg-principle">{tx(q.principle)}</p>
        {!lessons.has(q.lesson.href.en) && <LessonLink lesson={q.lesson} />}
      </div>
    </div>
  );
  const body = (
    <section id={q.id} className="pft dash-section" aria-labelledby={`${q.id}-t`}>
      <h3 id={`${q.id}-t`} className="pft-title">
        {tx(q.title)}
      </h3>
      {gated && children ? (
        <Locked>
          <OpenScope>{card}</OpenScope>
        </Locked>
      ) : (
        card
      )}
      {children}
    </section>
  );
  if (gated && !children) {
    return (
      <Locked>
        <OpenScope>{body}</OpenScope>
      </Locked>
    );
  }
  return body;
}

// ── 3 · Choosing your next share ───────────────────────────────────────────

/**
 * "Your next share": what it could bring, a sensible size, where to look and,
 * open under them, "Try a change yourself" (passed as `tool`). We never name
 * the share.
 */
export function PfNextShare({ next, tool }: { next: GuideNext; tool?: ReactNode }) {
  // `#pf-whatif` scrolls to the tool (it was a fold until 2026-11-30).
  useEffect(() => {
    const go = () => {
      if (window.location.hash !== "#pf-whatif") return;
      requestAnimationFrame(() => document.getElementById("pf-whatif")?.scrollIntoView({ block: "start" }));
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return (
    <div className="soft-card pfg pft-card">
      <p className="pfg-lead">
        <T
          en="What would make your portfolio steadier. We don't pick the share; you do."
          bn="যা আপনার পোর্টফোলিওকে আরও স্থির করবে। শেয়ার আমরা বাছাই করি না, আপনি করেন।"
        />
      </p>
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
      {tool && (
        <div id="pf-whatif" className="pft-tool dash-section">
          <p className="pft-k">
            <T en="Try a change yourself" bn="নিজে একটি বদল করে দেখুন" />
          </p>
          {tool}
        </div>
      )}
    </div>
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
    <div id="pf-checklist" className="soft-card pfg dash-section" aria-labelledby="pfg-cl-t">
      <div>
        <h3 id="pfg-cl-t" className="pfh-title">
          <T en="Before you buy any share" bn="যেকোনো শেয়ার কেনার আগে" />
        </h3>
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
    </div>
  );
}

/**
 * "Your next share" as a section: the heading, our part (Premium on the
 * portfolio page, `gated`), then the checklist, free for everyone.
 */
export function PfNextSection({ next, tool, gated = false }: { next: GuideNext; tool?: ReactNode; gated?: boolean }) {
  const card = <PfNextShare next={next} tool={tool} />;
  return (
    <section id="pf-next" className="pft dash-section" aria-labelledby="pf-next-t">
      <h2 id="pf-next-t" className="pft-why-t">
        <T en="Your next share" bn="আপনার পরের শেয়ার" />
      </h2>
      {gated ? (
        <Locked>
          <OpenScope>{card}</OpenScope>
        </Locked>
      ) : (
        card
      )}
      <PfChecklist />
    </section>
  );
}
