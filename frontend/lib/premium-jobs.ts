/**
 * What Premium is, said the same way everywhere (2026-10-29, the Free vs
 * Premium plan — https://claude.ai/artifact/EBvHXBmDvaZNFdbczRLRyg).
 *
 * The rule: facts are free, our judgement is Premium. Premium is sold as three
 * jobs, and every lock names the one it belongs to:
 *  - understand: the reasoning on any share (the report's answers, fair value,
 *    what a result or dividend means);
 *  - find: whole lists of shares worth a look (signals, Picked for you,
 *    the research reports, the screener on your own terms);
 *  - watch: your shares checked every day (the watcher, portfolio analysis,
 *    what to buy next, more alerts and portfolios).
 *
 * A plain module (no "use client") so server components can read it.
 */

export type Bi = { en: string; bn: string };
export type Job = "understand" | "find" | "watch";

/** The one sentence: on every lock's page, the footer and /premium. */
// "Look free, act Premium" (2026-12-05, the four-jobs plan): every fact can
// be looked at for free; Premium tells you what to do and brings it to you.
export const PREMIUM_RULE: Bi = {
  en: "Look for free. Premium tells you what to do.",
  bn: "দেখা ফ্রি। করণীয় জানায় প্রিমিয়াম।",
};

export const JOBS: Record<Job, { name: Bi; line: Bi }> = {
  understand: {
    name: { en: "Understand", bn: "বুঝুন" },
    line: { en: "Why we say it, on any share", bn: "যেকোনো শেয়ারে আমাদের মূল্যায়নের কারণ" },
  },
  find: {
    name: { en: "Find", bn: "খুঁজুন" },
    line: { en: "Whole lists of shares worth a look", bn: "দেখার মতো শেয়ারের পুরো তালিকা" },
  },
  watch: {
    // "Alerts", not "Watch": Watch is the share's button (2026-11-25).
    name: { en: "Alerts", bn: "অ্যালার্ট" },
    line: { en: "Your shares checked every day", bn: "প্রতিদিন আপনার শেয়ারে নজরদারি" },
  },
};

/**
 * What each job does, in easy words, for a reader who has never paid for
 * anything like it (the closed `AnswerLock` card): one or two sentences and
 * three short things you get. Facts only — no advice, no performance claims.
 */
export const JOB_EXPLAIN: Record<Job, { what: Bi; gets: Bi[] }> = {
  understand: {
    what: {
      en: "We read the company's results, notices and price history for you, and explain in plain words what they mean: is the price fair, is the dividend safe, and what to keep an eye on.",
      bn: "কোম্পানির আর্থিক ফল, নোটিশ ও দামের ইতিহাস আমরা আপনার হয়ে পড়ি এবং সহজ ভাষায় এর অর্থ বুঝিয়ে বলি: দাম ন্যায্য কি না, ডিভিডেন্ড নিরাপদ কি না, আর কোন দিকে নজর রাখা দরকার।",
    },
    gets: [
      { en: "Answers in plain words", bn: "সহজ ভাষায় উত্তর" },
      { en: "Updated every trading day", bn: "প্রতি কার্যদিবসে হালনাগাদ" },
      { en: "On every DSE share", bn: "ডিএসইর সব শেয়ারে" },
    ],
  },
  find: {
    what: {
      en: "We check every company on the DSE each day and show you the full list of shares that pass, with the reason each one is there.",
      bn: "আমরা প্রতিদিন ডিএসইর সব কোম্পানি যাচাই করি। যেগুলো সব মানদণ্ডে উত্তীর্ণ হয়, তার পূর্ণ তালিকা দেখাই, প্রতিটি কেন তালিকায় আছে তার কারণসহ।",
    },
    gets: [
      { en: "The full list, not just 3", bn: "শুধু 3টি নয়, পুরো তালিকা" },
      { en: "Why each share is there", bn: "প্রতিটি শেয়ার কেন আছে" },
      { en: "Checked every trading day", bn: "প্রতি কার্যদিবসে পরীক্ষা" },
    ],
  },
  watch: {
    what: {
      en: "We look after your shares every trading day: we tell you when something changes, check your portfolio five ways, and show what needs your attention, so you don't have to search for it yourself.",
      bn: "প্রতি কার্যদিবসে আমরা আপনার শেয়ারে নজর রাখি: কিছু বদলালে জানাই, পাঁচটি দিক থেকে পোর্টফোলিও পরীক্ষা করি এবং কোথায় মনোযোগ দেওয়া দরকার তা দেখাই। আপনাকে নিজে খুঁজতে হয় না।",
    },
    gets: [
      { en: "Checked after every trading day", bn: "প্রতিদিন লেনদেন শেষে পরীক্ষা" },
      { en: "A notification when it matters", bn: "জরুরি খবরে নোটিফিকেশন" },
      { en: "What needs your attention", bn: "কোথায় নজর দেবেন" },
    ],
  },
};

export const JOB_ORDER: Job[] = ["understand", "find", "watch"];
