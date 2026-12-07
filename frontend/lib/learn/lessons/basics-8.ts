import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, steps, tip } from "../build";

export const BASICS_8: Lesson = {
  id: "basics-8",
  path: "basics",
  n: 8,
  slug: LESSON_SLUGS["basics-8"],
  title: l("When to sell a share", "কখন শেয়ার বিক্রি করবেন"),
  summary: l(
    "The good reasons to sell, the common bad ones, what to do with a share in a loss, and a short check before you press Sell.",
    "কখন বিক্রি করা যুক্তিসংগত, কোন কারণে বিক্রি সাধারণত ভুল হয়, লোকসানে থাকা শেয়ার নিয়ে করণীয়, আর বিক্রির আদেশ দেওয়ার আগে কয়েকটি বিষয় মিলিয়ে নেওয়া।",
  ),
  minutes: 6,
  checked: "2026-11-25",
  keywords: l(
    "when to sell shares, when to sell stock Bangladesh, sell or hold, stop loss DSE, book profit",
    "কখন শেয়ার বিক্রি করবেন, বিক্রি নাকি ধরে রাখা, লোকসানের শেয়ার, মুনাফা তোলা",
  ),
  outcomes: [
    l("Four good reasons to sell", "বিক্রির চারটি ভালো কারণ"),
    l("The reasons that usually lead to regret", "যে কারণে সাধারণত পরে আফসোস হয়"),
    l("What to ask about a share in a loss", "লোকসানে থাকা শেয়ার নিয়ে কী প্রশ্ন করবেন"),
  ],
  sections: [
    {
      heading: l("Good reasons to sell", "বিক্রির ভালো কারণ"),
      blocks: [
        list(
          ["**The company got worse.** Profit falling for years, a loss, a serious warning from its auditor, or a move to Z category.", "**কোম্পানির অবস্থার অবনতি হয়েছে।** কয়েক বছর ধরে মুনাফা কমছে, লোকসান হয়েছে, নিরীক্ষক গুরুতর আপত্তি তুলেছেন, বা কোম্পানিটি Z ক্যাটাগরিতে নেমে গেছে।"],
          ["**The price ran far ahead of the company.** You pay many more years of profit than it has ever been worth.", "**দাম কোম্পানির আয়কে অনেক ছাড়িয়ে গেছে।** পিই এখন কোম্পানির অতীতের যেকোনো সময়ের চেয়ে অনেক বেশি।"],
          ["**One share has grown too big.** It is over a quarter of your money; selling a part brings it back.", "**একটি শেয়ারের অংশ খুব বড় হয়ে গেছে।** এটি এখন আপনার টাকার এক-চতুর্থাংশের বেশি; কিছুটা বিক্রি করলে ভারসাম্য ফেরে।"],
          ["**You need the money for something planned.** A house, a wedding, school fees.", "**পরিকল্পিত কোনো কাজে টাকা দরকার।** যেমন বাড়ি, বিয়ে বা পড়াশোনার খরচ।"],
        ),
      ],
    },
    {
      heading: l("Reasons that usually lead to regret", "যে কারণে সাধারণত আফসোস হয়"),
      blocks: [
        list(
          ["The price fell a little this week.", "এই সপ্তাহে দাম একটু কমেছে।"],
          ["A rumour, or everyone in a group is selling.", "কোনো গুজব শুনেছেন, বা কোনো গ্রুপে সবাই বিক্রি করছেন।"],
          ["Selling a strong company too early just to take a small profit.", "সামান্য মুনাফা তুলতে শক্তিশালী কোম্পানির শেয়ার খুব আগেভাগে বিক্রি করে দিচ্ছেন।"],
        ),
      ],
    },
    {
      heading: l("A share in a loss", "লোকসানে থাকা শেয়ার"),
      blocks: [
        p(
          "What you paid doesn't matter to the share. Ask one question: **would I buy this company today, at today's price?**",
          "আপনি কত দামে কিনেছেন, তাতে শেয়ারের দামের কিছু যায়-আসে না। নিজেকে একটি প্রশ্ন করুন: **আজকের দামে কি আজ এই কোম্পানির শেয়ার কিনব?**",
        ),
        list(
          ["**Yes,** the company is still strong and only the price fell: holding, or adding a little within your limits, is reasonable.", "**হ্যাঁ,** কোম্পানি এখনো শক্তিশালী, শুধু দাম কমেছে। এ অবস্থায় শেয়ার ধরে রাখা, বা নিজের সীমার মধ্যে আরও কিছু কেনা যুক্তিসংগত।"],
          ["**No,** the company itself has weakened: waiting to “get back to my price” often means losing more.", "**না,** কোম্পানি নিজেই দুর্বল হয়ে পড়েছে। এ অবস্থায় কেনা দামে ফেরার আশায় অপেক্ষা করলে প্রায়ই লোকসান আরও বাড়ে।"],
        ),
      ],
    },
    {
      heading: l("Before you press Sell", "বিক্রির আদেশ দেওয়ার আগে"),
      blocks: [
        steps(
          ["Check the latest results and news", "সর্বশেষ ফল আর খবর দেখুন", "Did something about the company change, or only the price?", "বদল কি কোম্পানিতে এসেছে, নাকি শুধু দামে?"],
          ["Check for a dividend coming", "ডিভিডেন্ড আসছে কি না দেখুন", "Selling just before a record date gives up a dividend you were about to get.", "রেকর্ড ডেটের ঠিক আগে বিক্রি করলে প্রাপ্য ডিভিডেন্ড হাতছাড়া হয়।"],
          ["Decide all or part", "সব বিক্রি করবেন, নাকি একটি অংশ, ঠিক করুন", "Selling part is often enough.", "অনেক সময় কিছুটা বিক্রিই যথেষ্ট।"],
          ["Use a limit price", "লিমিট দামে আদেশ দিন"],
        ),
        tip(
          "Set what we tell you about each share: a fall in its grade or a serious problem reaches you the same day, so you don't have to watch the price.",
          "প্রতিটি শেয়ার নিয়ে কোন খবর পেতে চান, তা ঠিক করে দিন। গ্রেড কমলে বা গুরুতর সমস্যা দেখা দিলে সেদিনই আপনাকে জানানো হবে; সারাক্ষণ দামের দিকে নজর রাখতে হবে না।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Sell when the company gets worse, the price runs far ahead, a share grows too big, or you need the money.", "বিক্রি করুন, যখন কোম্পানির অবস্থা খারাপ হয়, দাম আয়কে অনেক ছাড়িয়ে যায়, কোনো শেয়ারের অংশ খুব বড় হয়ে ওঠে, বা টাকার প্রয়োজন পড়ে।"),
    l("A small fall or a rumour is rarely a good reason.", "দাম সামান্য কমলে বা গুজব শুনলে বিক্রি করা খুব কমই সঠিক সিদ্ধান্ত হয়।"),
    l("For a share in a loss, ask whether you would buy it today.", "লোকসানে থাকা শেয়ার নিয়ে নিজেকে প্রশ্ন করুন: আজকের দামে কি এটি কিনতেন?"),
  ],
  tryIt: {
    text: l("Choose what we tell you about each of your shares: results, a grade change, a serious problem, a big fall.", "প্রতিটি শেয়ার নিয়ে কোন খবর পেতে চান, বেছে নিন: আর্থিক ফল, গ্রেডের পরিবর্তন, গুরুতর সমস্যা, বড় দরপতন।"),
    label: l("Open My shares", "আমার শেয়ার খুলুন"),
    href: "/my",
  },
  faqs: [
    {
      q: l("Should I sell a share that is in a loss?", "লোকসানে থাকা শেয়ার কি বিক্রি করব?"),
      a: l("Ask whether you would buy it today at today's price. If the company is still strong, holding is reasonable; if it has weakened, waiting for your price often costs more.", "নিজেকে প্রশ্ন করুন, আজকের দামে কি শেয়ারটি কিনতেন। কোম্পানি শক্তিশালী থাকলে ধরে রাখা যুক্তিসংগত। দুর্বল হয়ে পড়লে কেনা দামে ফেরার অপেক্ষায় প্রায়ই লোকসান আরও বাড়ে।"),
    },
    {
      q: l("When should I take profit?", "কখন মুনাফা তুলব?"),
      a: l("When the price runs far above what the company earns, or one share grows past a quarter of your money. Selling a part is often enough.", "যখন দাম কোম্পানির আয়ের তুলনায় অনেক বেড়ে যায়, বা কোনো একটি শেয়ার আপনার টাকার এক-চতুর্থাংশ ছাড়িয়ে যায়। অনেক সময় কিছুটা বিক্রি করাই যথেষ্ট।"),
    },
  ],
};
