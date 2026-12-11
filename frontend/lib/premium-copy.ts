/**
 * Every word on /premium, in English and everyday Bengali. A plain module so
 * the server page can build its FAQ JSON-LD from the same English the body
 * shows. One language per page (2026-10-28): the body renders each pair with
 * `<T>`, so the reader sees only their language. Western digits in Bengali.
 *
 * 2026-11-18 (user: "everything sounds abstract. give a simple list like
 * portfolio analysis, unlimited watchlist, access to stock analysis, dividend
 * calendar, buy list, stock screener, stock compare … a simple easy to
 * understand page"; mockup https://claude.ai/artifact/XoHEdTVdEaEuFCwJYLXD7q
 * v4): ONE list of what Premium gives (`FEATURES`, each with one plain line).
 * Since 2026-11-26 the plans come first, then the list, then three questions
 * (see `HERO`). No refund line on this page (user decision, 2026-11-18). A new
 * Premium feature is a new row in `FEATURES`; keep each line to one sentence.
 * Limits say "as many as you want", never "unlimited" (the hard caps are 200
 * shares followed and 50 alerts).
 */
import { LOWEST_PRICE } from "@/lib/premium-plans";
import { MAX_COMPARE } from "@/lib/compare";
import { FREE_WEEK_OFFERED } from "@/lib/free-week";

export type Bi = { en: string; bn: string };

const MAX_PORTFOLIOS = 6;

/** 2026-11-26 (user: "bring price table to top. after that a simple premium
 *  feature list"; mockup https://claude.ai/artifact/AWU7kotVBn4cDA65Uao1kg):
 *  the page opens on the two plans and one button, then a plain list of what
 *  Premium opens, then the questions. Paying happens in a sheet
 *  (`PaySheet`). */
export const HERO = {
  eyebrow: { en: "TopStockBD Premium", bn: "TopStockBD প্রিমিয়াম" },
  title: { en: "Choose your Premium plan", bn: "আপনার প্রিমিয়াম প্ল্যান বেছে নিন" },
  lead: {
    en: "What to buy, when to think about selling, every company analysed, and your shares watched every day. Pay by bKash, Nagad or bank.",
    bn: "কোন শেয়ার কেনার উপযোগী, কখন বিক্রির কথা ভাবা দরকার, প্রতিটি কোম্পানির বিশ্লেষণ এবং প্রতিদিন আপনার শেয়ারে নজরদারি। পেমেন্ট করা যায় বিকাশ, নগদ বা ব্যাংকে।",
  },
} as const;

/** The ticks under the plan button. */
export const PROMISES: Bi[] = [
  { en: "Never renews by itself", bn: "নিজে থেকে নবায়ন হয় না" },
  { en: "bKash, Nagad or bank", bn: "বিকাশ, নগদ বা ব্যাংক" },
  { en: "Starts the moment you pay", bn: "পেমেন্ট করলেই চালু" },
];

export type FeatureKey =
  | "sell" | "analysis" | "portfolio" | "dividends" | "buylist" | "screener"
  | "compare" | "alerts" | "news" | "foryou" | "research" | "portfolios" | "ranking";

/** One row of "What you get": the name and one short line. No "Free: …" tag
 *  since 2026-11-26 (the list says what Premium opens, nothing more). */
export interface Feature {
  key: FeatureKey;
  name: Bi;
  line: Bi;
}

