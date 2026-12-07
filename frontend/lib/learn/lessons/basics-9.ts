import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, steps, warn } from "../build";

export const BASICS_9: Lesson = {
  id: "basics-9",
  path: "basics",
  n: 9,
  slug: LESSON_SLUGS["basics-9"],
  title: l("What to do when the market falls", "বাজার পড়লে করণীয়"),
  seoTitle: l("What to do when the share market falls: fear, greed and five steps", "শেয়ার বাজার পড়লে করণীয়: ভয়, লোভ আর পাঁচটি ধাপ"),
  summary: l(
    "Falls are a normal part of the market. Five calm steps for a bad month, and the habit of fear and greed that costs people most.",
    "দরপতন বাজারেরই স্বাভাবিক অংশ। খারাপ মাসে মাথা ঠান্ডা রাখার পাঁচটি ধাপ, আর ভয় ও লোভের যে অভ্যাস বিনিয়োগকারীর সবচেয়ে বেশি ক্ষতি করে, তা নিয়ে এই লেখা।",
  ),
  minutes: 6,
  checked: "2026-11-25",
  keywords: l(
    "share market falling what to do, DSE crash, fear and greed investing, panic selling, bear market Bangladesh",
    "বাজার পড়লে করণীয়, শেয়ার বাজারে দরপতন, ভয় আর লোভ, আতঙ্কে বিক্রি",
  ),
  outcomes: [
    l("Why falls are normal", "দরপতন কেন স্বাভাবিক"),
    l("Five steps for a bad month", "খারাপ মাসের জন্য পাঁচটি ধাপ"),
    l("How fear and greed cost money", "ভয় আর লোভে কীভাবে টাকা হারায়"),
  ],
  sections: [
    {
      heading: l("Falls are normal", "দরপতন স্বাভাবিক"),
      blocks: [
        p(
          "In most years the market has at least one fall of 10% or more, and some years fall far more. In 2022 and 2023, floor prices meant many shares could not be sold for months. A plan that only works when prices rise is not a plan.",
          "বেশিরভাগ বছরেই বাজারে অন্তত একবার 10% বা তার বেশি পতন হয়; কোনো কোনো বছর পতন হয় আরও অনেক বেশি। 2022 ও 2023 সালে ফ্লোর প্রাইসের কারণে অনেক শেয়ার মাসের পর মাস বিক্রিই করা যায়নি। যে পরিকল্পনা শুধু দাম বাড়লে কাজ করে, তাকে পরিকল্পনা বলা যায় না।",
        ),
      ],
    },
    {
      heading: l("Five steps when the market falls", "দরপতনে পাঁচটি ধাপ"),
      blocks: [
        steps(
          ["Don't act on the first day", "প্রথম দিনেই কিছু করবেন না", "Big falls make big headlines. Give it a few days.", "বড় পতন নিয়ে বড় শিরোনাম হয়। সিদ্ধান্তের আগে কয়েক দিন সময় নিন।"],
          ["Check your companies, not the index", "সূচক নয়, নিজের কোম্পানি দেখুন", "Did their results or news change, or only the market mood?", "কোম্পানিগুলোর আর্থিক ফল বা খবরে কিছু বদলেছে, নাকি বদলেছে শুধু বাজারের মেজাজ?"],
          ["Keep your monthly buying going", "মাসিক কেনা চালিয়ে যান", "The same money buys more shares when prices are low.", "দাম কম থাকলে একই টাকায় বেশি শেয়ার কেনা যায়।"],
          ["Lean on your emergency fund, not your shares", "শেয়ার নয়, জরুরি তহবিলে ভরসা রাখুন", "That is why you keep months of costs in the bank.", "এ জন্যই কয়েক মাসের খরচের টাকা ব্যাংকে আলাদা রাখা দরকার।"],
          ["Look again in a month", "এক মাস পরে আবার দেখুন", "Sell only for the reasons in “When to sell a share”.", "বিক্রি করুন শুধু “কখন শেয়ার বিক্রি করবেন” লেখায় বলা কারণগুলোর কোনোটি ঘটলে।"],
        ),
        warn(
          "Never borrow to buy more in a fall. A margin loan can force a sale at the worst time.",
          "পতনের সময় ধার করে বাড়তি শেয়ার কিনবেন না। মার্জিন ঋণ থাকলে সবচেয়ে খারাপ সময়েই শেয়ার বিক্রি করতে বাধ্য হতে পারেন।",
        ),
      ],
    },
    {
      heading: l("Fear and greed", "ভয় আর লোভ"),
      blocks: [
        p(
          "Most people buy after prices have risen a lot, because everyone is talking about it, and sell after prices have fallen a lot, because they are scared. That is buying high and selling low.",
          "বেশিরভাগ মানুষ শেয়ার কেনেন দাম অনেক বাড়ার পরে, কারণ তখন সবাই তা নিয়ে কথা বলেন। আর বিক্রি করেন দাম অনেক পড়ার পরে, কারণ তখন ভয় পান। ফলে তাঁরা বেশি দামে কেনেন, কম দামে বেচেন।",
        ),
        list(
          ["**Signs of greed:** prices rising fast, everyone you know buying, tips everywhere. Be more careful then.", "**লোভের লক্ষণ:** দাম দ্রুত বাড়ছে, পরিচিত সবাই কিনছেন, চারদিকে টিপস। এমন সময়ে আরও সতর্ক থাকুন।"],
          ["**Signs of fear:** headlines about a crash, people swearing off shares. Strong companies can be at their lowest prices then.", "**ভয়ের লক্ষণ:** দরপতনের শিরোনাম, অনেকে শেয়ার বাজার ছেড়ে দেওয়ার কথা বলছেন। এমন সময়েই শক্তিশালী কোম্পানির দাম সবচেয়ে কম থাকতে পারে।"],
        ),
      ],
    },
  ],
  keyPoints: [
    l("Falls of 10% or more happen in most years. Plan for them.", "বেশিরভাগ বছরেই 10% বা তার বেশি দরপতন হয়। আগে থেকেই এর জন্য প্রস্তুত থাকুন।"),
    l("Check your companies, keep buying monthly, and don't borrow.", "নিজের কোম্পানিগুলোর খোঁজ নিন, মাসিক কেনা চালিয়ে যান, আর ধার করবেন না।"),
    l("Greed buys high and fear sells low. Notice both in yourself.", "লোভের বশে বেশি দামে কেনা হয়, ভয়ের বশে কম দামে বেচা হয়। নিজের মধ্যে দুটির দিকেই নজর রাখুন।"),
  ],
  words: [
    { term: l("Floor price", "ফ্লোর প্রাইস"), meaning: l("A lowest price set by the regulator, below which a share could not trade.", "নিয়ন্ত্রক সংস্থার বেঁধে দেওয়া সর্বনিম্ন দাম, যার নিচে শেয়ার কেনাবেচা করা যেত না।") },
  ],
  tryIt: {
    text: l("See how the market did today, and whether most shares rose or fell, in plain words.", "আজ বাজার কেমন গেল, আর বেশিরভাগ শেয়ার বাড়ল না কমল, সহজ ভাষায় দেখুন।"),
    label: l("Open Market today", "আজকের বাজার খুলুন"),
    href: "/dse-today",
  },
  faqs: [
    {
      q: l("Should I sell everything when the market crashes?", "বাজারে বড় দরপতন হলে কি সব বিক্রি করে দেব?"),
      a: l("Usually not. Selling in a crash turns a fall on paper into a real loss. Check whether your companies changed; if they didn't, the fall is about mood.", "সাধারণত নয়। দরপতনের সময় বিক্রি করলে হিসাবের লোকসান বাস্তব লোকসানে পরিণত হয়। দেখুন, আপনার কোম্পানিগুলোর অবস্থায় কোনো পরিবর্তন এসেছে কি না। না এলে পতনটি বাজারের মেজাজের কারণে।"),
    },
    {
      q: l("Is a falling market a good time to buy?", "বাজার পড়ার সময় কি কেনার ভালো সময়?"),
      a: l("For strong companies you have already checked, buying in parts during a fall is often a calm choice. Buy with spare money, never borrowed money.", "আগেই খোঁজখবর নেওয়া শক্তিশালী কোম্পানির ক্ষেত্রে পতনের সময় ভাগে ভাগে কেনা প্রায়ই বিবেচনাপ্রসূত সিদ্ধান্ত। কিনুন উদ্বৃত্ত টাকায়, ধার করা টাকায় কখনো নয়।"),
    },
  ],
};
