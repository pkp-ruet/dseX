import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import PageHeader from "@/components/ui/PageHeader";
import PageGuide from "@/components/seo/PageGuide";
import BuilderClient from "@/components/portfolio-builder/BuilderClient";
import { T } from "@/components/i18n/T";
import { BUILDER_PATH } from "@/lib/portfolio-builder";

// The page is the same for everyone: the explainer below is for readers and
// search, the builder itself runs in the browser for a signed-in reader
// (user decision 2026-11-23: "user must sign in to use this builder").
export const revalidate = 86400;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
const URL = `${BASE_URL}${BUILDER_PATH}`;
const TITLE = "Portfolio builder: a DSE portfolio for your money";
const DESCRIPTION =
  "Tell us how much you want to invest, what the money is for and what kind of companies you like. We build a whole Dhaka Stock Exchange portfolio from the companies our analysis rates strong: which shares, how many of each, and why.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "DSE portfolio builder",
    "how to build a share portfolio in Bangladesh",
    "which shares to buy with 1 lakh",
    "DSE portfolio for beginners",
    "dividend portfolio Bangladesh",
    "পোর্টফোলিও বানান",
    "শেয়ার পোর্টফোলিও",
  ],
  alternates: { canonical: URL },
  openGraph: { title: `${TITLE} | TopStockBD`, description: DESCRIPTION, url: URL, type: "website" },
};

const FAQ = [
  {
    q: "How does the portfolio builder pick the shares?",
    a: "It starts only from the category A companies our analysis rates strong: a profit in the latest results, no serious warnings, loans under what they have saved, and traded enough. Each share gets a job: hold steady, pay cash, grow, or bought at a low price. What your money is for decides how much goes to each job. No share gets more than 20% of the money, no business more than 30%, and a share picked to grow or for its low price at most 15%.",
    qBn: "পোর্টফোলিও বিল্ডার কীভাবে শেয়ার বাছাই করে?",
    aBn: "বাছাই শুরু হয় শুধু আমাদের বিশ্লেষণে শক্তিশালী A ক্যাটাগরির কোম্পানি থেকে, যেগুলোর সর্বশেষ আর্থিক ফলে মুনাফা আছে, গুরুতর সতর্কতা নেই, ঋণ রিজার্ভের চেয়ে কম এবং যথেষ্ট লেনদেন হয়। প্রতিটি শেয়ারের একটি ভূমিকা থাকে: স্থির ভিত্তি, নগদ আয়, প্রবৃদ্ধি বা কম দামে কেনা। আপনার লক্ষ্য অনুযায়ী ঠিক হয় কোন ভূমিকায় কতটা টাকা যাবে। কোনো শেয়ারে মোট টাকার 20%-এর বেশি রাখা হয় না, কোনো ব্যবসায় 30%-এর বেশি নয়, আর প্রবৃদ্ধি বা কম দামের জন্য বাছাই করা শেয়ারে 15%-এর বেশি নয়।",
  },
  {
    q: "Why does a share show a price to buy at?",
    a: "Some strong companies cost a little more today than we would pay. The plan gives the price to buy them at, with a price alert one tap away.",
    qBn: "কোনো শেয়ারে কেনার দাম দেওয়া থাকে কেন?",
    aBn: "কিছু শক্তিশালী কোম্পানির দাম আজ আমাদের হিসাবের চেয়ে কিছুটা বেশি। পরিকল্পনা জানিয়ে দেয় কোন দামে কিনবেন; এক ট্যাপেই প্রাইস অ্যালার্ট দেওয়া যায়।",
  },
  {
    q: "Is it free?",
    a: "Sign in and your first plan is free, in full. Building again with another amount, another purpose or other companies is part of Premium.",
    qBn: "এটি কি বিনা খরচে পাওয়া যায়?",
    aBn: "সাইন ইন করলে প্রথম পরিকল্পনা পুরোটাই বিনা খরচে পাবেন। অন্য অঙ্ক, অন্য লক্ষ্য বা অন্য ধরনের কোম্পানি দিয়ে নতুন করে বানানো প্রিমিয়ামের অংশ।",
  },
  {
    q: "Is this investment advice?",
    a: "No. It is a plan built from our analysis of each company's accounts and today's prices. Read each share's analysis before you buy, and put in only money you won't need for a few years.",
    qBn: "এটি কি বিনিয়োগ পরামর্শ?",
    aBn: "না। এটি প্রতিটি কোম্পানির আর্থিক হিসাব ও আজকের দামের ওপর আমাদের বিশ্লেষণ থেকে বানানো একটি পরিকল্পনা। কেনার আগে প্রতিটি শেয়ারের বিশ্লেষণ পড়ুন, আর শুধু সেই টাকা বিনিয়োগ করুন, যা কয়েক বছর প্রয়োজন হবে না।",
  },
];

