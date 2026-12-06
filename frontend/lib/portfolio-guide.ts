/**
 * The portfolio guide (2026-11-30, user: "right now in portfolio analysis we
 * are directly telling users what to do … we can not trust our stock
 * recommendation too much. what i want here is give a guidance to user …
 * everything should be more philosophical"; plan + mockup
 * https://claude.ai/artifact/2yPQa8hweVJTBVvWeovRx6, every recommended
 * choice). It replaces "Is everything okay?" and "What to do".
 *
 * The rules every line here keeps (`scripts/design-lint.mjs` checks 2 and 3):
 *  1. A fact first, then why it matters (a principle).
 *  2. Ask, don't tell: no "sell / buy / swap / trim" as a command.
 *  3. Never a company named to buy.
 *  4. Ways, not one way: how investors handle a thing, none picked.
 *  5. The grade describes; nothing says how to raise it.
 *  6. Every idea leads to a lesson.
 *
 * Pure and built in the browser from the same facts the portfolio report
 * reads (`facts`, `lossFacts` in `lib/portfolio-report.ts`) and the report's
 * own chapters (the five questions reuse their tested sentences and open
 * their rows in a sheet). Every sentence is an `{en, bn}` pair.
 */
import { money, takaGroup } from "@/lib/formatters";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import { LESSON_SLUGS, type LessonId } from "@/lib/learn/slugs";
import { ONE_SHARE_BAD_PCT, ONE_SHARE_FAIR_PCT, SECTOR_FAIR_PCT, MIN_SHARES } from "@/lib/portfolio-limits";
import type { HoldingInsight } from "@/lib/portfolio-analysis";
import {
  companiesLight,
  dayWords,
  facts,
  lossFacts,
  nameOf,
  pricesLight,
  sectorWord,
  spreadIssue,
  valueOf,
  type Facts,
  type PfChapter,
  type PfRow,
  type PfStatus,
  type PortfolioReport,
  type ReportInput,
} from "@/lib/portfolio-report";
import type { Bi, Tone } from "@/lib/stock-report";

// ── Types ──────────────────────────────────────────────────────────────────

export type GuideQuestionKey = "companies" | "spread" | "prices" | "warnings" | "cash";

export interface GuideLesson {
  title: Bi;
  /** `/learn/<slug>` in English, `/blog/<slug>` in Bengali. */
  href: Bi;
}

export interface GuideQuestion {
  key: GuideQuestionKey;
  /** The section's anchor (`#pf-t-companies` …): the glance card's rows jump here. */
  id: string;
  /** The question a careful investor asks. */
  title: Bi;
  tone: Tone;
  /** Their answer, one or two sentences. */
  answer: Bi;
  /** The principle behind the question, one short sentence. */
  principle: Bi;
  /** The report's rows behind it, shown open in its section (2026-11-30,
   *  the open page: no sheet, no fold). */
  rows: PfRow[];
  lesson: GuideLesson;
  /** The notes that belong to this question, open in its section. */
  careful: GuideItem[];
  better: GuideItem[];
}

export interface GuideWay {
  title: Bi;
  line: Bi;
}

/** One thing to be careful about, or one that could be better. */
export interface GuideItem {
  key: string;
  /** The question whose section it sits in. */
  topic: GuideQuestionKey;
  tone: Tone;
  title: Bi;
  /** What we see, in their portfolio. */
  see: Bi;
  /** Why it matters (the principle). */
  why: Bi;
  /** A question for the reader. */
  ask: Bi;
  /** How investors handle it (open); none picked for them. */
  ways: GuideWay[];
  lesson: GuideLesson | null;
  /** The shares it is about (each opens its sheet). */
  codes: string[];
  /** The money it is about, in taka (orders the attention list). */
  money: number;
}

/** What the next share could bring, worked out from the portfolio's gaps. */
export interface GuideNext {
  bring: { key: string; title: Bi; line: Bi }[];
  /** A sensible amount for one new share, in taka. */
  size: { low: number; high: number } | null;
  /** Where to look: a list, the ranking or the sectors page. The reader picks. */
  look: { href: string; label: Bi };
}

/** "Thinking about this share" (each share's sheet). Never a verdict. */
export interface GuideShare {
  /** "Would you buy it today, at ৳X?" */
  ask: Bi;
  askLine: Bi;
  keep: Bi[];
  again: Bi[];
  /** What would change the picture (dates ahead). */
  change: Bi[];
}

export interface PortfolioGuide {
  grade: PortfolioReport["health"]["grade"];
  word: Bi;
  tone: Tone;
  /** "3 of 5 checks look fine." */
  line: Bi;
  /** How many questions are not good. */
  look: number;
  /** How many of the five look fine (2026-12-06: the count replaced the
   *  A–F letter on the page; "Hard to say" counts as fine). */
  fine: number;
  /** The money in every share behind a "be careful" note, each share counted
   *  once ("৳52,400 of your ৳1,20,000 needs a look"). */
  lookMoney: number;
  /** The portfolio's value today (the bar's whole). */
  value: number;
  questions: GuideQuestion[];
  /** Every note, worst first (also attached to their questions). */
  careful: GuideItem[];
  better: GuideItem[];
  /** "Needs your attention" (2026-12-06, the simpler Check tab): the first
   *  `ATTENTION_MAX` careful notes, worst first. The rest show as one line. */
  attention: GuideItem[];
  /** The money in the shares those notes are about, each share counted once. */
  attentionMoney: number;
  /** One sentence when neither list has anything. */
  calm: Bi | null;
  next: GuideNext;
  /** Each share's one observation (the list), never an action. */
  status: Record<string, PfStatus>;
  shares: Record<string, GuideShare>;
}

// ── Words ──────────────────────────────────────────────────────────────────

const B = (en: string, bn: string): Bi => ({ en, bn });
const pct = (v: number) => `${Math.round(v)}%`;
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const MAX_ITEMS = 3;
/** "Needs your attention" shows at most this many cards. */
export const ATTENTION_MAX = 3;

/** Which question's section each note sits in (2026-11-30, the open page:
 *  one topic, one place). */
const TOPIC_OF: Record<string, GuideQuestionKey> = {
  warnings: "warnings",
  one: "spread",
  sector: "spread",
  few: "spread",
  more: "spread",
  tiny: "spread",
  weak: "companies",
  unknown: "companies",
  falling: "prices",
  prices: "prices",
  calm: "prices",
  dividend: "cash",
  cash: "cash",
};
const topicOf = (key: string): GuideQuestionKey => TOPIC_OF[key] ?? "warnings";

/** Rows of the loss chapter shown in the prices section ("What would
 *  buying more do?" and the cash-while-you-wait row stay out: the first reads
 *  as advice, the second is the cash section's). */
const LOSS_ROWS = new Set(["down", "why", "even"]);
const NEAR_DAYS = 7;
const TINY_PCT = 3;

const lesson = (id: LessonId, en: string, bn: string): GuideLesson => ({
  title: B(en, bn),
  href: B(`/learn/${LESSON_SLUGS[id].en}`, `/blog/${LESSON_SLUGS[id].bn}`),
});

