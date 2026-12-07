import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip } from "../build";

export const ADV_6: Lesson = {
  id: "adv-6",
  path: "advanced",
  n: 6,
  slug: LESSON_SLUGS["adv-6"],
  title: l("Warning signs before a company goes bad", "কোম্পানি খারাপ হওয়ার আগের সংকেত"),
  seoTitle: l("Warning signs before a DSE company goes bad: 10 to watch", "ডিএসইর কোম্পানি খারাপ হওয়ার আগের 10টি সংকেত"),
  summary: l(
    "Companies rarely fail overnight. These are the signs that usually come first, from the auditor, the DSE and the accounts, and what to do when you see one.",
    "কোনো কোম্পানির অবস্থা সাধারণত রাতারাতি খারাপ হয় না। নিরীক্ষক, ডিএসই ও আর্থিক হিসাব থেকে আগেভাগে যে সংকেতগুলো পাওয়া যায়, আর তা চোখে পড়লে করণীয় কী, জানুন এই লেখায়।",
  ),
  minutes: 9,
  checked: "2026-11-25",
  keywords: l(
    "red flags stocks Bangladesh, going concern, qualified audit opinion, Z category, DSE price query, sponsor 30 percent",
    "শেয়ারের বিপদ সংকেত, চালু থাকা নিয়ে সংশয়, শর্তসাপেক্ষ নিরীক্ষা মতামত, Z ক্যাটাগরি, ডিএসইর কারণ জানতে চাওয়া, উদ্যোক্তাদের 30 শতাংশ",
  ),
  outcomes: [
    l("The signs that come from the auditor and the DSE", "নিরীক্ষক আর ডিএসই থেকে আসা সংকেত"),
    l("The signs hidden in the accounts", "আর্থিক হিসাবে লুকানো সংকেত"),
    l("What to do when you see one", "সংকেত দেখলে করণীয়"),
  ],
  sections: [
    {
      heading: l("The loudest signs", "সবচেয়ে স্পষ্ট সংকেত"),
      blocks: [
        list(
          ["**Going concern doubt.** The auditor doubts the company can keep running.", "**চালু থাকা নিয়ে সংশয়।** কোম্পানিটি চালু থাকতে পারবে কি না, তা নিয়ে নিরীক্ষক সন্দেহ প্রকাশ করেছেন।"],
          ["**A serious qualified opinion.** The auditor could not accept a large part of the accounts.", "**গুরুতর শর্তসাপেক্ষ মতামত।** নিরীক্ষক হিসাবের বড় একটি অংশ মেনে নিতে পারেননি।"],
          ["**The factory found closed.** The DSE sometimes visits companies and reports what it finds.", "**কারখানা বন্ধ পাওয়া গেছে।** ডিএসই মাঝে মাঝে কোম্পানি পরিদর্শন করে এবং যা দেখে, তা প্রকাশ করে।"],
        ),
        p(
          "Any one of these is reason enough to stop and read before you buy more. The rest of this post covers the quieter signs that usually come months earlier.",
          "এর যেকোনো একটি দেখলেই আরও কেনার আগে থামুন এবং বিস্তারিত পড়ুন। লেখার বাকি অংশে আছে কম চোখে পড়া সংকেতগুলোর কথা, যা সাধারণত কয়েক মাস আগেই দেখা দেয়।",
        ),
      ],
    },
    {
      heading: l("Signs from the DSE and BSEC", "ডিএসই ও বিএসইসি থেকে আসা সংকেত"),
      blocks: [
        list(
          ["**Late results or a missed annual meeting.** Often the first step towards Z category.", "**দেরিতে আর্থিক ফল প্রকাশ বা এজিএম না হওয়া।** এটি প্রায়ই Z ক্যাটাগরিতে নামার প্রথম ধাপ।"],
          ["**A move to a lower category.** From A to B, or into Z.", "**নিচের ক্যাটাগরিতে নেমে যাওয়া।** A থেকে B-তে, বা সরাসরি Z-এ।"],
          ["**DSE price queries.** The DSE asks why the price jumped, and the company says it knows of no reason.", "**ডিএসইর কারণ জানতে চাওয়া।** দাম কেন লাফিয়ে বাড়ল, ডিএসই তা জানতে চায়, আর কোম্পানি জানায় যে তার জানা কোনো কারণ নেই।"],
          ["**BSEC action.** Fines, orders or rejected plans against the company or its directors.", "**বিএসইসির ব্যবস্থা।** কোম্পানি বা পরিচালকদের জরিমানা, কোনো নির্দেশ জারি, বা তাঁদের প্রস্তাব বাতিল।"],
        ),
      ],
    },
    {
      heading: l("Signs from the owners", "উদ্যোক্তা-পরিচালকদের দিক থেকে সংকেত"),
      blocks: [
        list(
          ["**Sponsors and directors under 30% together.** BSEC requires them to hold at least 30%; falling below means less of their own money at stake.", "**উদ্যোক্তা-পরিচালকদের সম্মিলিত অংশ 30%-এর কম।** বিএসইসির নিয়মে তাঁদের অন্তত 30% শেয়ার ধরে রাখতে হয়। এর নিচে নামলে বুঝতে হবে, কোম্পানিতে তাঁদের নিজেদের টাকা কম খাটছে।"],
          ["**Directors selling, again and again.** One sale can have many reasons; steady selling has fewer.", "**পরিচালকেরা বারবার শেয়ার বিক্রি করছেন।** একবার বিক্রির নানা কারণ থাকতে পারে; কিন্তু নিয়মিত বিক্রির পেছনে নিরীহ কারণ কমই থাকে।"],
          ["**Board meetings postponed** more than once.", "**পর্ষদ সভা** একাধিকবার পিছিয়ে যাওয়া।"],
        ),
      ],
    },
    {
      heading: l("Signs in the accounts", "আর্থিক হিসাবে সংকেত"),
      blocks: [
        list(
          ["Profit rising while cash from the business stays low or negative.", "মুনাফা বাড়ছে, অথচ ব্যবসা থেকে আসা নগদ কম বা ঋণাত্মক।"],
          ["Money owed by customers growing much faster than sales.", "গ্রাহকের কাছে পাওনা বিক্রির চেয়ে অনেক দ্রুত বাড়ছে।"],
          ["Loans growing much faster than sales, or above the company's market value.", "ঋণ বিক্রির চেয়ে অনেক দ্রুত বাড়ছে, বা কোম্পানির বাজার মূলধনকেও ছাড়িয়ে গেছে।"],
          ["Large deals with companies owned by the directors.", "পরিচালকদের মালিকানাধীন কোম্পানির সঙ্গে বড় অঙ্কের লেনদেন।"],
          ["Losses larger than the company's paid-up capital.", "পুঞ্জীভূত লোকসান কোম্পানির পরিশোধিত মূলধনকেও ছাড়িয়ে গেছে।"],
        ),
      ],
    },
    {
      heading: l("What to do when you see one", "সংকেত দেখলে করণীয়"),
      blocks: [
        list(
          ["**Don't buy more** until you understand it.", "**বিষয়টি পুরোপুরি না বোঝা পর্যন্ত আর কিনবেন না।**"],
          ["**Read the source:** the auditor's paragraph, the DSE notice, the shareholding report.", "**মূল উৎস পড়ুন:** নিরীক্ষকের সংশ্লিষ্ট অনুচ্ছেদ, ডিএসইর নোটিশ, শেয়ারধারণের প্রতিবেদন।"],
          ["**Count the signs.** One minor sign is common; two or more serious ones together are a reason to think about leaving.", "**সংকেতগুলো গুনুন।** একটি ছোট সংকেত সাধারণ ব্যাপার। কিন্তু দুই বা তার বেশি গুরুতর সংকেত একসঙ্গে থাকলে শেয়ারটি ছেড়ে দেওয়ার কথা ভাবা উচিত।"],
          ["**Don't wait for “my price”** if the company itself has changed.", "**কোম্পানির অবস্থাই বদলে গেলে কেনা দামে ফেরার অপেক্ষায় থাকবেন না।**"],
        ),
        tip(
          "Our “Companies in trouble” report lists every company with a serious problem today, and what changed this week.",
          "আমাদের “সমস্যায় থাকা কোম্পানি” রিপোর্টে আজ গুরুতর সমস্যায় থাকা প্রতিটি কোম্পানির তালিকা থাকে, সঙ্গে এ সপ্তাহে কী বদলেছে, তা-ও।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Going concern doubts, serious audit opinions and closed factories are the loudest signs.", "চালু থাকা নিয়ে সংশয়, নিরীক্ষকের গুরুতর আপত্তি আর বন্ধ কারখানা সবচেয়ে স্পষ্ট সংকেত।"),
    l("Late results, category moves, DSE queries and owners under 30% usually come first.", "দেরিতে আর্থিক ফল, ক্যাটাগরি অবনমন, ডিএসইর কারণ জানতে চাওয়া আর উদ্যোক্তা-পরিচালকদের অংশ 30%-এর নিচে নামা সাধারণত আগে দেখা দেয়।"),
    l("Two or more serious signs together are a reason to think about leaving.", "দুই বা তার বেশি গুরুতর সংকেত একসঙ্গে থাকলে শেয়ারটি ছেড়ে দেওয়ার কথা ভাবুন।"),
  ],
  words: [
    { term: l("Going concern", "চালু থাকা"), meaning: l("The assumption that a company will keep running for at least the next year.", "হিসাব তৈরির এই ধারণা যে কোম্পানি অন্তত আগামী এক বছর চালু থাকবে।") },
    { term: l("Paid-up capital", "পরিশোধিত মূলধন"), meaning: l("The money shareholders put into the company for its shares.", "শেয়ারের বিনিময়ে শেয়ারহোল্ডাররা কোম্পানিতে যে টাকা দিয়েছেন।") },
  ],
  tryIt: {
    text: l("See every DSE company with a serious problem today.", "আজ গুরুতর সমস্যায় থাকা ডিএসইর প্রতিটি কোম্পানি দেখুন।"),
    label: l("Open “Companies in trouble”", "“সমস্যায় থাকা কোম্পানি” খুলুন"),
    href: "/stock-insights/risk-register",
  },
  faqs: [
    {
      q: l("What does going concern mean in an audit report?", "নিরীক্ষা প্রতিবেদনে চালু থাকা নিয়ে সংশয় মানে কী?"),
      a: l("The auditor has doubts that the company can keep running for the next year, often because of losses, debts or a stopped factory. It is one of the most serious warnings.", "কোম্পানিটি আগামী বছর চালু থাকতে পারবে কি না, তা নিয়ে নিরীক্ষক সন্দেহ প্রকাশ করেছেন। এর কারণ প্রায়ই লোকসান, ঋণের বোঝা বা বন্ধ কারখানা। এটি সবচেয়ে গুরুতর সতর্কসংকেতগুলোর একটি।"),
    },
  ],
};
