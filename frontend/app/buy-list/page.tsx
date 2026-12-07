import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import EmptyState from "@/components/ui/EmptyState";
import PageGate from "@/components/premium/PageGate";
import BuyListSections from "@/components/buy-list/BuyListSections";
import BuyListPromo from "@/components/buy-list/BuyListPromo";
import SellAlertsLine from "@/components/buy-list/SellAlertsLine";
import { CloseNotYet, HowWeChoose } from "@/components/buy-list/BuyListParts";
import BuyListHero from "@/components/buy-list/BuyListHero";
import { PersonalCodesProvider } from "@/components/market-analysis/PersonalCodes";
import { T } from "@/components/i18n/T";
import { getBuyList } from "@/lib/api";
import { BUY_LIST_ANCHOR, BUY_LIST_PATH } from "@/lib/buy-list";

// The list changes after each close; ISR keeps the last good page if the
// backend is down (the fetch throws, SEO rule 4).
export const revalidate = 900;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
const URL = `${BASE_URL}${BUY_LIST_PATH}`;
const TITLE = "Buy List: the best DSE shares to buy now";
const DESCRIPTION =
  "Every strong Dhaka Stock Exchange company that passes our three questions, grouped by business, with the ones at a good price today first and why. Checked after every close.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "DSE buy list",
    "best shares to buy in DSE",
    "which share to buy Bangladesh",
    "DSE stocks to buy today",
    "undervalued DSE shares",
    "Bangladesh stock market buy",
    "কোন শেয়ার কিনব",
  ],
  alternates: { canonical: URL },
  openGraph: { title: `${TITLE} | TopStockBD`, description: DESCRIPTION, url: URL, type: "website" },
};

export default async function BuyListPage() {
  const data = await getBuyList();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Buy List",
        headline: TITLE,
        description: DESCRIPTION,
        url: URL,
        inLanguage: ["en", "bn"],
        dateModified: data.as_of,
        isAccessibleForFree: false,
        hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".premium-locked" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "Buy List", item: URL },
        ],
      },
    ],
  };

  return (
    <PersonalCodesProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BuyListHero data={data} />

      <div className="bl-main">
        <PageGate promo={<BuyListPromo data={data} />} anchor={BUY_LIST_ANCHOR}>
          {data.items.length > 0 ? (
            <BuyListSections data={data} close={<CloseNotYet data={data} />} />
          ) : (
            <section className="bl-list">
              <EmptyState
                title={<T en="No share passes all three questions today" bn="আজ কোনো শেয়ার তিনটি মানদণ্ডে উত্তীর্ণ হয়নি" />}
                message={
                  <T
                    en="We never lower the bar to fill the list. The strong companies that came closest are below."
                    bn="তালিকা ভরাতে কখনো মানদণ্ড শিথিল করা হয় না। যেসব শক্তিশালী কোম্পানি সবচেয়ে কাছাকাছি ছিল, সেগুলো নিচে দেওয়া আছে।"
                  />
                }
              />
              <CloseNotYet data={data} />
            </section>
          )}
        </PageGate>
      </div>

      {/* Sell alerts on the reader's own shares. */}
      <SellAlertsLine />

      <HowWeChoose rules={data.rules} />

      {/* 2026-11-23: the Buy List says which shares; the builder says how to split your money. */}
      <p className="bl-advice">
        <T en="Want your money split across strong companies? " bn="শক্তিশালী কয়েকটি কোম্পানিতে বিনিয়োগ ভাগ করে রাখতে চান? " />
        <Link href="/portfolio-builder" className="font-semibold text-primary">
          <T en="Build a portfolio" bn="পোর্টফোলিও বানান" />
        </Link>
      </p>

      <p className="bl-advice">
        <T
          en="This is our analysis of public figures, not advice. You decide what to buy."
          bn="এটি প্রকাশিত তথ্যের ভিত্তিতে আমাদের বিশ্লেষণ, পরামর্শ নয়। কী কিনবেন, সে সিদ্ধান্ত আপনার।"
        />
      </p>
    </PersonalCodesProvider>
  );
}
