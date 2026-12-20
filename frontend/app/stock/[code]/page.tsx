import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiNotFoundError, getCompanyDetail, getInsightScores } from "@/lib/api";
import { getTier, TIER_LABELS } from "@/lib/constants";
import HeroSection from "@/components/stock/HeroSection";
import PlaceTrail from "@/components/places/PlaceTrail";
import StockTabs, { type StockTabPanel } from "@/components/stock/StockTabs";
import StockUpdates from "@/components/stock/summary/StockUpdates";
import { readNews } from "@/components/stock/summary/shared";
import OurView, { OurViewLocked } from "@/components/stock/ourview/OurView";
import StockVisitTracker from "@/components/analytics/StockVisitTracker";
import StockLockScope from "@/components/premium/LockScope";
import { isShowcase } from "@/lib/premium-line";
import ReportGate from "@/components/stock/report/ReportGate";
import PremiumPromo from "@/components/stock/report/PremiumPromo";
import InShort from "@/components/stock/analysis/InShort";
import AnalysisBody from "@/components/stock/analysis/AnalysisBody";
import StockNumbers from "@/components/stock/numbers/StockNumbers";
import { formatDate, money } from "@/lib/formatters";
import { T } from "@/components/i18n/T";

export const revalidate = 86400;
export const dynamicParams = true;

interface PageProps {
  params: Promise<{ code: string }>;
}

