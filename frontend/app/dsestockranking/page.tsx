import type { Metadata } from "next";
import { flattenTiers, getBuyList, getRankingsToday, getScores } from "@/lib/api";
import RankList, { type RankRow } from "@/components/ranking/RankList";
import { TOP_IN_CARDS, RANKING_ANCHOR } from "@/components/ranking/rank-types";
import { CHECKS, checkLine, checkWords, liftLine, standoutFact, STRONG_GROUPS } from "@/lib/rank-groups";
import { getTier } from "@/lib/constants";
import { T } from "@/components/i18n/T";
import CompaniesDoors from "@/components/places/CompaniesDoors";
import PageGate from "@/components/premium/PageGate";
import RankingPromo from "@/components/ranking/RankingPromo";
import RankingHero from "@/components/ranking/RankingHero";
import YourRanks from "@/components/ranking/YourRanks";
import TopTen from "@/components/ranking/TopTen";
import GroupMoves from "@/components/ranking/GroupMoves";
import SectorLeaders, { sectorLeads } from "@/components/ranking/SectorLeaders";
import { PersonalCodesProvider } from "@/components/market-analysis/PersonalCodes";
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
 *  price sort or filter.
 *
 *  Redesigned as a Premium page 2026-12-07 (mockup
 *  https://claude.ai/artifact/GccTr8KTwCUNP6ji8KYsPX): the top panel (title,
 *  date, search, the four groups as tiles — free), your shares on the
 *  ranking (counts free, ranks Premium), then behind the gate the 10
 *  strongest as cards, the full list from rank 11 (group chips, "Strong on",
 *  a tap opens why it sits there and what would move it up) and this week's
 *  group moves; then best in each business (counts free, each No. 1 Premium).
 *  Later the same day the top was cut to the title + four count pills, your
 *  shares moved under the list, and the Buy List card and links left the page. */
export default async function DseStockRankingPage() {
  // No catch on the main fetch: a throw lets ISR keep serving the last good
  // page. The Buy List counts are secondary: without them the card doesn't show.
  // The Buy List counts and the rank extras (top 10 steadiness, group moves)
  // are secondary too: without them those parts don't show.
  const [scores, buyList, today] = await Promise.all([
    getScores(),
    getBuyList(3600).catch(() => null),
    getRankingsToday(3600).catch(() => null),
  ]);

  // Same order as the rank history: highest score first, ties by code.
  const rows: RankRow[] = flattenTiers(scores)
    .filter((i) => i.score != null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.trading_code.localeCompare(b.trading_code))
    .map((i, idx) => {
      const checks = checkWords(i);
      return {
        rank: idx + 1,
        code: i.trading_code,
        name: i.company_name ?? i.trading_code,
        sector: i.sector ?? null,
        tier: getTier(i.score),
        checks,
        fact: STRONG_GROUPS.includes(getTier(i.score)) ? standoutFact(i) : null,
        why: CHECKS.map(({ key, label }) => ({
          key,
          label,
          word: checks[key] ?? null,
          line: checkLine(key, checks[key], i),
        })),
        lift: liftLine(i.lift),
      };
    });

  // Only for the small "On today's Buy List" mark on a Premium reader's rows.
  const members = buyList?.items.map((it) => it.code) ?? [];

  const asOf = scores.computed_at ?? null;
  const day = asOf
    ? { en: dayLabel(asOf.slice(0, 10), true), bn: bnDate(asOf.slice(0, 10), true) }
    : null;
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
    <PersonalCodesProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <RankingHero counts={counts} total={rows.length} day={day} />

      <PageGate promo={<RankingPromo counts={counts} total={rows.length} />} anchor={RANKING_ANCHOR}>
        <div className="rk-premium">
          <TopTen rows={rows.slice(0, TOP_IN_CARDS)} steady={today?.top ?? null} members={members} />
          <section className="rk-full" aria-labelledby="rk-full-t">
            <div className="rk-sh">
              <h2 id="rk-full-t" className="rk-sh-t">
                <T en="The full ranking" bn="পুরো র‍্যাঙ্কিং" />
              </h2>
              <p className="rk-sh-l">
                <T
                  en={`Rank ${TOP_IN_CARDS + 1} to ${rows.length}, by group. Tap a company to see why it sits there.`}
                  bn={`${TOP_IN_CARDS + 1} থেকে ${rows.length} নম্বর, গ্রুপ অনুযায়ী। কোনো কোম্পানিতে ট্যাপ করে দেখুন কেন সেখানে।`}
                />
              </p>
            </div>
            <RankList rows={rows} members={members} />
          </section>
          <GroupMoves groups={today?.groups} />
        </div>
      </PageGate>

      <YourRanks rows={rows.map((r) => ({ code: r.code, rank: r.rank, tier: r.tier }))} total={rows.length} />

      <SectorLeaders leads={sectorLeads(rows)} />

      {/* The other companies pages (Find tab since 2026-12-06). */}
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
              A high rank means a strong business, not a good price today. This is not investment advice.
            </>
          }
          bn={
            <>
              উঁচু র‍্যাঙ্ক মানে শক্তিশালী ব্যবসা, আজকের ভালো দাম নয়। এটি বিনিয়োগ পরামর্শ নয়।
            </>
          }
        />
      </p>
    </PersonalCodesProvider>
  );
}
