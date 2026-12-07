import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, steps, tip } from "../build";

export const ADV_10: Lesson = {
  id: "adv-10",
  path: "advanced",
  n: 10,
  slug: LESSON_SLUGS["adv-10"],
  title: l("How much to put in each share", "প্রতিটি শেয়ারে কত টাকা রাখবেন"),
  seoTitle: l("How much to put in each share: sizing and rebalancing a DSE portfolio", "প্রতিটি শেয়ারে কত টাকা রাখবেন: পোর্টফোলিও সাজানো ও ভারসাম্য রক্ষা"),
  summary: l(
    "Equal parts is a fine start. Here is how to size each share by how sure you are and how risky it is, and when to rebalance.",
    "সমান ভাগে শুরু করা ভালো পদ্ধতি। এরপর কোম্পানির ওপর আপনার আস্থা আর শেয়ারটির ঝুঁকি বুঝে প্রতিটিতে কত টাকা রাখবেন, আর কখন ভারসাম্য ফেরাবেন, জানুন এই লেখায়।",
  ),
  minutes: 8,
  checked: "2026-11-25",
  keywords: l(
    "position sizing, portfolio weight per stock, rebalancing portfolio Bangladesh, cash reserve investing",
    "প্রতিটি শেয়ারে কত টাকা, পোর্টফোলিওর ভাগ, পোর্টফোলিওর ভারসাম্য, নগদ রেখে বিনিয়োগ",
  ),
  outcomes: [
    l("Three sizes for three kinds of share", "তিন ধরনের শেয়ারের জন্য তিন রকম ভাগ"),
    l("When and how to rebalance", "কখন আর কীভাবে ভারসাম্য ফেরাবেন"),
    l("Why keeping some cash is part of the plan", "কিছু নগদ হাতে রাখা কেন পরিকল্পনারই অংশ"),
  ],
  sections: [
    {
      heading: l("Size by how sure you are and how risky it is", "আস্থা ও ঝুঁকি বুঝে ভাগ ঠিক করুন"),
      blocks: [
        p(
          "Equal parts protect you from your own overconfidence, which is why they are a good start. With experience, you can give more to companies you understand well and that are strong, and less to smaller, riskier ones, while keeping the safety lines from [How many shares should you own?](/learn/how-many-shares-to-own).",
          "সমান ভাগ আপনাকে নিজের অতি-আত্মবিশ্বাসের ঝুঁকি থেকে রক্ষা করে, তাই শুরুতে এটিই ভালো। অভিজ্ঞতা বাড়লে যে কোম্পানির ব্যবসা ভালো বোঝেন এবং যা শক্তিশালী, তাতে বেশি টাকা রাখতে পারেন; ছোট ও ঝুঁকিপূর্ণ কোম্পানিতে রাখুন কম। তবে [কয়টি শেয়ার রাখা উচিত?](/blog/how-many-shares-to-own) লেখায় বলা নিরাপত্তার সীমাগুলো মেনে চলুন।",
        ),
      ],
    },
    {
      heading: l("Three sizes", "তিন রকম ভাগ"),
      blocks: [
        {
          kind: "table",
          head: [l("Kind of share", "শেয়ারের ধরন"), l("Size", "ভাগ"), l("Example", "উদাহরণ")],
          rows: [
            [l("Core: strong all round, big, pays cash every year", "মূল শেয়ার: সব দিকে শক্তিশালী, বড়, প্রতিবছর নগদ ডিভিডেন্ড দেয়"), l("10% to 20% each", "প্রতিটি 10% থেকে 20%"), l("A large drug maker or phone company", "বড় ওষুধ বা মোবাইল কোম্পানি")],
            [l("Steady: mostly strong, fair price", "স্থিতিশীল শেয়ার: বেশিরভাগ দিকে শক্তিশালী, দাম ন্যায্য"), l("5% to 10% each", "প্রতিটি 5% থেকে 10%"), l("A mid-sized food or cement company", "মাঝারি আকারের খাদ্য বা সিমেন্ট কোম্পানি")],
            [l("Small bet: smaller, less certain", "ছোট ঝুঁকি: ছোট কোম্পানি, অনিশ্চয়তা বেশি"), l("Up to 3% each, 10% in all", "প্রতিটি 3% পর্যন্ত, সব মিলিয়ে 10%"), l("A company recovering from a bad year", "খারাপ বছর কাটিয়ে ঘুরে দাঁড়াচ্ছে এমন কোম্পানি")],
          ],
        },
        p(
          "Never more than a quarter in one share, never more than 40% in one business, and banks, finance companies and insurers together under half.",
          "একটি শেয়ারে কখনো মোট টাকার এক-চতুর্থাংশের বেশি রাখবেন না, একটি ব্যবসায় 40%-এর বেশি নয়, আর ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা মিলিয়ে অর্ধেকের কম।",
        ),
      ],
    },
    {
      heading: l("Rebalancing", "ভারসাম্য ফেরানো"),
      blocks: [
        p(
          "Prices move, so your sizes drift. Check twice a year, and act only when something has crossed a line, not for small drifts. Each trade costs fees.",
          "দাম ওঠানামা করে, তাই সময়ের সঙ্গে প্রতিটি শেয়ারের ভাগও বদলে যায়। বছরে দুবার হিসাব মিলিয়ে দেখুন। পদক্ষেপ নিন শুধু কোনো সীমা পার হলে, ছোটখাটো পরিবর্তনে নয়, কারণ প্রতিটি লেনদেনেই ফি লাগে।",
        ),
        steps(
          ["List each share's part of your money", "মোট টাকায় প্রতিটি শেয়ারের ভাগ লিখুন"],
          ["Mark anything over its size, or over a quarter", "যে শেয়ার নির্ধারিত ভাগ বা এক-চতুর্থাংশ ছাড়িয়েছে, চিহ্নিত করুন"],
          ["Check why it grew", "ভাগ কেন বেড়েছে, দেখুন", "Price only, or a stronger business? A stronger business can earn a slightly bigger size.", "শুধু দাম বেড়েছে, নাকি ব্যবসাও আরও শক্তিশালী হয়েছে? ব্যবসা শক্তিশালী হলে একটু বড় ভাগ রাখা যায়।"],
          ["Sell the excess, or stop adding to it", "বাড়তি অংশ বিক্রি করুন, বা ওই শেয়ার আর কিনবেন না"],
          ["Put new money into what is below its size", "নতুন টাকা দিন নির্ধারিত ভাগের নিচে থাকা শেয়ারে"],
        ),
        tip(
          "Directing new money to what is underweight often rebalances without selling at all, and without the fees.",
          "নতুন টাকা কম ভাগের শেয়ারে দিলে প্রায়ই কিছু বিক্রি না করেই, বাড়তি ফি ছাড়াই ভারসাম্য ফিরে আসে।",
        ),
      ],
    },
    {
      heading: l("Keep some cash", "কিছু নগদ হাতে রাখুন"),
      blocks: [
        list(
          ["Keep 5% to 10% of your share money as cash at the broker or in the bank.", "শেয়ারে বিনিয়োগের টাকার 5% থেকে 10% নগদ হিসেবে ব্রোকারের অ্যাকাউন্টে বা ব্যাংকে রাখুন।"],
          ["It lets you buy when a strong company falls to a good price, without selling something else.", "কোনো শক্তিশালী কোম্পানির দাম আকর্ষণীয় পর্যায়ে নামলে অন্য শেয়ার বিক্রি না করেই কেনা যায়।"],
          ["It is separate from your emergency fund, which stays out of shares entirely.", "এই নগদ জরুরি তহবিল থেকে আলাদা; জরুরি তহবিল শেয়ার বাজারের বাইরেই রাখুন।"],
        ),
      ],
    },
  ],
  keyPoints: [
    l("Start equal; later give strong, well-understood companies more and small bets less.", "শুরু করুন সমান ভাগে; পরে শক্তিশালী ও ভালোভাবে বোঝা কোম্পানিতে বেশি, ঝুঁকিপূর্ণ ছোট কোম্পানিতে কম রাখুন।"),
    l("Keep the lines: a quarter per share, 40% per business, financials under half.", "সীমা মেনে চলুন: একটি শেয়ারে এক-চতুর্থাংশ, একটি ব্যবসায় 40%, আর ব্যাংক-আর্থিক প্রতিষ্ঠান-বিমা মিলিয়ে অর্ধেকের নিচে।"),
    l("Rebalance twice a year, mostly by directing new money; keep some cash.", "বছরে দুবার ভারসাম্য ফেরান, প্রধানত নতুন টাকা দিয়ে; আর কিছু নগদ হাতে রাখুন।"),
  ],
  words: [
    { term: l("Rebalancing", "ভারসাম্য ফেরানো"), meaning: l("Bringing each share back to its planned part of your money.", "মোট টাকায় প্রতিটি শেয়ারের অংশকে পরিকল্পিত ভাগে ফিরিয়ে আনা।") },
  ],
  tryIt: {
    text: l("Our portfolio check shows each share's part of your money and flags anything over the lines.", "আমাদের পোর্টফোলিও যাচাই মোট টাকায় প্রতিটি শেয়ারের ভাগ দেখায়, আর কোনো সীমা পার হলে জানিয়ে দেয়।"),
    label: l("Open Portfolio", "পোর্টফোলিও খুলুন"),
    href: "/portfolio",
  },
  faqs: [
    {
      q: l("What percentage of my portfolio should one stock be?", "একটি শেয়ার পোর্টফোলিওর কত শতাংশ হওয়া উচিত?"),
      a: l("For most investors, no more than a quarter, and usually 5% to 20% depending on how strong and well understood the company is.", "বেশিরভাগ বিনিয়োগকারীর ক্ষেত্রে এক-চতুর্থাংশের বেশি নয়। কোম্পানি কতটা শক্তিশালী এবং আপনি তার ব্যবসা কতটা বোঝেন, তা অনুযায়ী সাধারণত 5% থেকে 20%।"),
    },
  ],
};
