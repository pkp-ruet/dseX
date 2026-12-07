import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, p, tip } from "../build";

export const ADV_9: Lesson = {
  id: "adv-9",
  path: "advanced",
  n: 9,
  slug: LESSON_SLUGS["adv-9"],
  title: l("How to judge each kind of business", "প্রতিটি ধরনের ব্যবসা যাচাই করবেন যেভাবে"),
  seoTitle: l("How to judge DSE sectors: pharma, textile, cement, power, insurance and more", "ডিএসইর সেক্টর বিচারের উপায়: ওষুধ, টেক্সটাইল, সিমেন্ট, বিদ্যুৎ, বিমা ও অন্যান্য"),
  summary: l(
    "A drug maker, a garment exporter and a power plant earn money in different ways. What to look at first in each of the DSE's main businesses.",
    "ওষুধ কোম্পানি, পোশাক রপ্তানিকারক আর বিদ্যুৎকেন্দ্রের আয়ের ধরন সম্পূর্ণ আলাদা। ডিএসইর প্রধান ব্যবসাগুলোর প্রতিটিতে শুরুতে কী দেখবেন, জানুন এই লেখায়।",
  ),
  minutes: 10,
  checked: "2026-11-25",
  keywords: l(
    "DSE sectors explained, pharma stocks Bangladesh, textile stocks DSE, cement sector, power sector stocks, insurance stocks",
    "ডিএসইর সেক্টর, ওষুধ কোম্পানির শেয়ার, টেক্সটাইল শেয়ার, সিমেন্ট সেক্টর, বিদ্যুৎ সেক্টর, বিমা শেয়ার",
  ),
  outcomes: [
    l("Why one checklist doesn't fit every business", "একই মানদণ্ড কেন সব ব্যবসায় খাটে না"),
    l("What to check first in seven main businesses", "সাতটি প্রধান ব্যবসায় আগে কী দেখবেন"),
    l("The risk that matters most in each", "প্রতিটি ব্যবসার সবচেয়ে বড় ঝুঁকি"),
  ],
  sections: [
    {
      heading: l("One checklist doesn't fit all", "এক মানদণ্ডে সব ব্যবসা চলে না"),
      blocks: [
        p(
          "Profit, loans, cash and dividends matter everywhere. But a drug maker lives on its brands and margins, a garment exporter on thin margins and the dollar, a power plant on one customer's contract. Knowing the business tells you which number to look at first. Banks have their own post: [How to judge a bank share](/learn/judge-a-bank-stock).",
          "মুনাফা, ঋণ, নগদ ও ডিভিডেন্ড সব ব্যবসাতেই গুরুত্বপূর্ণ। কিন্তু ওষুধ কোম্পানির শক্তি তার ব্র্যান্ড ও মার্জিন, পোশাক রপ্তানিকারকের ভরসা সামান্য মার্জিন আর ডলারের দর, আর বিদ্যুৎকেন্দ্রের আয় নির্ভর করে একক গ্রাহকের সঙ্গে চুক্তির ওপর। ব্যবসার ধরন জানলেই বোঝা যায়, কোন সংখ্যা আগে দেখতে হবে। ব্যাংক নিয়ে আলাদা লেখা আছে: [ব্যাংকের শেয়ার যাচাই করবেন যেভাবে](/blog/judge-a-bank-stock)।",
        ),
      ],
    },
    {
      heading: l("Pharmaceuticals", "ওষুধ"),
      blocks: [
        p(
          "Look for a high, steady share of each sale kept as profit, a wide range of products, and growing exports. New plants show ambition but add loans; check they start earning. The risk: costlier imported raw materials when the taka weakens.",
          "দেখুন, বিক্রির একটি বড় ও স্থিতিশীল অংশ মুনাফা হিসেবে থাকছে কি না, পণ্যের পরিসর বিস্তৃত কি না, আর রপ্তানি বাড়ছে কি না। নতুন কারখানা প্রবৃদ্ধির উচ্চাশা দেখায়, কিন্তু ঋণও বাড়ায়; কারখানাটি আয় করতে শুরু করেছে কি না, মিলিয়ে নিন। মূল ঝুঁকি: টাকার মান কমলে আমদানি করা কাঁচামালের খরচ বেড়ে যায়।",
        ),
      ],
    },
    {
      heading: l("Textiles and garments", "টেক্সটাইল ও পোশাক"),
      blocks: [
        p(
          "Margins are thin, so small cost changes swing profit. Check loans and interest closely, export orders, and gas and power supply. The risk: a few bad years can leave heavy debt, and many small textile companies on the DSE are in Z category.",
          "এ ব্যবসায় মার্জিন কম, তাই খরচ সামান্য বদলালেই মুনাফায় বড় ওঠানামা হয়। ঋণ ও সুদ, রপ্তানি আদেশ, আর গ্যাস-বিদ্যুতের সরবরাহ খুঁটিয়ে দেখুন। মূল ঝুঁকি: কয়েকটি খারাপ বছরেই ঋণের বোঝা ভারী হয়ে যেতে পারে; ডিএসইর অনেক ছোট টেক্সটাইল কোম্পানি এখন Z ক্যাটাগরিতে।",
        ),
      ],
    },
    {
      heading: l("Cement and steel", "সিমেন্ট ও ইস্পাত"),
      blocks: [
        p(
          "They depend on building activity and on imported raw materials priced in dollars. Check how full the plants run and how margins held when the taka fell. The risk: profit swings with the building cycle and the exchange rate.",
          "এই ব্যবসা নির্ভর করে নির্মাণকাজের গতি আর ডলারে কেনা আমদানি কাঁচামালের ওপর। কারখানা সক্ষমতার কতটা ব্যবহার করছে, আর টাকার মান কমার সময় মার্জিন কেমন ছিল, দেখুন। মূল ঝুঁকি: নির্মাণকাজের চক্র ও বিনিময় হারের সঙ্গে মুনাফা ওঠানামা করে।",
        ),
      ],
    },
    {
      heading: l("Power and fuel", "বিদ্যুৎ ও জ্বালানি"),
      blocks: [
        p(
          "A power plant sells to the government under a contract. Check how many years are left on it, and how much the government owes (receivables). The risk: late payment hurts cash, and when a contract ends without renewal, so does the income.",
          "বিদ্যুৎকেন্দ্র চুক্তির আওতায় সরকারের কাছে বিদ্যুৎ বিক্রি করে। চুক্তির মেয়াদ আর কত বছর বাকি, আর সরকারের কাছে পাওনা কত, দেখুন। মূল ঝুঁকি: বিল পেতে দেরি হলে নগদ সংকট দেখা দেয়, আর নবায়ন ছাড়া চুক্তি শেষ হলে আয়ও বন্ধ হয়ে যায়।",
        ),
      ],
    },
    {
      heading: l("Telecom and food", "টেলিকম ও খাদ্য"),
      blocks: [
        p(
          "Telecom and branded food companies often earn steady cash and pay high dividends. Check the share of profit paid out and any large tax or regulatory dispute in the notes. The risk: a change in tax or rules can cut profit quickly.",
          "টেলিকম ও ব্র্যান্ডেড খাদ্যপণ্যের কোম্পানি প্রায়ই নিয়মিত নগদ আয় করে এবং বেশি ডিভিডেন্ড দেয়। মুনাফার কত অংশ ডিভিডেন্ড হিসেবে বিতরণ হচ্ছে, আর নোটে বড় কোনো কর বা নিয়ন্ত্রক বিরোধের উল্লেখ আছে কি না, দেখুন। মূল ঝুঁকি: কর বা নিয়মকানুন বদলালে মুনাফা দ্রুত কমে যেতে পারে।",
        ),
      ],
    },
    {
      heading: l("Insurance and finance companies", "বিমা ও আর্থিক প্রতিষ্ঠান"),
      blocks: [
        p(
          "General insurers earn from premiums less claims, plus income on their investments; check the claims they pay against premiums. Life insurers are judged on the growth of their fund. Finance companies (non-bank lenders) are judged like banks, and several on the DSE carry very high bad loans; check them before anything else.",
          "সাধারণ বিমা কোম্পানির আয় আসে প্রিমিয়াম থেকে দাবি পরিশোধের পর যা থাকে তা থেকে, আর বিনিয়োগের আয় থেকে; প্রিমিয়ামের তুলনায় কত দাবি পরিশোধ করছে, দেখুন। জীবন বিমা কোম্পানির বিচার হয় লাইফ ফান্ডের প্রবৃদ্ধি দিয়ে। আর্থিক প্রতিষ্ঠানের (ব্যাংক নয় এমন ঋণদাতা) বিচার হয় ব্যাংকের মতো করেই। ডিএসইর কয়েকটি আর্থিক প্রতিষ্ঠানের খেলাপি ঋণ অনেক বেশি; সবার আগে সেটি দেখুন।",
        ),
        tip(
          "Each sector's page on TopStockBD shows its companies side by side, with the sector's middle price for profit, so you can see who is cheap or dear within its own business.",
          "TopStockBD-তে প্রতিটি সেক্টরের পেজে সেক্টরের কোম্পানিগুলো পাশাপাশি দেখানো হয়, সঙ্গে থাকে সেক্টরের মাঝামাঝি পিই। ফলে একই ব্যবসার মধ্যে কোন শেয়ার সস্তা, কোনটি দামি, সহজে বোঝা যায়।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Know the business first: it tells you which number matters most.", "আগে ব্যবসার ধরন জানুন; তা থেকেই বোঝা যায়, কোন সংখ্যা সবচেয়ে জরুরি।"),
    l("Pharma: margins and exports. Textiles: loans and thin margins. Cement: building and the dollar.", "ওষুধ: মার্জিন ও রপ্তানি। টেক্সটাইল: ঋণ ও কম মার্জিন। সিমেন্ট: নির্মাণকাজ ও ডলারের দর।"),
    l("Power: contract years and government payments. Finance companies: bad loans first.", "বিদ্যুৎ: চুক্তির মেয়াদ ও সরকারের কাছে পাওনা। আর্থিক প্রতিষ্ঠান: সবার আগে খেলাপি ঋণ।"),
  ],
  words: [
    { term: l("Margin", "মার্জিন"), meaning: l("The share of each sale a company keeps as profit.", "বিক্রির যে অংশ কোম্পানির কাছে মুনাফা হিসেবে থাকে।") },
  ],
  tryIt: {
    text: l("Open any sector to compare its companies on profit, price and dividend.", "যেকোনো সেক্টর খুলে তার কোম্পানিগুলোকে মুনাফা, দাম ও ডিভিডেন্ডের হিসাবে তুলনা করুন।"),
    label: l("Open Sectors", "সেক্টর খুলুন"),
    href: "/sectors",
  },
  faqs: [
    {
      q: l("Which sector is best for long-term investing on the DSE?", "ডিএসইতে দীর্ঘমেয়াদি বিনিয়োগের জন্য কোন সেক্টর ভালো?"),
      a: l("No sector is best for everyone. Strong companies exist in many sectors; spreading across a few, and judging each by its own business, is safer than picking one sector.", "সবার জন্য সেরা কোনো সেক্টর নেই। অনেক সেক্টরেই শক্তিশালী কোম্পানি আছে। একটি সেক্টরে সব টাকা না রেখে কয়েকটি সেক্টরে ভাগ করা, আর প্রতিটি কোম্পানিকে তার নিজের ব্যবসার মানদণ্ডে বিচার করাই নিরাপদ।"),
    },
  ],
};