export default function PortfolioBuilderPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: "Portfolio builder", headline: TITLE, description: DESCRIPTION, url: URL, inLanguage: ["en", "bn"] },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          // In My shares since 2026-11-25; /my is personal (noindex), so the
          // trail goes straight from Home, like Compare's.
          { "@type": "ListItem", position: 2, name: "Portfolio builder", item: URL },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHeader
        title={<T en="Build a portfolio with your money" bn="আপনার টাকায় পোর্টফোলিও বানান" />}
        lead={
          <T
            en="Three questions. We build a whole portfolio from the companies our analysis rates strong: which shares, how many of each, and why."
            bn="মাত্র তিনটি প্রশ্নের উত্তর দিন। আমাদের বিশ্লেষণে শক্তিশালী কোম্পানি থেকে পুরো পোর্টফোলিও বানিয়ে দেওয়া হবে: কোন শেয়ার, কতটি করে, আর কেন।"
          />
        }
      />

      <BuilderClient />

      <PageGuide
        title="About the portfolio builder"
        titleBn="পোর্টফোলিও বিল্ডার সম্পর্কে"
        intro={[
          <>
            Picking shares one by one often ends with too much money in one company or one business. The builder
            starts from your amount and works out <b>how to split it</b>: a few big, steady companies, some that pay
            cash every year, some whose profit is growing and some priced low for what they earn, in the mix your
            purpose asks for.
          </>,
          <>
            Every share comes from the companies our analysis rates strong, the same grade you see on each stock page
            and on the <Link href="/dsestockranking">company ranking</Link>. Each share comes with how many to buy and
            at what price; a strong company whose price is a little high today comes with the price to buy it at. Once
            you have bought, add the shares to your <Link href="/portfolio">portfolio</Link> and we check them every
            day.
          </>,
        ]}
        introBn={[
          <>
            একটি একটি করে শেয়ার বাছতে গেলে প্রায়ই একটি কোম্পানি বা একটি ব্যবসায় বেশি টাকা চলে যায়। বিল্ডার আপনার
            টাকা থেকে শুরু করে ঠিক করে <b>কীভাবে ভাগ করবেন</b>: আপনার লক্ষ্য অনুযায়ী কয়েকটি বড়, স্থিতিশীল কোম্পানি, কিছু যেগুলো প্রতি বছর নগদ
            ডিভিডেন্ড দেয়, কিছু যেগুলোর মুনাফা বাড়ছে আর কিছু যেগুলোর দাম মুনাফার তুলনায় কম।
          </>,
          <>
            প্রতিটি শেয়ার আসে আমাদের বিশ্লেষণে শক্তিশালী কোম্পানি থেকে, প্রতিটি শেয়ারের পেজে আর{" "}
            <Link href="/dsestockranking">কোম্পানির র‍্যাঙ্কিংয়ে</Link> যে গ্রেড দেখেন সেটিই। প্রতিটি শেয়ারের সঙ্গে থাকে কতটি
            কিনবেন আর কোন দামে; শক্তিশালী কোম্পানির দাম আজ কিছুটা বেশি হলে কোন দামে কিনবেন তা-ও দেওয়া থাকে। কেনার পর
            শেয়ারগুলো আপনার <Link href="/portfolio">পোর্টফোলিওতে</Link> যোগ করুন, আমরা প্রতিদিন যাচাই করব।
          </>,
        ]}
        faq={FAQ}
      />
    </>
  );
}
