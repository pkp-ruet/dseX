/**
 * The four stops of the Explore page (2026-12-06, user: "the explore page needs
 * to be more organized, guided and stand out looking", then "Yes, build it" on
 * https://claude.ai/artifact/2DdZTE5jC4gAyMfV5DsNuA). The top panel's four
 * choices, the route and the stop headings all read this list. `id` is the
 * section's anchor (`#research` is where a research report's eyebrow lands).
 * Plain data: server-safe.
 */
export type Bi = { en: string; bn: string };
export type StopTone = "picks" | "wants" | "around" | "check";

export interface Stop {
  id: string;
  tone: StopTone;
  /** The route's name for it. */
  short: Bi;
  /** One line under it on the route (desktop). */
  line: Bi;
  /** The top panel's choice: the reader's own words. */
  choice: Bi;
  /** One line under the choice. */
  choiceLine: Bi;
}

export const STOPS: Stop[] = [
  {
    id: "start",
    tone: "picks",
    short: { en: "Our picks", bn: "আমাদের বাছাই" },
    line: { en: "What we'd buy now", bn: "এখন আমরা যা কিনতাম" },
    choice: { en: "Show me what to buy", bn: "কী কিনব, দেখান" },
    choiceLine: { en: "Companies we already checked for you", bn: "যে কোম্পানিগুলো আমরা যাচাই করে রেখেছি" },
  },
  {
    id: "wants",
    tone: "wants",
    short: { en: "What you want", bn: "আপনি যা চান" },
    line: { en: "Six kinds of share", bn: "ছয় ধরনের শেয়ার" },
    choice: { en: "I know what I want from a share", bn: "শেয়ারে কী চাই, আমি জানি" },
    choiceLine: { en: "Cash, a low price, growing profit…", bn: "নগদ ডিভিডেন্ড, কম দাম, বাড়তি মুনাফা…" },
  },
  {
    id: "around",
    tone: "around",
    short: { en: "Look around", bn: "ঘুরে দেখুন" },
    line: { en: "Everything, free", bn: "সবকিছু, ফ্রি" },
    choice: { en: "Let me look around", bn: "নিজে ঘুরে দেখি" },
    choiceLine: { en: "Every company, sector and new result", bn: "সব কোম্পানি, সেক্টর আর নতুন ফলাফল" },
  },
  {
    id: "research",
    tone: "check",
    short: { en: "Check first", bn: "আগে যাচাই" },
    line: { en: "Before you buy", bn: "কেনার আগে" },
    choice: { en: "Check a share before I buy", bn: "কেনার আগে শেয়ার যাচাই করি" },
    choiceLine: { en: "Who is in trouble, and auditor warnings", bn: "কে সমস্যায় আছে, আর নিরীক্ষকের সতর্কতা" },
  },
];
