import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip, warn } from "../build";

export const ADV_8: Lesson = {
  id: "adv-8",
  path: "advanced",
  n: 8,
  slug: LESSON_SLUGS["adv-8"],
  title: l("How to judge a bank share", "ব্যাংকের শেয়ার যাচাই করবেন যেভাবে"),
  seoTitle: l("How to judge a bank share in Bangladesh: bad loans, capital and price", "বাংলাদেশে ব্যাংকের শেয়ার যাচাই করবেন যেভাবে: খেলাপি ঋণ, মূলধন ও দাম"),
  summary: l(
    "Banks don't work like other companies, so the usual checks mislead. The five numbers that matter for a bank, and how to price one.",
    "ব্যাংকের ব্যবসা অন্য কোম্পানির মতো নয়, তাই সাধারণ মানদণ্ডে বিচার করলে ভুল সিদ্ধান্ত হয়। ব্যাংকের ক্ষেত্রে কোন পাঁচটি সংখ্যা জরুরি, আর ব্যাংকের শেয়ারের দাম কীভাবে বিচার করবেন, জানুন এই লেখায়।",
  ),
  minutes: 9,
  checked: "2026-11-25",
  keywords: l(
    "how to analyse bank stock Bangladesh, non performing loan, capital adequacy ratio, bank PB ratio, DSE bank shares",
    "ব্যাংকের শেয়ার যাচাই, খেলাপি ঋণ, মূলধন পর্যাপ্ততা, ব্যাংকের পিবি, ডিএসইর ব্যাংক শেয়ার",
  ),
  outcomes: [
    l("Why a bank's loans are its raw material, not a risk on their own", "ব্যাংকের ঋণ কেন তার ব্যবসার কাঁচামাল, নিজে থেকে ঝুঁকি নয়"),
    l("The five numbers to check", "যে পাঁচটি সংখ্যা দেখবেন"),
    l("How to judge a bank's price", "ব্যাংকের শেয়ারের দাম কীভাবে বিচার করবেন"),
  ],
  sections: [
    {
      heading: l("Why banks are different", "ব্যাংক কেন আলাদা"),
      blocks: [
        p(
          "A bank takes deposits and lends them out. Borrowing is its business, so the loans-to-savings check you use for a cement maker says nothing here. What matters is whether the bank's loans are being repaid, and how much of its own money stands behind them.",
          "ব্যাংক আমানত সংগ্রহ করে এবং সেই টাকা ঋণ হিসেবে বিতরণ করে। ধার নেওয়াই তার ব্যবসা। তাই সিমেন্ট কোম্পানির ক্ষেত্রে ঋণকে রিজার্ভের সঙ্গে যেভাবে তুলনা করেন, ব্যাংকের ক্ষেত্রে সেই তুলনা অর্থহীন। এখানে দেখার বিষয় দুটি: বিতরণ করা ঋণ ফেরত আসছে কি না, আর তার পেছনে কতটা নিজস্ব মূলধন আছে।",
        ),
        list(
          ["Bad loans", "খেলাপি ঋণ"],
          ["Provisions set aside for them", "খেলাপি ঋণের বিপরীতে রাখা প্রভিশন"],
          ["Capital", "মূলধন"],
          ["What it earns on its assets", "সম্পদের বিপরীতে আয়"],
          ["Price against what it owns", "নিট সম্পদের তুলনায় দাম"],
        ),
      ],
    },
    {
      heading: l("1. Bad loans", "1. খেলাপি ঋণ"),
      blocks: [
        p(
          "Look for **non-performing loans** (also called classified or defaulted loans) as a share of all loans, in the annual report's notes. Lower is better, and the trend matters more than one year.",
          "বার্ষিক প্রতিবেদনের নোটে দেখুন, **খেলাপি ঋণ** (একে শ্রেণিকৃত ঋণও বলা হয়) মোট ঋণের কত শতাংশ। হার যত কম, তত ভালো। আর একটি বছরের সংখ্যার চেয়ে কয়েক বছরের প্রবণতা বেশি গুরুত্বপূর্ণ।",
        ),
        warn(
          "From 2025 the rules for counting a loan as bad became stricter, and many banks' bad loans rose sharply. Compare a bank with its peers in the same year, not with its own figures from before.",
          "2025 সাল থেকে ঋণকে খেলাপি ধরার নিয়ম কঠোর হয়েছে, ফলে অনেক ব্যাংকের খেলাপি ঋণ হঠাৎ অনেক বেড়ে গেছে। তাই কোনো ব্যাংককে তার আগের বছরের হিসাবের সঙ্গে নয়, একই বছরের অন্য ব্যাংকের সঙ্গে তুলনা করুন।",
        ),
      ],
    },
    {
      heading: l("2. Provisions", "2. প্রভিশন"),
      blocks: [
        p(
          "A bank must set money aside for loans that may not come back. If its provisions fall short of what is required, it often has central bank permission to make up the gap over time, which the notes will mention. A large shortfall means future profit will be used to fill the hole.",
          "যে ঋণ ফেরত না আসার আশঙ্কা আছে, তার বিপরীতে ব্যাংককে প্রভিশন হিসেবে টাকা আলাদা রাখতে হয়। প্রয়োজনের চেয়ে কম রাখা হলে ব্যাংক প্রায়ই বাংলাদেশ ব্যাংকের অনুমতি নিয়ে ধাপে ধাপে ঘাটতি পূরণ করে; নোটে এর উল্লেখ থাকে। ঘাটতি বড় হলে বুঝতে হবে, ভবিষ্যতের মুনাফার একটি অংশ এই ঘাটতি পূরণেই চলে যাবে।",
        ),
      ],
    },
    {
      heading: l("3. Capital", "3. মূলধন"),
      blocks: [
        p(
          "Capital is the bank's own money, the cushion that absorbs losses before depositors are hurt. The annual report shows the **capital adequacy ratio**. Under current rules the minimum, including a buffer, is 12.5%. A bank near or below it may not be allowed to pay a cash dividend.",
          "মূলধন হলো ব্যাংকের নিজস্ব অর্থ, যা আমানতকারীদের গায়ে আঁচ লাগার আগেই লোকসান সামাল দেয়। বার্ষিক প্রতিবেদনে **মূলধন পর্যাপ্ততার অনুপাত** দেওয়া থাকে। বর্তমান নিয়মে বাফারসহ এর ন্যূনতম হার 12.5%। যে ব্যাংকের অনুপাত এর কাছাকাছি বা নিচে, সেটি হয়তো নগদ ডিভিডেন্ড দেওয়ার অনুমতি পাবে না।",
        ),
      ],
    },
    {
      heading: l("4. What it earns", "4. কত আয় করে"),
      blocks: [
        list(
          ["**Operating profit for every ৳100 of assets**, before provisions and tax. Around ৳2 is middling for a DSE bank.", "**প্রতি ৳100 সম্পদে পরিচালন মুনাফা**, প্রভিশন ও করের আগে। ডিএসইর ব্যাংকগুলোর মধ্যে প্রায় ৳2 মাঝারি মানের।"],
          ["**Return on its own money (ROE):** profit after tax against equity. A bank earning under a deposit rate on its own money is not creating much.", "**নিজস্ব মূলধনের ওপর আয় (আরওই):** কর-পরবর্তী মুনাফাকে নিজস্ব মূলধন দিয়ে ভাগ করে পাওয়া যায়। নিজস্ব মূলধনে আমানতের সুদের চেয়েও কম আয় করলে ব্যাংকটি শেয়ারহোল্ডারদের জন্য তেমন মূল্য তৈরি করছে না।"],
          ["**Where income comes from:** many banks earn a growing share from government bills and bonds, not loans. That is steadier, but watch it if interest rates fall.", "**আয় কোথা থেকে আসে:** অনেক ব্যাংকের আয়ের বড় অংশ এখন ঋণ থেকে নয়, আসছে সরকারি বিল ও বন্ড থেকে। এই আয় তুলনামূলক স্থিতিশীল, তবে সুদের হার কমলে তা কমে যেতে পারে।"],
        ),
      ],
    },
    {
      heading: l("5. The price", "5. দাম"),
      blocks: [
        p(
          "Banks are usually priced against what they own per share (**P/B**). A bank with low bad loans, strong capital and a good return on its own money deserves a higher P/B than one with problems. A P/B well below 1 is common for banks with heavy bad loans; it is cheap for a reason.",
          "ব্যাংকের শেয়ারের দাম সাধারণত শেয়ারপ্রতি নিট সম্পদের তুলনায় বিচার করা হয়; এই অনুপাতের নাম **পিবি**। খেলাপি ঋণ কম, মূলধন শক্ত এবং নিজস্ব মূলধনে আয় ভালো, এমন ব্যাংকের পিবি সমস্যাগ্রস্ত ব্যাংকের চেয়ে বেশি হওয়াই যুক্তিসংগত। খেলাপি ঋণ বেশি থাকা ব্যাংকের পিবি প্রায়ই 1-এর অনেক নিচে থাকে; এসব শেয়ার সস্তা হওয়ার পেছনে কারণ আছে।",
        ),
        tip(
          "Our grade judges banks on their capital cushion and earnings on assets, not on loans against savings, so a bank's group on TopStockBD is comparable with other banks.",
          "আমাদের গ্রেড ব্যাংককে ঋণ ও রিজার্ভের তুলনা দিয়ে নয়, মূলধনের সুরক্ষা আর সম্পদের বিপরীতে আয় দিয়ে বিচার করে। তাই TopStockBD-তে একটি ব্যাংকের গ্রেড অন্য ব্যাংকের সঙ্গে তুলনা করা যায়।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("For a bank, check bad loans, provisions and capital, not loans against savings.", "ব্যাংকের ক্ষেত্রে ঋণ ও রিজার্ভের তুলনা নয়; দেখুন খেলাপি ঋণ, প্রভিশন আর মূলধন।"),
    l("Compare bad loans with other banks in the same year; the rules changed in 2025.", "খেলাপি ঋণ তুলনা করুন একই বছরের অন্য ব্যাংকের সঙ্গে, কারণ 2025 সালে নিয়ম বদলেছে।"),
    l("Price banks against what they own per share, and expect a low P/B where problems are.", "ব্যাংকের দাম বিচার করুন শেয়ারপ্রতি নিট সম্পদের তুলনায়; সমস্যাগ্রস্ত ব্যাংকের পিবি কম থাকাই স্বাভাবিক।"),
  ],
  words: [
    { term: l("Non-performing loan", "খেলাপি ঋণ"), meaning: l("A loan whose payments are overdue past the limit set by the central bank.", "বাংলাদেশ ব্যাংকের বেঁধে দেওয়া সময় পেরিয়ে গেলেও যে ঋণের কিস্তি পরিশোধ হয়নি।") },
    { term: l("Capital adequacy ratio", "মূলধন পর্যাপ্ততার অনুপাত"), meaning: l("The bank's own capital against its loans and other risky assets.", "ঋণ আর অন্যান্য ঝুঁকিপূর্ণ সম্পদের তুলনায় ব্যাংকের নিজস্ব মূলধন।") },
  ],
  tryIt: {
    text: l("Compare banks side by side on profit, loans, dividend and price.", "মুনাফা, ঋণ, ডিভিডেন্ড ও দামের হিসাবে ব্যাংকগুলোকে পাশাপাশি তুলনা করুন।"),
    label: l("Open Compare", "তুলনা খুলুন"),
    href: "/compare-stocks",
  },
  faqs: [
    {
      q: l("Which numbers matter most for a bank share?", "ব্যাংকের শেয়ারে কোন সংখ্যা সবচেয়ে জরুরি?"),
      a: l("Bad loans as a share of all loans, provisions against them, the capital adequacy ratio, return on its own money, and price against book value.", "মোট ঋণে খেলাপি ঋণের হার, তার বিপরীতে রাখা প্রভিশন, মূলধন পর্যাপ্ততার অনুপাত, নিজস্ব মূলধনের ওপর আয়, আর শেয়ারপ্রতি নিট সম্পদের তুলনায় দাম।"),
    },
  ],
};
