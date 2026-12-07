import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import PageHeader from "@/components/ui/PageHeader";
import PlaceSearch from "@/components/places/PlaceSearch";
import ScreenerClient from "@/components/screener/ScreenerClient";
import ExploreRoute from "@/components/explore/ExploreRoute";
import StopHead from "@/components/explore/StopHead";
import { STOPS } from "@/components/explore/stops";
import {
  IconAlert,
  IconArrowRight,
  IconBook,
  IconChevronRight,
  IconClipboardCheck,
  IconCoin,
  IconCompare,
  IconCompass,
  IconCrown,
  IconFileText,
  IconList,
  IconPie,
  IconSparkle,
  IconTrophy,
} from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import {
  flattenTiers,
  getBuyList,
  getHomeToday,
  getResearchSummary,
  getScores,
  getScreener,
  getSectors,
} from "@/lib/api";
import { applyScreen, EMPTY_SPEC, unpackRows } from "@/lib/screener";
import { REPORTS, reportStat } from "@/lib/research-reports";
import { getTier, TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import { MAX_COMPARE } from "@/lib/compare";
import { LESSON_SLUGS } from "@/lib/learn/slugs";

/**
 * Explore: find your next share, as a guided route (2026-12-06, user: "the
 * explore page needs to be more organized, guided and stand out looking", then
 * "Yes, build it" on https://claude.ai/artifact/2DdZTE5jC4gAyMfV5DsNuA).
 *
 * Before it the page was a stack of cards with no order and one easy-to-miss
 * line about trouble. Now:
 *
 * - **The top panel** (the home's and Buy List's soft blue panel): the title,
 *   a bigger search ("Have a share in mind?") with the shares opened lately,
 *   and one question, "Where do you want to start?", whose four answers jump
 *   to the four stops.
 * - **The route** (`ExploreRoute`): the four stops as numbered chips that stick
 *   under the navbar on phones, a route down the left from 1024px, lit as the
 *   reader scrolls.
 * - **Stop 1 · Our picks** (`#start`): the Buy List with its three labels,
 *   the ranking with its four groups as a bar, For you.
 * - **Stop 2 · What you want** (`#wants`, drawn by `ScreenerClient`): the six
 *   wants, each in its own colour, with its lists and their counts before a tap.
 * - **Stop 3 · Look around** (`#around`, free): All companies, Sectors,
 *   Results, Compare.
 * - **Stop 4 · Check before you buy** (`#research`): Companies in trouble,
 *   Auditor warnings, and a free lesson.
 *
 * The ready lists' figures are the primary fetch (a throw keeps the last good
 * page, SEO rule 4); every count elsewhere is secondary and the page reads
 * plainly without it.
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

const n = (v: number, one: string, many: string) => (v === 1 ? one : many);
const GROUP_ORDER: TierKey[] = ["excellent", "good", "average", "weak"];

function Crown() {
  return (
    <span className="xp-crown">
      <IconCrown size={12} />
      <T en="Premium" bn="প্রিমিয়াম" />
    </span>
  );
}

export default async function ListsPage() {
  // The ready lists are the page's main content: no catch (SEO rule 4).
  const [data, scores, buyList, sectors, today, research] = await Promise.all([
    getScreener(),
    getScores().catch(() => null),
    getBuyList().catch(() => null),
    getSectors().catch(() => null),
    getHomeToday(900).catch(() => null),
    getResearchSummary().catch(() => null),
  ]);

  const total = data.rows.length;
  const biggest = applyScreen(unpackRows(data), EMPTY_SPEC).slice(0, 20);

  // Stop 1: the Buy List's labels and the ranking's four groups (counts are free).
  const buy = buyList?.count ?? null;
  const labels = buyList?.labels ?? null;
  const graded = scores ? flattenTiers(scores).filter((r) => r.score != null) : [];
  const groups = GROUP_ORDER.map((k) => ({ k, n: graded.filter((r) => getTier(r.score) === k).length }));

  // Stop 3 and 4: secondary counts.
  const sectorCount = sectors?.sectors.length ?? null;
  const resultsWeek = today?.results?.total ?? null;
  const risks = reportStat("risk-register", research);
  const auditors = reportStat("auditor-warnings", research);
  const lesson = LESSON_SLUGS["basics-4"];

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

  const CHOICE_ICON = { picks: IconClipboardCheck, wants: IconCoin, around: IconPie, check: IconAlert } as const;

  return (
    <div className="xp-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* The top panel: title, search, and "Where do you want to start?" */}
      <section className="xp-hero">
        <div className="xp-hero-main">
          <PageHeader
            className="xp-hero-header"
            eyebrow={
              <span className="xp-eyebrow">
                <span className="xp-eyebrow-ic" aria-hidden="true"><IconCompass size={16} /></span>
                <T en="Explore" bn="এক্সপ্লোর" />
              </span>
            }
            title={<T en="Find your next share" bn="পরের শেয়ারটি খুঁজুন" />}
            lead={
              <T
                en={`We check all ${total} DSE companies after every close. Pick where you want to start, and we'll walk you through it.`}
                bn={`প্রতিদিন লেনদেন শেষে ডিএসইর ${total}টি কোম্পানিরই মূল্যায়ন হালনাগাদ হয়। কোথা থেকে শুরু করবেন বেছে নিন, বাকি পথ আমরা দেখিয়ে দেব।`}
              />
            }
          />
          <PlaceSearch hero />
        </div>
        <div className="xp-ask">
          <p className="xp-ask-h"><T en="Where do you want to start?" bn="কোথা থেকে শুরু করবেন?" /></p>
          <ul className="xp-choices">
            {STOPS.map((s, i) => {
              const Icon = CHOICE_ICON[s.tone];
              return (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="xp-choice" data-tone={s.tone} data-card={`lists-choice-${s.id}`}>
                    <span className="xp-choice-ic" aria-hidden="true"><Icon size={20} /></span>
                    <span className="xp-choice-main">
                      <span className="xp-choice-k nums"><T en={`Stop ${i + 1}`} bn={`ধাপ ${i + 1}`} /></span>
                      <span className="xp-choice-t"><T en={s.choice.en} bn={s.choice.bn} /></span>
                      <span className="xp-choice-l"><T en={s.choiceLine.en} bn={s.choiceLine.bn} /></span>
                    </span>
                    <span className="xp-choice-go" aria-hidden="true"><IconChevronRight size={20} /></span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <div className="xp-body">
        <ExploreRoute />

        <div className="xp-stops">
          {/* Stop 1: our picks */}
          <section className="xp-step" id="start" data-stop="picks" aria-labelledby="xp-h-start">
            <StopHead
              id="start"
              headingId="xp-h-start"
              kicker={{ en: "Start with our picks", bn: "আমাদের বাছাই দিয়ে শুরু" }}
              title={{ en: "Not sure where to begin? Start here.", bn: "কোথা থেকে শুরু করবেন বুঝতে পারছেন না? এখান থেকে শুরু করুন।" }}
              line={{
                en: `Companies we've already checked, so you don't start from ${total}.`,
                bn: `আমাদের বাছাই করা কোম্পানি; ${total}টি কোম্পানি ঘেঁটে শুরু করতে হবে না।`,
              }}
            />
            <div className="xp-picks">
              <Link href="/buy-list?src=explore" className="xp-buy" data-card="lists-buylist">
                <span className="xp-buy-top">
                  <span className="xp-buy-ic" aria-hidden="true"><IconClipboardCheck size={24} /></span>
                  <span className="xp-buy-head">
                    <span className="xp-buy-t"><T en="Buy List: best to buy now" bn="কেনার তালিকা: এখন কেনার মতো সেরা" /></span>
                    <span className="xp-buy-k">
                      <Crown />
                      <span><T en=" · the only list that says buy" bn=" · কেনার কথা বলে কেবল এই তালিকাই" /></span>
                    </span>
                  </span>
                </span>
                <span className="xp-buy-l">
                  <T
                    en="Strong companies with a long record, and how to buy each at today's price."
                    bn="দীর্ঘ সাফল্যের রেকর্ডসহ শক্তিশালী কোম্পানি, আর আজকের দামে প্রতিটি কেনার উপায়।"
                  />
                  {buy != null && (
                    <b>
                      {" "}
                      <T
                        en={`${buy} ${n(buy, "passes", "pass")} our checks today.`}
                        bn={`আজ ${buy}টি কোম্পানি সব মানদণ্ডে উত্তীর্ণ।`}
                      />
                    </b>
                  )}
                </span>
                {labels && (
                  <span className="xp-tiles nums">
                    <span className="xp-tile" data-tone="good">
                      <b>{labels.now}</b>
                      <T en="Good price now" bn="এখন ভালো দাম" />
                    </span>
                    <span className="xp-tile" data-tone="info">
                      <b>{labels.parts}</b>
                      <T en="Buy slowly" bn="ধীরে ধীরে কিনুন" />
                    </span>
                    <span className="xp-tile" data-tone="watch">
                      <b>{labels.wait}</b>
                      <T en="Wait for a price" bn="দাম কমার অপেক্ষা" />
                    </span>
                  </span>
                )}
                <span className="xp-buy-btn">
                  <T en="See today's Buy List" bn="আজকের কেনার তালিকা দেখুন" />
                  <IconArrowRight size={16} />
                </span>
              </Link>

              <div className="xp-minis">
                <Link href="/dsestockranking" className="xp-mini" data-tone="ranking" data-card="lists-ranking">
                  <span className="xp-mini-top">
                    <span className="xp-mini-ic" aria-hidden="true"><IconTrophy size={20} /></span>
                    <span className="xp-mini-main">
                      <span className="xp-mini-t"><T en="Company ranking" bn="কোম্পানির র‍্যাঙ্কিং" /> <Crown /></span>
                      <span className="xp-mini-l">
                        <T en="Every company, from the strongest business to the weakest" bn="ব্যবসার শক্তি অনুযায়ী সব কোম্পানির ক্রম" />
                      </span>
                    </span>
                    <span className="xp-mini-go" aria-hidden="true"><IconChevronRight size={20} /></span>
                  </span>
                  {graded.length > 0 && (
                    <>
                      <span className="xp-gbar" aria-hidden="true">
                        {groups.map((g) => (
                          <span key={g.k} data-tier={g.k} style={{ flexGrow: g.n }} />
                        ))}
                      </span>
                      <span className="xp-gkey nums">
                        {groups.map((g) => (
                          <span key={g.k} data-tier={g.k}>
                            <i aria-hidden="true" />
                            <T en={`${g.n} ${TIER_LABELS[g.k].toLowerCase()}`} bn={`${g.n}টি ${TIER_LABELS_BN[g.k]}`} />
                          </span>
                        ))}
                      </span>
                    </>
                  )}
                </Link>
                <Link href="/for-you" className="xp-mini" data-tone="foryou" data-card="lists-foryou">
                  <span className="xp-mini-top">
                    <span className="xp-mini-ic" aria-hidden="true"><IconSparkle size={20} /></span>
                    <span className="xp-mini-main">
                      <span className="xp-mini-t"><T en="For you" bn="আপনার জন্য" /> <Crown /></span>
                      <span className="xp-mini-l">
                        <T
                          en="Companies like the shares you own, follow and read about"
                          bn="আপনার কেনা, ওয়াচলিস্টের ও পড়া শেয়ারের মতো কোম্পানি"
                        />
                      </span>
                    </span>
                    <span className="xp-mini-go" aria-hidden="true"><IconChevronRight size={20} /></span>
                  </span>
                </Link>
              </div>
            </div>
          </section>

          {/* Stop 2: the six wants (the pop-up lives in ScreenerClient) */}
          <ScreenerClient
            data={data}
            head={
              <StopHead
                id="wants"
                headingId="ls-want-h"
                kicker={{ en: "Start from what you want", bn: "আপনার প্রত্যাশা থেকে শুরু" }}
                title={{ en: "What do you want from a share?", bn: "শেয়ার থেকে আপনার প্রত্যাশা কী?" }}
                line={{
                  en: "Each card holds a few ready lists. Tap one, then narrow it by sector or share price.",
                  bn: "প্রতিটি কার্ডে কয়েকটি তৈরি তালিকা আছে। একটিতে ট্যাপ করুন, তারপর সেক্টর বা শেয়ারের দাম দিয়ে বাছাই করুন।",
                }}
              />
            }
          />

          {/* Stop 3: look around (free) */}
          <section className="xp-step" id="around" data-stop="around" aria-labelledby="xp-h-around">
            <StopHead
              id="around"
              headingId="xp-h-around"
              kicker={{ en: "Look around", bn: "ঘুরে দেখুন" }}
              extra={<span className="xp-free"><T en=" · Free" bn=" · ফ্রি" /></span>}
              title={{ en: "See the whole market", bn: "পুরো বাজার দেখুন" }}
              line={{
                en: "Every company, every sector and the newest results, for everyone.",
                bn: "সব কোম্পানি, সব সেক্টর ও নতুন আর্থিক ফল; সবার জন্য উন্মুক্ত।",
              }}
            />
            <ul className="xp-around nums">
              <li>
                <Link href="/stocks" className="xp-ar" data-card="lists-companies">
                  <span className="xp-ar-ic" aria-hidden="true"><IconList size={20} /></span>
                  <span className="xp-ar-t"><T en="All companies" bn="সব কোম্পানি" /></span>
                  <span className="xp-ar-n">{total}</span>
                  <span className="xp-ar-l"><T en="Price, size, P/E and dividend" bn="দাম, আকার, পিই ও ডিভিডেন্ড" /></span>
                </Link>
              </li>
              <li>
                <Link href="/sectors" className="xp-ar" data-card="lists-sectors">
                  <span className="xp-ar-ic" aria-hidden="true"><IconPie size={20} /></span>
                  <span className="xp-ar-t"><T en="Sectors" bn="সেক্টর" /></span>
                  {sectorCount != null && <span className="xp-ar-n">{sectorCount}</span>}
                  <span className="xp-ar-l"><T en="Whole industries side by side" bn="সেক্টরগুলোর পাশাপাশি তুলনা" /></span>
                </Link>
              </li>
              <li>
                <Link href="/results" className="xp-ar" data-card="lists-results">
                  <span className="xp-ar-ic" aria-hidden="true"><IconFileText size={20} /></span>
                  <span className="xp-ar-t"><T en="Results" bn="আর্থিক ফল" /></span>
                  {resultsWeek != null && <span className="xp-ar-n">{resultsWeek}</span>}
                  <span className="xp-ar-l">
                    {resultsWeek != null
                      ? <T en="Reports posted this week" bn="এ সপ্তাহে প্রকাশিত রিপোর্ট" />
                      : <T en="The newest reports, in plain words" bn="সর্বশেষ রিপোর্ট, সহজ ভাষায়" />}
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/compare-stocks" className="xp-ar" data-card="lists-compare">
                  <span className="xp-ar-ic" aria-hidden="true"><IconCompare size={20} /></span>
                  <span className="xp-ar-t"><T en="Compare" bn="তুলনা" /></span>
                  <span className="xp-ar-n"><T en={`Up to ${MAX_COMPARE}`} bn={`${MAX_COMPARE}টি পর্যন্ত`} /></span>
                  <span className="xp-ar-l"><T en="Shares side by side" bn="শেয়ার পাশাপাশি" /></span>
                </Link>
              </li>
            </ul>
          </section>

          {/* Stop 4: check before you buy. `#research` is where a report's eyebrow lands. */}
          <section className="xp-step" id="research" data-stop="check" aria-labelledby="xp-h-research">
            <StopHead
              id="research"
              headingId="xp-h-research"
              kicker={{ en: "Check before you buy", bn: "কেনার আগে যাচাই করুন" }}
              title={{ en: "Found one? Make sure it isn't in trouble.", bn: "পছন্দের শেয়ার পেয়েছেন? কোম্পানিটি সমস্যায় আছে কি না, দেখে নিন।" }}
              line={{ en: "Whatever you picked above, look here first.", bn: "ওপরে যা-ই বেছে নিন, কেনার আগে এখানে একবার দেখে নিন।" }}
            />
            <div className="xp-check">
              <Link href="/stock-insights/risk-register" className="xp-cr" data-card="lists-risks">
                <span className="xp-cr-ic" aria-hidden="true"><IconAlert size={20} /></span>
                <span className="xp-cr-main">
                  <span className="xp-cr-t"><T en="Companies in trouble" bn="সমস্যায় থাকা কোম্পানি" /> <Crown /></span>
                  <span className="xp-cr-l">
                    {risks ? (
                      <T
                        en={<><b>{risks.value.en}</b> {risks.label.en}. Is yours one?</>}
                        bn={<><b>{risks.value.bn}</b>টি {risks.label.bn}। আপনার শেয়ার কি এর মধ্যে আছে?</>}
                      />
                    ) : (
                      <T en="Every company with a serious problem today." bn="আজ গুরুতর সমস্যায় থাকা সব কোম্পানি।" />
                    )}
                  </span>
                </span>
              </Link>
              <Link href="/stock-insights/auditor-warnings" className="xp-cr" data-card="lists-auditors">
                <span className="xp-cr-ic" aria-hidden="true"><IconFileText size={20} /></span>
                <span className="xp-cr-main">
                  <span className="xp-cr-t"><T en="Auditor warnings" bn="নিরীক্ষকের সতর্কতা" /> <Crown /></span>
                  <span className="xp-cr-l">
                    {auditors ? (
                      <T
                        en={<><b>{auditors.value.en}</b> {auditors.label.en}.</>}
                        bn={<><b>{auditors.value.bn}</b>টি {auditors.label.bn}।</>}
                      />
                    ) : (
                      <T en="What the auditors found in each company's accounts." bn="প্রতিটি কোম্পানির আর্থিক হিসাবে নিরীক্ষকের পর্যবেক্ষণ।" />
                    )}
                  </span>
                </span>
              </Link>
              {/* The lesson's page differs by language, so each link carries its own half. */}
              <Link href={`/learn/${lesson.en}`} className="xp-cr" data-card="lists-lesson" data-l="en" lang="en">
                <span className="xp-cr-ic" aria-hidden="true"><IconBook size={20} /></span>
                <span className="xp-cr-main">
                  <span className="xp-cr-t">How to tell a good company <span className="xp-free">Free</span></span>
                  <span className="xp-cr-l">A 10-minute check you can do on any share.</span>
                </span>
              </Link>
              <Link href={`/blog/${lesson.bn}`} className="xp-cr" data-card="lists-lesson" data-l="bn" lang="bn">
                <span className="xp-cr-ic" aria-hidden="true"><IconBook size={20} /></span>
                <span className="xp-cr-main">
                  <span className="xp-cr-t">ভালো কোম্পানি চেনার উপায় <span className="xp-free">ফ্রি</span></span>
                  <span className="xp-cr-l">যেকোনো শেয়ার 10 মিনিটে যাচাই করার পদ্ধতি।</span>
                </span>
              </Link>
            </div>
          </section>

          <p className="xp-foot">
            <T
              en="A list is a starting point for your own research, not advice to buy. Only the Buy List says what we would buy."
              bn="তালিকা আপনার নিজস্ব বিশ্লেষণের সূচনামাত্র, কেনার পরামর্শ নয়। কোন শেয়ার কেনার উপযোগী, তা জানায় কেবল কেনার তালিকা।"
            />
          </p>
        </div>
      </div>
    </div>
  );
}