export const FEATURES: Feature[] = [
  {
    key: "buylist",
    name: { en: "Buy List", bn: "কেনার তালিকা" },
    line: {
      en: "The whole list of companies we would own, and how to buy each today: now, in parts, or wait for a price.",
      bn: "দীর্ঘমেয়াদে রাখার উপযোগী কোম্পানির পূর্ণ তালিকা, সঙ্গে আজকের দামে প্রতিটি কেনার উপায়: এখনই, ধাপে ধাপে, নাকি দাম কমার অপেক্ষায়।",
    },
  },
  {
    key: "sell",
    name: { en: "Sell alerts", bn: "বিক্রির সতর্কতা" },
    line: {
      en: "When a share you own gets weaker, its price runs high, or it grows past a quarter of your money, we tell you the same evening, with the ways investors handle it.",
      bn: "আপনার কোনো শেয়ারের কোম্পানি দুর্বল হলে, দাম বেশি বেড়ে গেলে বা শেয়ারটি আপনার বিনিয়োগের এক-চতুর্থাংশ ছাড়ালে সেদিন সন্ধ্যায়ই জানানো হয়। সঙ্গে থাকে বিনিয়োগকারীরা এমন অবস্থায় কী কী পথ নেন।",
    },
  },
  {
    key: "analysis",
    name: { en: "Stock analysis", bn: "শেয়ারের বিশ্লেষণ" },
    line: {
      en: "Our full analysis of every DSE share, kept up to date: how strong the company is, what its price is worth, what could go wrong, and what changed since you last looked.",
      bn: "ডিএসইর প্রতিটি শেয়ারের পূর্ণ ও হালনাগাদ বিশ্লেষণ: কোম্পানি কতটা শক্তিশালী, ন্যায্য দাম কত, কী ঝুঁকি আছে এবং শেষবার দেখার পর কী বদলেছে।",
    },
  },
  {
    // 2026-12-06, the Premium ranking plan: our grade in order is Premium.
    key: "ranking",
    name: { en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" },
    line: {
      en: "Every DSE company in order of how strong its business is, with the four checks behind each, updated after every close.",
      bn: "ব্যবসার শক্তি অনুযায়ী ডিএসইর সব কোম্পানির ক্রম, প্রতিটির পেছনের চারটি মানদণ্ডসহ। প্রতিদিন লেনদেন শেষে হালনাগাদ হয়।",
    },
  },
  {
    key: "compare",
    name: { en: "Stock compare", bn: "শেয়ার তুলনা" },
    line: {
      en: `Up to ${MAX_COMPARE} shares side by side, with our analysis of each.`,
      bn: `${MAX_COMPARE}টি পর্যন্ত শেয়ার পাশাপাশি তুলনা, প্রতিটির বিশ্লেষণসহ।`,
    },
  },
  {
    key: "screener",
    name: { en: "Lists by what you want", bn: "আপনি যা চান, সেই তালিকা" },
    line: {
      en: "16 ready lists, from good cash dividends to the 52-week low, with a daily alert on the ones you watch.",
      bn: "ভালো নগদ ডিভিডেন্ড থেকে 52 সপ্তাহের সর্বনিম্ন দাম পর্যন্ত 16টি তৈরি তালিকা। যে তালিকায় নজর রাখেন, তার প্রতিদিনের অ্যালার্ট পাবেন।",
    },
  },
  {
    key: "foryou",
    name: { en: "Based on your shares", bn: "আপনার শেয়ার দেখে বাছাই" },
    line: {
      en: "Companies picked to match the shares you own and follow.",
      bn: "আপনার কেনা ও ওয়াচলিস্টের শেয়ারের সঙ্গে মিলিয়ে বাছাই করা কোম্পানি।",
    },
  },
  {
    key: "research",
    name: { en: "Research reports", bn: "গবেষণা রিপোর্ট" },
    line: {
      en: "Six reports on the whole market: companies in trouble, auditor warnings, who is buying, and more.",
      bn: "পুরো বাজার নিয়ে 6টি রিপোর্ট: সমস্যায় থাকা কোম্পানি, নিরীক্ষকের সতর্কতা, কারা শেয়ার কিনছেন এবং আরও অনেক কিছু।",
    },
  },
  {
    key: "portfolio",
    name: { en: "Portfolio analysis", bn: "পোর্টফোলিও বিশ্লেষণ" },
    line: {
      en: "A full check of your shares every day: which ones need a look, why, and the ways to handle them.",
      bn: "প্রতিদিন আপনার শেয়ারের পূর্ণ মূল্যায়ন: কোনগুলোতে নজর দেওয়া দরকার, কেন, এবং পরিস্থিতি সামলানোর কী কী পথ আছে।",
    },
  },
  {
    key: "portfolios",
    name: { en: "More portfolios", bn: "আরও পোর্টফোলিও" },
    line: {
      en: `Up to ${MAX_PORTFOLIOS} portfolios, and a yearly statement of your trades and dividends.`,
      bn: `${MAX_PORTFOLIOS}টি পর্যন্ত পোর্টফোলিও, সঙ্গে লেনদেন ও ডিভিডেন্ডের বার্ষিক বিবরণী।`,
    },
  },
  {
    key: "news",
    name: { en: "Updates on your shares", bn: "আপনার শেয়ারের খবর" },
    line: {
      en: "Results, warnings and dates on your shares, what they mean, a push the same evening and a short brief at 9 AM.",
      bn: "আপনার শেয়ারের আর্থিক ফল, সতর্কতা ও গুরুত্বপূর্ণ তারিখ, সঙ্গে এর অর্থ। খবর ফোনে পৌঁছায় সেদিন সন্ধ্যায়, আর সকাল 9টায় আসে সংক্ষিপ্ত ব্রিফ।",
    },
  },
  {
    key: "alerts",
    name: { en: "Watch rules and price alerts", bn: "নজরের নিয়ম ও দামের অ্যালার্ট" },
    line: {
      en: "As many as you want: a grade drop, a 5% fall, a dividend cut, the last day to buy. We tell you the same evening.",
      bn: "যতগুলো চান: গ্রেড কমলে, এক দিনে দাম 5% পড়লে, ডিভিডেন্ড কমলে বা কেনার শেষ দিন এলে। আমরা সেদিন সন্ধ্যায়ই জানাই।",
    },
  },
  {
    key: "dividends",
    name: { en: "Dividend calendar", bn: "ডিভিডেন্ড ক্যালেন্ডার" },
    line: {
      en: "Every dividend coming up, what your own shares will get, and a reminder on the last day to buy.",
      bn: "আসন্ন সব ডিভিডেন্ড, আপনার শেয়ারে কত টাকা আসছে, এবং কেনার শেষ দিনে রিমাইন্ডার।",
    },
  },
];

export const SECTIONS = {
  list: { en: "What you get", bn: "যা যা পাবেন" },
  listNote: { en: "Both plans open everything below.", bn: "দুটি প্ল্যানেই নিচের সব সুবিধা পাবেন।" },
  orQuarter: { en: `Or ৳${LOWEST_PRICE} for 3 months.`, bn: `অথবা 3 মাসের জন্য ৳${LOWEST_PRICE}।` },
  faq: { en: "Questions", bn: "প্রশ্ন" },
  help: { en: "A problem with a payment?", bn: "পেমেন্টে কোনো সমস্যা?" },
  helpLead: {
    en: "Sent money but Premium did not start, or sent the wrong amount? Tell us here, or email us.",
    bn: "টাকা পাঠানোর পরও প্রিমিয়াম চালু হয়নি, বা ভুল অঙ্ক পাঠিয়েছেন? এখানে জানান অথবা ইমেইল করুন।",
  },
  promises: { en: "How you pay", bn: "পেমেন্টের উপায়" },
  payments: { en: "Your payments", bn: "আপনার পেমেন্ট" },
} as const;

const ALL_FAQS: { q: Bi; a: Bi; freeWeek?: boolean }[] = [
  {
    freeWeek: true,
    q: { en: "Can I try it free first?", bn: "কেনার আগে কি বিনা খরচে দেখা যায়?" },
    a: {
      en: "Yes. Every account that has never had Premium can open all of it free for 7 days, once. There is no card and nothing to cancel: it simply ends. If you buy a plan during those days, the plan starts after them.",
      bn: "হ্যাঁ। যে অ্যাকাউন্টে আগে কখনো প্রিমিয়াম ছিল না, সেখানে একবার 7 দিন প্রিমিয়ামের সবকিছু বিনা খরচে ব্যবহার করা যায়। কোনো কার্ড লাগে না, বাতিলও করতে হয় না: মেয়াদ শেষে নিজেই বন্ধ হয়ে যায়। এর মধ্যে প্ল্যান কিনলে তা শুরু হবে ফ্রি দিনগুলো শেষ হওয়ার পর।",
    },
  },
  {
    q: { en: "Does it renew by itself?", bn: "নিজে থেকে কি নবায়ন হয়?" },
    a: {
      en: "No. Nothing is ever taken from your account. A few days before your plan ends we remind you, and you pay again only if you want to.",
      bn: "না। আপনার অ্যাকাউন্ট থেকে কখনো স্বয়ংক্রিয়ভাবে টাকা কাটা হয় না। মেয়াদ শেষের কয়েক দিন আগে আমরা মনে করিয়ে দিই; আপনি চাইলে তবেই আবার পেমেন্ট করবেন।",
    },
  },
  {
    q: { en: "What happens when my plan ends?", bn: "মেয়াদ শেষ হলে কী হবে?" },
    a: {
      en: "Your account goes back to the free plan. The shares you follow and your alerts stay. You just can't add more than the free limits.",
      bn: "অ্যাকাউন্ট ফ্রি প্ল্যানে ফিরে যায়। ওয়াচলিস্টের শেয়ার ও অ্যালার্ট যেমন ছিল তেমনই থাকে; শুধু ফ্রি সীমার বেশি নতুন কিছু যোগ করা যাবে না।",
    },
  },
  {
    q: { en: "Is this investment advice?", bn: "এটি কি বিনিয়োগ পরামর্শ?" },
    a: {
      en: "No. Everything on TopStockBD is information built from what companies publish. Please check a share yourself before you buy or sell.",
      bn: "না। TopStockBD-র সব তথ্য কোম্পানির প্রকাশিত হিসাব থেকে তৈরি। কেনা-বেচার আগে শেয়ারটি নিজে একবার যাচাই করে নিন।",
    },
  },
];

/** The Premium page's questions (the free-week one only while it is offered). */
export const FAQS: { q: Bi; a: Bi }[] = ALL_FAQS.filter((f) => FREE_WEEK_OFFERED || !f.freeWeek).map(({ q, a }) => ({ q, a }));