export async function generateStaticParams() {
  // Bake the top-50 codes at build time to cut Fast Origin Transfer.
  // Tail-end codes still render on-demand (dynamicParams = true).
  // If the backend is cold (Render free tier), fall back to [] — never
  // bake 404s for codes we couldn't verify.
  // "Top" = highest score, not the first 50 codes alphabetically (AAMRANET,
  // AAMRATECH, …) that `getAllCodes()` returns.
  try {
    const items = await getInsightScores();
    if (!Array.isArray(items) || items.length === 0) return [];
    return [...items]
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
      .slice(0, 50)
      .map((i) => ({ code: i.trading_code }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  let detail: Awaited<ReturnType<typeof getCompanyDetail>> | null = null;
  try {
    detail = await getCompanyDetail(code);
  } catch (err) {
    // Only a real 404 gets the minimal noindex title (the page 404s anyway).
    // A transient error throws: returning noindex for it cached a live stock
    // page as noindex until the next rebuild.
    if (!(err instanceof ApiNotFoundError)) throw err;
  }
  if (!detail) return { title: code, robots: { index: false, follow: true } };

  const name = detail.profile.company_name ?? code;
  // Mutual funds / bonds and anything else without a DSEF score render a
  // near-identical "no rating" template — keep those out of the index.
  const unscored = detail.score_row?.score == null;

  const ltp = detail.latest_price?.ltp != null ? Number(detail.latest_price.ltp) : null;
  const changePct = detail.latest_price?.change_pct != null ? Number(detail.latest_price.change_pct) : null;
  const latestFin = [...(detail.financials ?? [])].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))[0];
  const eps = latestFin?.eps != null ? Number(latestFin.eps) : null;
  const divPct = latestFin?.cash_dividend_pct != null ? Number(latestFin.cash_dividend_pct) : null;

  const ltpFmt = ltp != null ? (ltp >= 100 ? Math.round(ltp).toLocaleString() : ltp.toFixed(1)) : "--";
  const chgFmt = changePct != null ? `${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}` : null;
  // Two decimals and the year, as the Numbers tab shows it (one decimal read as
  // a third EPS beside the cover's 12-month figure).
  const epsFmt = eps != null ? `${eps.toFixed(2)} (${latestFin.year})` : null;
  const divFmt = divPct != null ? Math.round(divPct) : null;

  const details: string[] = [];
  if (epsFmt) details.push(`EPS ৳${epsFmt}`);
  if (divFmt != null) details.push(`last dividend ${divFmt}%`);
  const detailStr = details.length ? ` ${details.join(", ")}.` : "";
  const description = `${name} (${code}) share price today ৳${ltpFmt}${chgFmt ? ` (${chgFmt}%)` : ""} on the Dhaka Stock Exchange.${detailStr} Dividend history, our grade and financials on TopStockBD.`;

  const ogDesc = `${name} · ৳${ltpFmt} today${epsFmt ? ` · EPS ৳${epsFmt}` : ""}${divFmt != null ? ` · Dividend ${divFmt}%` : ""}. Free DSE stock analysis on TopStockBD.`;

  const BASE = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";

  return {
    // Company name first — people search "grameenphone share price", never "GP stock price".
    // The price stays out of the title so it does not change on every crawl.
    title: `${name} (${code}) Share Price, Dividend & Analysis`,
    description,
    alternates: { canonical: `/stock/${code}` },
    ...(unscored ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${name} (${code}) — ৳${ltpFmt}${chgFmt ? ` (${chgFmt}%)` : ""} | TopStockBD`,
      description: ogDesc,
      type: "website",
      url: `${BASE}/stock/${code}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} (${code}) — ৳${ltpFmt}${chgFmt ? ` (${chgFmt}%)` : ""} | TopStockBD`,
      description: ogDesc,
    },
  };
}

export default async function StockDetailPage({ params }: PageProps) {
  const { code } = await params;
  let detail: Awaited<ReturnType<typeof getCompanyDetail>>;
  try {
    detail = await getCompanyDetail(code);
  } catch (err) {
    if (err instanceof ApiNotFoundError) notFound();
    // Transient error (timeout, 5xx, network) — re-throw so error.tsx renders
    // and Next.js does NOT bake a static 404 into the ISR cache.
    throw err;
  }

  const { profile, score_row, financials, news } = detail;

  const score = score_row?.score as number | null;

  const report = detail.report ?? null;

  const BASE = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
  const name = profile.company_name ?? code;
  const tierLabel = TIER_LABELS[getTier(score)];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Corporation",
    name,
    tickerSymbol: profile.trading_code,
    ...(profile.sector ? { industry: profile.sector } : {}),
    description: `${name} (${profile.trading_code}) is listed on the Dhaka Stock Exchange${profile.sector ? ` in the ${profile.sector} sector` : ""}. ${score != null ? ` TopStockBD grades it "${tierLabel}".` : ""}`,
    url: `${BASE}/stock/${code}`,
    sameAs: `https://www.dsebd.org/company/${encodeURIComponent(profile.trading_code)}`,
  };

  // Paywall markup: part of the page (every `.premium-locked` block —
  // components/premium/AnswerLock.tsx) is in the HTML but shown in full only
  // to Premium readers. Google's structured-data way of saying so.
  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${name} (${profile.trading_code}) share price and analysis`,
    url: `${BASE}/stock/${code}`,
    // The five showcase shares are free to read in full (step 6).
    ...(isShowcase(profile.trading_code)
      ? { isAccessibleForFree: true }
      : {
          isAccessibleForFree: false,
          hasPart: {
            "@type": "WebPageElement",
            isAccessibleForFree: false,
            cssSelector: ".premium-locked",
          },
        }),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE },
      { "@type": "ListItem", position: 2, name: "Stock Rankings", item: `${BASE}/dsestockranking` },
      { "@type": "ListItem", position: 3, name: code, item: `${BASE}/stock/${code}` },
    ],
  };

  // --- FAQ rich-result: the questions people actually search for a ticker -----
  const num = (v: unknown): number | null => {
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const ltpNum = num(detail.latest_price.ltp);
  const priceDate = detail.latest_price.date ? formatDate(String(detail.latest_price.date)) : null;
  const latestFin = [...financials].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))[0] as Record<string, unknown> | undefined;
  const lastCashPct = num(latestFin?.cash_dividend_pct);
  const lastStockPct = num(latestFin?.stock_dividend_pct);
  const divYield = num(score_row?.div_yield_pct);
  const faqs: { q: string; a: string }[] = [];

  if (score != null) {
    faqs.push({
      q: `Is ${name} (${code}) a good stock to buy?`,
      a: `TopStockBD grades ${code} "${tierLabel}" from four checks on its published accounts. This is educational information, not investment advice.`,
    });
  }
  if (ltpNum != null) {
    faqs.push({
      q: `What is the ${code} share price today?`,
      a: `${name} last closed at ${money(ltpNum)} on the Dhaka Stock Exchange${priceDate ? ` (${priceDate})` : ""}${detail.latest_price.change_pct != null ? `, ${Number(detail.latest_price.change_pct) >= 0 ? "up" : "down"} ${Math.abs(Number(detail.latest_price.change_pct)).toFixed(2)}% on the day` : ""}.`,
    });
  }
  if (lastCashPct != null || lastStockPct != null) {
    const parts: string[] = [];
    if (lastCashPct != null && lastCashPct > 0) parts.push(`${lastCashPct}% cash`);
    if (lastStockPct != null && lastStockPct > 0) parts.push(`${lastStockPct}% stock (bonus shares)`);
    const paid = parts.length ? parts.join(" and ") : "no dividend";
    faqs.push({
      q: `Does ${code} pay dividends?`,
      a: `For its latest reported year${latestFin?.year ? ` (${latestFin.year})` : ""}, ${name} declared ${paid}.${divYield != null && divYield > 0 ? ` At today's price that is a cash yield of about ${divYield.toFixed(2)}% before tax.` : ""} Dividend percentages on the DSE are a share of the ৳${profile.face_value ?? 10} face value, not of the share price.`,
    });
  }
  if (profile.sector) {
    faqs.push({
      q: `Which sector is ${code} in?`,
      a: `${name} is listed in the ${profile.sector} sector of the Dhaka Stock Exchange${profile.market_category ? `, category ${String(profile.market_category).toUpperCase()}` : ""}.`,
    });
  }
  const faqLd = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  // Our analysis (2026-11-24, analysis only: no Buy / Sell on this page).
  // Since 2026-12-07 it is the "Analysis" tab, in plain words (`plain`); an
  // older backend without `plain` gets the six parts as before. Everything we
  // say sits behind `ReportGate`; the numbers tab is free basics + Premium
  // history (components/stock/numbers/StockNumbers.tsx).
  const analysis = report?.analysis ?? null;
  const plain = analysis?.plain ?? null;

  // The four tabs (2026-12-07, https://claude.ai/artifact/3DsWF7nvRPXSge7H34vRDL).
  const priceDay = String(detail.latest_price.market_date ?? detail.latest_price.date ?? "").slice(0, 10) || null;
  const plainNews = readNews(news, profile.trading_code);
  // A price day that doesn't parse leaves the count at 0 instead of throwing.
  const priceMs = priceDay ? Date.parse(priceDay) : NaN;
  const weekAgo = Number.isFinite(priceMs) ? new Date(priceMs - 7 * 86_400_000).toISOString().slice(0, 10) : null;
  const newThisWeek = weekAgo ? plainNews.filter((n) => n.date > weekAgo).length : 0;
  const viewBody =
    report && analysis ? (
      <ReportGate
        promo={
          <>
            {plain && <OurViewLocked plain={plain} />}
            <PremiumPromo code={profile.trading_code} name={name} analysis={analysis} ltp={num(detail.latest_price.ltp)} />
          </>
        }
      >
        {plain ? (
          <OurView
            plain={plain}
            analysis={analysis}
            report={report}
            code={profile.trading_code}
            name={name}
            ltp={num(detail.latest_price.ltp)}
          />
        ) : (
          <>
            <InShort analysis={analysis} report={report} code={profile.trading_code} name={name} />
            <AnalysisBody detail={detail} report={report} analysis={analysis} />
          </>
        )}
      </ReportGate>
    ) : (
      <section className="st-card">
        <h2 className="st-h">
          <T en="We haven't graded this company yet" bn="এই কোম্পানির গ্রেড এখনো দেওয়া হয়নি" />
        </h2>
        <p className="st-lead">
          <T
            en="We give our view once a company has enough audited accounts. Its prices, news and numbers are in the other tabs."
            bn="যথেষ্ট নিরীক্ষিত হিসাব পাওয়া গেলেই কেবল মূল্যায়ন করা হয়। দাম, খবর ও সংখ্যা অন্য ট্যাবগুলোতে রয়েছে।"
          />
        </p>
      </section>
    );
  // Numbers · Analysis · Updates (2026-12-07, user: "first numbers, then
  // analysis then updates"). Numbers opens first.
  const tabPanels: StockTabPanel[] = [
    { key: "numbers", body: <StockNumbers detail={detail} report={report} /> },
    { key: "view", body: viewBody },
    {
      key: "updates",
      badge: newThisWeek || null,
      body: <StockUpdates detail={detail} report={report} notices={plainNews} changes={analysis?.changes ?? []} />,
    },
  ];


  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageLd) }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
      )}

      <StockVisitTracker code={profile.trading_code} />
      {/* Back to the place the reader came from (2026-11-20, the app map). */}
      <PlaceTrail />

      {/* A signed-in free reader's first free analyses open by themselves
          (`auto`, 2026-11-08) — only when there is an analysis. */}
      <StockLockScope
        code={profile.trading_code}
        anchor="ch-premium"
        auto={!!(report && analysis)}
        showcase={isShowcase(profile.trading_code)}
      >
        {/* The cover (free): name, price, the year's range and our verdict in
            four plain words. Then the tabs (2026-12-07): Numbers ·
            Analysis · Updates. From 1100px (2026-12-21 design upgrade) the
            cover stays in view in a column on the right while the tabs
            scroll on the left (`.stock-cols`, app/styles/stock.css). */}
        <div className="stock-cols">
          <div className="stock-cover-col">
            <HeroSection detail={detail} />
          </div>
          <div className="stock-main-col">
            <StockTabs panels={tabPanels} />
          </div>
        </div>
      </StockLockScope>
    </>
  );
}
