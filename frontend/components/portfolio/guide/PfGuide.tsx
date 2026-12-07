"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { ToneChip, tx } from "@/components/report/chip";
import { IconAlert, IconCheck, IconChevronDown, IconChevronRight, IconArrowUp, IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { OpenScope } from "@/components/premium/LockScope";
import { takaGroup } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import { dayHead, dhakaDay } from "@/lib/feed";
import type { NotificationItem } from "@/lib/api";
import type { PfRow } from "@/lib/portfolio-report";
import type { GuideItem, GuideLesson, GuideNext, GuideQuestion, GuideQuestionKey, PortfolioGuide } from "@/lib/portfolio-guide";
import type { Bi, Tone } from "@/lib/stock-report";
import { PfFigures, PfPictureView } from "../report/PfArea";

/**
 * The portfolio check, simpler (2026-12-06, user: "check section of portfolio
 * is very complex and hard to understand … we are saying lot of things
 * redundant"; mockup https://claude.ai/artifact/G2kYU17joNW4movTdo44rQ).
 * Four blocks, one fact said once:
 *  1. Your check: the grade, one line, the five questions as dots.
 *  2. Needs your attention: at most 3 cards, worst first (the careful notes,
 *     with a share's sell alert inside its card). Everything else one line.
 *  3. The five checks: the evidence. A fine check is one line; a check that
 *     needs a look shows its figures, or points up to its attention card.
 *  4. Your next step: one card.
 *
 * Still the guide's rules (`lib/portfolio-guide.ts`): it describes and asks;
 * it never orders a trade or names a share to buy. Styles `pfh-*` / `pfg-*` /
 * `pft-*` / `pfn-*` in `app/styles/portfolio.css`.
 */

/** The five questions' names (the free card shows only these). */
export const QUESTION_NAME: Record<GuideQuestionKey, { en: string; bn: string }> = {
  companies: { en: "Do you own good businesses?", bn: "আপনার কোম্পানিগুলোর ব্যবসা কি ভালো?" },
  spread: { en: "Is your money spread out?", bn: "আপনার বিনিয়োগ কি যথেষ্ট ছড়ানো?" },
  prices: { en: "Are today's prices fair?", bn: "আজকের দাম কি ন্যায্য?" },
  warnings: { en: "Do you know the warnings?", bn: "সতর্কতাগুলো কি জানেন?" },
  cash: { en: "Does your money earn cash while you wait?", bn: "অপেক্ষার সময় কি বিনিয়োগ থেকে নগদ আয় আসছে?" },
};

/** A section's answer word, from its tone. */
const TOPIC_WORD: Record<Tone, Bi> = {
  good: { en: "Looks fine", bn: "ঠিক আছে" },
  fair: { en: "Worth a look", bn: "দেখে নিন" },
  bad: { en: "Needs a look", bn: "দেখা দরকার" },
  neutral: { en: "Hard to say", bn: "বলা কঠিন" },
};

/** What each attention card is about, without naming a share (the free card). */
const KIND_WORD: Record<string, Bi> = {
  warnings: { en: "A serious warning", bn: "গুরুতর সতর্কতা" },
  one: { en: "One share is too big", bn: "এক শেয়ারে বেশি টাকা" },
  sector: { en: "One business is too big", bn: "এক ব্যবসায় বেশি টাকা" },
  weak: { en: "Weak companies", bn: "দুর্বল কোম্পানি" },
  falling: { en: "A weakening company, price falling", bn: "দুর্বল হচ্ছে কোম্পানি, দাম কমছে" },
  prices: { en: "Prices are high", bn: "দাম বেশি" },
  dividend: { en: "A dividend may be cut", bn: "ডিভিডেন্ড কমতে পারে" },
  few: { en: "Too few shares", bn: "শেয়ার খুব কম" },
};

/** The check in the five sections that says the same thing as an attention
 *  card: it points up to the card instead of repeating it. */
const ROW_OF_ITEM: Record<string, string> = {
  warnings: "warn",
  one: "one",
  sector: "sector",
  weak: "strength",
  falling: "why",
  prices: "today",
  dividend: "pay",
  few: "carry",
};

/** Investors' ways shown on a card (the rest were the long tail). */
const WAYS_SHOWN = 2;
/** Rows a list shows before "Show all"; 6 stay open (one hidden row isn't worth a tap). */
const SHORT = 5;

const isLook = (t: Tone) => t === "bad" || t === "fair";
const same = (a: Bi | null | undefined, b: Bi | null | undefined) => !!a && !!b && a.en === b.en;

function Mark({ tone }: { tone: Tone }) {
  return (
    <span className="pfh-mark" data-tone={tone} aria-hidden="true">
      {tone === "good" ? <IconCheck size={12} /> : tone === "neutral" ? "–" : "!"}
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

const things = (n: number) => (n === 1 ? "thing" : "things");

// ── 1 · Your check ─────────────────────────────────────────────────────────

/** Each check's short name on the "Your check" card. */
const SHORT_NAME: Record<GuideQuestionKey, Bi> = {
  companies: { en: "Good businesses", bn: "ভালো ব্যবসা" },
  spread: { en: "Spread", bn: "বণ্টন" },
  prices: { en: "Today's prices", bn: "আজকের দাম" },
  warnings: { en: "Warnings", bn: "সতর্কতা" },
  cash: { en: "Cash while you wait", bn: "অপেক্ষার সময় নগদ" },
};

/** A check's word on the free card (its answer is Premium). */
const FREE_WORD: Record<Tone, Bi> = {
  good: { en: "Fine", bn: "ঠিক আছে" },
  neutral: { en: "Hard to say", bn: "বলা কঠিন" },
  fair: { en: "Needs a look", bn: "দেখা দরকার" },
  bad: { en: "Needs a look", bn: "দেখা দরকার" },
};

/** The first sentence of an answer (the card's one line; the section below
 *  has the rest). */
const firstSentence = (b: Bi): Bi => {
  const cut = (s: string, re: RegExp) => {
    const m = s.match(re);
    return m && m.index != null ? s.slice(0, m.index + 1) : s;
  };
  return { en: cut(b.en, /\.(?=\s)/), bn: cut(b.bn, /।(?=\s)/) };
};

/**
 * The count and the money (2026-12-06, user: the A–F letter replaced by
 * "3 of 5 checks look fine" and the taka the problems touch; mockup
 * https://claude.ai/artifact/U9RG8dJk29gwwQtLjx7HQh). Both are free: counts
 * and taka, never which share.
 */
function CheckCount({ guide }: { guide: PortfolioGuide }) {
  const total = guide.questions.length || 5;
  const share = guide.value > 0 ? Math.min(100, Math.round((guide.lookMoney / guide.value) * 100)) : 0;
  const money = guide.lookMoney > 0 && guide.value > 0;
  return (
    <>
      <div className="pfh-top">
        <p className="pfh-count">
          <b>
            <T en={`${guide.fine} of ${total}`} bn={`${total}টির মধ্যে ${guide.fine}টি`} />
          </b>
          <span>
            <T en="checks look fine" bn="মানদণ্ডে অবস্থা ভালো" />
          </span>
        </p>
        <ToneChip word={guide.word} tone={guide.tone} />
      </div>
      {money && (
        <div className="pfh-money">
          <p className="pfh-money-t">
            <T
              en={
                <>
                  <b>{takaGroup(guide.lookMoney)}</b> of your <b>{takaGroup(guide.value)}</b> needs a look
                </>
              }
              bn={
                <>
                  আপনার <b>{takaGroup(guide.value)}</b>-এর মধ্যে <b>{takaGroup(guide.lookMoney)}</b>-এ নজর দেওয়া দরকার
                </>
              }
            />
          </p>
          <div
            className="pfh-bar"
            role="img"
            aria-label={`${share}% needs a look, ${100 - share}% looks fine`}
          >
            <span className="pfh-bar-look" style={{ width: `${share}%` }} />
            <span className="pfh-bar-ok" style={{ width: `${100 - share}%` }} />
          </div>
          <p className="pfh-key">
            <span>
              <i data-k="look" />
              <T en={`Needs a look · ${share}%`} bn={`দেখা দরকার · ${share}%`} />
            </span>
            <span>
              <i data-k="ok" />
              <T en={`Looks fine · ${100 - share}%`} bn={`ঠিক আছে · ${100 - share}%`} />
            </span>
          </p>
        </div>
      )}
    </>
  );
}

/**
 * "Your check" (`#ch-answer` — the watcher's pushes open it): how many of
 * the five checks look fine, the money the problems touch, then each check
 * with its one-line answer; a tap jumps to its section.
 */
export function PfGlance({ guide }: { guide: PortfolioGuide }) {
  const n = guide.attention.length;
  return (
    <section id="ch-answer" className="soft-card pfh dash-section" aria-labelledby="pfg-q-t">
      <h2 id="pfg-q-t" className="pfh-title">
        <T en="Your check" bn="পোর্টফোলিও যাচাই" />
      </h2>
      <CheckCount guide={guide} />
      <ul className="pfh-checks">
        {guide.questions.map((q) => (
          <li key={q.key}>
            <a href={`#${q.id}`} className="pfh-check" onClick={() => trackEvent("pf_open", { what: "glance", key: q.key, tone: q.tone })}>
              <Mark tone={q.tone} />
              <span className="pfh-check-t">
                <b>{tx(SHORT_NAME[q.key])}</b>
                <span className="pfh-check-d pfh-clamp">{tx(firstSentence(q.answer))}</span>
              </span>
              <span className="pfh-see" aria-hidden="true">
                <IconChevronDown size={16} />
              </span>
            </a>
          </li>
        ))}
      </ul>
      {n > 0 && (
        <a href="#pf-attn" className="pfn-jump">
          <T
            en={`See the ${n} ${things(n)} that need${n === 1 ? "s" : ""} your attention`}
            bn={`মনোযোগ দরকার এমন ${n}টি বিষয় দেখুন`}
          />
          <IconChevronDown size={16} />
        </a>
      )}
    </section>
  );
}

/** The same card for a reader without Premium: the count, the money, and
 *  each check's word (fine / needs a look). Which share and why is Premium. */
export function PfGlanceLocked({ guide }: { guide: PortfolioGuide }) {
  return (
    <section className="soft-card pfh" aria-labelledby="pfg-q-free">
      <h2 id="pfg-q-free" className="pfh-title">
        <T en="Your check" bn="পোর্টফোলিও যাচাই" />
      </h2>
      <CheckCount guide={guide} />
      <ul className="pfh-checks">
        {guide.questions.map((q) => (
          <li key={q.key}>
            <a href="#pf-premium" className="pfh-check pfh-check--locked">
              <Mark tone={q.tone} />
              <span className="pfh-check-t">
                <b>{tx(SHORT_NAME[q.key])}</b>
              </span>
              <span className="pfh-free-w" data-tone={q.tone}>
                {tx(FREE_WORD[q.tone])}
                {isLook(q.tone) && <IconLock size={12} />}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="pfh-free-note">
        <T en="Which shares, and why: " bn="কোন শেয়ার, আর কেন: " />
        <span className="pfh-prem">
          <T en="Premium" bn="প্রিমিয়াম" />
        </span>
      </p>
    </section>
  );
}

// ── 2 · Needs your attention ───────────────────────────────────────────────

/** A sell alert on one of the reader's shares (the Updates feed's row). */
export interface PfSellAlert {
  code: string;
  item: NotificationItem;
}

function SellLine({ a }: { a: PfSellAlert }) {
  const d = dayHead(dhakaDay(a.item.at));
  return (
    <p className="pfn-sell" data-tone={a.item.level === "bad" ? "bad" : "fair"}>
      <b>
        <T en={`Sell alert on ${a.code} · ${d.en}. `} bn={`${a.code}-এ বিক্রির সতর্কতা · ${d.bn}। `} />
      </b>
      <T en={a.item.title_en} bn={a.item.title_bn || a.item.title_en} />
    </p>
  );
}

function AnalysisLinks({ codes }: { codes: string[] }) {
  if (!codes.length) return null;
  return (
    <div className="pfg-foot">
      {codes.slice(0, 3).map((c) => (
        <Link key={c} href={`/stock/${c}#ch-analysis`} className="pfg-code">
          <T en={`${c} analysis`} bn={`${c}-এর বিশ্লেষণ`} />
          <IconChevronRight size={12} />
        </Link>
      ))}
    </div>
  );
}

/** One attention card: what we see, why it matters, one question, two ways. */
function AttentionCard({ n, item, alerts, anchors }: { n: number; item: GuideItem; alerts: PfSellAlert[]; anchors: string[] }) {
  return (
    <li className="soft-card pfn-card" data-tone={item.tone}>
      {anchors.map((c) => (
        <span key={c} id={`pf-s-${c}`} className="dash-section" aria-hidden="true" />
      ))}
      <div className="pfn-head">
        <span className="pfn-num" aria-hidden="true">
          {n}
        </span>
        <h3 className="pfn-t">{tx(item.title)}</h3>
      </div>
      {alerts.map((a) => (
        <SellLine key={a.item.id} a={a} />
      ))}
      <dl className="pfg-kv">
        <div>
          <dt><T en="What we see" bn="পর্যবেক্ষণ" /></dt>
          <dd>{tx(item.see)}</dd>
        </div>
        <div>
          <dt><T en="Why it matters" bn="কেন গুরুত্বপূর্ণ" /></dt>
          <dd>{tx(item.why)}</dd>
        </div>
      </dl>
      <p className="pfg-ask">
        <b><T en="Ask yourself: " bn="নিজেকে প্রশ্ন করুন: " /></b>
        {tx(item.ask)}
      </p>
      {item.ways.length > 0 && (
        <ul className="pfn-ways">
          {item.ways.slice(0, WAYS_SHOWN).map((w, i) => (
            <li key={i}>
              <b>{tx(w.title)}</b>
              <span>{tx(w.line)}</span>
            </li>
          ))}
        </ul>
      )}
      <AnalysisLinks codes={item.codes} />
    </li>
  );
}

/**
 * "Needs your attention" (`#pf-attn`): at most 3 cards, worst first, each
 * covering the shares it is about (with their sell alerts inside). A sell
 * alert no card covers gets a card of its own. More careful notes and the
 * "could be better" ones are one line each. Every share keeps its
 * `#pf-s-CODE` anchor (a sell alert push opens it).
 */
export function PfAttention({
  guide,
  alerts = [],
  codes = [],
}: {
  guide: PortfolioGuide;
  /** Sell alerts on the reader's shares, newest first. */
  alerts?: PfSellAlert[];
  /** Every share in the portfolio (each gets an anchor). */
  codes?: string[];
}) {
  const items = guide.attention;
  const placed = new Set<string>();
  const cards = items.map((item) => {
    const own = item.codes.map((c) => c.toUpperCase()).filter((c) => !placed.has(c));
    own.forEach((c) => placed.add(c));
    const mine = alerts.filter((a) => own.includes(a.code));
    return { item, anchors: own, alerts: mine.slice(0, 1) };
  });
  const loose = alerts.filter((a, i) => !placed.has(a.code) && alerts.findIndex((b) => b.code === a.code) === i);
  loose.forEach((a) => placed.add(a.code));
  const rest = codes.map((c) => c.toUpperCase()).filter((c) => !placed.has(c));
  const more = guide.careful.slice(items.length);
  const total = cards.length + loose.length;

  return (
    <section id="pf-attn" className="pft dash-section" aria-labelledby="pf-attn-t">
      {/* Old links: "Be careful about", "Could be better", each share's view. */}
      <span id="ch-plan" className="dash-section" aria-hidden="true" />
      <span id="pf-path" className="dash-section" aria-hidden="true" />
      <span id="pf-better" className="dash-section" aria-hidden="true" />
      <span id="pf-each" className="dash-section" aria-hidden="true" />
      {rest.map((c) => (
        <span key={c} id={`pf-s-${c}`} className="dash-section" aria-hidden="true" />
      ))}
      <h2 id="pf-attn-t" className="pft-why-t">
        <T en="Needs your attention" bn="যেদিকে মনোযোগ দরকার" />
      </h2>
      {total === 0 ? (
        <p className="pft-why-sub">
          {guide.calm ? tx(guide.calm) : <T en="Nothing needs your attention today." bn="আজ আলাদা করে মনোযোগ দেওয়ার মতো কিছু নেই।" />}
        </p>
      ) : (
        <p className="pft-why-sub">
          <T en={`${total} ${things(total)}. Worst first.`} bn={`${total}টি বিষয়। সবচেয়ে জরুরিটি আগে।`} />
        </p>
      )}
      {total > 0 && (
        <ol className="pfn-list">
          {cards.map((c, i) => (
            <AttentionCard key={c.item.key} n={i + 1} item={c.item} alerts={c.alerts} anchors={c.anchors} />
          ))}
          {loose.map((a, i) => (
            <li key={a.item.id} className="soft-card pfn-card" data-tone={a.item.level === "bad" ? "bad" : "fair"}>
              <span id={`pf-s-${a.code}`} className="dash-section" aria-hidden="true" />
              <div className="pfn-head">
                <span className="pfn-num" aria-hidden="true">
                  {cards.length + i + 1}
                </span>
                <h3 className="pfn-t">
                  <T en={a.item.title_en} bn={a.item.title_bn || a.item.title_en} />
                </h3>
              </div>
              {a.item.body_en && (
                <p className="pfn-p">
                  <T en={a.item.body_en} bn={a.item.body_bn || a.item.body_en} />
                </p>
              )}
              <AnalysisLinks codes={[a.code]} />
            </li>
          ))}
        </ol>
      )}
      {cards.some((c) => c.item.ways.length > 0) && (
        <p className="pfg-ways-note">
          <T en="None of these ways is right for everyone. The choice is yours." bn="এসব পথের কোনোটিই সবার জন্য উপযুক্ত নয়। সিদ্ধান্ত আপনার।" />
        </p>
      )}
      {(more.length > 0 || guide.better.length > 0) && (
        <div className="soft-card pfn-small">
          {more.length > 0 && (
            <>
              <p className="pft-k">
                <T en="Also worth a look" bn="এগুলোও দেখে নিন" />
              </p>
              <ul className="pfn-lines">
                {more.map((it) => (
                  <li key={it.key}>
                    <Mark tone={it.tone} />
                    <span>{tx(it.title)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {guide.better.length > 0 && (
            <>
              <p className="pft-k">
                <T en="Could be better" bn="আরও ভালো হতে পারে" />
              </p>
              <ul className="pfn-lines">
                {guide.better.map((it) => (
                  <li key={it.key}>
                    <Mark tone="neutral" />
                    <span>{tx(it.title)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * The same block for a reader without Premium: how many things, the money
 * they cover, and the kind of each, never which share.
 */
export function PfAttentionLocked({ guide }: { guide: PortfolioGuide }) {
  const items = guide.attention;
  const n = items.length;
  const better = guide.better.length + Math.max(0, guide.careful.length - n);
  return (
    <section className="soft-card pfn-locked" aria-labelledby="pf-attn-free">
      <h2 id="pf-attn-free" className="pfh-title">
        <T en="Needs your attention" bn="যেদিকে মনোযোগ দরকার" />
      </h2>
      {n === 0 ? (
        <p className="pfh-line">
          <T en="Nothing needs your attention today." bn="আজ আলাদা করে মনোযোগ দেওয়ার মতো কিছু নেই।" />
        </p>
      ) : (
        <>
          <p className="pfh-line">
            <T en={`We found ${n} ${things(n)}. Which shares, and why, is Premium.`} bn={`${n}টি বিষয় পেয়েছি। কোন শেয়ারে, আর কেন, তা প্রিমিয়ামে দেখুন।`} />
          </p>
          <ol className="pfn-lock-list">
            {items.map((it, i) => {
              const k = KIND_WORD[it.key];
              return (
                <li key={it.key}>
                  <a href="#pf-premium" className="pfn-lock-row">
                    <span className="pfn-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="pfn-kind" data-tone={it.tone}>
                      {k ? <T en={k.en} bn={k.bn} /> : <T en="Something to look at" bn="দেখার মতো একটি বিষয়" />}
                    </span>
                    <span className="pfh-mark" data-tone="lock" aria-hidden="true">
                      <IconLock size={12} />
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {better > 0 && (
        <p className="pfg-note">
          <T
            en={`And ${better} ${better === 1 ? "thing" : "things"} that could be better.`}
            bn={`আরও ${better}টি বিষয় আরও ভালো হতে পারে।`}
          />
        </p>
      )}
    </section>
  );
}

// ── 3 · The five checks ────────────────────────────────────────────────────

/** The heading over the five sections. */
export function PfWhyHead() {
  return (
    <div id="pf-why" className="pft-why dash-section">
      <h2 className="pft-why-t">
        <T en="The five checks" bn="পাঁচটি মানদণ্ড" />
      </h2>
      <p className="pft-why-sub">
        <T en="What we checked, and the figures behind each answer." bn="কী কী দেখা হয়েছে, আর প্রতিটি উত্তরের পেছনের হিসাব।" />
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
 * One check. A fine check is one line. A check that needs a look either
 * points up to its attention card ("See #2") or shows what it found and its
 * figures. A check whose answer is already the section's answer doesn't
 * repeat it. Keeps the old `#pf-q-<key>` anchor.
 */
function Check({ row, repeatsAnswer, cardNo }: { row: PfRow; repeatsAnswer: boolean; cardNo: number | null }) {
  const look = isLook(row.tone);
  const head = repeatsAnswer ? null : row.headline;
  if (!look) {
    return (
      <li id={`pf-q-${row.key}`} className="pft-check dash-section" data-tone={row.tone}>
        <Mark tone={row.tone} />
        <p className="pft-check-a">
          <b className="pft-check-t pft-check-t--in">{tx(row.title)}</b> {head ? tx(head) : null}
        </p>
      </li>
    );
  }
  if (cardNo != null) {
    return (
      <li id={`pf-q-${row.key}`} className="pft-check dash-section" data-tone={row.tone}>
        <Mark tone={row.tone} />
        <p className="pft-check-a">
          <b className="pft-check-t pft-check-t--in">{tx(row.title)}</b> {head ? tx(head) : null}{" "}
          <a href="#pf-attn" className="pfn-up">
            <T en={`See #${cardNo}`} bn={`#${cardNo} দেখুন`} />
            <IconArrowUp size={12} />
          </a>
        </p>
      </li>
    );
  }
  return (
    <li id={`pf-q-${row.key}`} className="pft-check dash-section" data-tone={row.tone}>
      <Mark tone={row.tone} />
      <div className="pft-check-body">
        <div className="pft-check-head">
          <h4 className="pft-check-t">{tx(row.title)}</h4>
          {row.word && <ToneChip word={row.word} tone={row.tone} />}
        </div>
        {head && <p className="pft-check-a">{tx(head)}</p>}
        {row.points.length > 0 && (
          <ul className="pfq-points">
            {row.points.slice(0, 4).map((p, i) => (
              <li key={i}>{tx(p)}</li>
            ))}
          </ul>
        )}
        {row.watch && (
          <p className="pfq-watch">
            <span className="pfq-watch-icon" aria-hidden="true">
              <IconAlert size={16} />
            </span>
            <span>{tx(row.watch)}</span>
          </p>
        )}
        <Figures row={row} />
      </div>
    </li>
  );
}

/**
 * One question's section (`#pf-t-<key>`): one card with the question and our
 * answer word, the answer, one picture, every check, and the lesson. The
 * "be careful" notes live in "Needs your attention", once.
 */
export function PfTopic({ q, guide }: { q: GuideQuestion; guide: PortfolioGuide }) {
  const pic = q.rows.find((r) => r.picture)?.picture ?? null;
  const cardOf = new Map<string, number>();
  guide.attention.forEach((it, i) => {
    const row = ROW_OF_ITEM[it.key];
    if (row && !cardOf.has(row)) cardOf.set(row, i + 1);
  });
  return (
    <section id={q.id} className="soft-card pft-card pft-sec dash-section" aria-labelledby={`${q.id}-t`}>
      <div className="pft-head">
        <h3 id={`${q.id}-t`} className="pft-title">
          {tx(q.title)}
        </h3>
        <ToneChip word={TOPIC_WORD[q.tone]} tone={q.tone} />
      </div>
      <p className="pft-ans-t">{tx(q.answer)}</p>
      {pic && (
        <div className="pfq-pic">
          <PfPictureView pic={pic} />
        </div>
      )}
      {q.rows.length > 0 && (
        <ul className="pft-checks">
          {q.rows.map((r) => (
            <Check key={r.key} row={r} repeatsAnswer={same(r.headline, q.answer)} cardNo={cardOf.get(r.key) ?? null} />
          ))}
        </ul>
      )}
      <LessonLink lesson={q.lesson} />
    </section>
  );
}

// ── 4 · Your next step ─────────────────────────────────────────────────────

const CHECKLIST: { en: string; bn: string }[] = [
  { en: "Do you understand how it makes money?", bn: "কোম্পানিটি কীভাবে আয় করে, তা কি বোঝেন?" },
  { en: "Is the company strong? Its page shows our grade.", bn: "কোম্পানিটি কি শক্তিশালী? কোম্পানির পেজে আমাদের গ্রেড দেওয়া আছে।" },
  { en: "Does its profit come in as real cash?", bn: "মুনাফা কি নগদে আসে?" },
  { en: "Is the price fair for what it earns?", bn: "মুনাফার তুলনায় দাম কি ন্যায্য?" },
  { en: "How much of your money will it be?", bn: "এতে আপনার টাকার কত অংশ যাবে?" },
  { en: "Why are you buying it, and what would make you sell?", bn: "কেন কিনছেন, আর কী হলে বিক্রি করবেন?" },
];

/**
 * "Your next step": what the next share could bring, a sensible size, where
 * to look, the six questions to ask before any buy, and "Try a change
 * yourself" behind a button (`#pf-whatif` opens it). We never name the share.
 */
export function PfNextShare({ next, tool }: { next: GuideNext; tool?: ReactNode }) {
  const [toolOpen, setToolOpen] = useState(false);
  useEffect(() => {
    const go = () => {
      if (window.location.hash !== "#pf-whatif") return;
      setToolOpen(true);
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
          bn="যে বিষয়গুলো পোর্টফোলিওকে আরও স্থিতিশীল করবে। শেয়ার বাছাই আমরা করি না, করবেন আপনি।"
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
                  bn="প্রভাব ফেলার মতো যথেষ্ট, আবার এত বড়ও নয় যে একটি শেয়ারই আপনার বছরের ফল ঠিক করে দেবে।"
                />
              </span>
            </span>
          </li>
        )}
      </ul>
      <Button href={next.look.href} variant="primary" block onClick={() => trackEvent("pf_open", { what: "next-look", key: next.look.href })}>
        {tx(next.look.label)}
      </Button>
      <div id="pf-checklist" className="pfn-checklist dash-section">
        <p className="pft-k">
          <T en="Before you buy any share, ask yourself" bn="যেকোনো শেয়ার কেনার আগে নিজেকে প্রশ্ন করুন" />
        </p>
        <ol className="pfg-check">
          {CHECKLIST.map((c) => (
            <li key={c.en}>
              <T en={c.en} bn={c.bn} />
            </li>
          ))}
        </ol>
      </div>
      {tool && (
        <div id="pf-whatif" className="pft-tool dash-section">
          <Button
            type="button"
            variant="quiet"
            block
            aria-expanded={toolOpen}
            onClick={() => {
              setToolOpen((v) => !v);
              trackEvent("pf_open", { what: "whatif", key: toolOpen ? "close" : "open" });
            }}
          >
            {toolOpen ? <T en="Close the tool" bn="টুলটি বন্ধ করুন" /> : <T en="Try a change yourself" bn="নিজে একটি বদল করে দেখুন" />}
          </Button>
          {toolOpen && tool}
        </div>
      )}
    </div>
  );
}

/** "Your next step" as a section; our part is Premium on the portfolio page (`gated`). */
export function PfNextSection({ next, tool, gated = false }: { next: GuideNext; tool?: ReactNode; gated?: boolean }) {
  const card = <PfNextShare next={next} tool={tool} />;
  return (
    <section id="pf-next" className="pft dash-section" aria-labelledby="pf-next-t">
      <h2 id="pf-next-t" className="pft-why-t">
        <T en="Your next step" bn="আপনার পরের পদক্ষেপ" />
      </h2>
      {gated ? (
        <Locked>
          <OpenScope>{card}</OpenScope>
        </Locked>
      ) : (
        card
      )}
    </section>
  );
}
