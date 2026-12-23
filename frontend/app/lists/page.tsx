import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import PageHeader from "@/components/ui/PageHeader";
import SectionHeader from "@/components/ui/SectionHeader";
import PlaceSearch from "@/components/places/PlaceSearch";
import ScreenerClient from "@/components/screener/ScreenerClient";
import ExploreRow from "@/components/explore/ExploreRow";
import { IconAlert, IconFileText, IconList, IconPie, IconTrophy } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { getBuyList, getScreener } from "@/lib/api";
import { applyScreen, EMPTY_SPEC, unpackRows } from "@/lib/screener";
import { REPORTS } from "@/lib/research-reports";

/**
 * Explore: find your next share (2026-12-23, user: "the explore page looks
 * chaotic and hard to understand", then "Build it" on
 * https://claude.ai/artifact/JAUxAzBJKMnQxwNEHu21on). One narrow column:
 * search, the Buy List, the six wants (`ScreenerClient`, whose pop-up holds
 * the 16 lists), the whole market, and two checks before buying. One card and
 * one row style (`ExploreRow`), no counts on the rows.
 *
 * The ready lists are the primary fetch (a throw keeps the last good page,
 * SEO rule 4); the Buy List's count is secondary.
 */
export const revalidate = 900;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
const URL = `${BASE_URL}/lists`;
const TITLE = "DSE Stock Lists: Buy List, Ranking, Dividend, Low P/E and 52-Week Lists";
const DESCRIPTION =
  "Find your next Dhaka Stock Exchange (DSE) share: the shares we would buy today, every company ranked by strength, and lists by what you want from a share: good cash dividends, cheap for what it earns, profit growing, big and steady, owners buying, near the 52-week high or low. Narrow any list by sector or share price. Updated after every trading day.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "DSE stock screener",
    "DSE stock list",
    "best DSE shares",
    "DSE company ranking",
    "low PE stocks DSE",
    "high dividend yield stocks Bangladesh",
    "DSE 52 week high",
    "DSE 52 week low",
    "DSE stocks below book value",
    "which share to buy in Bangladesh",
    "শেয়ার স্ক্রিনার",
    "শেয়ারের তালিকা",
  ],
  alternates: { canonical: URL },
  openGraph: { title: `${TITLE} | TopStockBD`, description: DESCRIPTION, url: URL, type: "website" },
};