const LESSONS = {
  good: lesson("basics-4", "How to tell a good company in 10 minutes", "10 মিনিটে ভালো কোম্পানি চিনবেন যেভাবে"),
  price: lesson("basics-5", "Cheap or expensive? How to judge a share's price", "সস্তা নাকি দামি? শেয়ারের দাম যাচাই করবেন যেভাবে"),
  howMany: lesson("basics-6", "How many shares should you own?", "কয়টি শেয়ার রাখা উচিত?"),
  parts: lesson("basics-7", "Buying in parts: how to invest every month", "ভাগে ভাগে কেনা: প্রতি মাসে বিনিয়োগ করবেন যেভাবে"),
  sell: lesson("basics-8", "When to sell a share", "কখন শেয়ার বিক্রি করবেন"),
  falls: lesson("basics-9", "What to do when the market falls", "বাজার পড়লে কী করবেন"),
  dividend: lesson("adv-5", "Will the dividend continue?", "ডিভিডেন্ড কি চলতে থাকবে?"),
  warnings: lesson("adv-6", "Warning signs before a company goes bad", "কোম্পানি খারাপ হওয়ার আগের সংকেত"),
  business: lesson("adv-9", "How to judge each kind of business", "প্রতিটি ধরনের ব্যবসা যাচাই করবেন যেভাবে"),
  size: lesson("adv-10", "How much to put in each share", "প্রতিটি শেয়ারে কত টাকা রাখবেন"),
};

/** "Grameenphone and BRAC Bank", or "…, and 2 more". */
function names(hs: HoldingInsight[], max = 2): Bi {
  const ns = hs.map(nameOf);
  if (ns.length <= max) return B(ns.join(" and "), ns.join(" আর "));
  return B(`${ns.slice(0, max).join(", ")} and ${ns.length - max} more`, `${ns.slice(0, max).join(", ")} আর আরও ${ns.length - max}টি`);
}

/** A list of words ("banks, telecom and medicine"). */
function list(words: Bi[]): Bi {
  if (words.length <= 1) return words[0] ?? B("", "");
  return B(
    `${words.slice(0, -1).map((w) => w.en).join(", ")} and ${words[words.length - 1].en}`,
    `${words.slice(0, -1).map((w) => w.bn).join(", ")} আর ${words[words.length - 1].bn}`,
  );
}

const tierWord = (k: string): Bi | null =>
  k in TIER_LABELS ? B(TIER_LABELS[k as TierKey], TIER_LABELS_BN[k as TierKey]) : null;

/** The checks a weak company is weak on, in words. */
function weakChecks(h: HoldingInsight): Bi | null {
  const out: Bi[] = [];
  const p = h.pillars;
  if (p.p1_biz != null && p.p1_biz < 4) out.push(B("profit", "মুনাফা"));
  if (p.p2_health != null && p.p2_health < 4) out.push(B("finances", "আর্থিক অবস্থা"));
  if (p.p3_moat != null && p.p3_moat < 4) out.push(B("business strength", "ব্যবসার শক্তি"));
  if (p.p5_div != null && p.p5_div < 4) out.push(B("dividend record", "ডিভিডেন্ডের ইতিহাস"));
  return out.length ? list(out) : null;
}

const roundTo = (v: number, step: number) => Math.max(step, Math.round(v / step) * step);

// ── Builder ────────────────────────────────────────────────────────────────

