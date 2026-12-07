import type { Metadata } from "next";
import { getDividendCalendar, getUpcomingResults } from "@/lib/api";
import ResultsComing from "@/components/results/ResultsComing";
import { PersonalCodesProvider } from "@/components/market-analysis/PersonalCodes";
import { recountCalendar } from "@/lib/dividend-dates";
import { formatDate } from "@/lib/formatters";
import CalendarSummary from "@/components/dividend-calendar/CalendarSummary";
import ComingNext from "@/components/dividend-calendar/ComingNext";
import PageGate from "@/components/premium/PageGate";
import CalendarLocks from "@/components/dividend-calendar/CalendarLocks";
import ThisWeek from "@/components/dividend-calendar/ThisWeek";
import { CALENDAR_PREMIUM_ANCHOR } from "@/components/dividend-calendar/RemindButton";
import { buildCalendarPromo, buildLockedCalendar } from "@/lib/dividend-promo";
import RecordDateBoard from "@/components/dividend-calendar/RecordDateBoard";
import AgmBoard from "@/components/dividend-calendar/AgmBoard";
import RecentDeclarations, { RECENT_LIMIT } from "@/components/dividend-calendar/RecentDeclarations";
import CalendarTabs, { type CalendarPanel } from "@/components/dividend-calendar/CalendarTabs";
import HowDividendsWork, { buyTodayAnswer } from "@/components/dividend-calendar/HowDividendsWork";
import { bnDate } from "@/lib/bn";
import { T } from "@/components/i18n/T";
import PageHeader from "@/components/ui/PageHeader";
import PageGuide from "@/components/seo/PageGuide";
import Link from "@/components/ui/Link";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";

// Hourly, though the data changes once a day: the render recounts every
// "days left" from the dates (`recountCalendar`), so it has to happen soon after
// Dhaka midnight. The fetch keeps its daily cache, so this costs no backend call.
export const revalidate = 3600;