const MARKET = [
  { href: "/stocks", Icon: IconList, en: "All companies", bn: "সব কোম্পানি", card: "lists-companies" },
  { href: "/sectors", Icon: IconPie, en: "Sectors", bn: "সেক্টর", card: "lists-sectors" },
  { href: "/results", Icon: IconFileText, en: "Results", bn: "আর্থিক ফল", card: "lists-results" },
  { href: "/dsestockranking", Icon: IconTrophy, en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং", card: "lists-ranking", premium: true },
];

const CHECKS = [
  { href: "/stock-insights/risk-register", Icon: IconAlert, en: "Companies in trouble", bn: "সমস্যায় থাকা কোম্পানি", card: "lists-risks", premium: true },
  { href: "/stock-insights/auditor-warnings", Icon: IconFileText, en: "Auditor warnings", bn: "নিরীক্ষকের সতর্কতা", card: "lists-auditors", premium: true },
];

type Door = { href: string; Icon: typeof IconList; en: string; bn: string; card: string; premium?: boolean };

function Doors({ rows }: { rows: Door[] }) {
  return (
    <ul className="soft-card xp-rows">
      {rows.map((r) => (
        <li key={r.href}>
          <Link href={r.href} className="xp-row" data-card={r.card}>
            <ExploreRow Icon={r.Icon} en={r.en} bn={r.bn} premium={r.premium} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ListsPage() {
  // The ready lists are the page's main content: no catch (SEO rule 4).
  const [data, buyList] = await Promise.all([getScreener(), getBuyList().catch(() => null)]);

  const biggest = applyScreen(unpackRows(data), EMPTY_SPEC).slice(0, 20);
  const buy = buyList?.count ?? null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": URL,
        url: URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: ["en", "bn"],
        isPartOf: { "@id": BASE_URL },
        // The shares on our lists are Premium: in the HTML, hidden for other readers.
        isAccessibleForFree: false,
        hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".premium-locked" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "Explore", item: URL },
        ],
      },
      {
        "@type": "ItemList",
        name: "Lists of DSE shares",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Today's Buy List", url: `${BASE_URL}/buy-list` },
          { "@type": "ListItem", position: 2, name: "DSE company ranking", url: `${BASE_URL}/dsestockranking` },
          { "@type": "ListItem", position: 3, name: "All DSE companies", url: `${BASE_URL}/stocks` },
          { "@type": "ListItem", position: 4, name: "Latest results", url: `${BASE_URL}/results` },
          ...REPORTS.map((r, i) => ({
            "@type": "ListItem",
            position: 5 + i,
            name: r.title.en,
            url: `${BASE_URL}/stock-insights/${r.slug}`,
          })),
        ],
      },
      ...(biggest.length
        ? [{
            "@type": "ItemList",
            name: "Largest DSE companies by market cap",
            numberOfItems: biggest.length,
            itemListElement: biggest.map((r, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: r.name,
              url: `${BASE_URL}/stock/${encodeURIComponent(r.code)}`,
            })),
          }]
        : []),
    ],
  };

  return (
    <div className="page-narrow xp-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="xp-top">
        <PageHeader title={<T en="Find your next share" bn="পরের শেয়ারটি খুঁজুন" />} />
        <PlaceSearch />
      </div>

      <section className="soft-card xp-buy" aria-labelledby="xp-h-buy">
        <div>
          <h2 id="xp-h-buy" className="xp-buy-t"><T en="Best to buy now" bn="এখন কেনার মতো সেরা" /></h2>
          <span className="xp-prem"><T en="Premium" bn="প্রিমিয়াম" /></span>
          <p className="xp-buy-l">
            {buy != null ? (
              <T
                en={<><b className="nums">{buy} {buy === 1 ? "company" : "companies"}</b> {buy === 1 ? "passes" : "pass"} our checks today.</>}
                bn={<>আজ <b className="nums">{buy}টি কোম্পানি</b> সব মানদণ্ডে উত্তীর্ণ।</>}
              />
            ) : (
              <T en="Strong companies with a long record." bn="দীর্ঘ সাফল্যের রেকর্ডসহ শক্তিশালী কোম্পানি।" />
            )}
          </p>
        </div>
        <Link href="/buy-list?src=explore" className="btn-primary btn-lg" data-card="lists-buylist">
          <T en="See the Buy List" bn="কেনার তালিকা দেখুন" />
        </Link>
      </section>

      {/* The six wants (their lists open in ScreenerClient's pop-up). */}
      <ScreenerClient data={data} />

      <section className="xp-sec" id="around" aria-labelledby="xp-h-around">
        <SectionHeader id="xp-h-around" title={<T en="See the whole market" bn="পুরো বাজার দেখুন" />} />
        <Doors rows={MARKET} />
      </section>

      {/* `#research` is where a report's eyebrow and the menu's Research land. */}
      <section className="xp-sec" id="research" aria-labelledby="xp-h-research">
        <SectionHeader id="xp-h-research" title={<T en="Check before you buy" bn="কেনার আগে যাচাই করুন" />} />
        <Doors rows={CHECKS} />
      </section>

      <p className="xp-foot">
        <T
          en="A list is a starting point for your own research, not advice to buy. Only the Buy List says what we would buy."
          bn="তালিকা আপনার নিজস্ব বিশ্লেষণের সূচনামাত্র, কেনার পরামর্শ নয়। কোন শেয়ার কেনার উপযোগী, তা জানায় কেবল কেনার তালিকা।"
        />
      </p>
    </div>
  );
}