export function buildPortfolioGuide(inp: ReportInput, report: PortfolioReport): PortfolioGuide {
  const f = facts(inp);
  const issue = spreadIssue(f);
  const lf = lossFacts(inp, f);
  const glance = (h: HoldingInsight) => inp.glance.get(h.code.toUpperCase());
  const profitOf = (h: HoldingInsight) =>
    glance(h)?.profit_change_pct ?? inp.priceMap.get(h.code.toUpperCase())?.eps_yoy_pct ?? null;
  const safetyOf = (h: HoldingInsight) => glance(h)?.safety ?? null;
  const steadyPayer = (h: HoldingInsight) => safetyOf(h)?.level === "safe" || (h.pillars.p5_div ?? 0) >= 7;

  const questions = buildQuestions(inp, f, issue, report);
  const look = questions.filter((q) => q.tone === "bad" || q.tone === "fair").length;

  // ── Be careful about ────────────────────────────────────────────────────
  type Cand = Omit<GuideItem, "topic">;
  const careful: Cand[] = [];
  const seriousCodes = new Set(f.serious.map((s) => s.h.code));

  if (f.serious.length) {
    const s0 = f.serious[0];
    const moneyIn = f.serious.reduce((a, s) => a + valueOf(s.h), 0);
    careful.push({
      key: "warnings",
      tone: "bad",
      money: moneyIn,
      codes: f.serious.map((s) => s.h.code),
      title:
        f.serious.length === 1
          ? B(`A serious warning on ${nameOf(s0.h)}`, `${nameOf(s0.h)}-এ একটি গুরুতর সতর্কতা`)
          : B(`Serious warnings on ${f.serious.length} of your shares`, `আপনার ${f.serious.length}টি শেয়ারে গুরুতর সতর্কতা`),
      see:
        f.serious.length === 1
          ? B(
              `${nameOf(s0.h)}: ${lowerFirst(s0.lines[0].en)} ${takaGroup(moneyIn)} of your money is in it.`,
              `${nameOf(s0.h)}: ${s0.lines[0].bn} এতে আপনার ${takaGroup(moneyIn)} আছে।`,
            )
          : B(
              `${names(f.serious.map((s) => s.h)).en}. Together they hold ${takaGroup(moneyIn)} of your money.`,
              `${names(f.serious.map((s) => s.h)).bn}। এগুলোতে আপনার মোট ${takaGroup(moneyIn)} আছে।`,
            ),
      why: B(
        "A serious problem often shows in the accounts before it shows in the price.",
        "গুরুতর সমস্যা প্রায়ই দামে ধরা পড়ার আগে হিসাবে ধরা পড়ে।",
      ),
      ask: B(
        "Do you know what the warning says? Would you buy this share today, knowing it?",
        "সতর্কতায় কী বলা আছে, আপনি কি জানেন? এটা জেনেও কি আজ এই শেয়ার কিনতেন?",
      ),
      ways: [
        {
          title: B("Read it in full first", "আগে পুরোটা পড়ুন"),
          line: B(
            "Open the share's page and read the warning in the auditor's or DSE's own words.",
            "শেয়ারের পেজ খুলে নিরীক্ষক বা ডিএসইর নিজের ভাষায় সতর্কতাটি পড়ুন।",
          ),
        },
        {
          title: B("Judge it on the next results", "পরের ফল দেখে বিচার"),
          line: B(
            "Some investors hold on and decide after the next results, writing down first what they need to see.",
            "কেউ কেউ শেয়ার রেখে দেন আর পরের আর্থিক ফল দেখে সিদ্ধান্ত নেন। কী দেখতে চান, তা আগেই লিখে রাখেন।",
          ),
        },
        {
          title: B("Keep away from it", "দূরে থাকা"),
          line: B(
            "Some investors don't keep a company with a serious warning at all, whatever its price.",
            "কেউ কেউ গুরুতর সতর্কতা থাকা কোম্পানি একেবারেই রাখেন না, দাম যা-ই হোক।",
          ),
        },
      ],
      lesson: LESSONS.warnings,
    });
  }

  const top = f.top;
  if (top && f.n > 1 && top.weightPct > ONE_SHARE_FAIR_PCT) {
    const fall = (top.weightPct * 0.3).toFixed(0);
    const over = ((top.weightPct - ONE_SHARE_FAIR_PCT) / 100) * f.total;
    careful.push({
      key: "one",
      tone: top.weightPct > ONE_SHARE_BAD_PCT ? "bad" : "fair",
      money: valueOf(top),
      codes: [top.code],
      title: B(`${nameOf(top)} carries ${pct(top.weightPct)} of your money`, `${nameOf(top)}-এ আপনার টাকার ${pct(top.weightPct)}`),
      see: B(
        `${nameOf(top)} holds about ${takaGroup(valueOf(top))}, more than any other share you own.`,
        `${nameOf(top)}-এ প্রায় ${takaGroup(valueOf(top))} আছে, আপনার অন্য যেকোনো শেয়ারের চেয়ে বেশি।`,
      ),
      why: B(
        "When one company has a bad year, your whole portfolio has a bad year with it.",
        "একটি কোম্পানির খারাপ বছর গেলে আপনার পুরো পোর্টফোলিওরও খারাপ বছর যায়।",
      ),
      ask: B(
        `If ${nameOf(top)} fell 30% tomorrow, your portfolio would fall about ${fall}%. Would you be comfortable with that?`,
        `কাল ${nameOf(top)}-এর দাম 30% কমলে আপনার পোর্টফোলিও প্রায় ${fall}% কমবে। আপনি কি তাতে স্বস্তিতে থাকবেন?`,
      ),
      ways: [
        {
          title: B("Let it shrink over time", "সময়ের সঙ্গে ভাগ কমানো"),
          line: B(
            "Put new money into other shares. Its part falls without selling anything.",
            "নতুন টাকা অন্য শেয়ারে রাখা। কিছু বিক্রি না করেই এর ভাগ কমে আসে।",
          ),
        },
        {
          title: B("Sell a part", "কিছু অংশ বিক্রি"),
          line: B(
            `Some keep each share under a quarter of their money. Here that would mean about ${takaGroup(over)} less in it.`,
            `কেউ কেউ প্রতিটি শেয়ার টাকার এক-চতুর্থাংশের নিচে রাখেন। এখানে তার মানে এতে প্রায় ${takaGroup(over)} কম থাকা।`,
          ),
        },
        {
          title: B("Keep it, knowingly", "জেনেবুঝে রেখে দেওয়া"),
          line: B(
            "Some keep a big part in a company they know well, and decide in advance what would make them sell.",
            "কেউ কেউ ভালো করে চেনেন এমন কোম্পানিতে বড় ভাগ রাখেন, আর কী হলে বিক্রি করবেন তা আগেই ঠিক করে রাখেন।",
          ),
        },
      ],
      lesson: LESSONS.size,
    });
  }

  if ((issue.kind === "sector" || issue.kind === "finance") && f.topSector) {
    const finance = issue.kind === "finance";
    const w = finance ? B("banks, finance companies and insurers", "ব্যাংক, আর্থিক প্রতিষ্ঠান আর বিমা") : sectorWord(f.topSector.name);
    const p = finance ? f.finPct : f.topSector.pct;
    careful.push({
      key: "sector",
      tone: issue.tone,
      money: (p / 100) * f.total,
      codes: [],
      title: B(`${pct(p)} of your money is in ${w.en}`, `আপনার টাকার ${pct(p)} ${w.bn}-এ`),
      see: B(
        `${pct(p)} of your money, about ${takaGroup((p / 100) * f.total)}, sits in one kind of business.`,
        `আপনার টাকার ${pct(p)}, প্রায় ${takaGroup((p / 100) * f.total)}, একই ধরনের ব্যবসায়।`,
      ),
      why: B(
        "Companies in one business usually rise and fall together. A hard year for the business hits all of them at once.",
        "একই ব্যবসার কোম্পানিগুলো সাধারণত একসঙ্গে ওঠে-নামে। ব্যবসাটির খারাপ বছর গেলে সবগুলোর ওপর একসঙ্গে লাগে।",
      ),
      ask: B(
        "Do you hold each of them because it is a good company, or because the business felt safe?",
        "প্রতিটি কি ভালো কোম্পানি বলে রেখেছেন, নাকি ব্যবসাটিকে নিরাপদ মনে হয়েছিল বলে?",
      ),
      ways: [
        {
          title: B("Add other businesses over time", "ধীরে ধীরে অন্য ব্যবসা যোগ"),
          line: B(
            "Put new money into businesses you don't own yet. The part shrinks without selling.",
            "নতুন টাকা এমন ব্যবসায় রাখা, যা এখনো আপনার নেই। বিক্রি না করেই ভাগ কমে।",
          ),
        },
        {
          title: B("Keep only the strongest of them", "শুধু সবচেয়ে শক্তিশালীগুলো রাখা"),
          line: B(
            "Some keep the one or two strongest companies in a business and let the rest go.",
            "কেউ কেউ একই ব্যবসার সবচেয়ে শক্তিশালী এক-দুটি রাখেন, বাকিগুলো ছেড়ে দেন।",
          ),
        },
      ],
      lesson: LESSONS.business,
    });
  }

  const weak = f.weak.filter((h) => !seriousCodes.has(h.code));
  if (weak.length) {
    const moneyIn = weak.reduce((a, h) => a + valueOf(h), 0);
    const on = weak.length === 1 ? weakChecks(weak[0]) : null;
    careful.push({
      key: "weak",
      tone: f.weakPct > 10 ? "bad" : "fair",
      money: moneyIn,
      codes: weak.map((h) => h.code),
      title:
        weak.length === 1
          ? B(`${nameOf(weak[0])} is weak on our checks`, `${nameOf(weak[0])} আমাদের যাচাইয়ে দুর্বল`)
          : B(`${weak.length} of your companies are weak on our checks`, `আপনার ${weak.length}টি কোম্পানি আমাদের যাচাইয়ে দুর্বল`),
      see:
        weak.length === 1
          ? B(
              `We grade it mostly weak${on ? `: weak on ${on.en}` : ""}. ${takaGroup(moneyIn)} of your money is in it.`,
              `আমরা একে বেশ দুর্বল ধরি${on ? `: ${on.bn}-এ দুর্বল` : ""}। এতে আপনার ${takaGroup(moneyIn)} আছে।`,
            )
          : B(
              `${names(weak).en}. Together they hold ${takaGroup(moneyIn)} of your money.`,
              `${names(weak).bn}। এগুলোতে আপনার মোট ${takaGroup(moneyIn)} আছে।`,
            ),
      why: B(
        "Over the years a share follows its business. A weak business can keep its price low for a long time.",
        "বছরের পর বছর শেয়ারের দাম তার ব্যবসাকেই অনুসরণ করে। দুর্বল ব্যবসার দাম অনেক দিন কম থাকতে পারে।",
      ),
      ask: B(
        "Why did you buy it? Is that reason still true today?",
        "কেন কিনেছিলেন? সেই কারণটি কি আজও সত্যি?",
      ),
      ways: [
        {
          title: B("Write down why you hold it", "কেন রেখেছেন, লিখে রাখা"),
          line: B(
            "If the reason fits in one sentence and is still true, that is your answer. If it doesn't, that is an answer too.",
            "কারণটি এক বাক্যে বলা গেলে আর তা এখনো সত্যি হলে, সেটাই উত্তর। না গেলে, সেটাও একটি উত্তর।",
          ),
        },
        {
          title: B("Give it until the next yearly results", "পরের বার্ষিক ফল পর্যন্ত সময়"),
          line: B(
            "Some decide on the next yearly results, and note in advance what they need to see.",
            "কেউ কেউ পরের বার্ষিক ফল দেখে সিদ্ধান্ত নেন, আর কী দেখতে চান তা আগে থেকে লিখে রাখেন।",
          ),
        },
        {
          title: B("Move the money over time", "ধীরে ধীরে টাকা সরানো"),
          line: B(
            "Some move the money into stronger companies as they find ones they understand.",
            "কেউ কেউ বুঝতে পারেন এমন শক্তিশালী কোম্পানি পেলে ধীরে ধীরে টাকা সেখানে সরান।",
          ),
        },
      ],
      lesson: LESSONS.sell,
    });
  }

  const worse = (lf?.items ?? []).filter((x) => x.kind === "worse" && !seriousCodes.has(x.h.code) && x.h.tierKey !== "weak");
  if (worse.length) {
    const x = worse[0];
    careful.push({
      key: "falling",
      tone: "fair",
      money: x.value,
      codes: worse.map((w) => w.h.code),
      title: B(
        `${nameOf(x.h)} is down ${Math.round(x.downPct)}%, and the company has weakened too`,
        `${nameOf(x.h)} ${Math.round(x.downPct)}% নিচে, কোম্পানিও দুর্বল হয়েছে`,
      ),
      see: B(
        `It is ${takaGroup(x.down)} below what you paid, and ${x.why.en}.`,
        `এটি আপনার কেনা দামের চেয়ে ${takaGroup(x.down)} নিচে, আর ${x.why.bn}।`,
      ),
      why: B(
        "A price that falls with its business is different from a price that falls on its own.",
        "ব্যবসার সঙ্গে দাম কমা আর শুধু দাম কমা, দুটো আলাদা জিনিস।",
      ),
      ask: B(
        `Would you buy it today at ${money(x.h.ltp as number)}? What you paid doesn't decide what happens next.`,
        `আজ ${money(x.h.ltp as number)} দামে কি এটি কিনতেন? আপনি কত দিয়ে কিনেছেন, তা দিয়ে সামনে কী হবে ঠিক হয় না।`,
      ),
      ways: [],
      lesson: LESSONS.sell,
    });
  }

  const pl = pricesLight(inp.analysis);
  if (pl.tone === "bad" || (pl.tone === "fair" && careful.length < MAX_ITEMS)) {
    careful.push({
      key: "prices",
      tone: pl.tone,
      money: 0,
      codes: [],
      title: B("Many of your shares cost more than usual today", "আপনার অনেক শেয়ারের দাম আজ স্বাভাবিকের চেয়ে বেশি"),
      see: rowHead(report, "prices", "today") ?? B("Your shares cost more than usual for what they earn.", "আপনার শেয়ারগুলোর দাম তাদের আয়ের তুলনায় স্বাভাবিকের চেয়ে বেশি।"),
      why: B(
        "A share bought at a high price needs everything to go right. A high price doesn't mean a share must go; it means new money buys less.",
        "বেশি দামে কেনা শেয়ারে সবকিছু ঠিকঠাক হতে হয়। দাম বেশি মানেই বিক্রি নয়, মানে নতুন টাকায় কম পাওয়া।",
      ),
      ask: B(
        "If you plan to add money soon, is now the time, or could you spread it over a few months?",
        "শিগগির নতুন টাকা রাখার কথা ভাবলে, এখনই কি সময়, নাকি কয়েক মাসে ভাগ করে রাখবেন?",
      ),
      ways: [
        {
          title: B("Buy in parts", "ভাগে ভাগে কেনা"),
          line: B("Some spread new money over a few months, so no single price decides it.", "কেউ কেউ নতুন টাকা কয়েক মাসে ভাগ করে রাখেন, যাতে একটি দামেই সব ঠিক না হয়।"),
        },
        {
          title: B("Leave what you hold alone", "যা আছে, রেখে দেওয়া"),
          line: B("A good company at a high price can still be worth keeping. The price matters most when you buy.", "বেশি দামের ভালো কোম্পানিও রাখার মতো হতে পারে। দাম সবচেয়ে বেশি গুরুত্বপূর্ণ কেনার সময়।"),
        },
      ],
      lesson: LESSONS.price,
    });
  }

  const atRisk = f.hs.filter((h) => safetyOf(h)?.level === "risk" && !seriousCodes.has(h.code));
  if (atRisk.length) {
    const s = safetyOf(atRisk[0])!;
    careful.push({
      key: "dividend",
      tone: "fair",
      money: atRisk.reduce((a, h) => a + valueOf(h), 0),
      codes: atRisk.map((h) => h.code),
      title:
        atRisk.length === 1
          ? B(`The cash dividend on ${nameOf(atRisk[0])} may be at risk`, `${nameOf(atRisk[0])}-এর নগদ ডিভিডেন্ড ঝুঁকিতে থাকতে পারে`)
          : B(`The cash dividends on ${atRisk.length} of your shares may be at risk`, `আপনার ${atRisk.length}টি শেয়ারের নগদ ডিভিডেন্ড ঝুঁকিতে থাকতে পারে`),
      see: B(`${nameOf(atRisk[0])}: ${lowerFirst(s.line_en)}`, `${nameOf(atRisk[0])}: ${s.line_bn}`),
      why: B("A dividend paid out of shrinking profit is often the next thing to be cut.", "কমতে থাকা মুনাফা থেকে দেওয়া ডিভিডেন্ড প্রায়ই পরেরবার কমে যায়।"),
      ask: B("Do you hold it mainly for its dividend? Would it still make sense without one?", "এটি কি মূলত ডিভিডেন্ডের জন্য রেখেছেন? ডিভিডেন্ড না দিলেও কি রাখার মানে হয়?"),
      ways: [],
      lesson: LESSONS.dividend,
    });
  }

  if (f.n > 0 && f.n < 3) {
    careful.push({
      key: "few",
      tone: "bad",
      money: f.total,
      codes: [],
      title:
        f.n === 1
          ? B("All your money sits in one share", "আপনার সব টাকা একটি শেয়ারে")
          : B("All your money sits in two shares", "আপনার সব টাকা দুটি শেয়ারে"),
      see: B(`You own ${f.n} share${f.n === 1 ? "" : "s"}, worth ${takaGroup(f.total)}.`, `আপনার ${f.n}টি শেয়ার, মূল্য ${takaGroup(f.total)}।`),
      why: B("With so few shares, one company's bad news becomes your whole portfolio's bad news.", "এত কম শেয়ারে, একটি কোম্পানির খারাপ খবর পুরো পোর্টফোলিওর খারাপ খবর হয়ে যায়।"),
      ask: B("What happens to your money if one of these companies has a bad year?", "এর একটি কোম্পানির খারাপ বছর গেলে আপনার টাকার কী হবে?"),
      ways: [],
      lesson: LESSONS.howMany,
    });
  }

  const rank = { bad: 0, fair: 1, good: 2, neutral: 3 } as const;
  careful.sort((a, b) => rank[a.tone] - rank[b.tone] || b.money - a.money);
  // Every note shows now, each in its own section (the open page, 2026-11-30);
  // the three-a-list cap made sense for a separate card.
  const carefulOut: GuideItem[] = careful.map((c) => ({ ...c, topic: topicOf(c.key) }));
  const taken = new Set(carefulOut.map((c) => c.key));

  // ── Could be better ─────────────────────────────────────────────────────
  const better: Omit<GuideItem, "topic" | "money">[] = [];
  const businesses = inp.analysis.sectorSpread.length;
  if (f.n >= 3 && f.n < MIN_SHARES && !taken.has("few")) {
    better.push({
      key: "more",
      tone: "neutral",
      title: B("Room for a few more businesses", "আরও কয়েকটি ব্যবসার জায়গা আছে"),
      see: B(`You own ${f.n} shares in ${businesses} business${businesses === 1 ? "" : "es"}.`, `আপনার ${f.n}টি শেয়ার ${businesses}টি ব্যবসায়।`),
      why: B("Five or more good companies in different businesses make one bad year matter less.", "আলাদা আলাদা ব্যবসায় 5টি বা বেশি ভালো কোম্পানি থাকলে একটি খারাপ বছরের প্রভাব কমে।"),
      ask: B("Which kind of business that you don't own would you like to understand?", "আপনার নেই এমন কোন ব্যবসা আপনি বুঝতে চান?"),
      ways: [],
      lesson: LESSONS.howMany,
      codes: [],
    });
  }

  const payers = f.hs.filter(steadyPayer);
  const payPct = payers.reduce((a, h) => a + h.weightPct, 0);
  const cash = inp.pro.income.yearlyCash ?? 0;
  if (f.n >= 2 && payPct < 50 && !taken.has("dividend")) {
    better.push({
      key: "cash",
      tone: "neutral",
      title: B("More of your money could earn cash", "আপনার আরও টাকা নগদ আয় করতে পারে"),
      see:
        payers.length
          ? B(
              `${payers.length} of your ${f.n} shares pay a steady cash dividend${cash > 0 ? `. At last year's dividends all of them pay you about ${takaGroup(cash)} a year, before tax` : ""}.`,
              `আপনার ${f.n}টির মধ্যে ${payers.length}টি নিয়মিত নগদ ডিভিডেন্ড দেয়${cash > 0 ? `। গত বছরের ডিভিডেন্ড ধরে সবগুলো মিলে বছরে প্রায় ${takaGroup(cash)} দেয়, কর কাটার আগে` : ""}।`,
            )
          : B("None of your shares pays a steady cash dividend.", "আপনার কোনো শেয়ার নিয়মিত নগদ ডিভিডেন্ড দেয় না।"),
      why: B("Steady cash dividends pay you while you wait, and they show the profit is real.", "নিয়মিত নগদ ডিভিডেন্ড অপেক্ষার সময় আপনাকে টাকা দেয়, আর দেখায় মুনাফা সত্যি।"),
      ask: B("When you choose your next share, will a steady dividend matter to you?", "পরের শেয়ার বাছাইয়ের সময় নিয়মিত ডিভিডেন্ড কি আপনার কাছে গুরুত্বপূর্ণ হবে?"),
      ways: [],
      lesson: LESSONS.dividend,
      codes: [],
    });
  }

  const priceOnly = (lf?.items ?? []).filter((x) => x.kind === "price");
  if (priceOnly.length) {
    const down = priceOnly.reduce((a, x) => a + x.down, 0);
    const hs = priceOnly.map((x) => x.h);
    better.push({
      key: "calm",
      tone: "neutral",
      title:
        hs.length === 1
          ? B(`${nameOf(hs[0])} is down, but the company is still strong`, `${nameOf(hs[0])}-এর দাম কমেছে, কিন্তু কোম্পানি এখনো শক্তিশালী`)
          : B(`${hs.length} shares are down, but the companies are still strong`, `${hs.length}টি শেয়ারের দাম কমেছে, কিন্তু কোম্পানিগুলো এখনো শক্তিশালী`),
      see: B(
        `${names(hs).en} ${hs.length === 1 ? "is" : "are"} ${takaGroup(down)} below what you paid. Our checks still grade ${hs.length === 1 ? "it" : "them"} mostly strong or better, and profit hasn't fallen.`,
        `${names(hs).bn} আপনার কেনা দামের চেয়ে ${takaGroup(down)} নিচে। আমাদের যাচাইয়ে এখনো বেশ শক্তিশালী বা তার ওপরে, আর মুনাফা কমেনি।`,
      ),
      why: B(
        "A falling price is not the same as a failing company. Prices often move for reasons that have nothing to do with the business.",
        "দাম কমা মানেই কোম্পানি খারাপ হওয়া নয়। দাম প্রায়ই এমন কারণে ওঠে-নামে, যার সঙ্গে ব্যবসার কোনো সম্পর্ক নেই।",
      ),
      ask: B("Has anything changed in the business itself, or only in the price?", "ব্যবসায় কি কিছু বদলেছে, নাকি শুধু দাম?"),
      ways: [
        {
          title: B("Wait, and keep reading the results", "অপেক্ষা, আর ফল দেখে যাওয়া"),
          line: B("Some judge a strong company by its results, not its price, and let time do the work.", "কেউ কেউ শক্তিশালী কোম্পানিকে দাম দিয়ে নয়, ফল দিয়ে বিচার করেন, আর সময়কে কাজ করতে দেন।"),
        },
        {
          title: B("Add in parts, if they still trust it", "আস্থা থাকলে ভাগে ভাগে যোগ"),
          line: B(
            "Some add a little at a time while the price is low, but never past a quarter of their money in one share.",
            "কেউ কেউ দাম কম থাকতে অল্প অল্প করে যোগ করেন, তবে কখনো একটি শেয়ারে টাকার এক-চতুর্থাংশের বেশি নয়।",
          ),
        },
      ],
      lesson: LESSONS.falls,
      codes: hs.map((h) => h.code),
    });
  }

  const tiny = f.n >= 6 ? f.hs.filter((h) => h.weightPct < TINY_PCT) : [];
  if (tiny.length >= 2) {
    better.push({
      key: "tiny",
      tone: "neutral",
      title: B("Some parts are too small to matter", "কিছু অংশ এত ছোট যে প্রভাব নেই"),
      see: B(
        `${names(tiny).en} each hold under ${TINY_PCT}% of your money.`,
        `${names(tiny).bn}, প্রতিটিতে আপনার টাকার ${TINY_PCT}%-এর কম।`,
      ),
      why: B("A share that small barely moves your result, but it still needs your attention.", "এত ছোট শেয়ার আপনার ফলাফলে প্রায় কোনো প্রভাব ফেলে না, তবু নজর রাখতে হয়।"),
      ask: B("Would you rather follow fewer shares more closely?", "কম শেয়ার রেখে আরও কাছ থেকে নজর রাখা কি ভালো মনে হয়?"),
      ways: [],
      lesson: LESSONS.size,
      codes: tiny.map((h) => h.code),
    });
  }

  if (100 - f.gradedPct > 20) {
    const ungraded = f.hs.filter((h) => h.tierKey === "unscored");
    better.push({
      key: "unknown",
      tone: "neutral",
      title: B("Some of your shares are hard to judge", "আপনার কিছু শেয়ার বিচার করা কঠিন"),
      see: B(
        `We can't grade ${names(ungraded).en}: ${ungraded.length === 1 ? "its" : "their"} figures are missing or old.`,
        `${names(ungraded).bn}-এর গ্রেড দেওয়া যায়নি: তথ্য নেই বা পুরোনো।`,
      ),
      why: B("A company without recent accounts is hard for anyone to judge, including you.", "সাম্প্রতিক হিসাব না থাকলে কোম্পানি বিচার করা কারও পক্ষেই সহজ নয়, আপনার পক্ষেও না।"),
      ask: B("Do you know enough about it from your own reading?", "নিজে পড়ে কি এ সম্পর্কে যথেষ্ট জানেন?"),
      ways: [],
      lesson: LESSONS.good,
      codes: ungraded.map((h) => h.code),
    });
  }

  const betterOut: GuideItem[] = better.map((b) => ({ ...b, money: 0, topic: topicOf(b.key) }));
  const attention = carefulOut.slice(0, ATTENTION_MAX);
  const valueByCode = new Map(f.hs.map((h) => [h.code.toUpperCase(), valueOf(h)]));
  const attentionMoney = [...new Set(attention.flatMap((a) => a.codes.map((c) => c.toUpperCase())))].reduce(
    (a, c) => a + (valueByCode.get(c) ?? 0),
    0,
  );
  const lookMoney = [...new Set(carefulOut.flatMap((a) => a.codes.map((c) => c.toUpperCase())))].reduce(
    (a, c) => a + (valueByCode.get(c) ?? 0),
    0,
  );
  const value = f.hs.reduce((a, h) => a + valueOf(h), 0);
  const fine = questions.length - look;
  const calm: Bi | null =
    carefulOut.length || betterOut.length
      ? null
      : B(
          "Nothing stands out today. Your portfolio looks the way a careful investor would want it to.",
          "আজ আলাদা করে চোখে পড়ার মতো কিছু নেই। আপনার পোর্টফোলিও একজন সতর্ক বিনিয়োগকারী যেমন চান, তেমনই।",
        );

  return {
    grade: report.health.grade,
    word: report.health.word,
    tone: report.health.tone,
    line:
      look === 0
        ? B("All 5 checks look fine.", "5টি যাচাইই ঠিক আছে।")
        : B(`${fine} of 5 checks look fine.`, `5টির মধ্যে ${fine}টি যাচাই ঠিক আছে।`),
    look,
    fine,
    lookMoney,
    value,
    questions: questions.map((q) => ({
      ...q,
      careful: carefulOut.filter((c) => c.topic === q.key),
      better: betterOut.filter((b) => b.topic === q.key),
    })),
    careful: carefulOut,
    better: betterOut,
    attention,
    attentionMoney,
    calm,
    next: buildNext(inp, f, payPct, payers.length),
    status: buildStatus(inp, f, profitOf, safetyOf),
    shares: buildShares(inp, f, profitOf, safetyOf, steadyPayer),
  };
}

