import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, warn } from "../build";

export const BASICS_10: Lesson = {
  id: "basics-10",
  path: "basics",
  n: 10,
  slug: LESSON_SLUGS["basics-10"],
  title: l("Rumour shares: how to stay safe", "গুজবের শেয়ার: নিরাপদ থাকবেন যেভাবে"),
  seoTitle: l("Rumour shares on the DSE: how to spot them and stay safe", "ডিএসইতে গুজবের শেয়ার: চিনবেন ও নিরাপদ থাকবেন যেভাবে"),
  summary: l(
    "Small companies whose prices jump on tips, not results. What they look like, how they usually end, and a two-minute check for any tip.",
    "এসব ছোট কোম্পানির দাম বাড়ে আর্থিক ফলে নয়, টিপসের জোরে। কীভাবে চিনবেন, এমন দাম বাড়া সাধারণত কীভাবে শেষ হয়, আর যেকোনো টিপস দুই মিনিটে যাচাই করার উপায় জানুন এই লেখায়।",
  ),
  minutes: 6,
  checked: "2026-11-25",
  keywords: l(
    "rumour shares DSE, share market tips Bangladesh, gambling shares, pump and dump, DSE price query",
    "গুজবের শেয়ার, শেয়ার বাজারের টিপস, জুয়ার শেয়ার, দাম কারসাজি, ডিএসইর কারণ জানতে চাওয়া",
  ),
  outcomes: [
    l("What a rumour share looks like", "গুজবের শেয়ার দেখতে কেমন"),
    l("How these runs usually end", "এমন দাম বাড়া সাধারণত কীভাবে শেষ হয়"),
    l("Four questions to check any tip", "যেকোনো টিপস যাচাই করার চারটি প্রশ্ন"),
  ],
  sections: [
    {
      heading: l("What a rumour share looks like", "গুজবের শেয়ার দেখতে কেমন"),
      blocks: [
        list(
          ["A small company, often weak, in a loss, or in Z category.", "কোম্পানিটি ছোট, প্রায়ই দুর্বল, লোকসানে আছে, বা Z ক্যাটাগরিতে।"],
          ["The price rises 30% to 50% or more in a few weeks.", "কয়েক সপ্তাহে দাম 30% থেকে 50% বা তারও বেশি বেড়ে যায়।"],
          ["No results, dividend or other news from the company explains it.", "কোম্পানির আর্থিক ফল, ডিভিডেন্ড বা অন্য কোনো খবরে এই দাম বাড়ার ব্যাখ্যা মেলে না।"],
          ["Trading jumps, and tips spread in social media and paid groups.", "লেনদেন হঠাৎ বেড়ে যায়, আর সামাজিক মাধ্যম ও টাকার বিনিময়ে চলা গ্রুপে টিপস ছড়ায়।"],
        ),
      ],
    },
    {
      heading: l("How it usually ends", "সাধারণত কীভাবে শেষ হয়"),
      blocks: [
        p(
          "Those who bought early sell to those who bought late, and the price falls back, often below where it started. The last buyers carry the loss.",
          "যাঁরা আগে কিনেছিলেন, তাঁরা পরে আসা ক্রেতাদের কাছে বিক্রি করে বেরিয়ে যান। এরপর দাম আবার নেমে আসে, প্রায়ই শুরুর চেয়েও নিচে। লোকসানের বোঝা বইতে হয় সবশেষে কেনা বিনিয়োগকারীদের।",
        ),
        p(
          "When a price jumps without reason, the DSE often asks the company why. A reply that it has **no undisclosed price-sensitive information** means the company itself knows of nothing behind the rise.",
          "অকারণে দাম লাফালে ডিএসই প্রায়ই কোম্পানির কাছে কারণ জানতে চায়। কোম্পানি যদি জানায় যে **কোনো অপ্রকাশিত মূল্য-সংবেদনশীল তথ্য নেই**, তার অর্থ, দাম বাড়ার পেছনে কোম্পানি নিজেও কোনো কারণ জানে না।",
        ),
      ],
    },
    {
      heading: l("Check any tip in two minutes", "দুই মিনিটে যেকোনো টিপস যাচাই করুন"),
      blocks: [
        list(
          ["Is it in category A?", "শেয়ারটি কি A ক্যাটাগরির?"],
          ["Did it make a profit in its latest results?", "সর্বশেষ আর্থিক ফলে কি কোম্পানিটি মুনাফা করেছে?"],
          ["Did the price jump without any news from the company?", "কোম্পানির কোনো খবর ছাড়াই কি দাম লাফিয়েছে?"],
          ["Who is giving the tip, and what do they gain if you buy?", "টিপসটি কে দিচ্ছেন, আর আপনি কিনলে তাঁর কী লাভ?"],
        ),
        p(
          "If the answers are no, no, yes and unclear, it is safer to let this one go.",
          "উত্তরগুলো যদি হয় না, না, হ্যাঁ ও অস্পষ্ট, তাহলে শেয়ারটি এড়িয়ে যাওয়াই নিরাপদ।",
        ),
        warn(
          "Paid tip groups make money from your fees and, sometimes, from selling to you. No one can promise a share will double.",
          "টাকার বিনিময়ে টিপস দেওয়া গ্রুপগুলোর আয় আসে আপনার দেওয়া ফি থেকে, কখনো কখনো আপনার কাছে শেয়ার বিক্রি করেও। কোনো শেয়ারের দাম দ্বিগুণ হবে, এমন প্রতিশ্রুতি কেউ দিতে পারে না।",
        ),
      ],
    },
    {
      heading: l("On TopStockBD", "TopStockBD-তে"),
      blocks: [
        p(
          "A company's page lists the problems we found, including a price that ran up with no company news. Check it before you act on any tip.",
          "কোম্পানির পেজে আমাদের চোখে পড়া সমস্যাগুলোর তালিকা থাকে; কোম্পানির খবর ছাড়া দাম বেড়ে যাওয়াও তার একটি। কোনো টিপস অনুযায়ী কেনাবেচার আগে পেজটি দেখে নিন।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Rumour shares are usually small, weak companies whose price jumps with no company news.", "গুজবের শেয়ার সাধারণত ছোট, দুর্বল কোম্পানির শেয়ার, যার দাম কোম্পানির কোনো খবর ছাড়াই লাফিয়ে বাড়ে।"),
    l("Late buyers usually carry the loss when the price falls back.", "দাম নামলে সাধারণত শেষে কেনা মানুষেরাই লোকসান বহন করেন।"),
    l("Check every tip with four questions before you act.", "যেকোনো টিপস চারটি প্রশ্নে যাচাই করুন, তারপর সিদ্ধান্ত নিন।"),
  ],
  words: [
    { term: l("Price-sensitive information", "মূল্য-সংবেদনশীল তথ্য"), meaning: l("News that can move a share's price, such as results or a dividend, which a company must announce.", "যে খবর শেয়ারের দামে প্রভাব ফেলতে পারে, যেমন আর্থিক ফল বা ডিভিডেন্ড। কোম্পানি এমন তথ্য প্রকাশ করতে বাধ্য।") },
  ],
  tryIt: {
    text: l("Look up the share someone tipped you and see the problems we found.", "যে শেয়ারের টিপস পেয়েছেন, সেটি খুঁজে দেখুন, আমরা কোনো সমস্যা পেয়েছি কি না।"),
    label: l("See all companies", "সব কোম্পানি দেখুন"),
    href: "/dsestockranking",
  },
  faqs: [
    {
      q: l("Are share tips in Facebook groups reliable?", "ফেসবুক গ্রুপের শেয়ার টিপস কি নির্ভরযোগ্য?"),
      a: l("Rarely. Check who gains from the tip and whether the company's own results explain the price. Most tips skip both.", "খুব কমই। দেখুন টিপসে কার লাভ, আর কোম্পানির নিজের আর্থিক ফলে দামের ব্যাখ্যা মেলে কি না। বেশিরভাগ টিপস এই দুটি প্রশ্নই এড়িয়ে যায়।"),
    },
    {
      q: l("Why does the DSE ask companies about price jumps?", "দাম লাফালে ডিএসই কেন কোম্পানির কাছে কারণ জানতে চায়?"),
      a: l("To check whether any news is behind the rise. A reply that nothing is undisclosed means the jump has no reason the company knows of.", "দাম বাড়ার পেছনে কোনো খবর আছে কি না, তা জানতে। কোম্পানি অপ্রকাশিত কিছু নেই বলে জানালে বোঝা যায়, দাম বাড়ার এমন কোনো কারণ নেই, যা কোম্পানির জানা।"),
    },
  ],
};
