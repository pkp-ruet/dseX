"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { tx } from "@/components/report/chip";
import { IconCheck, IconChevronRight, IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { PremiumGo } from "@/components/premium/FreeWeek";
import { usePremiumHref } from "@/components/premium/PremiumCard";
import { OpenScope } from "@/components/premium/LockScope";
import { useLang } from "@/context/LangContext";
import { formatDate, takaGroup } from "@/lib/formatters";
import { usePremium } from "@/lib/premium";
import { savePremiumContext } from "@/lib/premium-context";
import { trackEvent } from "@/lib/track";
import { dayHead, dhakaDay } from "@/lib/feed";
import type { NotificationItem } from "@/lib/api";
import type { CheckChange } from "@/lib/portfolio-check-change";
import type { GuideItem, GuideNext, GuideQuestionKey, PortfolioGuide, ShareView } from "@/lib/portfolio-guide";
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

/**
 * "Your check" (`#ch-answer` — the watcher's pushes open it): how many of the
 * five checks look fine and the taka behind the rest (both free: counts and
 * taka, never which share), then, for a Premium reader, what changed since
 * the check from about a week ago (2026-12-28).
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
  const total = guide.questions.length || 5;
  return (
    <section id={id} className="soft-card pfh dash-section" aria-labelledby={`${id}-t`}>
      <div>
        <p className="pfh-day">
          <T en="Your check" bn="পোর্টফোলিও যাচাই" />
          {today && <>, {formatDate(today)}</>}
        </p>
        <h2 id={`${id}-t`} className="pfh-count">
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

/** Locked rows drawn for a free reader; more shares than this are only counted. */
const LOCK_ROWS = 5;
/** Placeholder widths, so the rows don't read as one block. */
const LOCK_W = [60, 48, 70, 40, 55];

/**
 * The same table for a reader without Premium (`#pf-premium`, the page's one
 * Premium card; the watcher's teaser push lands here): one of their own shares
 * open in full, the rest locked, one button.
 */
export function PfShareTableLocked({ guide, sampleHref }: { guide: PortfolioGuide; sampleHref: string }) {
  const { state } = usePremium();
  const { bn } = useLang();
  const href = usePremiumHref("pf-shares");
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);
  const n = guide.views.length;
  const looks = guide.views.filter((v) => v.look).length;
  // The open one is a share that is fine: which shares need a look is Premium.
  const open = guide.views.find((v) => !v.look) ?? guide.views[0];

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (seen.current || !entries.some((e) => e.isIntersecting)) return;
        seen.current = true;
        trackEvent("premium_lock_view", { area: "portfolio", lock: "pf-shares", state, job: "watch" });
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state]);

  if (!open) return <span id="pf-premium" className="dash-section block" aria-hidden="true" />;
  const onTap = () => {
    trackEvent("premium_lock_tap", { area: "portfolio", lock: "pf-shares", state, job: "watch" });
    savePremiumContext({
      from: "portfolio",
      label: bn ? "আপনার প্রতিটি শেয়ারের মূল্যায়ন" : "Our view of each of your shares",
      stakes: bn
        ? ["কোন শেয়ারে নজর দেওয়া দরকার, আর কেন", "প্রতিটি শেয়ারের কোম্পানি, দাম ও ডিভিডেন্ড", "গত সপ্তাহের পর কী বদলেছে"]
        : ["Which shares need a look, and why", "The company, price and dividend of every share", "What changed since last week"],
    });
  };
  const locked = Math.min(LOCK_ROWS, n - 1);
  return (
    <section ref={ref} id="pf-premium" className="pft dash-section" aria-labelledby="pf-prem-t">
      <div className="pft-why">
        <h2 id="pf-prem-t" className="pft-why-t">
          <T en="Your shares, one by one" bn="প্রতিটি শেয়ার আলাদাভাবে" />
        </h2>
        <p className="pft-why-sub">
          {n > 1 ? (
            <T
              en={`One is open for you.${looks > 0 ? ` ${looks} of your ${n} need${looks === 1 ? "s" : ""} a look.` : ""}`}
              bn={`একটি আপনার জন্য খোলা।${looks > 0 ? ` আপনার ${n}টির মধ্যে ${looks}টিতে নজর দেওয়া দরকার।` : ""}`}
            />
          ) : (
            <T en="Your share is open for you." bn="শেয়ারটি আপনার জন্য খোলা।" />
          )}
        </p>
      </div>
      <div className="soft-card pfs">
        <SharesHead />
        <ul>
          <ShareLine v={open} anchor={false} />
          {Array.from({ length: locked }, (_, i) => (
            <li key={i} className="pfs-lock">
              <span className="pfs-blank" style={{ width: `${LOCK_W[i % LOCK_W.length]}%` }} aria-hidden="true" />
              <span className="pfs-prem">
                <IconCrown size={12} />
                <T en="Premium" bn="প্রিমিয়াম" />
              </span>
            </li>
          ))}
        </ul>
        <div className="pfs-foot">
          <PremiumGo src="pf-shares" href={href} onClick={onTap} size="lg" block>
            {n > 1 ? <T en={`See all ${n} shares`} bn={`${n}টি শেয়ারই দেখুন`} /> : <T en="Open your full check" bn="পূর্ণ যাচাই খুলুন" />}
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