// ── The five questions ─────────────────────────────────────────────────────

function chapterOf(report: PortfolioReport, key: string): PfChapter | null {
  return report.areas.find((c) => c.key === key) ?? null;
}

function rowOf(report: PortfolioReport, chapter: string, row: string): PfRow | null {
  return chapterOf(report, chapter)?.rows.find((r) => r.key === row) ?? null;
}

function rowHead(report: PortfolioReport, chapter: string, row: string): Bi | null {
  return rowOf(report, chapter, row)?.headline ?? null;
}

function buildQuestions(
  inp: ReportInput,
  f: Facts,
  issue: ReturnType<typeof spreadIssue>,
  report: PortfolioReport,
): GuideQuestion[] {
  const companies = chapterOf(report, "companies");
  const spread = chapterOf(report, "spread");
  const prices = chapterOf(report, "prices");
  const watch = chapterOf(report, "watch");
  const pay = rowOf(report, "companies", "pay");
  const warn = rowOf(report, "watch", "warn");

  const cl = companiesLight(f);
  const pl = pricesLight(inp.analysis);
  const eff = Math.max(1, Math.round(inp.analysis.effectiveStocks));
  const secs = inp.analysis.sectorSpread.length;

  const spreadAnswer: Bi =
    f.n < 2
      ? B("All your money is in one share.", "আপনার সব টাকা একটি শেয়ারে।")
      : eff < f.n - 0.5 && f.top
        ? B(
            `Your ${f.n} shares count like ${Math.min(eff, f.n)}. ${nameOf(f.top)} alone holds ${pct(f.top.weightPct)} of your money.`,
            `আপনার ${f.n}টি শেয়ার ${Math.min(eff, f.n)}টির মতো কাজ করে। শুধু ${nameOf(f.top)}-এই আপনার টাকার ${pct(f.top.weightPct)}।`,
          )
        : B(
            `${f.n} shares in ${secs} business${secs === 1 ? "" : "es"}, and none holds more than ${pct(f.top?.weightPct ?? 0)} of your money.`,
            `${secs}টি ব্যবসায় ${f.n}টি শেয়ার, আর কোনোটিতেই টাকার ${pct(f.top?.weightPct ?? 0)}-এর বেশি নেই।`,
          );

  const warnTone: Tone = f.serious.length ? "bad" : f.amber > 0 ? "fair" : "good";
  const sectorOver = f.topSector && f.n > 1 && f.topSector.pct > SECTOR_FAIR_PCT;

  return [
    {
      key: "companies",
      id: "pf-t-companies",
      careful: [],
      better: [],
      title: B("Do you own good businesses?", "আপনার কোম্পানিগুলো কি ভালো ব্যবসা?"),
      tone: cl.tone,
      answer: rowHead(report, "companies", "strength") ?? B("We can't grade enough of your shares yet.", "আপনার যথেষ্ট শেয়ারের গ্রেড এখনো দেওয়া যায়নি।"),
      principle: B("Over the years, a share follows its business.", "বছরের পর বছর শেয়ারের দাম তার ব্যবসাকেই অনুসরণ করে।"),
      rows: (companies?.rows ?? []).filter((r) => r.key !== "pay"),
      lesson: LESSONS.good,
    },
    {
      key: "spread",
      id: "pf-t-spread",
      careful: [],
      better: [],
      title: B("Is your money spread out?", "আপনার টাকা কি ছড়িয়ে রাখা?"),
      tone: issue.kind === "none" ? "good" : issue.tone,
      answer: sectorOver && issue.kind === "sector"
        ? B(
            `${spreadAnswer.en} ${pct(f.topSector!.pct)} sits in ${sectorWord(f.topSector!.name).en}.`,
            `${spreadAnswer.bn} ${pct(f.topSector!.pct)} আছে ${sectorWord(f.topSector!.name).bn}-এ।`,
          )
        : spreadAnswer,
      principle: B("No single company should be able to decide your year.", "কোনো একটি কোম্পানি যেন একাই আপনার পুরো বছর ঠিক করে না দেয়।"),
      rows: spread?.rows ?? [],
      lesson: LESSONS.size,
    },
    {
      key: "prices",
      id: "pf-t-prices",
      careful: [],
      better: [],
      title: B("Are today's prices fair?", "আজকের দাম কি ন্যায্য?"),
      tone: pl.tone,
      answer: rowHead(report, "prices", "today") ?? B("We can't judge enough of your shares' prices yet.", "আপনার যথেষ্ট শেয়ারের দাম এখনো বিচার করা যায়নি।"),
      principle: B("A good company can still be a poor buy at too high a price.", "খুব বেশি দামে কিনলে ভালো কোম্পানিও খারাপ কেনা হতে পারে।"),
      rows: [...(prices?.rows ?? []), ...(report.loss?.rows ?? []).filter((r) => LOSS_ROWS.has(r.key))],
      lesson: LESSONS.price,
    },
    {
      key: "warnings",
      id: "pf-t-warnings",
      careful: [],
      better: [],
      title: B("Do you know the warnings?", "সতর্কতাগুলো কি জানেন?"),
      tone: warnTone,
      answer: warn?.headline ?? B("Nothing seriously wrong on any of your shares.", "আপনার কোনো শেয়ারে গুরুতর কিছু নেই।"),
      principle: B("A warning is worth reading before the price tells you.", "দাম জানিয়ে দেওয়ার আগেই সতর্কতাটি পড়ে নেওয়া ভালো।"),
      rows: (watch?.rows ?? []).filter((r) => r.key !== "sell"),
      lesson: LESSONS.warnings,
    },
    {
      key: "cash",
      id: "pf-t-cash",
      careful: [],
      better: [],
      title: B("Does your money earn cash while you wait?", "অপেক্ষার সময় কি আপনার টাকা নগদ আয় করছে?"),
      tone: pay?.tone ?? "neutral",
      answer: pay?.headline ?? B("None of your companies pays a regular cash dividend.", "আপনার কোনো কোম্পানি নিয়মিত নগদ ডিভিডেন্ড দেয় না।"),
      principle: B("Cash dividends show the profit is real, and pay you while you wait.", "নগদ ডিভিডেন্ড দেখায় মুনাফা সত্যি, আর অপেক্ষার সময় আপনাকে টাকাও দেয়।"),
      rows: pay ? [pay] : [],
      lesson: LESSONS.dividend,
    },
  ];
}

