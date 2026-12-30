"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { tx } from "@/components/report/chip";
import { IconCheck, IconChevronRight, IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { PremiumGo } from "@/components/premium/FreeWeek";
import { usePremiumHref } from "@/components/premium/PremiumCard";
import { useLang } from "@/context/LangContext";
import { formatDate, takaGroup } from "@/lib/formatters";
import { usePremium } from "@/lib/premium";
import { savePremiumContext } from "@/lib/premium-context";
import { trackEvent } from "@/lib/track";
import { dayHead, dhakaDay } from "@/lib/feed";
import type { NotificationItem } from "@/lib/api";
import type { CheckChange } from "@/lib/portfolio-check-change";
import type { GuideItem, GuideNext, GuideQuestion, GuideQuestionKey, PortfolioGuide, ShareView } from "@/lib/portfolio-guide";
import type { Bi, Tone } from "@/lib/stock-report";

function Mark({ tone }: { tone: Tone }) {
  return (
    <span className="pfh-mark" data-tone={tone} aria-hidden="true">
      {tone === "good" ? <IconCheck size={12} /> : tone === "neutral" ? "–" : "!"}
    </span>
  );
}

const things = (n: number) => (n === 1 ? "thing" : "things");

// ── 1 · Your check ─────────────────────────────────────────────────────────

/** Each check's short name. */
const SHORT_NAME: Record<GuideQuestionKey, Bi> = {
  companies: { en: "Good businesses", bn: "ভালো ব্যবসা" },
  spread: { en: "Spread", bn: "বণ্টন" },
  prices: { en: "Today's prices", bn: "আজকের দাম" },
  warnings: { en: "Warnings", bn: "সতর্কতা" },
  cash: { en: "Cash while you wait", bn: "অপেক্ষার সময় নগদ" },
};

/** A check's answer word. */
const CHECK_WORD: Record<Tone, Bi> = {
  good: { en: "Fine", bn: "ঠিক আছে" },
  neutral: { en: "Hard to say", bn: "বলা কঠিন" },
  fair: { en: "Take a look", bn: "দেখে নিন" },
  bad: { en: "Take a look", bn: "দেখে নিন" },
};

/** The day, how many checks look fine and the taka behind the rest. */
function CheckHead({ guide, today, id }: { guide: PortfolioGuide; today?: string; id: string }) {
  const total = guide.questions.length || 5;
  return (
    <>
      <p className="pfh-day">
        <T en="Your check" bn="পোর্টফোলিও যাচাই" />
        {today && <>, {formatDate(today)}</>}
      </p>
      <h2 id={id} className="pfh-count">
        <T
          en={guide.look === 0 ? `All ${total} checks look fine` : `${guide.fine} of ${total} checks look fine`}
          bn={guide.look === 0 ? `${total}টি মানদণ্ডেই অবস্থা ভালো` : `${total}টি মানদণ্ডের ${guide.fine}টিতে অবস্থা ভালো`}
        />
      </h2>
      {guide.lookMoney > 0 && guide.value > 0 && (
        <p className="pfh-money-t">
          <T
            en={`${takaGroup(guide.lookMoney)} of your ${takaGroup(guide.value)} needs a look.`}
            bn={`আপনার ${takaGroup(guide.value)}-এর মধ্যে ${takaGroup(guide.lookMoney)}-এ নজর দেওয়া দরকার।`}
          />
        </p>
      )}
    </>
  );
}

/**
 * "Your check" (`#ch-answer` — the watcher's pushes open it): how many of the
 * five checks look fine and the taka behind the rest, then what changed since
 * the check from about a week ago (2026-12-28). A reader without Premium gets
 * the same count on `PfCheckLocked`.
 */
export function PfCheckCard({
  guide,
  today,
  change = null,
  id = "ch-answer",
}: {
  guide: PortfolioGuide;
  /** ISO date of the check (left out on the sample pages). */
  today?: string;
  change?: CheckChange | null;
  id?: string;
}) {
  return (
    <section id={id} className="soft-card pfh dash-section" aria-labelledby={`${id}-t`}>
      <div>
        <CheckHead guide={guide} today={today} id={`${id}-t`} />
      </div>
      {change && (
        <div className="pfh-chg">
          <p className="pfh-chg-t">{tx(change.head)}</p>
          {change.lines.length > 0 && (
            <ul>
              {change.lines.map((l, i) => (
                <li key={i}>
                  {l.code && <b data-tone={l.tone}>{l.code}</b>}{" "}
                  {tx(l.text)}
                </li>
              ))}
            </ul>
          )}
          {change.more > 0 && (
            <p className="pfh-day">
              <T en={`And ${change.more} more.`} bn={`আরও ${change.more}টি পরিবর্তন আছে।`} />
            </p>
          )}
        </div>
      )}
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

/** One attention card: what we see, why it matters, one question. */
function AttentionCard({ item, alerts, anchors }: { item: GuideItem; alerts: PfSellAlert[]; anchors: string[] }) {
  return (
    <li className="soft-card pfn-card">
      {anchors.map((c) => (
        <span key={c} id={`pf-s-${c}`} className="dash-section" aria-hidden="true" />
      ))}
      <h3 className="pfn-t">{tx(item.title)}</h3>
      {alerts.map((a) => (
        <SellLine key={a.item.id} a={a} />
      ))}
      <p className="pfn-p">{tx(item.see)}</p>
      <p className="pfn-p">{tx(item.why)}</p>
      <p className="pfn-ask">
        <b><T en="Ask yourself: " bn="নিজেকে প্রশ্ন করুন: " /></b>
        {tx(item.ask)}
      </p>
      <AnalysisLinks codes={item.codes} />
    </li>
  );
}

/**
 * "Needs your attention" (`#pf-attn`): at most 3 cards, worst first, side by
 * side from 768px, each covering the shares it is about (with their sell
 * alerts inside). A sell alert no card covers gets a card of its own. More
 * careful notes and the "could be better" ones are one line each.
 */
export function PfAttention({ guide, alerts = [] }: { guide: PortfolioGuide; alerts?: PfSellAlert[] }) {
  const items = guide.attention;
  const placed = new Set<string>();
  const cards = items.map((item) => {
    const own = item.codes.map((c) => c.toUpperCase()).filter((c) => !placed.has(c));
    own.forEach((c) => placed.add(c));
    const mine = alerts.filter((a) => own.includes(a.code));
    return { item, anchors: own, alerts: mine.slice(0, 1) };
  });
  const loose = alerts.filter((a, i) => !placed.has(a.code) && alerts.findIndex((b) => b.code === a.code) === i);
  const more = guide.careful.slice(items.length);
  const total = cards.length + loose.length;

  return (
    <section id="pf-attn" className="pft dash-section" aria-labelledby="pf-attn-t">
      {/* Old links: "Be careful about", "Could be better". */}
      <span id="ch-plan" className="dash-section" aria-hidden="true" />
      <span id="pf-path" className="dash-section" aria-hidden="true" />
      <span id="pf-better" className="dash-section" aria-hidden="true" />
      <h2 id="pf-attn-t" className="pft-why-t">
        <T en="Needs your attention" bn="যেদিকে মনোযোগ দরকার" />
      </h2>
      {total === 0 && (
        <p className="pft-why-sub">
          {guide.calm ? tx(guide.calm) : <T en="Nothing needs your attention today." bn="আজ আলাদা করে মনোযোগ দেওয়ার মতো কিছু নেই।" />}
        </p>
      )}
      {total > 0 && (
        <ul className="pfn-list">
          {cards.map((c) => (
            <AttentionCard key={c.item.key} item={c.item} alerts={c.alerts} anchors={c.anchors} />
          ))}
          {loose.map((a) => (
            <li key={a.item.id} className="soft-card pfn-card">
              <span id={`pf-s-${a.code}`} className="dash-section" aria-hidden="true" />
              <h3 className="pfn-t">
                <T en={a.item.title_en} bn={a.item.title_bn || a.item.title_en} />
              </h3>
              {a.item.body_en && (
                <p className="pfn-p">
                  <T en={a.item.body_en} bn={a.item.body_bn || a.item.body_en} />
                </p>
              )}
              <AnalysisLinks codes={[a.code]} />
            </li>
          ))}
        </ul>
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

// ── 3 · The five checks ────────────────────────────────────────────────────

/**
 * The five checks, once, in one card (2026-12-28, user: "remove expanding from
 * the five checks. make it static"): the mark, the name, the answer and one
 * word. Nothing opens. The old section anchors (`#pf-t-…`, `#pf-q-…`) land on
 * their check.
 */
export function PfFiveChecks({ guide }: { guide: PortfolioGuide }) {
  return (
    <section id="pf-why" className="pft dash-section" aria-labelledby="pf-why-t">
      <h2 id="pf-why-t" className="pft-why-t">
        <T en="The five checks" bn="পাঁচটি মানদণ্ড" />
      </h2>
      <ul className="soft-card pfc-list">
        {guide.questions.map((q) => (
          <li key={q.key} id={q.id} className="pfc-row dash-section">
            {q.rows.map((r) => (
              <span key={r.key} id={`pf-q-${r.key}`} className="dash-section" aria-hidden="true" />
            ))}
            <Mark tone={q.tone} />
            <div className="pfc-body">
              <h3>{tx(SHORT_NAME[q.key])}</h3>
              <p>{tx(q.answer)}</p>
            </div>
            <span className="pfc-word" data-tone={q.tone}>
              {tx(CHECK_WORD[q.tone])}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 4 · Your shares, one by one ────────────────────────────────────────────

const CELLS = [
  { key: "company", en: "Company", bn: "কোম্পানি" },
  { key: "price", en: "Price", bn: "দাম" },
  { key: "dividend", en: "Dividend", bn: "ডিভিডেন্ড" },
] as const;

function SharesHead() {
  return (
    <div className="pfs-row pfs-head" aria-hidden="true">
      <span><T en="Share" bn="শেয়ার" /></span>
      {CELLS.map((c) => (
        <span key={c.key}><T en={c.en} bn={c.bn} /></span>
      ))}
      <span><T en="In short" bn="সংক্ষেপে" /></span>
      <span />
    </div>
  );
}

function ShareLine({ v, anchor }: { v: ShareView; anchor: boolean }) {
  return (
    <li id={anchor ? `pf-s-${v.code}` : undefined} className="pfs-row dash-section">
      <b className="pfs-code" title={v.name}>{v.code}</b>
      {CELLS.map((c) => (
        <span key={c.key} className="pfs-cell">
          <i><T en={c.en} bn={c.bn} /></i>
          <span data-tone={v[c.key].tone}>{tx(v[c.key].word)}</span>
        </span>
      ))}
      <span className="pfs-line">{tx(v.line)}</span>
      <Link href={`/stock/${v.code}#ch-analysis`} className="pfs-go" onClick={() => trackEvent("pf_open", { what: "share-analysis", key: v.code })}>
        <T en="Analysis" bn="বিশ্লেষণ" />
        <span className="sr-only"> {v.code}</span>
        <IconChevronRight size={16} />
      </Link>
    </li>
  );
}

/**
 * Every share with our view of the company, its price and its dividend side by
 * side and one sentence (2026-12-28). A table from 768px, a block a share on
 * phones; nothing opens. The words are the stock page's own.
 */
export function PfShareTable({ guide, placed }: { guide: PortfolioGuide; placed?: string[] }) {
  const looks = guide.views.filter((v) => v.look).length;
  return (
    <section id="pf-each" className="pft dash-section" aria-labelledby="pf-each-t">
      <div className="pft-why">
        <h2 id="pf-each-t" className="pft-why-t">
          <T en="Your shares, one by one" bn="প্রতিটি শেয়ার আলাদাভাবে" />
        </h2>
        {looks > 0 && looks < guide.views.length && (
          <p className="pft-why-sub">
            <T en="The ones that need a look come first." bn="যেগুলোতে নজর দেওয়া দরকার, সেগুলো আগে।" />
          </p>
        )}
      </div>
      <div className="soft-card pfs">
        <SharesHead />
        <ul>
          {guide.views.map((v) => (
            <ShareLine key={v.code} v={v} anchor={!placed?.includes(v.code)} />
          ))}
        </ul>
      </div>
    </section>
  );
}

/** What each locked check tells a reader, never its answer. */
const CHECK_SHOWS: Record<GuideQuestionKey, Bi> = {
  companies: {
    en: "How much of your money is in strong companies, and how much is in weak ones.",
    bn: "আপনার কত টাকা শক্তিশালী কোম্পানিতে আছে, আর কত টাকা দুর্বল কোম্পানিতে।",
  },
  spread: {
    en: "How much of your money depends on one share or one kind of business.",
    bn: "আপনার কত টাকা একটি শেয়ার বা একই ধরনের ব্যবসার ওপর নির্ভর করছে।",
  },
  prices: {
    en: "Which of your shares cost more than usual for what they earn.",
    bn: "মুনাফার তুলনায় আপনার কোন শেয়ারগুলোর দাম স্বাভাবিকের চেয়ে বেশি।",
  },
  warnings: {
    en: "Problems in the accounts, the audit or the loans of your companies.",
    bn: "আপনার কোম্পানিগুলোর আর্থিক হিসাব, নিরীক্ষা বা ঋণে কোনো সমস্যা আছে কি না।",
  },
  cash: {
    en: "How much of your money pays a dividend, and which dividends may be cut.",
    bn: "আপনার কত টাকা থেকে ডিভিডেন্ড আসে, আর কোন ডিভিডেন্ড কমতে পারে।",
  },
};

/** Parts drawn one by one in the spread bar; smaller shares join the last. */
const BAR_PARTS = 8;

/** The reader's shares as parts of one bar, biggest first. */
function SpreadBar({ weights, lead }: { weights: number[]; lead: boolean }) {
  if (weights.length < 2) return null;
  const parts = weights.slice(0, BAR_PARTS);
  const rest = weights.slice(BAR_PARTS).reduce((a, w) => a + w, 0);
  if (rest > 0) parts.push(rest);
  return (
    <div className="pfl-spread">
      <div className="pfl-bar" data-lead={lead} aria-hidden="true">
        {parts.map((w, i) => (
          <i key={i} style={{ flexGrow: Math.max(w, 0.5) }} />
        ))}
      </div>
      <p className="pfh-day">
        <T en={`Your ${weights.length} shares by money`} bn={`টাকার অঙ্কে আপনার ${weights.length}টি শেয়ার`} />
      </p>
    </div>
  );
}

/** The spread check, open: the finding, the bar, why it matters, one question. */
function OpenSpread({ q, weights }: { q: GuideQuestion; weights: number[] }) {
  const item = q.careful[0] ?? (q.tone === "good" ? null : q.better[0]) ?? null;
  return (
    <li className="pfc-row">
      <Mark tone={q.tone} />
      <h3 className="pfl-q">{tx(q.title)}</h3>
      <span className="pfc-word" data-tone={q.tone}>
        {tx(CHECK_WORD[q.tone])}
      </span>
      <div className="pfl-open">
        <p>{tx(item ? item.title : q.answer)}</p>
        <SpreadBar weights={weights} lead={item?.key === "one"} />
        <p>{tx(item ? item.why : q.principle)}</p>
        {item && (
          <p>
            <b><T en="Ask yourself: " bn="নিজেকে প্রশ্ন করুন: " /></b>
            {tx(item.ask)}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * The Check tab for a reader without Premium (`#pf-premium`, the page's one
 * Premium card; the watcher's teaser push lands here). The count, then the
 * five checks as questions about the whole portfolio: the spread check open in
 * full (it reads only the reader's own money, never our view of a company),
 * the other four as fine / needs a look with what they show, then the rest of
 * the full check in three lines and one button.
 */
export function PfCheckLocked({ guide, today, sampleHref }: { guide: PortfolioGuide; today?: string; sampleHref: string }) {
  const { state } = usePremium();
  const { bn } = useLang();
  const href = usePremiumHref("pf-check");
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);
  const n = guide.views.length;
  const spread = guide.questions.find((q) => q.key === "spread");
  const locked = guide.questions.filter((q) => q.key !== "spread");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (seen.current || !entries.some((e) => e.isIntersecting)) return;
        seen.current = true;
        trackEvent("premium_lock_view", { area: "portfolio", lock: "pf-check", state, job: "watch" });
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state]);

  const onTap = () => {
    trackEvent("premium_lock_tap", { area: "portfolio", lock: "pf-check", state, job: "watch" });
    savePremiumContext({
      from: "portfolio",
      label: bn ? "আপনার পোর্টফোলিওর পূর্ণ যাচাই" : "The full check of your portfolio",
      stakes: bn
        ? ["পাঁচটি মানদণ্ডের পূর্ণ উত্তর", "কোন শেয়ারে নজর দেওয়া দরকার, আর কেন", "গত সপ্তাহের পর কী বদলেছে"]
        : ["The full answer to all five checks", "Which shares need a look, and why", "What changed since last week"],
    });
  };
  return (
    <section ref={ref} id="pf-premium" className="soft-card pfl dash-section" aria-labelledby="pf-prem-t">
      {/* The watcher's pushes and old links open the check here. */}
      <span id="ch-answer" className="dash-section" aria-hidden="true" />
      <div className="pfl-top">
        <CheckHead guide={guide} today={today} id="pf-prem-t" />
      </div>
      <ul className="pfc-list">
        {spread && <OpenSpread q={spread} weights={guide.weights} />}
        {locked.map((q) => (
          <li key={q.key} className="pfc-row">
            <Mark tone={q.tone} />
            <div className="pfc-body">
              <h3>
                {tx(q.title)}
                <span className="sr-only"> {tx(CHECK_WORD[q.tone])}</span>
              </h3>
              <p>{tx(CHECK_SHOWS[q.key])}</p>
            </div>
            <span className="pfl-prem">
              <IconCrown size={12} />
              <T en="Premium" bn="প্রিমিয়াম" />
            </span>
          </li>
        ))}
      </ul>
      <div className="pfl-foot">
        <h3>
          <T en="The full check also shows" bn="পূর্ণ যাচাইয়ে আরও থাকছে" />
        </h3>
        <ul className="pfl-also">
          <li>
            <b>
              {n > 1 ? <T en={`All ${n} shares, one by one`} bn={`${n}টি শেয়ারের আলাদা মূল্যায়ন`} /> : <T en="A closer look at your share" bn="আপনার শেয়ারের মূল্যায়ন" />}
            </b>
            <span>
              <T
                en="The company, its price and its dividend, with one plain sentence on each share."
                bn="কোম্পানি, দাম ও ডিভিডেন্ডের অবস্থা, সঙ্গে প্রতিটি শেয়ার নিয়ে এক বাক্যে মূল কথা।"
              />
            </span>
          </li>
          <li>
            <b><T en="What changed since last week" bn="গত সপ্তাহের পর কী বদলেছে" /></b>
            <span>
              <T en="Which of your shares got stronger or weaker on our checks." bn="আমাদের মূল্যায়নে কোন শেয়ারের অবস্থা ভালো হয়েছে, কোনটির খারাপ।" />
            </span>
          </li>
          <li>
            <b><T en="What your next share could bring" bn="পরের শেয়ারে কী খুঁজবেন" /></b>
            <span>
              <T
                en="The gaps in your portfolio, and a sensible amount for one new share."
                bn="পোর্টফোলিওতে কীসের ঘাটতি আছে, আর নতুন একটি শেয়ারে কত টাকা রাখা যুক্তিসঙ্গত।"
              />
            </span>
          </li>
        </ul>
        <div className="pfl-go">
          <PremiumGo src="pf-check" href={href} onClick={onTap} size="lg" block>
            <T en="Open your full check" bn="পূর্ণ যাচাই খুলুন" />
          </PremiumGo>
          <Link href={sampleHref} className="pf-link" onClick={() => trackEvent("premium_sample_tap", { area: "portfolio", state })}>
            <T en="See a full check on a sample portfolio" bn="নমুনা পোর্টফোলিওর পূর্ণ যাচাই দেখুন" />
            <IconChevronRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ── 5 · Your next step ─────────────────────────────────────────────────────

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

/** "Your next step" as a section (the portfolio page locks the whole of it, heading too). */
export function PfNextSection({ next, tool }: { next: GuideNext; tool?: ReactNode }) {
  return (
    <section id="pf-next" className="pft dash-section" aria-labelledby="pf-next-t">
      <h2 id="pf-next-t" className="pft-why-t">
        <T en="Your next step" bn="আপনার পরের পদক্ষেপ" />
      </h2>
      <PfNextShare next={next} tool={tool} />
    </section>
  );
}
