import type { Metadata } from "next";
import { flattenTiers, getBuyList, getScores } from "@/lib/api";
import RankList, { type RankRow } from "@/components/ranking/RankList";
import { checkWords, standoutFact, STRONG_GROUPS } from "@/lib/rank-groups";
import BuyListBridge, { BuyListLink } from "@/components/ranking/BuyListBridge";
import { getTier } from "@/lib/constants";
import { T } from "@/components/i18n/T";
import PageHeader from "@/components/ui/PageHeader";
import CompaniesDoors from "@/components/places/CompaniesDoors";
import PageGate from "@/components/premium/PageGate";
import RankingPromo, { RANKING_ANCHOR } from "@/components/ranking/RankingPromo";
import type { TierKey } from "@/lib/constants";
import { bnDate } from "@/lib/bn";

export const revalidate = 86400;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";

const TITLE = "DSE Company Ranking: Every Listed Company, by How Its Business Is Doing";
const DESC =
  "Every Dhaka Stock Exchange (DSE) listed company ranked by how strong its business is, from TopStockBD's in-depth fundamental analysis: strong all round, mostly strong, mixed or mostly weak.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: [
    "DSE stock ranking",
    "DSE company ranking",
    "best companies DSE",
    "strongest companies Dhaka Stock Exchange",
    "DSE fundamental analysis",
    "top DSE stocks",
    "ডিএসই র‍্যাঙ্কিং",
    "সেরা কোম্পানি ডিএসই",
  ],
  alternates: { canonical: "/dsestockranking" },
  openGraph: {
    title: "DSE company ranking",
    description: DESC,
    url: "/dsestockranking",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "DSE company ranking",
    description: DESC,
  },
};

/** "Thu 30 Oct" — the trading day a date names, in words. */
function dayLabel(iso: string, weekday = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString("en-GB", {
    ...(weekday ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** The company ranking — Premium since 2026-12-06 (later the same day, the
 *  Premium ranking plan https://claude.ai/artifact/2xXZ6AWgoPEX3hHTz4ooq2:
 *  our grade across many companies is what every Premium list is built on).
 *  A free reader gets the group counts, locked rows and one Premium card; the
 *  list stays in the HTML under `.premium-locked`. Free company list: /stocks.
 *
 *  Since 2026-12-06 (user: "the ranking gives a basic
 *  idea which companies are worth watching and which are junk; the Buy List
 *  finds strong companies at a good price") it answers only "how strong is
 *  the business": rank, company, our group — no price, no weekly move, no
 *  price sort or filter. The four groups head the list, the two strong ones
 *  open; one card after them sends readers to the Buy List with counts only. */
export default async function DseStockRankingPage() {
  // No catch on the main fetch: a throw lets ISR keep serving the last good
  // page. The Buy List counts are secondary: without them the card doesn't show.
  const [scores, buyList] = await Promise.all([
    getScores(),
    getBuyList(3600).catch(() => null),
  ]);

  // Same order as the rank history: highest score first, ties by code.
  const rows: RankRow[] = flattenTiers(scores)
    .filter((i) => i.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.trading_code.localeCompare(b.trading_code))
    .map((i, idx) => ({
      rank: idx + 1,
      code: i.trading_code,
      name: i.company_name ?? i.trading_code,
      sector: i.sector ?? null,
      tier: getTier(i.score),
      checks: checkWords(i),
      fact: STRONG_GROUPS.includes(getTier(i.score)) ? standoutFact(i) : null,
    }));

  const members = buyList?.items.map((it) => it.code) ?? [];
  const passed = buyList ? buyList.passed ?? buyList.items.length : 0;
  const bridge =
    buyList && passed > 0 ? <BuyListBridge passed={passed} now={buyList.labels?.now ?? null} /> : undefined;

  const asOf = scores.computed_at ?? null;
  // Free: how many companies sit in each group. Which ones, and their order,
  // is Premium (2026-12-06, the Premium ranking plan).
  const counts: Record<TierKey, number> = { excellent: 0, good: 0, average: 0, weak: 0 };
  for (const r of rows) counts[r.tier] += 1;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${BASE_URL}/dsestockranking`,
        url: `${BASE_URL}/dsestockranking`,
        name: TITLE,
        description: DESC,
        inLanguage: "en",
        isPartOf: { "@id": BASE_URL },
        isAccessibleForFree: false,
        hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".premium-locked" },
      },
      {
        "@type": "ItemList",
        name: "DSE companies ranked by strength",
        numberOfItems: rows.length,
        itemListElement: rows.slice(0, 20).map((r) => ({
          "@type": "ListItem",
          position: r.rank,
          name: r.name,
          url: `${BASE_URL}/stock/${r.code}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "Lists", item: `${BASE_URL}/lists` },
          { "@type": "ListItem", position: 3, name: "Company ranking", item: `${BASE_URL}/dsestockranking` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHeader
        title={<T en="DSE company ranking" bn="ডিএসই কোম্পানি র‍্যাঙ্কিং" />}
        lead={
          <T
            en={
              <>
                Every listed company, in order of how strong its business is. Not a buy list: for what&apos;s worth
                buying today, see our{" "}
                <BuyListLink place="top" className="rk-link">Buy List</BuyListLink>.
              </>
            }
            bn={
              <>
                তালিকাভুক্ত প্রতিটি কোম্পানি, ব্যবসার শক্তি অনুযায়ী সাজানো। এটি কেনার তালিকা নয়; আজ কোন শেয়ার কেনার মতো, তা জানতে
                দেখুন আমাদের <BuyListLink place="top" className="rk-link">কেনার তালিকা</BuyListLink>।
              </>
            }
          />
        }
      />

      <PageGate promo={<RankingPromo counts={counts} total={rows.length} />} anchor={RANKING_ANCHOR}>
        <RankList rows={rows} members={members} card={bridge} />
      </PageGate>

      {/* The other companies pages (Find tab since 2026-12-06). Under the list since 2026-12-06 (a calm top). */}
      <section className="rk-also" aria-labelledby="rk-also-t">
        <h2 id="rk-also-t" className="rk-also-t">
          <T en="More ways to look at companies" bn="কোম্পানি দেখার আরও উপায়" />
        </h2>
        <CompaniesDoors />
      </section>

      <p className="rk-foot">
        {asOf && (
          <T
            en={`Ranked after the close, ${dayLabel(asOf.slice(0, 10), true)}. `}
            bn={`লেনদেন শেষে সাজানো, ${bnDate(asOf.slice(0, 10), true)}। `}
          />
        )}
        <T
          en={
            <>
              A high rank means a strong business, not a good price today. What&apos;s worth buying now:{" "}
              <BuyListLink place="foot" className="rk-link">the Buy List</BuyListLink>. This is not investment advice.
            </>
          }
          bn={
            <>
              উঁচু র‍্যাঙ্ক মানে শক্তিশালী ব্যবসা, আজকের ভালো দাম নয়। এখন কেনার মতো শেয়ার:{" "}
              <BuyListLink place="foot" className="rk-link">কেনার তালিকা</BuyListLink>। এটি বিনিয়োগ পরামর্শ নয়।
            </>
          }
        />
      </p>
    </>
  );
}