// ── Choosing your next share ───────────────────────────────────────────────

function buildNext(inp: ReportInput, f: Facts, payPct: number, payers: number): GuideNext {
  const bring: GuideNext["bring"] = [];
  const secs = inp.analysis.sectorSpread;
  const graded = f.gradedPct || 1;
  const goodShare = (f.goodPct / graded) * 100;

  if (f.n > 0 && secs.length < 6) {
    const owned = list(secs.slice(0, 4).map((s) => sectorWord(s.name)));
    const big = secs[0] && secs.length > 1 && secs[0].weightPct > 30;
    bring.push({
      key: "business",
      title: B("A business you don't own yet", "এমন ব্যবসা, যা এখনো আপনার নেই"),
      line: B(
        `You own ${owned.en}.${big ? ` ${sectorWord(secs[0].name).en} is already ${pct(secs[0].weightPct)} of your money.` : ""}`,
        `আপনার আছে ${owned.bn}।${big ? ` ${sectorWord(secs[0].name).bn}-এ ইতিমধ্যে আপনার টাকার ${pct(secs[0].weightPct)}।` : ""}`,
      ),
    });
  }
  if (f.n > 0 && payPct < 60) {
    bring.push({
      key: "cash",
      title: B("Cash every year", "প্রতি বছর নগদ ডিভিডেন্ড"),
      line: B(
        `${payers} of your ${f.n} shares pay cash steadily now.`,
        `এখন আপনার ${f.n}টির মধ্যে ${payers}টি নিয়মিত নগদ দেয়।`,
      ),
    });
  }
  if (f.weakPct > 10 || goodShare < 60) {
    bring.push({
      key: "strong",
      title: B("A company strong on our checks", "আমাদের যাচাইয়ে শক্তিশালী কোম্পানি"),
      line: B(
        "So more of your money sits in good businesses. Every company's page shows our grade.",
        "যাতে আপনার আরও টাকা ভালো ব্যবসায় থাকে। প্রতিটি কোম্পানির পেজে আমাদের গ্রেড আছে।",
      ),
    });
  }
  const pl = pricesLight(inp.analysis);
  if (pl.tone === "bad" || pl.tone === "fair") {
    bring.push({
      key: "price",
      title: B("A price that isn't stretched", "এমন দাম, যা বাড়াবাড়ি নয়"),
      line: B("Many of your shares already cost more than usual for what they earn.", "আপনার অনেক শেয়ারের দাম ইতিমধ্যে আয়ের তুলনায় স্বাভাবিকের চেয়ে বেশি।"),
    });
  }
  if (bring.length < 2) {
    bring.push({
      key: "understand",
      title: B("A company you understand", "এমন কোম্পানি, যা আপনি বোঝেন"),
      line: B("If you can't say in one sentence how it makes money, keep looking.", "কীভাবে আয় করে, তা এক বাক্যে বলতে না পারলে খোঁজা চালিয়ে যান।"),
    });
  }
  const shown = bring.slice(0, 3);

  const total = f.total;
  const size = total >= 20_000 ? { low: roundTo(total * 0.06, 1000), high: roundTo(total * 0.2, 1000) } : null;

  const first = shown[0]?.key;
  const look: GuideNext["look"] =
    first === "business"
      ? { href: "/sectors", label: B("See every business on the DSE", "ডিএসইর সব ব্যবসা দেখুন") }
      : first === "cash"
        ? { href: "/lists?ready=steady_dividends", label: B("Look at shares that pay cash every year", "প্রতি বছর নগদ দেয় এমন শেয়ার দেখুন") }
        : first === "strong"
          ? { href: "/dsestockranking", label: B("See the strongest companies", "সবচেয়ে শক্তিশালী কোম্পানিগুলো দেখুন") }
          : { href: "/lists", label: B("Look through our lists", "আমাদের তালিকাগুলো দেখুন") };

  return { bring: shown, size, look };
}

