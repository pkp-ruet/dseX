import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip } from "../build";

export const BASICS_6: Lesson = {
  id: "basics-6",
  path: "basics",
  n: 6,
  slug: LESSON_SLUGS["basics-6"],
  title: l("How many shares should you own?", "কয়টি শেয়ার রাখা উচিত?"),
  seoTitle: l("How many shares should you own? Building a balanced portfolio", "কয়টি শেয়ার রাখবেন? ভারসাম্যপূর্ণ পোর্টফোলিও গড়ার উপায়"),
  summary: l(
    "Too few shares and one bad result hurts a lot; too many and you can't follow them. How to spread your money sensibly.",
    "শেয়ার খুব কম হলে একটি খারাপ ফলেই বড় ক্ষতি হয়; খুব বেশি হলে সবগুলোর খোঁজ রাখা যায় না। বুঝেশুনে টাকা ভাগ করার নিয়ম জানুন এই লেখায়।",
  ),
  minutes: 6,
  checked: "2026-11-25",
  keywords: l(
    "how many stocks to own, diversification Bangladesh, portfolio DSE, spread money shares, sector concentration",
    "কয়টি শেয়ার রাখা উচিত, টাকা ভাগ করে রাখা, পোর্টফোলিও গড়া, এক সেক্টরে বেশি টাকা",
  ),
  outcomes: [
    l("A sensible number of shares to own", "কয়টি শেয়ার রাখা যুক্তিসংগত"),
    l("How to spread money across businesses", "আলাদা ব্যবসায় টাকা ভাগ করবেন কীভাবে"),
    l("Three lines to keep your portfolio safe", "পোর্টফোলিও নিরাপদ রাখার তিনটি সীমা"),
  ],
  sections: [
    {
      heading: l("Too few or too many", "খুব কম বা খুব বেশি"),
      blocks: [
        list(
          ["**One or two shares:** a single weak result or a bad year for that company can take a big part of your money.", "**এক-দুটি শেয়ার:** একটি খারাপ আর্থিক ফল বা কোম্পানির একটি খারাপ বছরেই আপনার টাকার বড় অংশ হারিয়ে যেতে পারে।"],
          ["**Thirty shares:** you can't follow their results and news, and most of them add little.", "**ত্রিশটি শেয়ার:** সবগুলোর আর্থিক ফল ও খবরের খোঁজ রাখা সম্ভব হয় না, আর বেশিরভাগ শেয়ার বাড়তি কোনো সুবিধা দেয় না।"],
        ),
        p(
          "For most people, **5 to 10 companies** is enough. With small money, start with 2 or 3 and add new ones as your money grows.",
          "বেশিরভাগ মানুষের জন্য **5 থেকে 10টি কোম্পানি** যথেষ্ট। পুঁজি কম হলে 2-3টি দিয়ে শুরু করুন; পুঁজি বাড়লে নতুন কোম্পানি যোগ করুন।",
        ),
      ],
    },
    {
      heading: l("Spread across businesses, not just names", "শুধু নাম নয়, ব্যবসার ধরনেও ভাগ করুন"),
      blocks: [
        p(
          "Five banks are not five different risks. When banks have a bad year, all five fall together. Own companies in different businesses: medicine, phone service, food, cement, power, banks.",
          "পাঁচটি ব্যাংক মানে পাঁচটি আলাদা ঝুঁকি নয়। ব্যাংকের জন্য খারাপ বছরে পাঁচটির দামই একসঙ্গে পড়ে। তাই ভিন্ন ভিন্ন ব্যবসার কোম্পানি রাখুন: ওষুধ, মোবাইল সেবা, খাদ্য, সিমেন্ট, বিদ্যুৎ, ব্যাংক।",
        ),
      ],
    },
    {
      heading: l("Three lines to keep", "তিনটি সীমা মেনে চলুন"),
      blocks: [
        list(
          ["No single share over **a quarter** of your money.", "একটি শেয়ারে টাকার **এক-চতুর্থাংশের** বেশি নয়।"],
          ["No single business over **40%** of your money.", "একটি ব্যবসায় টাকার **40%-এর** বেশি নয়।"],
          ["Banks, finance companies and insurers together under **half** of your money.", "ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা মিলিয়ে টাকার **অর্ধেকের** কম।"],
        ),
        {
          kind: "example",
          title: l("Example: ৳1,00,000 in six companies", "উদাহরণ: ছয়টি কোম্পানিতে ৳1,00,000"),
          rows: [
            { label: l("A medicine company", "একটি ওষুধ কোম্পানি"), value: "৳20,000" },
            { label: l("A phone company", "একটি মোবাইল কোম্পানি"), value: "৳20,000" },
            { label: l("A bank", "একটি ব্যাংক"), value: "৳15,000" },
            { label: l("A food company", "একটি খাবারের কোম্পানি"), value: "৳15,000" },
            { label: l("A cement company", "একটি সিমেন্ট কোম্পানি"), value: "৳15,000" },
            { label: l("A power company", "একটি বিদ্যুৎ কোম্পানি"), value: "৳15,000" },
          ],
          total: { label: l("Total", "মোট"), value: "৳1,00,000" },
          note: l("No share over a quarter, no business over 40%. Made-up figures to show the shape.", "কোনো শেয়ার এক-চতুর্থাংশের বেশি নয়, কোনো ব্যবসা 40%-এর বেশি নয়। কাঠামোটি বোঝাতে এটি কাল্পনিক হিসাব।"),
        },
      ],
    },
    {
      heading: l("Equal parts, then let it grow", "সমান ভাগে শুরু, তারপর বাড়তে দিন"),
      blocks: [
        p(
          "Start with roughly equal amounts. Over time your strongest companies may grow bigger in your portfolio, which is fine, until one passes a quarter of your money. Then it is worth selling a little to bring it back.",
          "প্রতিটি শেয়ারে মোটামুটি সমান টাকা দিয়ে শুরু করুন। সময়ের সঙ্গে শক্তিশালী কোম্পানিগুলোর অংশ পোর্টফোলিওতে বড় হতে পারে; তাতে সমস্যা নেই। তবে কোনোটি টাকার এক-চতুর্থাংশ ছাড়িয়ে গেলে কিছুটা বিক্রি করে সীমার মধ্যে ফিরিয়ে আনা ভালো।",
        ),
        tip(
          "Check your spread once a month, not every day. Our portfolio check flags a share or business that has grown too big.",
          "টাকার ভাগ মিলিয়ে দেখুন মাসে একবার, প্রতিদিন নয়। কোনো শেয়ার বা ব্যবসার অংশ মাত্রা ছাড়ালে আমাদের পোর্টফোলিও যাচাই তা জানিয়ে দেয়।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Own 5 to 10 companies; start with 2 or 3 if your money is small.", "5 থেকে 10টি কোম্পানি রাখুন; পুঁজি কম হলে 2-3টি দিয়ে শুরু করুন।"),
    l("Spread across different businesses, not five of the same kind.", "এক ধরনের পাঁচটি কোম্পানি নয়, টাকা ভাগ করুন আলাদা ব্যবসায়।"),
    l("Keep any share under a quarter, any business under 40%, financials under half.", "কোনো শেয়ার এক-চতুর্থাংশের নিচে, কোনো ব্যবসা 40%-এর নিচে, আর ব্যাংক-আর্থিক প্রতিষ্ঠান-বিমা মিলিয়ে অর্ধেকের নিচে রাখুন।"),
  ],
  words: [
    { term: l("Portfolio", "পোর্টফোলিও"), meaning: l("All the shares you own, taken together.", "আপনার মালিকানায় থাকা সব শেয়ারের সমষ্টি।") },
  ],
  tryIt: {
    text: l("Tell us how much you want to invest and what you want from it, and we'll suggest a spread across strong companies.", "কত টাকা বিনিয়োগ করতে চান আর বিনিয়োগ থেকে কী আশা করেন, জানান। আমরা শক্তিশালী কোম্পানিতে টাকা ভাগের একটি প্রস্তাব সাজিয়ে দেব।"),
    label: l("Open the Portfolio builder", "পোর্টফোলিও বানান খুলুন"),
    href: "/portfolio-builder",
  },
  faqs: [
    {
      q: l("How many shares should a beginner buy?", "নতুন বিনিয়োগকারী কয়টি শেয়ার কিনবেন?"),
      a: l("Start with 2 or 3 strong companies in different businesses, and build towards 5 to 10 as your money grows.", "আলাদা ব্যবসার 2-3টি শক্তিশালী কোম্পানি দিয়ে শুরু করুন। পুঁজি বাড়লে ধীরে ধীরে 5 থেকে 10টির দিকে এগোন।"),
    },
    {
      q: l("Is it safe to put all my money in banks?", "সব টাকা ব্যাংকের শেয়ারে রাখা কি নিরাপদ?"),
      a: l("It is riskier than it looks: when banks have a bad year, they tend to fall together. Keep financials under half of your money.", "ঝুঁকি যতটা মনে হয়, তার চেয়ে বেশি। ব্যাংকের জন্য খারাপ বছরে সব ব্যাংকের শেয়ার সাধারণত একসঙ্গে পড়ে। ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা মিলিয়ে টাকার অর্ধেকের নিচে রাখুন।"),
    },
  ],
};
