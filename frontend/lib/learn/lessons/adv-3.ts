import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, tip, warn } from "../build";

export const ADV_3: Lesson = {
  id: "adv-3",
  path: "advanced",
  n: 3,
  slug: LESSON_SLUGS["adv-3"],
  title: l("Is the profit real? Checking cash against profit", "মুনাফা কি আসল? নগদ টাকার সঙ্গে মিলিয়ে দেখা"),
  summary: l(
    "Profit is an accounting number; cash is what pays dividends and loans. How to check that a company's profit turns into money.",
    "মুনাফা হিসাবের খাতার একটি সংখ্যা; ডিভিডেন্ড দেওয়া আর ঋণ শোধ হয় নগদ টাকায়। কোম্পানির মুনাফা সত্যিই নগদে রূপ নিচ্ছে কি না, কীভাবে যাচাই করবেন, জানুন এই লেখায়।",
  ),
  minutes: 8,
  checked: "2026-11-25",
  keywords: l(
    "quality of earnings, operating cash flow vs profit, cash flow analysis Bangladesh, receivables, other income",
    "মুনাফার মান, পরিচালন নগদ বনাম মুনাফা, নগদ প্রবাহ বিশ্লেষণ, গ্রাহকের কাছে পাওনা, অন্যান্য আয়",
  ),
  outcomes: [
    l("Why profit and cash can drift apart", "মুনাফা আর নগদের হিসাব কেন আলাদা হতে পারে"),
    l("The one ratio to check: cash per ৳100 of profit", "যে একটি হিসাব দেখবেন: প্রতি ৳100 মুনাফায় কত নগদ"),
    l("Where one-off and outside income hides", "এককালীন ও ব্যবসার বাইরের আয় কোথায় লুকিয়ে থাকে"),
  ],
  sections: [
    {
      heading: l("Profit is not cash", "মুনাফা মানেই নগদ নয়"),
      blocks: [
        p(
          "A company books a sale when it delivers the goods, even if the customer pays months later. So profit can rise while the bank account doesn't. Over a year or two that evens out in a healthy company. When it doesn't, something is wrong.",
          "পণ্য সরবরাহের সময়েই কোম্পানি বিক্রি হিসাবে ধরে নেয়, গ্রাহক টাকা দেন হয়তো কয়েক মাস পরে। তাই ব্যাংকে টাকা না বাড়লেও খাতায় মুনাফা বাড়তে পারে। ভালো কোম্পানিতে এক-দুই বছরের মধ্যে এই ব্যবধান মিটে যায়। না মিটলে বুঝতে হবে, কোথাও সমস্যা আছে।",
        ),
      ],
    },
    {
      heading: l("Cash per ৳100 of profit", "প্রতি ৳100 মুনাফায় কত নগদ"),
      blocks: [
        p(
          "Add up **cash from operating activities** for the last three to five years and divide by profit after tax over the same years. Read it as taka of cash for every ৳100 of profit.",
          "গত তিন থেকে পাঁচ বছরের **পরিচালন কার্যক্রম থেকে নগদ** যোগ করুন, তারপর একই বছরগুলোর কর-পরবর্তী মুনাফার যোগফল দিয়ে ভাগ করুন। ফলাফলটি পড়ুন এভাবে: প্রতি ৳100 মুনাফায় কত টাকা নগদ এসেছে।",
        ),
        {
          kind: "table",
          head: [l("Cash per ৳100 of profit", "প্রতি ৳100 মুনাফায় নগদ"), l("What it means", "অর্থ")],
          rows: [
            [l("৳90 or more", "৳90 বা তার বেশি"), l("The profit is backed by cash.", "মুনাফা নগদে সমর্থিত।")],
            [l("৳50 to ৳90", "৳50 থেকে ৳90"), l("Partly backed. Find out where the rest went.", "মুনাফার একটি অংশ নগদে এসেছে। বাকিটা কোথায় গেল, খুঁজে দেখুন।")],
            [l("Under ৳50", "৳50-এর কম"), l("Mostly on paper. A warning.", "মুনাফার বেশিরভাগই শুধু হিসাবের খাতায়। সতর্ক হোন।")],
            [l("Negative", "ঋণাত্মক"), l("More cash went out than came in while it showed a profit.", "খাতায় মুনাফা দেখালেও যত নগদ এসেছে, বেরিয়ে গেছে তার চেয়ে বেশি।")],
          ],
        },
        {
          kind: "example",
          title: l("Example: three years of a made-up company", "উদাহরণ: একটি কাল্পনিক কোম্পানির তিন বছর"),
          rows: [
            { label: l("Profit after tax, 3 years", "কর-পরবর্তী মুনাফা, 3 বছর"), value: l("৳300 crore", "৳300 কোটি") },
            { label: l("Cash from operations, 3 years", "পরিচালন নগদ, 3 বছর"), value: l("৳105 crore", "৳105 কোটি") },
          ],
          total: { label: l("Cash per ৳100 of profit", "প্রতি ৳100 মুনাফায় নগদ"), value: "৳35" },
          note: l("Mostly on paper. The next step is to find where the cash went.", "মুনাফার বেশিরভাগই শুধু হিসাবের খাতায়। এরপর খুঁজে বের করতে হবে, নগদ কোথায় গেল।"),
        },
      ],
    },
    {
      heading: l("Where the cash goes", "নগদ কোথায় যায়"),
      blocks: [
        list(
          ["**Customers owe more.** Money owed (receivables) growing much faster than sales.", "**গ্রাহকের কাছে পাওনা বাড়ছে।** পাওনা (রিসিভেবল) বিক্রির চেয়ে অনেক দ্রুত বাড়ছে।"],
          ["**Goods pile up.** Stock in the warehouse growing faster than sales.", "**পণ্য জমে যাচ্ছে।** গুদামের মজুত বিক্রির চেয়ে দ্রুত বাড়ছে।"],
          ["**Money to related companies.** Advances or loans to companies of the directors, in the notes.", "**সংশ্লিষ্ট কোম্পানিতে টাকা যাচ্ছে।** পরিচালকদের কোম্পানিকে অগ্রিম বা ঋণ দেওয়া হচ্ছে; তথ্যটি থাকে হিসাবের নোটে।"],
          ["**A government customer that pays late.** Common for power companies selling to the state.", "**সরকারি গ্রাহক দেরিতে টাকা দিচ্ছে।** সরকারের কাছে বিদ্যুৎ বিক্রি করে, এমন কোম্পানিতে এটি প্রায়ই দেখা যায়।"],
        ),
      ],
    },
    {
      heading: l("Profit from outside the business", "ব্যবসার বাইরের মুনাফা"),
      blocks: [
        p(
          "Check how much of the profit comes from the business itself: operating profit, before interest and tax, against the whole profit. If the business makes ৳30 of every ৳100 and the rest is interest on deposits or a land sale, next year's profit is on weaker ground.",
          "মুনাফার কত অংশ মূল ব্যবসা থেকে আসছে, তা দেখুন। এ জন্য সুদ ও করের আগের পরিচালন মুনাফাকে মোট মুনাফার সঙ্গে তুলনা করুন। প্রতি ৳100 মুনাফার মাত্র ৳30 যদি ব্যবসা থেকে আসে আর বাকিটা আসে আমানতের সুদ বা জমি বিক্রি থেকে, তাহলে আগামী বছরের মুনাফার ভিত দুর্বল।",
        ),
        warn(
          "A profit jump of 50% or more while sales barely moved is usually a one-off. Don't value the company on it.",
          "বিক্রি প্রায় অপরিবর্তিত থাকলেও মুনাফা 50% বা তার বেশি বাড়লে তা সাধারণত এককালীন আয়। এই মুনাফার ভিত্তিতে কোম্পানির মূল্য নির্ধারণ করবেন না।",
        ),
      ],
    },
    {
      heading: l("Banks and insurers are different", "ব্যাংক ও বিমার হিসাব আলাদা"),
      blocks: [
        p(
          "A bank's cash flow swings with deposits and loans, so this test doesn't work for banks, finance companies or insurers. For them, check bad loans and provisions instead; see [How to judge a bank share](/learn/judge-a-bank-stock).",
          "ব্যাংকের নগদ প্রবাহ আমানত ও ঋণের সঙ্গে ওঠানামা করে। তাই ব্যাংক, আর্থিক প্রতিষ্ঠান বা বিমা কোম্পানির ক্ষেত্রে এই পরীক্ষা খাটে না। তাদের ক্ষেত্রে খেলাপি ঋণ ও প্রভিশন দেখুন; বিস্তারিত পড়ুন [ব্যাংকের শেয়ার যাচাই করবেন যেভাবে](/blog/judge-a-bank-stock) লেখায়।",
        ),
        tip(
          "Our report “Is the profit real?” runs this check on every non-financial company and lists the ones whose profit is mostly on paper.",
          "আমাদের “মুনাফা কি আসল?” রিপোর্ট ব্যাংক, আর্থিক প্রতিষ্ঠান ও বিমা বাদে সব কোম্পানিতে এই পরীক্ষা চালায়। যেসব কোম্পানির মুনাফার বেশিরভাগই শুধু হিসাবের খাতায়, রিপোর্টে তাদের তালিকা থাকে।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Over a few years, cash from operations should be close to profit.", "কয়েক বছরের হিসাবে পরিচালন নগদ মুনাফার কাছাকাছি থাকা উচিত।"),
    l("Under ৳50 of cash per ৳100 of profit is a warning; find where the cash went.", "প্রতি ৳100 মুনাফায় ৳50-এর কম নগদ এলে তা সতর্কসংকেত; নগদ কোথায় গেল, খুঁজে দেখুন।"),
    l("Separate the business's own profit from interest, land sales and other one-offs.", "মূল ব্যবসার মুনাফাকে সুদ, জমি বিক্রি আর অন্যান্য এককালীন আয় থেকে আলাদা করুন।"),
  ],
  words: [
    { term: l("Receivables", "পাওনা"), meaning: l("Money customers owe the company for goods already delivered.", "সরবরাহ করা পণ্যের বিপরীতে গ্রাহকের কাছে কোম্পানির পাওনা টাকা।") },
    { term: l("Operating profit", "পরিচালন মুনাফা"), meaning: l("Profit from the business itself, before interest and tax.", "সুদ ও কর বাদ দেওয়ার আগে মূল ব্যবসা থেকে অর্জিত মুনাফা।") },
  ],
  tryIt: {
    text: l("See which companies' profit is backed by cash and which is mostly on paper.", "কোন কোম্পানির মুনাফা নগদে এসেছে, আর কোনটির মুনাফার বেশিরভাগই শুধু হিসাবের খাতায়, দেখে নিন।"),
    label: l("Open “Is the profit real?”", "“মুনাফা কি আসল?” খুলুন"),
    href: "/stock-insights/is-the-profit-real",
  },
  faqs: [
    {
      q: l("Why can a company show a profit but have no cash?", "মুনাফা দেখিয়েও কোম্পানির নগদ কেন থাকে না?"),
      a: l("Sales are counted when goods are delivered, not when customers pay. If customers pay late or goods pile up, profit rises while cash doesn't.", "বিক্রি হিসাবে ধরা হয় পণ্য সরবরাহের সময়, গ্রাহক টাকা দেওয়ার সময় নয়। গ্রাহক দেরিতে টাকা দিলে বা পণ্য অবিক্রীত পড়ে থাকলে খাতায় মুনাফা বাড়ে, কিন্তু নগদ বাড়ে না।"),
    },
  ],
};
