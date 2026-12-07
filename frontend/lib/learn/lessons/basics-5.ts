import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip } from "../build";

export const BASICS_5: Lesson = {
  id: "basics-5",
  path: "basics",
  n: 5,
  slug: LESSON_SLUGS["basics-5"],
  title: l("Cheap or expensive? How to judge a share's price", "সস্তা নাকি দামি? শেয়ারের দাম যাচাই করবেন যেভাবে"),
  seoTitle: l("Cheap or expensive? How to judge a share's price (P/E made simple)", "সস্তা নাকি দামি? শেয়ারের দাম বিচারের উপায়, সহজ ভাষায় পিই"),
  summary: l(
    "A share's price means nothing alone. Here is how to compare it with what the company earns, its own past and similar companies.",
    "শুধু দাম দেখে শেয়ার সস্তা না দামি, বোঝা যায় না। দামকে কোম্পানির আয়, তার নিজের অতীত আর একই ধরনের কোম্পানির সঙ্গে কীভাবে তুলনা করবেন, এই লেখায় তা দেখানো হয়েছে।",
  ),
  minutes: 7,
  checked: "2026-11-25",
  keywords: l(
    "PE ratio meaning, is a share cheap, how to value a stock Bangladesh, PB ratio, undervalued stock DSE",
    "পিই রেশিও মানে, শেয়ার সস্তা কি না, শেয়ারের ন্যায্য দাম, পিবি, কম দামের শেয়ার",
  ),
  outcomes: [
    l("Why the price on its own tells you nothing", "শুধু দাম কেন কিছু বলে না"),
    l("How to read “years of profit you pay for”", "পিই কীভাবে পড়বেন"),
    l("When a cheap share is cheap for a reason", "কোন শেয়ার সস্তা হওয়ার পেছনে কারণ থাকে"),
  ],
  sections: [
    {
      heading: l("The price alone says nothing", "শুধু দাম কিছুই বলে না"),
      blocks: [
        p(
          "A ৳20 share is not cheaper than a ৳500 share. What matters is how much profit you get for the price you pay.",
          "৳20-এর শেয়ার মানেই ৳500-এর শেয়ারের চেয়ে সস্তা নয়। আসল প্রশ্ন হলো, যে দাম দিচ্ছেন, তার বিনিময়ে কতটা মুনাফা পাচ্ছেন।",
        ),
      ],
    },
    {
      heading: l("Years of profit you pay for", "পিই: কত বছরের মুনাফায় দাম উঠে আসে"),
      blocks: [
        p(
          "Divide the share price by the profit per share for a year. The answer is how many years of today's profit you pay for. Investors call it the **P/E**.",
          "শেয়ারের দামকে এক বছরের শেয়ারপ্রতি মুনাফা দিয়ে ভাগ করুন। ফলাফল বলে দেয়, আজকের হারে মুনাফা হলে কত বছরে দামটি উঠে আসবে। বিনিয়োগকারীরা একে বলেন **পিই**।",
        ),
        {
          kind: "example",
          title: l("Example: two shares", "উদাহরণ: দুটি শেয়ার"),
          rows: [
            { label: l("Share X: price ৳60, profit a share ৳5", "শেয়ার X: দাম ৳60, শেয়ারপ্রতি মুনাফা ৳5"), value: l("12 years", "12 বছর") },
            { label: l("Share Y: price ৳30, profit a share ৳1", "শেয়ার Y: দাম ৳30, শেয়ারপ্রতি মুনাফা ৳1"), value: l("30 years", "30 বছর") },
          ],
          note: l(
            "Share Y costs half as much per share, yet you pay far more for each taka of its profit.",
            "শেয়ার Y-এর দাম অর্ধেক, তবু প্রতি টাকা মুনাফার জন্য সেখানে আপনাকে অনেক বেশি দিতে হচ্ছে।",
          ),
        },
      ],
    },
    {
      heading: l("Compare with three things", "তিনটি জিনিসের সঙ্গে তুলনা করুন"),
      blocks: [
        list(
          ["**Its own past.** Is it paying more or fewer years of profit than it usually does?", "**কোম্পানির নিজের অতীত।** স্বাভাবিক সময়ের পিইর তুলনায় এখনকার পিই বেশি, না কম?"],
          ["**Similar companies.** A bank against other banks, a drug maker against other drug makers.", "**একই ধরনের কোম্পানি।** ব্যাংকের তুলনা হবে অন্য ব্যাংকের সঙ্গে, ওষুধ কোম্পানির তুলনা অন্য ওষুধ কোম্পানির সঙ্গে।"],
          ["**A bank deposit.** 12 years of profit means the company earns about 8% of the price a year. A one-year deposit pays about 10% now, without risk to your money.", "**ব্যাংক আমানত।** পিই 12 মানে কোম্পানি বছরে দামের প্রায় 8% আয় করে। অথচ এখন এক বছরের মেয়াদি আমানতে প্রায় 10% পাওয়া যায়, মূলধন হারানোর ঝুঁকি ছাড়াই।"],
        ),
        p(
          "For banks, investors also compare the price with what the company owns per share (**P/B**). Below 1 means you pay less than its book value.",
          "ব্যাংকের ক্ষেত্রে বিনিয়োগকারীরা দামকে শেয়ারপ্রতি নিট সম্পদের সঙ্গেও তুলনা করেন; এই অনুপাতের নাম **পিবি**। পিবি 1-এর নিচে মানে, হিসাবের খাতায় থাকা মূল্যের চেয়ে কম দামে শেয়ার কিনছেন।",
        ),
      ],
    },
    {
      heading: l("Cheap for a reason", "সস্তা হওয়ার কারণ থাকে"),
      blocks: [
        p(
          "A share that looks cheap is often cheap because something is wrong. Before you call it a bargain, check:",
          "যে শেয়ার সস্তা মনে হয়, অনেক সময় কোনো সমস্যার কারণেই তা সস্তা। একে সুযোগ ভাবার আগে দেখে নিন:",
        ),
        list(
          ["Is profit falling, or did the latest results show a loss?", "মুনাফা কি কমছে, বা সর্বশেষ ফলে লোকসান দেখা গেছে?"],
          ["Is last year's profit a one-off, such as selling land?", "গত বছরের মুনাফা কি জমি বিক্রির মতো কোনো এককালীন আয় থেকে এসেছে?"],
          ["Are its loans heavy, or is it in Z category?", "ঋণ কি বেশি, বা কোম্পানিটি কি Z ক্যাটাগরিতে?"],
        ),
        tip(
          "A strong company at a fair price is usually a better buy than a weak company at a very low price.",
          "খুব কম দামে দুর্বল কোম্পানি কেনার চেয়ে ন্যায্য দামে শক্তিশালী কোম্পানি কেনা সাধারণত ভালো সিদ্ধান্ত।",
        ),
      ],
    },
    {
      heading: l("On TopStockBD", "TopStockBD-তে"),
      blocks: [
        p(
          "Every company's page says whether today's price is low, fair or high for what it earns, and shows the price range we think it is worth.",
          "প্রতিটি কোম্পানির পেজে বলা থাকে, আয়ের তুলনায় আজকের দাম কম, ন্যায্য না বেশি। সঙ্গে থাকে আমাদের হিসাবে শেয়ারটির ন্যায্য দামের পরিসর।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Judge a price by the profit you get for it, not by the number itself.", "দাম বিচার করুন তার বিনিময়ে পাওয়া মুনাফা দিয়ে, শুধু অঙ্ক দেখে নয়।"),
    l("Compare years of profit with its own past, similar companies and a bank deposit.", "পিইকে তুলনা করুন কোম্পানির নিজের অতীত, একই ধরনের কোম্পানি আর ব্যাংক আমানতের সঙ্গে।"),
    l("Check why a cheap share is cheap before you buy it.", "কেনার আগে জেনে নিন, সস্তা শেয়ারটি কেন সস্তা।"),
  ],
  words: [
    { term: l("P/E", "পিই"), meaning: l("Price divided by profit per share: years of today's profit you pay for.", "দামকে শেয়ারপ্রতি মুনাফা দিয়ে ভাগ করলে পিই পাওয়া যায়। আজকের হারে মুনাফা হলে কত বছরে দাম উঠে আসবে, এটি তা দেখায়।") },
    { term: l("P/B", "পিবি"), meaning: l("Price divided by what the company owns per share.", "দামকে শেয়ারপ্রতি নিট সম্পদ দিয়ে ভাগ করলে পিবি পাওয়া যায়।") },
  ],
  faqs: [
    {
      q: l("What is a good P/E for a DSE share?", "ডিএসইতে কত পিই হলে ভালো?"),
      a: l("There's no single number. Compare it with the company's own usual P/E and with similar companies; a lower one than both is worth a closer look.", "নির্দিষ্ট কোনো সংখ্যা নেই। কোম্পানির স্বাভাবিক পিই আর একই ধরনের কোম্পানির পিইর সঙ্গে তুলনা করুন। দুটির চেয়েই কম হলে শেয়ারটি খুঁটিয়ে দেখার মতো।"),
    },
    {
      q: l("Is a share with a very low P/E always cheap?", "খুব কম পিই মানেই কি শেয়ার সস্তা?"),
      a: l("No. A one-off profit or falling earnings can make the P/E look low. Check that the profit is real and steady.", "না। এককালীন মুনাফা বা কমতে থাকা আয়ের কারণেও পিই কম দেখাতে পারে। মুনাফা নিয়মিত ব্যবসা থেকে আসছে এবং স্থিতিশীল কি না, তা মিলিয়ে নিন।"),
    },
  ],
};
