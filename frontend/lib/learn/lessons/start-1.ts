import type { Lesson } from "../types";
import { LESSON_SLUGS } from "../slugs";
import { flow, l, list, p, steps, tip, warn } from "../build";

export const START_1: Lesson = {
  id: "start-1",
  path: "start",
  n: 1,
  slug: LESSON_SLUGS["start-1"],
  title: l("How to open a BO account", "বিও অ্যাকাউন্ট খুলবেন যেভাবে"),
  seoTitle: l("How to open a BO account in Bangladesh, step by step", "বিও অ্যাকাউন্ট খোলার নিয়ম, ধাপে ধাপে"),
  summary: l(
    "Choose a broker, keep your papers ready, and open the account that holds your shares. Usually done in a few working days.",
    "ব্রোকার বেছে নিন, কাগজপত্র গুছিয়ে রাখুন, তারপর খুলুন সেই অ্যাকাউন্ট, যেখানে আপনার শেয়ার জমা থাকবে। পুরো কাজ সাধারণত কয়েক কর্মদিবসে শেষ হয়।",
  ),
  minutes: 7,
  checked: "2026-11-25",
  keywords: l(
    "how to open BO account Bangladesh, BO account documents, BO account fee, choose broker Bangladesh, online BO account",
    "বিও অ্যাকাউন্ট খোলার নিয়ম, বিও অ্যাকাউন্টের কাগজপত্র, বিও অ্যাকাউন্টের ফি, ব্রোকার বাছাই, অনলাইনে বিও অ্যাকাউন্ট",
  ),
  outcomes: [
    l("How to choose a broker", "কীভাবে ব্রোকার বাছবেন"),
    l("Which papers to keep ready", "কোন কাগজপত্র তৈরি রাখবেন"),
    l("The five steps to your BO account", "বিও অ্যাকাউন্টের পাঁচটি ধাপ"),
  ],
  sections: [
    {
      heading: l("Before you begin", "শুরু করার আগে"),
      blocks: [
        p(
          "A **BO account** holds your shares, the way a bank account holds money. Your shares are kept at CDBL, the national share registry, in your name. A **broker** opens the account for you and places your buy and sell orders.",
          "ব্যাংক অ্যাকাউন্টে যেমন টাকা থাকে, **বিও অ্যাকাউন্টে** তেমনি থাকে শেয়ার। শেয়ারগুলো আপনার নামে জমা থাকে সিডিবিএলে, যা দেশের কেন্দ্রীয় শেয়ার সংরক্ষণকারী প্রতিষ্ঠান। অ্যাকাউন্টটি খুলে দেয় একটি **ব্রোকার হাউস**; আপনার কেনাবেচার আদেশও বাজারে পাঠায় তারাই।",
        ),
        flow(
          [
            ["You", "আপনি"],
            ["Broker", "ব্রোকার"],
            ["DSE", "ডিএসই"],
            ["Your BO account at CDBL", "সিডিবিএলে আপনার বিও অ্যাকাউন্ট"],
          ],
        ),
        warn(
          "Use only money you won't need for at least three years, and never borrowed money. Brokers offer **margin loans** to buy more than you have; if prices fall, they can sell your shares at a loss. The safer choice is not to take one.",
          "বিনিয়োগ করুন শুধু সেই টাকা, যা অন্তত তিন বছর আপনার লাগবে না। ধার করা টাকায় কখনো নয়। হাতের টাকার চেয়ে বেশি শেয়ার কেনার জন্য ব্রোকাররা **মার্জিন ঋণ** দেয়; দাম পড়লে তারা লোকসানেই আপনার শেয়ার বিক্রি করে দিতে পারে। এই ঋণ না নেওয়াই নিরাপদ।",
        ),
      ],
    },
    {
      heading: l("Step 1: Choose a broker", "ধাপ 1: ব্রোকার বেছে নিন"),
      blocks: [
        p(
          "More than 300 brokers can trade on the DSE. The DSE website lists every one with its registration number. Compare a few on these points.",
          "ডিএসইতে লেনদেনের অনুমতি আছে 300টির বেশি ব্রোকারের। নিবন্ধন নম্বরসহ পুরো তালিকা ডিএসইর ওয়েবসাইটে পাওয়া যায়। কয়েকটি ব্রোকারকে নিচের বিষয়গুলোতে মিলিয়ে দেখুন।",
        ),
        {
          kind: "table",
          head: [l("Check", "কী দেখবেন"), l("What to ask", "কী জিজ্ঞেস করবেন")],
          rows: [
            [l("Fee", "ফি"), l("The fee on each trade with every charge included. Usually 0.3% to 0.5%, on buying and on selling.", "সব খরচসহ প্রতি লেনদেনের ফি। সাধারণত 0.3% থেকে 0.5%, কেনা ও বেচা দুই ক্ষেত্রেই।")],
            [l("App", "অ্যাপ"), l("Easy on your phone, and it shows your shares and money clearly.", "ফোনে সহজে চালানো যায় কি না, শেয়ার ও টাকার হিসাব পরিষ্কার দেখায় কি না।")],
            [l("Paying out", "টাকা ফেরত"), l("How many days until your money reaches your bank.", "কত দিনে টাকা আপনার ব্যাংকে পৌঁছায়।")],
            [l("Help", "সাহায্য"), l("An office near you, or a phone line and email that answer.", "কাছাকাছি অফিস আছে কি না, ফোন ও ইমেইলে সাড়া মেলে কি না।")],
            [l("History", "পুরোনো রেকর্ড"), l("Years in business, and whether BSEC has acted against it.", "কত বছর ধরে ব্যবসা করছে, বিএসইসি কখনো তাদের বিরুদ্ধে ব্যবস্থা নিয়েছে কি না।")],
          ],
        },
        tip(
          "A careful broker matters more than the cheapest one. The broker holds your money for trading.",
          "সবচেয়ে সস্তা ব্রোকারের চেয়ে নির্ভরযোগ্য ব্রোকার বেশি জরুরি, কারণ লেনদেনের টাকা তাদের কাছেই থাকে।",
        ),
      ],
    },
    {
      heading: l("Step 2: Keep your papers ready", "ধাপ 2: কাগজপত্র তৈরি রাখুন"),
      blocks: [
        list(
          ["Your national ID card, both sides.", "আপনার জাতীয় পরিচয়পত্র, দুই পাশ।"],
          ["A recent photo of you.", "আপনার সাম্প্রতিক ছবি।"],
          ["A bank account in your own name: bank, branch, account number and routing number. Some brokers ask for a cheque leaf.", "নিজের নামে একটি ব্যাংক অ্যাকাউন্ট: ব্যাংক, শাখা, অ্যাকাউন্ট নম্বর আর রাউটিং নম্বর। কিছু ব্রোকার একটি চেকও চায়।"],
          ["Your nominee's name, national ID card and photo.", "নমিনির নাম, জাতীয় পরিচয়পত্র আর ছবি।"],
          ["Your own mobile number and email.", "নিজের মোবাইল নম্বর আর ইমেইল।"],
        ),
        p(
          "You don't need a TIN to open the account. It helps later, because less tax is taken from your dividends when you have one.",
          "অ্যাকাউন্ট খুলতে টিআইএন লাগে না। তবে পরে এটি কাজে আসে: টিআইএন থাকলে ডিভিডেন্ড থেকে কম কর কাটা হয়।",
        ),
      ],
    },
    {
      heading: l("Step 3: Fill in the form", "ধাপ 3: ফরম পূরণ করুন"),
      blocks: [
        steps(
          ["Open the broker's app or visit its office", "ব্রোকারের অ্যাপ খুলুন বা অফিসে যান", "Many brokers let you apply in the app with your national ID card and a photo of your face.", "অনেক ব্রোকারের অ্যাপে জাতীয় পরিচয়পত্র আর নিজের মুখের ছবি দিয়েই আবেদন করা যায়।"],
          ["Choose a single account", "একক অ্যাকাউন্ট বেছে নিন", "In your name alone. A joint account is for two people.", "অ্যাকাউন্টটি হবে শুধু আপনার নামে। যৌথ অ্যাকাউন্ট খোলা হয় দুজনের নামে।"],
          ["Add your bank account and nominee", "ব্যাংক অ্যাকাউন্ট আর নমিনি যোগ করুন", "You can name one or two nominees and split the share between them.", "এক বা দুজন নমিনির নাম দিতে পারেন, আর কে কত অংশ পাবেন তা ভাগ করে দিতে পারেন।"],
          ["Sign every page yourself", "প্রতিটি পৃষ্ঠায় নিজে সই করুন", "Keep a copy of everything you submit.", "জমা দেওয়া সব কাগজের একটি করে কপি নিজের কাছে রাখুন।"],
        ),
        warn(
          "Never sign a blank form, and never give a broker a signed blank cheque.",
          "কখনো ফাঁকা ফরমে সই করবেন না, আর ব্রোকারকে সই করা ফাঁকা চেক দেবেন না।",
        ),
      ],
    },
    {
      heading: l("Step 4: Pay the fees", "ধাপ 4: ফি দিন"),
      blocks: [
        p(
          "There is a one-time opening fee, and a yearly fee your broker collects for CDBL every year, usually around June. Both are a few hundred taka. Ask your broker for today's amounts.",
          "অ্যাকাউন্ট খোলার সময় একবার ফি দিতে হয়। এ ছাড়া প্রতিবছর একটি বার্ষিক ফি আছে, যা ব্রোকার সিডিবিএলের পক্ষে সাধারণত জুনের দিকে কেটে নেয়। দুটিই কয়েকশো টাকার মধ্যে। বর্তমান পরিমাণ ব্রোকারের কাছ থেকে জেনে নিন।",
        ),
      ],
    },
    {
      heading: l("Step 5: Get your BO ID and check it", "ধাপ 5: বিও আইডি পেয়ে মিলিয়ে নিন"),
      blocks: [
        p(
          "Within a few working days you get a 16-digit **BO ID** and a login for the broker's app. Before you put money in, check three things on your account details.",
          "কয়েক কর্মদিবসের মধ্যে আপনি 16 সংখ্যার একটি **বিও আইডি** আর ব্রোকারের অ্যাপের লগইন পাবেন। টাকা জমা দেওয়ার আগে অ্যাকাউন্টের তথ্যে তিনটি জিনিস মিলিয়ে নিন।",
        ),
        list(
          ["Your name and national ID number are exactly right.", "আপনার নাম আর জাতীয় পরিচয়পত্রের নম্বর হুবহু ঠিক আছে।"],
          ["The bank account is your own. Dividends and sale money go only there.", "ব্যাংক অ্যাকাউন্টটি আপনার নিজের। ডিভিডেন্ড আর বিক্রির টাকা শুধু সেখানেই যায়।"],
          ["The mobile number is yours. CDBL texts it every time shares go in or out.", "মোবাইল নম্বরটি আপনার। শেয়ার ঢুকলে বা বের হলে সিডিবিএল প্রতিবার সেখানে এসএমএস পাঠায়।"],
        ),
        p(
          "Done. Next: [add money and buy your first share](/learn/buy-sell-shares).",
          "কাজ শেষ। পরের ধাপ: [টাকা জমা দিয়ে প্রথম শেয়ার কিনুন](/blog/buy-sell-shares)।",
        ),
      ],
    },
  ],
  keyPoints: [
    l("Pick a careful broker. Compare the full fee, the app and how fast they pay you.", "নির্ভরযোগ্য ব্রোকার বেছে নিন। পুরো ফি, অ্যাপ আর টাকা ফেরতের গতি মিলিয়ে দেখুন।"),
    l("Keep ready: national ID, photo, your own bank account, your nominee's details, your own phone number.", "তৈরি রাখুন: জাতীয় পরিচয়পত্র, ছবি, নিজের ব্যাংক অ্যাকাউন্ট, নমিনির তথ্য, নিজের মোবাইল নম্বর।"),
    l("Sign everything yourself, and check your details once the BO ID arrives.", "সবকিছুতে নিজে সই করুন, আর বিও আইডি পেলে তথ্যগুলো মিলিয়ে নিন।"),
  ],
  words: [
    { term: l("BO account", "বিও অ্যাকাউন্ট"), meaning: l("Your account at CDBL that holds your shares.", "সিডিবিএলে আপনার অ্যাকাউন্ট, যেখানে শেয়ার থাকে।") },
    { term: l("Nominee", "নমিনি"), meaning: l("The person who receives your shares if you die.", "আপনার মৃত্যুর পর যিনি শেয়ার পাবেন।") },
    { term: l("Margin loan", "মার্জিন ঋণ"), meaning: l("Money a broker lends you to buy shares. If prices fall, it can sell your shares.", "শেয়ার কিনতে ব্রোকারের দেওয়া ঋণ। দাম পড়লে ব্রোকার শেয়ার বিক্রি করে দিতে পারে।") },
  ],
  faqs: [
    {
      q: l("How long does it take to open a BO account?", "বিও অ্যাকাউন্ট খুলতে কত দিন লাগে?"),
      a: l("Usually a few working days after you submit the form and papers.", "ফরম ও কাগজপত্র জমা দেওয়ার পর সাধারণত কয়েক কর্মদিবস লাগে।"),
    },
    {
      q: l("Do I need a TIN to open a BO account?", "বিও অ্যাকাউন্ট খুলতে কি টিআইএন লাগে?"),
      a: l("No. It helps later, because less tax is taken from your dividends when you have one.", "না। তবে পরে এটি কাজে আসে: টিআইএন থাকলে ডিভিডেন্ড থেকে কম কর কাটা হয়।"),
    },
    {
      q: l("How much money do I need to start?", "শুরু করতে কত টাকা লাগে?"),
      a: l("There is no minimum. Many people start with ৳10,000 to ৳20,000 and add a little every month.", "কোনো ন্যূনতম পরিমাণ নেই। অনেকে ৳10,000 থেকে ৳20,000 দিয়ে শুরু করে প্রতি মাসে কিছু করে যোগ করেন।"),
    },
  ],
};
