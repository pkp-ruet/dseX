import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip, warn } from "../build";

export const ADV_4: Lesson = {
  id: "adv-4",
  path: "advanced",
  n: 4,
  slug: LESSON_SLUGS["adv-4"],
  title: l("How to work out a fair price yourself", "নিজে ন্যায্য দাম বের করবেন যেভাবে"),
  seoTitle: l("How to work out a share's fair price: four methods and a margin of safety", "শেয়ারের ন্যায্য দাম বের করার চারটি উপায় ও নিরাপত্তার ব্যবধান"),
  summary: l(
    "Four simple ways to estimate what a share is worth, how to combine them into a range, and why you buy below it, not at it.",
    "শেয়ারের মূল্য আন্দাজ করার চারটি সহজ উপায়, সেগুলো মিলিয়ে কীভাবে একটি দামের পরিসর দাঁড় করাবেন, আর কেন কিনবেন সেই পরিসরের নিচে, ঠিক তার ওপর নয়।",
  ),
  minutes: 10,
  checked: "2026-11-25",
  keywords: l(
    "fair value share Bangladesh, how to value a stock, PE valuation, dividend yield valuation, margin of safety",
    "শেয়ারের ন্যায্য দাম, শেয়ারের মূল্য নির্ধারণ, পিই দিয়ে মূল্য, ডিভিডেন্ড দিয়ে মূল্য, নিরাপত্তার ব্যবধান",
  ),
  outcomes: [
    l("Four ways to estimate what a share is worth", "শেয়ারের মূল্য আন্দাজ করার চারটি উপায়"),
    l("How to turn them into one range", "চারটি আন্দাজ মিলিয়ে একটি পরিসর"),
    l("How much below the range to buy", "পরিসরের কতটা নিচে কিনবেন"),
  ],
  sections: [
    {
      heading: l("A fair price is a range, not a number", "ন্যায্য দাম একটি সংখ্যা নয়, একটি পরিসর"),
      blocks: [
        p(
          "No method gives the true value of a share. Each one is a different way of asking what a careful buyer would pay. When three or four ways point to the same area, you can trust the range more. When they disagree widely, say so to yourself and be more careful.",
          "কোনো পদ্ধতিই শেয়ারের নির্ভুল মূল্য বলে দিতে পারে না। প্রতিটি পদ্ধতি ভিন্ন দিক থেকে একই প্রশ্নের উত্তর খোঁজে: একজন সতর্ক ক্রেতা কত দাম দিতে রাজি হবেন। তিন-চারটি উপায় কাছাকাছি দাম দেখালে পরিসরটির ওপর আস্থা বাড়ে। ফল অনেক আলাদা হলে সেটি মনে রাখুন, আর বাড়তি সতর্ক থাকুন।",
        ),
        p(
          "The four ways below use one made-up company: profit per share ৳6, a steady record, cash dividend ৳3.60, and what it owns per share ৳40.",
          "নিচের চারটি উপায়েই একটি কাল্পনিক কোম্পানির হিসাব ধরা হয়েছে: শেয়ারপ্রতি মুনাফা ৳6, মুনাফার স্থিতিশীল রেকর্ড, নগদ ডিভিডেন্ড ৳3.60, আর শেয়ারপ্রতি নিট সম্পদ ৳40।",
        ),
      ],
    },
    {
      heading: l("Way 1: its own usual price for its profit", "উপায় 1: কোম্পানির নিজের স্বাভাবিক পিই"),
      blocks: [
        p(
          "Look at the price for its profit (P/E) at the end of each of the last five years and take the middle one. Leave out years when the whole market was unusually high or frozen. Multiply by today's profit per share.",
          "গত পাঁচ বছরের প্রতিটির শেষে কোম্পানির পিই কত ছিল দেখুন, আর মাঝের মানটি নিন। যে বছর পুরো বাজার অস্বাভাবিক চড়া বা স্থবির ছিল, সে বছর বাদ দিন। এরপর এই পিইকে আজকের শেয়ারপ্রতি মুনাফা দিয়ে গুণ করুন।",
        ),
        {
          kind: "example",
          title: l("Usual P/E 12 × profit ৳6", "স্বাভাবিক পিই 12 × মুনাফা ৳6"),
          rows: [{ label: l("Estimate", "আন্দাজ"), value: "৳72" }],
        },
        warn(
          "If this year's profit jumped far above its usual level, use the middle of the last three years instead. One good year doesn't change what a business is worth.",
          "এ বছরের মুনাফা স্বাভাবিকের চেয়ে অনেক বেশি হলে তার বদলে গত তিন বছরের মুনাফার মাঝের মানটি নিন। একটি ভালো বছরে ব্যবসার মূল্য বদলে যায় না।",
        ),
      ],
    },
    {
      heading: l("Way 2: what similar companies cost", "উপায় 2: একই ধরনের কোম্পানির পিই"),
      blocks: [
        p(
          "Take five or more profitable companies in the same business, of a similar size, that trade every day. Find the middle of their P/Es and multiply by your company's profit. Leave out Z category shares and tiny ones; they distort the middle.",
          "একই ব্যবসার, কাছাকাছি আকারের এবং প্রতিদিন লেনদেন হয় এমন পাঁচ বা তার বেশি লাভজনক কোম্পানি বেছে নিন। তাদের পিইর মাঝের মানটি বের করে আপনার কোম্পানির শেয়ারপ্রতি মুনাফা দিয়ে গুণ করুন। Z ক্যাটাগরির ও খুব ছোট কোম্পানি বাদ দিন; এগুলো হিসাব বিকৃত করে।",
        ),
        {
          kind: "example",
          title: l("Similar companies' P/E 11 × profit ৳6", "একই ধরনের কোম্পানির পিই 11 × মুনাফা ৳6"),
          rows: [{ label: l("Estimate", "আন্দাজ"), value: "৳66" }],
        },
      ],
    },
    {
      heading: l("Way 3: what it owns", "উপায় 3: কোম্পানির নিট সম্পদ"),
      blocks: [
        p(
          "Multiply what the company owns per share (NAV) by its usual price-to-assets ratio (P/B). This matters most for banks and finance companies, whose assets are mostly loans and investments.",
          "শেয়ারপ্রতি নিট সম্পদকে (এনএভি) কোম্পানির স্বাভাবিক পিবি দিয়ে গুণ করুন। পিবি হলো দাম ও শেয়ারপ্রতি নিট সম্পদের অনুপাত। ব্যাংক ও আর্থিক প্রতিষ্ঠানের ক্ষেত্রে এই পদ্ধতি সবচেয়ে কাজের, কারণ তাদের সম্পদের বেশিরভাগই ঋণ ও বিনিয়োগ।",
        ),
        {
          kind: "example",
          title: l("Usual P/B 1.7 × NAV ৳40", "স্বাভাবিক পিবি 1.7 × এনএভি ৳40"),
          rows: [{ label: l("Estimate", "আন্দাজ"), value: "৳68" }],
        },
      ],
    },
    {
      heading: l("Way 4: the dividend", "উপায় 4: ডিভিডেন্ড"),
      blocks: [
        p(
          "Decide the yield you want from a steady payer, then divide the cash dividend by it. Use this only for a company that has paid cash for years and pays out less than it earns.",
          "নিয়মিত ডিভিডেন্ড দেওয়া কোম্পানি থেকে বছরে কত ইল্ড চান, অর্থাৎ দামের কত শতাংশ ডিভিডেন্ড আশা করেন, তা ঠিক করুন। তারপর নগদ ডিভিডেন্ডকে সেই হার দিয়ে ভাগ করুন। এই পদ্ধতি খাটে শুধু সেই কোম্পানিতে, যা বছরের পর বছর নগদ ডিভিডেন্ড দিয়েছে এবং আয়ের চেয়ে কম বিতরণ করে।",
        ),
        {
          kind: "example",
          title: l("Dividend ৳3.60 ÷ wanted yield 6%", "ডিভিডেন্ড ৳3.60 ÷ কাঙ্ক্ষিত ইল্ড 6%"),
          rows: [{ label: l("Estimate", "আন্দাজ"), value: "৳60" }],
        },
      ],
    },
    {
      heading: l("Put them together, then leave room", "আন্দাজগুলো মেলান, তারপর ব্যবধান রাখুন"),
      blocks: [
        p(
          "The four estimates are ৳72, ৳66, ৳68 and ৳60. They agree well, so the middle, about ৳67, is a reasonable centre, and ৳60 to ৳72 a reasonable range.",
          "চারটি আন্দাজ হলো ৳72, ৳66, ৳68 ও ৳60। এগুলো বেশ কাছাকাছি, তাই মাঝামাঝি প্রায় ৳67-কে কেন্দ্র এবং ৳60 থেকে ৳72-কে ন্যায্য দামের পরিসর ধরা যুক্তিসংগত।",
        ),
        list(
          ["**Buy below the centre, not at it.** A gap of 10% to 20% protects you if your estimate was too kind.", "**কেন্দ্রে নয়, তার নিচে কিনুন।** 10% থেকে 20% ব্যবধান রাখলে আপনার আন্দাজ বেশি আশাবাদী হলেও সুরক্ষা থাকে।"],
          ["**Ask for more room when the ways disagree** or the profit is uneven.", "**উপায়গুলোর ফল না মিললে বা মুনাফা অনিয়মিত হলে আরও বেশি ব্যবধান রাখুন।**"],
          ["**Compare with a deposit.** At ৳67 the company earns 9% of its price a year; a one-year deposit pays about 10% before tax without risk.", "**আমানতের সঙ্গে তুলনা করুন।** ৳67 দামে কোম্পানি বছরে দামের 9% আয় করে; অথচ এক বছরের মেয়াদি আমানতে করের আগে প্রায় 10% পাওয়া যায়, কোনো ঝুঁকি ছাড়াই।"],
        ),
        tip(
          "Every company's page on TopStockBD shows our own fair-price range, worked out on these ideas, and how sure we are of it. Use it to check your own sums.",
          "TopStockBD-তে প্রতিটি কোম্পানির পেজে এই পদ্ধতিগুলো দিয়ে বের করা আমাদের ন্যায্য দামের পরিসর থাকে, সঙ্গে থাকে সেই হিসাবে আমরা কতটা নিশ্চিত। নিজের হিসাব মিলিয়ে নিতে এটি কাজে লাগান।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Use four ways: its own usual P/E, similar companies, what it owns, and its dividend.", "চারটি উপায় কাজে লাগান: কোম্পানির স্বাভাবিক পিই, একই ধরনের কোম্পানির পিই, নিট সম্পদ, আর ডিভিডেন্ড।"),
    l("When they agree, trust the range more; when they don't, ask for more room.", "আন্দাজগুলো মিললে পরিসরে আস্থা বাড়ে; না মিললে বেশি ব্যবধান রাখুন।"),
    l("Buy below the centre, never at the top of the range.", "কিনুন কেন্দ্রের নিচে, পরিসরের ওপরের দিকে কখনো নয়।"),
  ],
  words: [
    { term: l("Margin of safety", "নিরাপত্তার ব্যবধান"), meaning: l("Buying below your estimate of fair value, to allow for mistakes.", "হিসাবে ভুল থাকতে পারে ধরে নিয়ে ন্যায্য দামের আন্দাজের চেয়ে কম দামে কেনা।") },
    { term: l("NAV per share", "শেয়ারপ্রতি এনএভি"), meaning: l("What the company owns less what it owes, per share.", "কোম্পানির মোট সম্পদ থেকে দায় বাদ দিলে শেয়ারপ্রতি যা থাকে।") },
  ],
  tryIt: {
    text: l("Open any share's page to see our fair-price range and how sure we are of it.", "যেকোনো শেয়ারের পেজে দেখুন আমাদের হিসাবে ন্যায্য দামের পরিসর, আর তাতে আমরা কতটা নিশ্চিত।"),
    label: l("See all companies", "সব কোম্পানি দেখুন"),
    href: "/dsestockranking",
  },
  faqs: [
    {
      q: l("What is the best way to value a share?", "শেয়ারের মূল্য বের করার সবচেয়ে ভালো উপায় কী?"),
      a: l("There isn't one best way. Use several, such as its usual P/E, similar companies, its assets and its dividend, and trust the range more when they agree.", "একক কোনো সেরা উপায় নেই। কয়েকটি পদ্ধতি একসঙ্গে ব্যবহার করুন, যেমন কোম্পানির স্বাভাবিক পিই, একই ধরনের কোম্পানির পিই, নিট সম্পদ ও ডিভিডেন্ড। ফলগুলো কাছাকাছি হলে পরিসরের ওপর বেশি আস্থা রাখা যায়।"),
    },
  ],
};
