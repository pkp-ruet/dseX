import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip, warn } from "../build";

export const ADV_7: Lesson = {
  id: "adv-7",
  path: "advanced",
  n: 7,
  slug: LESSON_SLUGS["adv-7"],
  title: l("What owners' buying and selling tells you", "উদ্যোক্তাদের কেনাবেচা কী বলে"),
  seoTitle: l("Sponsor and director share trades on the DSE: what they tell you", "ডিএসইতে উদ্যোক্তা-পরিচালকদের শেয়ার কেনাবেচা থেকে যা বোঝা যায়"),
  summary: l(
    "Sponsors, directors, institutions and foreigners all leave traces you can read. What each kind of move means, and which ones matter.",
    "উদ্যোক্তা, পরিচালক, প্রাতিষ্ঠানিক ও বিদেশি বিনিয়োগকারী, সবার কেনাবেচার চিহ্নই প্রকাশ্য তথ্যে ধরা থাকে। কোন ধরনের পরিবর্তনের কী অর্থ, আর কোনগুলো সত্যিই গুরুত্বপূর্ণ, জানুন এই লেখায়।",
  ),
  minutes: 8,
  checked: "2026-11-25",
  keywords: l(
    "sponsor director share sale DSE, insider buying Bangladesh, shareholding pattern, institutional investors, 30 percent rule",
    "উদ্যোক্তা পরিচালকের শেয়ার বিক্রি, ভেতরের লোকের কেনা, শেয়ারধারণের ধরন, প্রাতিষ্ঠানিক বিনিয়োগকারী, 30 শতাংশের নিয়ম",
  ),
  outcomes: [
    l("Who owns a DSE company, and where to see it", "ডিএসইর কোম্পানির মালিক কারা, আর তা কোথায় দেখবেন"),
    l("How to read a sponsor's or director's trade", "উদ্যোক্তা বা পরিচালকের লেনদেন কীভাবে পড়বেন"),
    l("When institutions and foreigners moving together matters", "প্রতিষ্ঠান ও বিদেশিরা একসঙ্গে শেয়ার বাড়ালে বা কমালে তার গুরুত্ব"),
  ],
  sections: [
    {
      heading: l("Who owns the company", "কোম্পানির মালিক কারা"),
      blocks: [
        p(
          "Every month the DSE shows how a company's shares are split between five groups: sponsors and directors, the government, institutions, foreign investors and the public. The sponsors and directors run the company; how much they hold, and whether they add or sell, tells you what the best-informed people think.",
          "প্রতি মাসে ডিএসই প্রকাশ করে, একটি কোম্পানির শেয়ার পাঁচটি দলের মধ্যে কীভাবে ভাগ করা: উদ্যোক্তা-পরিচালক, সরকার, প্রতিষ্ঠান, বিদেশি বিনিয়োগকারী ও সাধারণ বিনিয়োগকারী। কোম্পানি চালান উদ্যোক্তা-পরিচালকেরা। তাঁদের হাতে কত শেয়ার আছে, আর তাঁরা কিনছেন না বেচছেন, তা থেকে বোঝা যায় কোম্পানির সবচেয়ে ভেতরের মানুষেরা কী ভাবছেন।",
        ),
        warn(
          "Sponsors and directors together must hold at least 30% under BSEC rules. Below that, less of their own money rides on the company.",
          "বিএসইসির নিয়মে উদ্যোক্তা-পরিচালকদের সম্মিলিতভাবে অন্তত 30% শেয়ার ধরে রাখতে হয়। এর নিচে নামলে বুঝতে হবে, কোম্পানিতে তাঁদের নিজেদের টাকা কম খাটছে।",
        ),
      ],
    },
    {
      heading: l("Reading a sponsor's or director's trade", "উদ্যোক্তা বা পরিচালকের লেনদেন বোঝা"),
      blocks: [
        p(
          "A sponsor or director must announce a planned buy or sale to the DSE first, and confirm it once done. Both notices are public.",
          "উদ্যোক্তা বা পরিচালককে শেয়ার কেনা বা বেচার আগে ডিএসইতে ঘোষণা দিতে হয়, আর লেনদেন শেষ হলে তা নিশ্চিত করতে হয়। দুটি নোটিশই সবার জন্য প্রকাশ করা হয়।",
        ),
        list(
          ["**Buying with their own money** is a strong sign: people rarely add to a company they doubt.", "**নিজের টাকায় কেনা** একটি জোরালো সংকেত: যে কোম্পানি নিয়ে সন্দেহ আছে, তাতে কেউ সাধারণত বিনিয়োগ বাড়ান না।"],
          ["**One sale** can have many reasons: a family need, paying tax, another business.", "**একবারের বিক্রির** নানা কারণ থাকতে পারে: পারিবারিক প্রয়োজন, কর পরিশোধ, বা অন্য ব্যবসায় বিনিয়োগ।"],
          ["**Several directors selling over months** deserves a closer look.", "**কয়েক মাস ধরে একাধিক পরিচালকের বিক্রি** খুঁটিয়ে দেখা দরকার।"],
          ["**Gifts and transfers within a family** are not buying or selling. Leave them out.", "**পরিবারের মধ্যে উপহার বা হস্তান্তর** কেনাবেচা নয়। হিসাব থেকে এগুলো বাদ দিন।"],
          ["**An announced sale that never happens** sometimes means no buyer at that price.", "**ঘোষণা দিয়েও বিক্রি না হওয়া** কখনো কখনো বোঝায়, সেই দামে ক্রেতা পাওয়া যায়নি।"],
        ),
      ],
    },
    {
      heading: l("Institutions and foreigners", "প্রাতিষ্ঠানিক ও বিদেশি বিনিয়োগকারী"),
      blocks: [
        p(
          "Institutions (mutual funds, banks, insurers) and foreign investors usually study a company before they buy. Compare their share with three months and a year ago. A move of half a percentage point or more is worth noticing.",
          "প্রাতিষ্ঠানিক বিনিয়োগকারী (মিউচুয়াল ফান্ড, ব্যাংক, বিমা) ও বিদেশি বিনিয়োগকারীরা সাধারণত কোম্পানি বিশ্লেষণ করে তবেই কেনেন। তিন মাস ও এক বছর আগের সঙ্গে তাঁদের অংশ তুলনা করুন। আধা শতাংশ পয়েন্ট বা তার বেশি পরিবর্তন হলে তা লক্ষ করার মতো।",
        ),
        tip(
          "The strongest sign is when two groups move the same way: sponsors and institutions both adding, or both selling, over three months.",
          "সবচেয়ে জোরালো সংকেত পাওয়া যায়, যখন দুটি দল একই দিকে যায়: তিন মাস ধরে উদ্যোক্তা ও প্রতিষ্ঠান দুই পক্ষই শেয়ার বাড়াচ্ছে, অথবা দুই পক্ষই কমাচ্ছে।",
        ),
        warn(
          "A sudden jump of 10 points or more in one month is often a reclassification in DSE's data, not real trading. Check before you read anything into it.",
          "এক মাসে হঠাৎ 10 পয়েন্ট বা তার বেশি পরিবর্তন প্রায়ই ডিএসইর তথ্যে শ্রেণিবিন্যাস বদলের ফল, প্রকৃত কেনাবেচা নয়। কোনো সিদ্ধান্তে পৌঁছানোর আগে বিষয়টি যাচাই করুন।",
        ),
      ],
    },
    {
      heading: l("Putting it to use", "যেভাবে কাজে লাগাবেন"),
      blocks: [
        list(
          ["Use owners' moves to confirm what the accounts show, not instead of them.", "মালিকদের কেনাবেচা আর্থিক হিসাবের বিকল্প নয়; হিসাব যা দেখায়, তা যাচাই করতে এটি কাজে লাগান।"],
          ["Sponsor buying plus improving results is worth a closer look.", "উদ্যোক্তারা কিনছেন এবং আর্থিক ফলও ভালো হচ্ছে, এমন কোম্পানি খুঁটিয়ে দেখার মতো।"],
          ["Sponsor selling plus a weak quarter is a reason to be careful.", "উদ্যোক্তারা বিক্রি করছেন এবং প্রান্তিকের ফলও দুর্বল, এমন হলে সতর্ক থাকুন।"],
        ),
      ],
    },
  ],
  keyPoints: [
    l("Sponsors and directors must hold 30% together; below that is a warning.", "উদ্যোক্তা-পরিচালকদের সম্মিলিতভাবে 30% শেয়ার রাখতে হয়; এর নিচে নামা সতর্কসংকেত।"),
    l("Their buying is a strong sign; steady selling by several directors deserves a look.", "তাঁদের কেনা জোরালো সংকেত; একাধিক পরিচালকের নিয়মিত বিক্রি খুঁটিয়ে দেখা দরকার।"),
    l("Two groups moving the same way matters more than one.", "একটি দলের চেয়ে দুটি দল একই দিকে গেলে সংকেতটি বেশি গুরুত্বপূর্ণ।"),
  ],
  words: [
    { term: l("Sponsor", "উদ্যোক্তা"), meaning: l("A founder or founding shareholder of the company.", "কোম্পানির প্রতিষ্ঠাতা বা প্রতিষ্ঠাকালীন শেয়ারহোল্ডার।") },
  ],
  tryIt: {
    text: l("See which companies' owners bought or sold this year, and where groups move together.", "এ বছর কোন কোম্পানির উদ্যোক্তা-পরিচালকেরা কিনেছেন বা বেচেছেন, আর কোথায় একাধিক দল একই দিকে যাচ্ছে, দেখে নিন।"),
    label: l("Open “Who is buying”", "“কারা কিনছেন, কারা বেচছেন” খুলুন"),
    href: "/stock-insights/who-is-buying",
  },
  faqs: [
    {
      q: l("Is it a bad sign when a director sells shares?", "পরিচালক শেয়ার বিক্রি করলে কি খারাপ সংকেত?"),
      a: l("Not always. One sale can have personal reasons. Several directors selling over months, with weak results, is more worrying.", "সবসময় নয়। একবারের বিক্রির পেছনে ব্যক্তিগত কারণ থাকতে পারে। তবে আর্থিক ফল দুর্বল থাকার সময় কয়েক মাস ধরে একাধিক পরিচালক বিক্রি করলে তা বেশি দুশ্চিন্তার।"),
    },
  ],
};
