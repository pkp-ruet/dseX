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
    line: { en: "What we'd buy now", bn: "এখন কেনার উপযোগী শেয়ার" },
    choice: { en: "Show me what to buy", bn: "কেনার মতো শেয়ার দেখান" },
    choiceLine: { en: "Companies we already checked for you", bn: "আমাদের বাছাই করা কোম্পানি" },
  },
  {
    id: "wants",
    tone: "wants",
    short: { en: "What you want", bn: "আপনার প্রত্যাশা" },
    line: { en: "Six kinds of share", bn: "ছয় ধরনের শেয়ার" },
    choice: { en: "I know what I want from a share", bn: "নিজের প্রত্যাশা অনুযায়ী খুঁজুন" },
    choiceLine: { en: "Cash, a low price, growing profit…", bn: "নগদ ডিভিডেন্ড, কম দাম, বাড়তি মুনাফা…" },
  },
  {
    id: "around",
    tone: "around",
    short: { en: "Look around", bn: "ঘুরে দেখুন" },
    line: { en: "Everything, free", bn: "সবকিছু ফ্রি" },
    choice: { en: "Let me look around", bn: "নিজে ঘুরে দেখুন" },
    choiceLine: { en: "Every company, sector and new result", bn: "সব কোম্পানি, সেক্টর ও নতুন আর্থিক ফল" },
  },
  {
    id: "research",
    tone: "check",
    short: { en: "Check first", bn: "আগে যাচাই করুন" },
    line: { en: "Before you buy", bn: "কেনার আগে" },
    choice: { en: "Check a share before I buy", bn: "কেনার আগে শেয়ার যাচাই করুন" },
    choiceLine: { en: "Who is in trouble, and auditor warnings", bn: "কোন কোম্পানি সমস্যায়, আর নিরীক্ষকের সতর্কতা" },
  },
];