// ── Each share ─────────────────────────────────────────────────────────────

type ProfitOf = (h: HoldingInsight) => number | null;
type SafetyOf = (h: HoldingInsight) => { level: "safe" | "watch" | "risk"; line_en: string; line_bn: string } | null;

function nearDates(inp: ReportInput, h: HoldingInsight, within: number): { meeting: Bi | null; buyBy: Bi | null; record: Bi | null } {
  const code = h.code.toUpperCase();
  const m = inp.results.find((r) => r.code.toUpperCase() === code && r.days >= 0 && r.days <= within) ?? null;
  const ev = inp.glance.get(code)?.event ?? null;
  const buyBy =
    ev?.kind === "record" && ev.buy_by && ev.buy_days_left != null && ev.buy_days_left >= 0 && ev.buy_days_left <= within
      ? ev.buy_days_left === 0
        ? B("today", "আজ")
        : ev.buy_days_left === 1
          ? B("tomorrow", "আগামীকাল")
          : dayWords(ev.buy_by)
      : null;
  const record = ev && ev.days_left != null && ev.days_left >= 0 && ev.days_left <= 30 ? dayWords(ev.date) : null;
  const meeting = m ? (m.days === 0 ? B("today", "আজ") : m.days === 1 ? B("tomorrow", "আগামীকাল") : dayWords(m.date)) : null;
  return { meeting, buyBy, record };
}

