import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { l, list, p, steps, tip, warn } from "../build";

export const ADV_2: Lesson = {
  id: "adv-2",
  path: "advanced",
  n: 2,
  slug: LESSON_SLUGS["adv-2"],
  title: l("How to read quarterly results in 5 minutes", "5 মিনিটে প্রান্তিকের ফল পড়বেন যেভাবে"),
  seoTitle: l("How to read DSE quarterly results (Q1, Q2, Q3) in 5 minutes", "ডিএসইর প্রান্তিকের ফল (Q1, Q2, Q3) পড়বেন যেভাবে"),
  summary: l(
    "Every company posts its quarterly results to the DSE in the same short format. Here is what each line means and how to tell a good report from a worrying one.",
    "প্রতিটি কোম্পানি একই সংক্ষিপ্ত ছকে ডিএসইতে প্রান্তিকের ফল প্রকাশ করে। প্রতিটি লাইনের অর্থ কী, আর ভালো ফল ও উদ্বেগজনক ফল কীভাবে আলাদা করবেন, জানুন এই লেখায়।",
  ),
  minutes: 8,
  checked: "2026-11-25",
  keywords: l(
    "DSE quarterly results, Q1 Q2 Q3 EPS, NOCFPS meaning, half yearly results Bangladesh, EPS last 12 months",
    "প্রান্তিকের ফল, Q1 Q2 Q3 ইপিএস, এনওসিএফপিএস মানে, অর্ধবার্ষিক ফল, গত 12 মাসের ইপিএস",
  ),
  outcomes: [
    l("What each line of the DSE results post means", "ডিএসইতে প্রকাশিত ফলের প্রতিটি লাইনের অর্থ"),
    l("Why you compare with the same quarter last year", "গত বছরের একই প্রান্তিকের সঙ্গে কেন তুলনা করবেন"),
    l("How to work out profit for the last 12 months", "গত 12 মাসের মুনাফা কীভাবে বের করবেন"),
  ],
  sections: [
    {
      heading: l("The post, line by line", "প্রকাশিত ফল, লাইন ধরে ধরে"),
      blocks: [
        p(
          "A few weeks after each quarter, the company posts a short notice on the DSE with its unaudited figures. It always carries the same lines.",
          "প্রতিটি প্রান্তিক শেষ হওয়ার কয়েক সপ্তাহের মধ্যে কোম্পানি অনিরীক্ষিত হিসাবসহ ডিএসইতে একটি সংক্ষিপ্ত নোটিশ দেয়। এতে সবসময় একই লাইনগুলো থাকে।",
        ),
        {
          kind: "table",
          head: [l("Line", "লাইন"), l("What it means", "অর্থ")],
          rows: [
            [l("EPS for the quarter", "প্রান্তিকের ইপিএস"), l("Profit per share in these three months, against the same three months last year.", "এই তিন মাসের শেয়ারপ্রতি মুনাফা, পাশে গত বছরের একই তিন মাসের হিসাব।")],
            [l("EPS for the period (year so far)", "সময়কালের ইপিএস (বছরের এ পর্যন্ত)"), l("Profit per share from the start of the year to now, against last year's same months.", "বছরের শুরু থেকে এ পর্যন্ত শেয়ারপ্রতি মুনাফা, পাশে গত বছরের একই সময়ের হিসাব।")],
            [l("NOCFPS", "এনওসিএফপিএস"), l("Cash from the business per share, year so far. Negative means more cash went out than came in.", "বছরের এ পর্যন্ত ব্যবসা থেকে আসা শেয়ারপ্রতি নগদ। ঋণাত্মক হলে বুঝবেন, যত নগদ এসেছে তার চেয়ে বেশি বেরিয়ে গেছে।")],
            [l("NAV per share", "শেয়ারপ্রতি এনএভি"), l("What the company owns less what it owes, per share, at the quarter's end.", "প্রান্তিক শেষে কোম্পানির মোট সম্পদ থেকে দায় বাদ দিলে শেয়ারপ্রতি যা থাকে।")],
          ],
        },
        p(
          "Figures in brackets, such as (1.20), are negative.",
          "বন্ধনীর ভেতরের সংখ্যা, যেমন (1.20), ঋণাত্মক বোঝায়।",
        ),
      ],
    },
    {
      heading: l("Always compare with the same quarter last year", "তুলনা করুন গত বছরের একই প্রান্তিকের সঙ্গে"),
      blocks: [
        p(
          "Many businesses have seasons: a cement company sells more in the dry months, a garment maker ships more before Western holidays. So compare January to March with January to March last year, not with the quarter before.",
          "অনেক ব্যবসার বিক্রি মৌসুমভেদে ওঠানামা করে। শুষ্ক মৌসুমে সিমেন্ট বেশি বিক্রি হয়, আবার পশ্চিমা দেশের ছুটির আগে পোশাক কারখানার রপ্তানি বাড়ে। তাই জানুয়ারি-মার্চের ফলকে আগের প্রান্তিকের সঙ্গে নয়, গত বছরের জানুয়ারি-মার্চের সঙ্গে তুলনা করুন।",
        ),
        list(
          ["**Year so far up 10% or more:** a better report.", "**বছরের এ পর্যন্ত 10% বা তার বেশি বেড়েছে:** ভালো ফল।"],
          ["**Within 10% either way:** about the same.", "**10%-এর মধ্যে কমবেশি:** প্রায় একই রকম।"],
          ["**Down 10% to 25%:** worth a closer look.", "**10% থেকে 25% কমেছে:** খুঁটিয়ে দেখা দরকার।"],
          ["**Down more than 25%, or a loss:** a weaker report. A cheap-looking price may be cheap for a reason.", "**25%-এর বেশি কমেছে, বা লোকসান হয়েছে:** দুর্বল ফল। দাম সস্তা মনে হলেও তার পেছনে কারণ থাকতে পারে।"],
        ),
      ],
    },
    {
      heading: l("Profit for the last 12 months", "গত 12 মাসের মুনাফা"),
      blocks: [
        p(
          "The P/E you see is usually based on the last full year. After a quarter, you can bring it up to date.",
          "আপনি যে পিই দেখেন, তা সাধারণত গত পুরো বছরের মুনাফার ভিত্তিতে হিসাব করা। নতুন প্রান্তিকের ফল এলে নিজেই তা হালনাগাদ করে নিতে পারেন।",
        ),
        {
          kind: "example",
          title: l("Example: profit per share for the last 12 months", "উদাহরণ: গত 12 মাসের শেয়ারপ্রতি মুনাফা"),
          rows: [
            { label: l("Last full year's EPS", "গত পুরো বছরের ইপিএস"), value: "৳8.00" },
            { label: l("Less last year's first 6 months", "বাদ: গত বছরের প্রথম 6 মাস"), value: "−৳3.50" },
            { label: l("Plus this year's first 6 months", "যোগ: এ বছরের প্রথম 6 মাস"), value: "+৳4.20" },
          ],
          total: { label: l("EPS for the last 12 months", "গত 12 মাসের ইপিএস"), value: "৳8.70" },
          note: l("At a price of ৳87, that is 10 years of profit, not the 10.9 the full-year figure suggests.", "৳87 দামে পিই দাঁড়ায় 10; পুরো বছরের হিসাবে যা দেখাত 10.9।"),
        },
      ],
    },
    {
      heading: l("Four things that should make you look again", "যে চারটি বিষয় দেখলে দ্বিতীয়বার ভাববেন"),
      blocks: [
        list(
          ["Profit up, but NOCFPS negative and getting worse.", "মুনাফা বেড়েছে, কিন্তু এনওসিএফপিএস ঋণাত্মক এবং আরও খারাপ হচ্ছে।"],
          ["A big jump in profit with no change in sales mentioned, often from a one-off gain.", "বিক্রি না বাড়লেও মুনাফায় বড় লাফ, যা প্রায়ই আসে এককালীন লাভ থেকে।"],
          ["The latest quarter alone much weaker than the earlier ones, even if the year so far looks fine.", "বছরের এ পর্যন্ত হিসাব ভালো দেখালেও শুধু সর্বশেষ প্রান্তিক আগেরগুলোর চেয়ে অনেক দুর্বল।"],
          ["Results posted late, or a board meeting postponed more than once.", "ফল প্রকাশে দেরি, বা পর্ষদ সভা একাধিকবার পিছিয়ে যাওয়া।"],
        ),
        warn(
          "Quarterly figures are not audited. A year-end that differs a lot from the three quarters before it deserves a question.",
          "প্রান্তিকের হিসাব নিরীক্ষিত নয়। আগের তিন প্রান্তিকের তুলনায় বছর শেষের নিরীক্ষিত হিসাব অনেক আলাদা হলে প্রশ্ন তোলা উচিত।",
        ),
      ],
    },
    {
      heading: l("A five-minute routine", "পাঁচ মিনিটের রুটিন"),
      blocks: [
        steps(
          ["Year so far against last year", "বছরের এ পর্যন্ত বনাম গত বছর"],
          ["The latest quarter alone", "শুধু সর্বশেষ প্রান্তিক"],
          ["NOCFPS: positive, and moving with profit?", "এনওসিএফপিএস ধনাত্মক কি না, মুনাফার সঙ্গে তাল মেলাচ্ছে কি না"],
          ["Update the P/E with the last 12 months", "গত 12 মাস দিয়ে পিই হালনাগাদ করুন"],
          ["Note one line for next quarter", "পরের প্রান্তিকের জন্য এক লাইন নোট রাখুন"],
        ),
        tip(
          "Our Results page reads every report as it is posted and says whether it is better, about the same or weaker.",
          "প্রতিটি প্রান্তিকের ফল প্রকাশের সঙ্গে সঙ্গে আমাদের আর্থিক ফল পেজ তা বিশ্লেষণ করে, আর জানিয়ে দেয় ফলটি ভালো, প্রায় একই, না দুর্বল।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Compare with the same quarter last year, and look at the year so far and the latest quarter alone.", "গত বছরের একই প্রান্তিকের সঙ্গে তুলনা করুন। দেখুন বছরের এ পর্যন্ত হিসাব, আর আলাদা করে শুধু সর্বশেষ প্রান্তিক।"),
    l("Profit should come with cash: watch NOCFPS.", "মুনাফার সঙ্গে নগদও আসা উচিত, তাই এনওসিএফপিএস দেখুন।"),
    l("Update the price-for-profit with the last 12 months after each quarter.", "প্রতিটি প্রান্তিকের পর গত 12 মাসের মুনাফা দিয়ে পিই হালনাগাদ করুন।"),
  ],
  words: [
    { term: l("NOCFPS", "এনওসিএফপিএস"), meaning: l("Net operating cash flow per share: cash from the business, per share.", "শেয়ারপ্রতি নিট পরিচালন নগদ প্রবাহ: ব্যবসা থেকে আসা শেয়ারপ্রতি নগদ।") },
    { term: l("Last 12 months (TTM)", "গত 12 মাস"), meaning: l("Profit over the latest four quarters, the most recent full-year view.", "সর্বশেষ চার প্রান্তিকের মোট মুনাফা, যা বছরের সবচেয়ে হালনাগাদ চিত্র দেয়।") },
  ],
  tryIt: {
    text: l("See every company's latest results, newest first, and whether each was better or weaker.", "প্রতিটি কোম্পানির সর্বশেষ আর্থিক ফল দেখুন, নতুনগুলো আগে, আর জেনে নিন কোনটি ভালো, কোনটি দুর্বল।"),
    label: l("Open Results", "আর্থিক ফল খুলুন"),
    href: "/results",
  },
  faqs: [
    {
      q: l("What is NOCFPS in DSE results?", "ডিএসইর ফলে এনওসিএফপিএস কী?"),
      a: l("Net operating cash flow per share: how much cash the business brought in per share in the period. Negative means more cash went out than came in.", "এর পূর্ণ রূপ শেয়ারপ্রতি নিট পরিচালন নগদ প্রবাহ। সংশ্লিষ্ট সময়ে ব্যবসা থেকে শেয়ারপ্রতি কত নগদ এসেছে, এটি তা দেখায়। ঋণাত্মক হলে বুঝবেন, যত নগদ এসেছে তার চেয়ে বেশি বেরিয়ে গেছে।"),
    },
    {
      q: l("Are quarterly results audited?", "প্রান্তিকের ফল কি নিরীক্ষিত?"),
      a: l("No. Only the yearly accounts are audited. Quarterly figures are the company's own.", "না। নিরীক্ষা হয় শুধু বার্ষিক হিসাবের। প্রান্তিকের হিসাব কোম্পানির নিজের তৈরি।"),
    },
  ],
};