// The year is in the title because that is how the query is typed ("dse record date 2026").
const YEAR = new Date().getFullYear();
const TITLE = `DSE Dividend, Record Date & AGM Calendar ${YEAR}`;
const DESCRIPTION =
  "Every upcoming DSE record date and AGM in one calendar: cash and bonus dividend percentages, taka per share, gross yield at today's price, and the last day you can buy and still qualify.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "DSE dividend calendar",
    "DSE record date",
    `DSE record date ${YEAR}`,
    `DSE dividend ${YEAR}`,
    "DSE AGM record date list",
    "upcoming dividend DSE",
    "dividend record date Bangladesh",
    "DSE AGM date",
    "dividend declaration DSE",
    "Dhaka Stock Exchange dividend",
    "cash dividend Bangladesh",
    "bonus share DSE",
    "best dividend stocks Bangladesh",
    "লভ্যাংশ রেকর্ড ডেট",
  ],
  alternates: { canonical: "/dividend-calendar" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${BASE_URL}/dividend-calendar`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "DSE Dividend Calendar",
    description:
      "Upcoming DSE record dates and AGMs, with cash per share, yield, and the last day to buy and still qualify.",
  },
};

export default async function DividendCalendarPage() {
  // A failed fetch throws (no catch): ISR then keeps serving the last good
  // page, where a rendered error state was cached as the page for a day.
  const [raw, meetings] = await Promise.all([
    getDividendCalendar(),
    // Secondary (2026-11-20, the app map): results meetings, free dates. A
    // failure drops that section, not the page.
    getUpcomingResults().catch(() => null),
  ]);
  const data = recountCalendar(raw);

  const lead = data.settlement.normal_buy_lead_trading_days;
  const forecast = data.forecast ?? [];

  const promo = buildCalendarPromo(data);
  // The locked calendar's dates and counts (no names, no amounts).
  const locked = buildLockedCalendar(data);

  // The lists as tabs, in the order a reader tracking dividends needs them
  // (2026-11-05): what can I still get, who pays next, what's new, the AGMs.
  // "Your dividends" joins in the browser for a reader with shares. Ids keep
  // the old section anchors working (#top-payers left with its list).
  const panels: CalendarPanel[] = [
    {
      key: "record-dates",
      label: { en: "Record dates", bn: "রেকর্ড ডেট" },
      count: data.record_dates.length,
      body: <RecordDateBoard events={data.record_dates} />,
    },
    {
      // Who hasn't declared for this year yet (2026-10-31).
      key: "coming-next",
      label: { en: "Coming next", bn: "সামনে আসছে" },
      short: { en: "Next", bn: "আসছে" },
      count: forecast.length,
      body: <ComingNext rows={forecast} />,
    },
    {
      key: "recent",
      label: { en: "Just declared", bn: "সদ্য ঘোষিত" },
      short: { en: "Declared", bn: "নতুন" },
      count: Math.min(data.recent_declarations.length, RECENT_LIMIT),
      body: <RecentDeclarations events={data.recent_declarations} />,
    },
    {
      key: "agms",
      label: { en: "AGMs", bn: "এজিএম" },
      count: data.agms.length,
      body: <AgmBoard events={data.agms} />,
    },
  ].filter((p) => p.key === "record-dates" || p.count > 0);

  // Slim rows for the reader's own "Your dividends" tab.
  const yours = {
    today: data.today,
    records: data.record_dates
      .filter((e) => (e.cash_per_share ?? 0) > 0 && e.record_date)
      .map((e) => ({ trading_code: e.trading_code, record_date: e.record_date, cash_per_share: e.cash_per_share })),
    forecast: forecast
      .filter((f) => f.expected_record)
      .map((f) => ({ trading_code: f.trading_code, expected_record: f.expected_record, last_cash_per_share: f.last_cash_per_share })),
  };

  // FAQ copy mirrors components/dividend-calendar/HowDividendsWork.tsx.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${BASE_URL}/dividend-calendar`,
        url: `${BASE_URL}/dividend-calendar`,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: "en",
        isPartOf: { "@id": BASE_URL },
        dateModified: data.today,
        // Paywall markup: the calendar past this week is Premium (one gate,
        // under .premium-locked); this week, the explainer and the guide are free.
        isAccessibleForFree: false,
        hasPart: {
          "@type": "WebPageElement",
          isAccessibleForFree: false,
          cssSelector: ".premium-locked",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Dividend Calendar",
            item: `${BASE_URL}/dividend-calendar`,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "If I buy a DSE share today, will I get the dividend?",
            acceptedAnswer: {
              "@type": "Answer",
              text: buyTodayAnswer(lead),
            },
          },
          {
            "@type": "Question",
            name: "What is a record date on the Dhaka Stock Exchange?",
            acceptedAnswer: {
              "@type": "Answer",
              text:
                "The record date is the day the company checks its register of shareholders. Whoever holds the share that day receives the declared dividend; someone who buys afterwards does not, because the entitlement stays with the seller.",
            },
          },
          {
            "@type": "Question",
            name: "How much money is a 25% cash dividend?",
            acceptedAnswer: {
              "@type": "Answer",
              text:
                "Dividend percentages are quoted on face value, not market price. A 25% cash dividend on a ৳10 face value pays ৳2.50 per share, whatever the share trades at. A 25% bonus dividend instead gives 25 extra shares per 100 held and pays no cash.",
            },
          },
          {
            "@type": "Question",
            name: "How much tax is deducted from a DSE dividend?",
            acceptedAnswer: {
              "@type": "Answer",
              text:
                "Cash dividends are taxed at 10% for shareholders with a TIN and 15% without one, deducted at source before the money reaches your bank account. Bonus shares are not cash and are not taxed this way.",
            },
          },
          {
            "@type": "Question",
            name: "When is a DSE dividend actually paid?",
            acceptedAnswer: {
              "@type": "Answer",
              text:
                "A final dividend is paid after shareholders approve it at the AGM, usually within 30 days. An interim dividend needs no AGM approval and is paid directly after its record date.",
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageHeader
        eyebrow={<T en="Dhaka Stock Exchange" bn="ঢাকা স্টক এক্সচেঞ্জ" />}
        title={<T en="Dividend calendar" bn="ডিভিডেন্ড ক্যালেন্ডার" />}
        lead={
          <T
            en="Every DSE dividend coming up: how much it pays, and the last day to buy to get it. And which companies report their results next."
            bn="ডিএসইর আসন্ন সব ডিভিডেন্ড: শেয়ারপ্রতি কত টাকা, আর পেতে হলে কবের মধ্যে কিনতে হবে। সঙ্গে এরপর কোন কোম্পানির আর্থিক ফল আসছে, তাও।"
          />
        }
        actions={
          <span className="ms-page-date">
            <T
              en={`Updated ${formatDate(data.today)}`}
              bn={`হালনাগাদ ${bnDate(data.today)}`}
            />
          </span>
        }
      />

      {/* THE Premium line, step 2 (2026-11-22): the next week of record dates
          is free for every reader and for Google; the rest of the calendar,
          Coming next, the reader's own dividends and the reminders are
          Premium. A free reader gets the week, then the rest of the calendar
          locked (#dc-premium, 2026-11-25: dates and counts, a gold lock where
          each company and amount would be, every lock opening one Premium
          sheet; it replaced the Premium card). The full calendar is in the
          HTML, open, under one lock, and a Premium reader sees only it (the
          week is in its tab). */}
      <PageGate
        anchor={CALENDAR_PREMIUM_ANCHOR}
        promo={
          <>
            <ThisWeek events={data.record_dates} />
            <CalendarLocks promo={promo} locked={locked} yours={yours} />
          </>
        }
      >
        {/* What's ahead, in one card. */}
        <CalendarSummary data={data} promo={promo} />

        {/* The lists as tabs; tap a company to open it. */}
        <CalendarTabs panels={panels} yours={yours} />
      </PageGate>

      {/* Results meetings (2026-11-20, the app map): every company that called
          a board meeting on its results in the next two weeks. The dates are
          free for everyone; what each report must show is Premium. Moved here
          from /results so every date has one home. */}
      {meetings && meetings.meetings.length > 0 && (
        <PersonalCodesProvider>
          <ResultsComing rows={meetings.meetings} />
        </PersonalCodesProvider>
      )}

      <HowDividendsWork data={data} />

      {/* The FAQ for this page lives in HowDividendsWork + the FAQPage JSON-LD above,
          so this block is prose only (faqSchema off, no faq). */}
      <PageGuide
        title="About this dividend calendar"
        titleBn="এই ডিভিডেন্ড ক্যালেন্ডার সম্পর্কে"
        faqSchema={false}
        intro={[
          <>
            This is a <b>calendar of every dividend event on the Dhaka Stock Exchange</b> that we can see
            coming: upcoming record dates, the companies expected to declare next, AGM dates, and the cash and
            bonus percentages each board declared. It is rebuilt from DSE&apos;s own corporate announcements
            every trading day, currently tracking {data.stats.declarations_tracked} declarations.
          </>,
          <>
            Two numbers on each row do the work. <b>Cash per share</b> turns DSE&apos;s percentage (quoted on a
            ৳10 face value) into taka, and <b>gross yield</b> divides that by today&apos;s closing price, so a
            &ldquo;30% dividend&rdquo; on a ৳300 share reads as the 1% it really is. The <b>buy-by</b> day is the last
            normal-market session that still lands the shares in your BO account by the record date, allowing
            for T+2 settlement and DSE&apos;s spot-market window just before it.
          </>,
          <>
            After the record date the share price often drops by about the dividend. Open a company for its
            full dividend history. With Premium, the{" "}
            <Link href="/lists?ready=high_dividend">high dividend list</Link> in the stock screener shows the
            shares paying the most at today&apos;s price.
          </>,
        ]}
        introBn={[
          <>
            এটি <b>ঢাকা স্টক এক্সচেঞ্জের আসন্ন সব ডিভিডেন্ডের ক্যালেন্ডার</b>, আগে থেকে যতটা জানা যায়:
            আসন্ন রেকর্ড ডেট, যেসব কোম্পানি এরপর ঘোষণা দিতে পারে, এজিএমের তারিখ, এবং প্রতিটি পর্ষদের ঘোষিত নগদ
            ও বোনাস শতাংশ। প্রতিটি কার্যদিবসে ডিএসইতে কোম্পানির নিজস্ব ঘোষণা থেকে ক্যালেন্ডারটি নতুন করে তৈরি হয়; এখন{" "}
            {data.stats.declarations_tracked}টি ঘোষণা নজরে রাখা হচ্ছে।
          </>,
          <>
            প্রতিটি সারির দুটি সংখ্যাই মূল। <b>শেয়ারপ্রতি নগদ</b> ডিএসইর শতাংশকে (৳10 অভিহিত মূল্যের ওপর)
            টাকায় দেখায়, আর <b>ডিভিডেন্ড ইল্ড</b> সেটিকে আজকের সমাপনী দাম দিয়ে ভাগ করে। তাই ৳300 দামের শেয়ারে
            &ldquo;30% ডিভিডেন্ড&rdquo; প্রকৃতপক্ষে 1% ইল্ড। <b>কেনার শেষ দিন</b> হলো সাধারণ বাজারের সেই শেষ দিন, যেদিন কিনলে
            T+2 নিষ্পত্তি আর তার ঠিক আগের স্পট মার্কেটের সময় মিলিয়েও রেকর্ড ডেটের মধ্যে শেয়ার আপনার বিও
            অ্যাকাউন্টে পৌঁছায়।
          </>,
          <>
            রেকর্ড ডেটের পর শেয়ারের দাম প্রায়ই ডিভিডেন্ডের সমান কমে যায়। কোম্পানির পুরো ডিভিডেন্ডের ইতিহাস দেখতে তার
            পেজ খুলুন। প্রিমিয়ামে{" "}
            <Link href="/lists?ready=high_dividend">সর্বোচ্চ ডিভিডেন্ডের তালিকায়</Link> আজকের দামে সবচেয়ে বেশি ইল্ডের
            শেয়ারগুলো পাওয়া যায়।
          </>,
        ]}
      />
    </>
  );
}
