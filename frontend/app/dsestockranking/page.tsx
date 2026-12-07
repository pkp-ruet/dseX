import type { Metadata } from "next";
import { flattenTiers, getBuyList, getScores } from "@/lib/api";
import RankList, { type RankRow } from "@/components/ranking/RankList";
import { RANKING_ANCHOR } from "@/components/ranking/rank-types";
import { CHECKS, checkLine, checkWords, liftLine, standoutFact, STRONG_GROUPS } from "@/lib/rank-groups";
import { getTier } from "@/lib/constants";
import { T } from "@/components/i18n/T";
import PageGate from "@/components/premium/PageGate";
import RankingPromo from "@/components/ranking/RankingPromo";
import RankingHero from "@/components/ranking/RankingHero";
import YourRanks from "@/components/ranking/YourRanks";
import SectorLeaders, { sectorLeads } from "@/components/ranking/SectorLeaders";
import { PersonalCodesProvider } from "@/components/market-analysis/PersonalCodes";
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

/** The company ranking — Premium since 2026-12-06 (the Premium ranking plan
 *  https://claude.ai/artifact/2xXZ6AWgoPEX3hHTz4ooq2: our grade across many
 *  companies is what every Premium list is built on). A free reader gets the
 *  title, locked rows and one Premium card; the list stays in the HTML under
 *  `.premium-locked`. Free company list: /stocks.
 *
 *  One plain list since 2026-12-08 (user: "the concept of splitting the
 *  ranking in groups … may create confusion. its just a basic ranking";
 *  mockup https://claude.ai/artifact/VWAn2ws6bfMezFVftm6xE2): no groups, no
 *  top-10 cards, no group moves. Rank 1 to the last, each row's four business
 *  checks as marks; beside it on desktop (under it on phones) your shares on
 *  the ranking and the No. 1 in each business. It answers only "how strong is
 *  the business": no price, no weekly move. */
export default async function DseStockRankingPage() {
  // No catch on the main fetch: a throw lets ISR keep serving the last good
  // page. The Buy List is secondary: only for a Premium reader's small mark.
  const [scores, buyList] = await Promise.all([getScores(), getBuyList(3600).catch(() => null)]);

  // Same order as the rank history: highest score first, ties by code.
  const rows: RankRow[] = flattenTiers(scores)
    .filter((i) => i.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.trading_code.localeCompare(b.trading_code))
    .map((i, idx) => {
      const checks = checkWords(i);
      const tier = getTier(i.score);
      return {
        rank: idx + 1,
        code: i.trading_code,
        name: i.company_name ?? i.trading_code,
        sector: i.sector ?? null,
        tier,
        checks,
        fact: STRONG_GROUPS.includes(tier) ? standoutFact(i) : null,
        why: CHECKS.map(({ key, label }) => ({
          key,
          label,
          word: checks[key] ?? null,
          line: checkLine(key, checks[key], i),
        })),
        lift: liftLine(i.lift),
      };
    });

  const members = buyList?.items.map((it) => it.code) ?? [];

  const asOf = scores.computed_at ?? null;
  const day = asOf
    ? { en: dayLabel(asOf.slice(0, 10), true), bn: bnDate(asOf.slice(0, 10), true) }
    : null;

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
    <PersonalCodesProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <RankingHero total={rows.length} day={day} />

      <div className="rk-cols">
        <div className="rk-main">
          <PageGate promo={<RankingPromo total={rows.length} />} anchor={RANKING_ANCHOR}>
            <RankList rows={rows} members={members} />
          </PageGate>
        </div>
        <aside className="rk-aside">
          <YourRanks rows={rows.map((r) => ({ code: r.code, rank: r.rank, checks: r.checks }))} total={rows.length} />
          <SectorLeaders leads={sectorLeads(rows)} />
        </aside>
      </div>

      <p className="rk-foot">
        <T
          en="A high rank means a strong business, not a good price today. This is not investment advice."
          bn="উঁচু র‍্যাঙ্ক মানে শক্তিশালী ব্যবসা, আজকের ভালো দাম নয়। এটি বিনিয়োগ পরামর্শ নয়।"
        />
      </p>
    </PersonalCodesProvider>
  );
}
