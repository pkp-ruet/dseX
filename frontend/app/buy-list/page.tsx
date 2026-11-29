import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import Link from "@/components/ui/Link";
import EmptyState from "@/components/ui/EmptyState";
import PageGate from "@/components/premium/PageGate";
import BuyListView from "@/components/buy-list/BuyListView";
import BuyListPromo from "@/components/buy-list/BuyListPromo";
import {
  AlsoPassed,
  ChecksLine,
  CloseNotYet,
  GlanceCard,
  HowWeChoose,
  ListChanges,
  ListNotes,
} from "@/components/buy-list/BuyListParts";
import { PersonalCodesProvider } from "@/components/market-analysis/PersonalCodes";
import { dayShort } from "@/components/dividend-calendar/dates";
import { IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { getBuyList } from "@/lib/api";
import { BUY_LIST_ANCHOR, BUY_LIST_PATH } from "@/lib/buy-list";

// The list changes after each close; ISR keeps the last good page if the
// backend is down (the fetch throws, SEO rule 4).
export const revalidate = 900;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
const URL = `${BASE_URL}${BUY_LIST_PATH}`;
const TITLE = "Buy List: the best DSE shares to buy today";
const DESCRIPTION =
  "The Dhaka Stock Exchange companies we would own for years: strong for months, a long record of profit and cash dividends, nothing seriously wrong, and how to buy each at today's price. Checked after every close.";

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
  const day = dayShort(data.as_of);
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
          { "@type": "ListItem", position: 2, name: "Lists", item: `${BASE_URL}/lists` },
          { "@type": "ListItem", position: 3, name: "Buy List", item: URL },
        ],
      },
    ],
  };

  return (
    <PersonalCodesProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHeader
        eyebrow={
          <span className="bl-eyebrow">
            <span className="bl-crown">
              <IconCrown size={14} />
              <T en="Premium" bn="প্রিমিয়াম" />
            </span>
            {data.live_prices ? (
              <T
                en={`List from the close on ${day.en} · Prices from today's trading`}
                bn={`${day.bn} বাজার বন্ধের পরের তালিকা · দাম আজকের লেনদেনের`}
              />
            ) : (
              <T en={`Checked after the close, ${day.en}`} bn={`বাজার বন্ধের পর যাচাই, ${day.bn}`} />
            )}
          </span>
        }
        title={<T en="Today's Buy List" bn="আজকের কেনার তালিকা" />}
        lead={
          data.count > 0 && (data.passed ?? data.count) > data.count ? (
            <T
              en={`Companies we would own for years, and how to buy each at today's price: ${data.passed} of the ${data.universe} companies we check passed all three of our questions. ${data.count} are on the list; the rest are left out to keep it spread across businesses.`}
              bn={`যে কোম্পানিগুলো আমরা বছরের পর বছর রাখার মতো মনে করি, আর আজকের দামে প্রতিটি কীভাবে কিনবেন: আমরা যে ${data.universe}টি কোম্পানি যাচাই করি, তার ${data.passed}টি আমাদের তিনটি প্রশ্নেই পাস করেছে। তালিকায় ${data.count}টি; বাকিগুলো বাদ, যাতে তালিকা নানা ব্যবসায় ছড়ানো থাকে।`}
            />
          ) : data.count > 0 ? (
            <T
              en={`Companies we would own for years, and how to buy each at today's price: ${data.count} of the ${data.universe} companies we check passed all three of our questions.`}
              bn={`যে কোম্পানিগুলো আমরা বছরের পর বছর রাখার মতো মনে করি, আর আজকের দামে প্রতিটি কীভাবে কিনবেন: আমরা যে ${data.universe}টি কোম্পানি যাচাই করি, তার ${data.count}টি আমাদের তিনটি প্রশ্নেই পাস করেছে।`}
            />
          ) : (
            <T
              en={`Companies we would own for years. Of the ${data.universe} companies we check, none passes all three of our questions today.`}
              bn={`যে কোম্পানিগুলো আমরা বছরের পর বছর রাখার মতো মনে করি। আমরা যে ${data.universe}টি কোম্পানি যাচাই করি, আজ তার কোনোটিই আমাদের তিনটি প্রশ্নে পাস করেনি।`}
            />
          )
        }
      />
      <ChecksLine />

      <div className="bl-layout">
        <div className="bl-main">
          <PageGate promo={<BuyListPromo data={data} />} anchor={BUY_LIST_ANCHOR}>
            <section className="bl-list" aria-labelledby="bl-list-t">
              <div className="bl-list-head">
                <h2 id="bl-list-t" className="bl-h2 bl-h2--lg">
                  <T en={`Today's ${data.count} shares`} bn={`আজকের ${data.count}টি শেয়ার`} />
                </h2>
                <ListChanges data={data} />
              </div>
              {data.items.length > 0 ? (
                <>
                  <BuyListView data={data} />
                  <ListNotes data={data} />
                </>
              ) : (
                <EmptyState
                  title={<T en="No share passes all three questions today" bn="আজ কোনো শেয়ার তিনটি প্রশ্নে পাস করেনি" />}
                  message={
                    <T
                      en="We never lower the bar to fill the list. The strong companies that came closest are below."
                      bn="তালিকা ভরাতে আমরা কখনো মান নামাই না। যারা সবচেয়ে কাছে এসেছিল, সেই শক্তিশালী কোম্পানিগুলো নিচে আছে।"
                    />
                  }
                />
              )}
              <AlsoPassed data={data} />
              <CloseNotYet data={data} />
            </section>
          </PageGate>
        </div>
        <aside className="bl-side">
          <GlanceCard data={data} />
        </aside>
      </div>

      <HowWeChoose rules={data.rules} />

      {/* 2026-11-23: the Buy List says which shares; the builder says how to split your money. */}
      <p className="bl-advice">
        <T en="Want your money split across strong companies? " bn="টাকা শক্তিশালী কোম্পানিগুলোতে ভাগ করে রাখতে চান? " />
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