/** Each share's one observation in the list: what we see, never what to do. */
function buildStatus(inp: ReportInput, f: Facts, profitOf: ProfitOf, safetyOf: SafetyOf): Record<string, PfStatus> {
  const out: Record<string, PfStatus> = {};
  for (const h of f.hs) {
    const code = h.code.toUpperCase();
    const serious = f.serious.find((s) => s.h.code === h.code);
    const profit = profitOf(h);
    const safety = safetyOf(h);
    const dates = nearDates(inp, h, NEAR_DAYS);
    const amber = inp.glance.get(code)?.warnings?.amber ?? 0;
    if (serious) {
      out[code] = { kind: "act", tone: "bad", word: B("Serious warning", "গুরুতর সতর্কতা"), why: serious.lines[0] };
    } else if (f.n > 1 && h.weightPct > ONE_SHARE_FAIR_PCT) {
      out[code] = {
        kind: "act",
        tone: h.weightPct > ONE_SHARE_BAD_PCT ? "bad" : "fair",
        word: B(`Big part of your money · ${pct(h.weightPct)}`, `আপনার টাকার বড় অংশ · ${pct(h.weightPct)}`),
        why: B("If it has a bad year, your whole portfolio feels it.", "এর খারাপ বছর গেলে পুরো পোর্টফোলিওতে লাগে।"),
      };
    } else if (h.tierKey === "weak") {
      const on = weakChecks(h);
      out[code] = {
        kind: "act",
        tone: "fair",
        word: B("Weak company", "দুর্বল কোম্পানি"),
        why: on ? B(`We grade it mostly weak: weak on ${on.en}.`, `আমরা একে বেশ দুর্বল ধরি: ${on.bn}-এ দুর্বল।`) : B("We grade it mostly weak.", "আমরা একে বেশ দুর্বল ধরি।"),
      };
    } else if (profit != null && profit <= -25) {
      out[code] = {
        kind: "act",
        tone: "fair",
        word: B("Profit falling", "মুনাফা কমছে"),
        why: B(`Its profit is down ${Math.round(-profit)}% on last year.`, `গত বছরের তুলনায় এর মুনাফা ${Math.round(-profit)}% কম।`),
      };
    } else if (safety?.level === "risk") {
      out[code] = { kind: "act", tone: "fair", word: B("Dividend may be cut", "ডিভিডেন্ড কমতে পারে"), why: B(safety.line_en, safety.line_bn) };
    } else if (dates.meeting) {
      out[code] = {
        kind: "watch",
        tone: "neutral",
        word: B(`Results ${dates.meeting.en === "today" || dates.meeting.en === "tomorrow" ? dates.meeting.en : `on ${dates.meeting.en}`}`, `ফল ${dates.meeting.bn}`),
        why: B("Its results come out soon. See whether they change the picture.", "এর আর্থিক ফল শিগগির আসছে। ছবিটা বদলায় কি না, দেখে নিন।"),
      };
    } else if (dates.buyBy) {
      out[code] = {
        kind: "watch",
        tone: "neutral",
        word: B(`Last day to buy: ${dates.buyBy.en}`, `কেনার শেষ দিন: ${dates.buyBy.bn}`),
        why: B("Shares held at the end of this day get its dividend.", "এই দিন শেষে যাদের কাছে শেয়ার থাকবে, তারাই ডিভিডেন্ড পাবে।"),
      };
    } else if (amber > 0) {
      out[code] = {
        kind: "watch",
        tone: "fair",
        word: B("Something to check", "একটি বিষয় দেখে নিন"),
        why: B("We found a smaller thing worth a look on its page.", "এর পেজে দেখার মতো একটি ছোট বিষয় পেয়েছি।"),
      };
    } else {
      out[code] = { kind: "ok", tone: "good", word: B("Nothing new", "নতুন কিছু নেই"), why: null };
    }
  }
  return out;
}

/** "Thinking about this share": reasons both ways, and the question. */
function buildShares(
  inp: ReportInput,
  f: Facts,
  profitOf: ProfitOf,
  safetyOf: SafetyOf,
  steadyPayer: (h: HoldingInsight) => boolean,
): Record<string, GuideShare> {
  const out: Record<string, GuideShare> = {};
  for (const h of f.hs) {
    const code = h.code.toUpperCase();
    const keep: Bi[] = [];
    const again: Bi[] = [];
    const profit = profitOf(h);
    const safety = safetyOf(h);
    const tier = tierWord(h.tierKey);
    const y = inp.priceMap.get(code)?.div_yield_pct ?? null;

    if ((h.tierKey === "excellent" || h.tierKey === "good") && tier) keep.push(B(`We grade it “${tier.en}”.`, `আমরা একে “${tier.bn}” ধরি।`));
    if (steadyPayer(h)) keep.push(B("It has paid cash steadily.", "এটি নিয়মিত নগদ ডিভিডেন্ড দিয়েছে।"));
    if (y != null && y >= 4) keep.push(B(`It pays about ${y.toFixed(1)}% a year in cash at today's price.`, `আজকের দামে এটি বছরে প্রায় ${y.toFixed(1)}% নগদ দেয়।`));
    if (profit != null && profit >= 10) keep.push(B(`Its profit is up ${Math.round(profit)}% on last year.`, `গত বছরের তুলনায় এর মুনাফা ${Math.round(profit)}% বেশি।`));
    if (h.valuationNow === "cheap") keep.push(B("Its price is low for what it earns.", "আয়ের তুলনায় এর দাম কম।"));

    const serious = f.serious.find((s) => s.h.code === h.code);
    if (serious) again.push(...serious.lines.slice(0, 2));
    if (h.tierKey === "weak") {
      const on = weakChecks(h);
      again.push(on ? B(`We grade it mostly weak: weak on ${on.en}.`, `আমরা একে বেশ দুর্বল ধরি: ${on.bn}-এ দুর্বল।`) : B("We grade it mostly weak.", "আমরা একে বেশ দুর্বল ধরি।"));
    }
    if (h.tierKey === "unscored") again.push(B("We can't grade it: its figures are missing or old.", "এর গ্রেড দেওয়া যায়নি: তথ্য নেই বা পুরোনো।"));
    else if (h.staleData) again.push(B("Its latest accounts are 2 or more years old.", "এর সর্বশেষ হিসাব 2 বছর বা তার বেশি পুরোনো।"));
    if (profit != null && profit <= -10) again.push(B(`Its profit is down ${Math.round(-profit)}% on last year.`, `গত বছরের তুলনায় এর মুনাফা ${Math.round(-profit)}% কম।`));
    if (safety?.level === "risk") again.push(B(`Its dividend may be at risk: ${lowerFirst(safety.line_en)}`, `এর ডিভিডেন্ড ঝুঁকিতে থাকতে পারে: ${safety.line_bn}`));
    if (h.valuationNow === "expensive") again.push(B("Its price is high for what it earns.", "আয়ের তুলনায় এর দাম বেশি।"));
    else if (h.rangePos != null && h.rangePos > 0.85) again.push(B("Its price is near the top of its year.", "এর দাম বছরের সর্বোচ্চের কাছে।"));
    if (f.n > 1 && h.weightPct > ONE_SHARE_FAIR_PCT) again.push(B(`It holds ${pct(h.weightPct)} of your money.`, `এতে আপনার টাকার ${pct(h.weightPct)}।`));

    const dates = nearDates(inp, h, 14);
    const change: Bi[] = [];
    if (dates.meeting) change.push(B(`Its results, due ${dates.meeting.en}.`, `এর আর্থিক ফল, ${dates.meeting.bn}।`));
    if (dates.record) change.push(B(`Its record date, ${dates.record.en}.`, `এর রেকর্ড ডেট, ${dates.record.bn}।`));
    if (!change.length) change.push(B("Its next results.", "এর পরের আর্থিক ফল।"));

    const down = h.pnlPct != null && h.pnlPct < 0;
    out[code] = {
      ask: h.ltp != null ? B(`Would you buy it today, at ${money(h.ltp)}?`, `আজ ${money(h.ltp)} দামে কি এটি কিনতেন?`) : B("Would you buy it today?", "আজ কি এটি কিনতেন?"),
      askLine: down
        ? B(
            "If not, ask yourself why you still hold it. What you paid doesn't decide what happens next.",
            "না হলে নিজেকে জিজ্ঞেস করুন, কেন এখনো রেখেছেন। আপনি কত দিয়ে কিনেছেন, তা দিয়ে সামনে কী হবে ঠিক হয় না।",
          )
        : B(
            "If not, ask yourself what you are waiting for. The rise so far doesn't decide what happens next.",
            "না হলে নিজেকে জিজ্ঞেস করুন, কীসের অপেক্ষায় আছেন। এ পর্যন্ত যতটা বেড়েছে, তা দিয়ে সামনে কী হবে ঠিক হয় না।",
          ),
      keep: keep.slice(0, 3),
      again: again.slice(0, 3),
      change,
    };
  }
  return out;
}
