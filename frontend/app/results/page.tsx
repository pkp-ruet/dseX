import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { getLatestResults } from "@/lib/api";
import { formatDate } from "@/lib/formatters";
import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import ResultsFeed from "@/components/results/ResultsFeed";
import PageGuide from "@/components/seo/PageGuide";
import PlaceNext from "@/components/places/PlaceNext";
import { bnDate } from "@/lib/bn";

export const revalidate = 900;

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";
const PATH = "/results";
const YEAR = new Date().getFullYear();
const TITLE = "DSE Quarterly and Yearly Results — Latest EPS of Every Company";
const DESCRIPTION =
  "Every Dhaka Stock Exchange company's latest results, a quarter (Q1, Q2, Q3) or the full year, newest first: earnings per share against the same months last year, in plain words.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "DSE quarterly results",
    "DSE yearly results",
    `DSE annual results ${YEAR}`,
    `DSE Q3 results ${YEAR}`,
    `DSE Q1 results ${YEAR}`,
    "DSE EPS",
    "DSE company EPS",
    "quarterly EPS Bangladesh",
    "Dhaka Stock Exchange results",
    "DSE financial results",
    "un-audited financial statements DSE",
    "ত্রৈমাসিক আর্থিক প্রতিবেদন",
    "ইপিএস",
  ],
  alternates: { canonical: PATH },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${BASE_URL}${PATH}`,
    type: "website",
  },
};

/**
 * Every company's latest quarterly report (DSE's Q1/Q2/Q3 posts), newest
 * first: a plain headline and the profit figure against a year earlier.
 * Every row and the level filters are free (2026-10-29, the Free vs Premium
 * plan); what each report means and the My stocks filter are Premium
 * (screen-only lock, paywall JSON-LD below). The full read (cash, price,
 * score) is on each stock page.
 * Fetched and awaited in the page: no streaming on an indexable route.
 */
export default async function ResultsPage() {
  // No catch on the main fetch: a throw lets ISR keep serving the last good
  // page; a rendered error state was cached as the page until the next purge.
  const data = await getLatestResults();

  const rows = data.results;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: TITLE,
        description: DESCRIPTION,
        url: `${BASE_URL}${PATH}`,
        ...(data.as_of ? { dateModified: data.as_of } : {}),
        // What each report means is shown only to Premium readers.
        isAccessibleForFree: false,
        hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".premium-locked" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "Lists", item: `${BASE_URL}/lists` },
          { "@type": "ListItem", position: 3, name: "Latest results", item: `${BASE_URL}${PATH}` },
        ],
      },
      {
        "@type": "ItemList",
        name: "Latest DSE quarterly results",
        itemListElement: rows.slice(0, 20).map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${r.name} (${r.code}): ${r.headline_en}`,
          url: `${BASE_URL}/stock/${encodeURIComponent(r.code)}`,
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHeader
        eyebrow={<T en="Dhaka Stock Exchange" bn="ঢাকা স্টক এক্সচেঞ্জ" />}
        title={<T en="Latest results" bn="সর্বশেষ আর্থিক ফল" />}
        lead={
          <T
            en={`Each company's latest report, a quarter or the full year, newest first, with profit per share against the same months last year. ${rows.length} companies have reported${data.as_of ? `, and the latest came out on ${formatDate(data.as_of)}` : ""}.`}
            bn={`প্রতিটি কোম্পানির সর্বশেষ প্রতিবেদন (একটি প্রান্তিক বা পুরো বছর), গত বছরের একই সময়ের শেয়ারপ্রতি মুনাফার পাশে; নতুনগুলো আগে। ${rows.length}টি কোম্পানি প্রতিবেদন দিয়েছে${data.as_of ? `, সর্বশেষটি এসেছে ${bnDate(data.as_of)}` : ""}।`}
          />
        }
      />

      {/* Results meetings coming up live in the Calendar (2026-11-20, the app map). */}
      <p className="rs-coming-link">
        <T en="Which companies report next?" bn="এরপর কোন কোম্পানির ফল আসছে?" />{" "}
        <Link href="/dividend-calendar#results-meetings" className="font-semibold text-primary hover:underline">
          <T en="See the results meetings in the Calendar" bn="ক্যালেন্ডারে আর্থিক ফলের সভা দেখুন" />
        </Link>
      </p>

      <ResultsFeed rows={rows} counts={data.counts} />

      <PageGuide
        title="About these results"
        titleBn="এই ফলগুলো সম্পর্কে"
        intro={[
          <>
            Every company on the Dhaka Stock Exchange posts its <b>un-audited quarterly results</b> on DSE in one
            fixed form: earnings per share (EPS) for the quarter and for the year so far, each against the same
            months a year earlier. This page reads every company&apos;s latest post and sums it up in one line:
            better, weaker or about the same, newest first.
          </>,
          <>
            &ldquo;Better&rdquo; means profit per share is up 10% or more on the same months last year (or the company is
            back to a profit); &ldquo;weaker&rdquo; means a loss, or profit down by a quarter or more; &ldquo;mixed&rdquo;
            means profit is down 10% to 25%, or up but the cash didn&apos;t come in, or the latest quarter slowed down. When a
            company posts its full year (the figures come with its dividend notice), the year takes the place of its
            nine-month report, with the fourth quarter worked out on its own; each report stays until a newer one
            comes. Tap a company for the full read: the latest quarter on its own, cash from the business, what the
            price costs on the last 12 months&apos; profit, and how our score moved.
          </>,
          <>
            One quarter is not a verdict. Quarterly figures are not audited, and a one-off gain or loss can swing
            them. Look at the company&apos;s yearly trend and its{" "}
            <Link href="/dsestockranking">fundamental score</Link> before you decide.
          </>,
        ]}
        introBn={[
          <>
            ঢাকা স্টক এক্সচেঞ্জের প্রতিটি কোম্পানি একটি নির্দিষ্ট ছকে ডিএসইতে তাদের <b>অনিরীক্ষিত প্রান্তিক
            ফল</b> প্রকাশ করে: প্রান্তিকের এবং বছরের শুরু থেকে এখন পর্যন্ত শেয়ারপ্রতি আয় (ইপিএস), প্রতিটি গত বছরের
            একই সময়ের পাশে রেখে। এই পেজ প্রতিটি কোম্পানির সর্বশেষ প্রতিবেদন পড়ে এক লাইনে জানায়: ভালো, দুর্বল,
            নাকি প্রায় আগের মতো। নতুনগুলো আগে থাকে।
          </>,
          <>
            &ldquo;ভালো&rdquo; মানে গত বছরের একই সময়ের চেয়ে শেয়ারপ্রতি মুনাফা 10% বা তার বেশি বেড়েছে, অথবা কোম্পানি
            আবার মুনাফায় ফিরেছে। &ldquo;দুর্বল&rdquo; মানে লোকসান হয়েছে, অথবা মুনাফা এক-চতুর্থাংশ বা তার বেশি কমেছে।
            &ldquo;ভালো-মন্দ মেশানো&rdquo; মানে মুনাফা 10% থেকে 25% কমেছে, অথবা বেড়েছে কিন্তু নগদ টাকা আসেনি, অথবা সর্বশেষ প্রান্তিকে
            গতি কমেছে। কোম্পানি পুরো বছরের ফল দিলে (ডিভিডেন্ডের নোটিশের সঙ্গে আসে) নয় মাসের প্রতিবেদনের জায়গায়
            বছরটি দেখানো হয়, আর চতুর্থ প্রান্তিক আলাদা করে হিসাব করা হয়; নতুন প্রতিবেদন না আসা পর্যন্ত প্রতিটি
            এখানে থাকে। পুরো ব্যাখ্যা দেখতে কোম্পানির নামে ট্যাপ করুন:
            সর্বশেষ প্রান্তিকের আলাদা হিসাব, ব্যবসা থেকে আসা নগদ, গত 12 মাসের মুনাফায় পিই কত, আর আমাদের স্কোর কীভাবে
            বদলেছে।
          </>,
          <>
            একটি প্রান্তিক দিয়ে কোম্পানি বিচার করা যায় না। প্রান্তিকের হিসাব নিরীক্ষিত নয়, আর এককালীন কোনো লাভ বা
            ক্ষতিতে সংখ্যাগুলো অনেকটা বদলে যেতে পারে। সিদ্ধান্তের আগে কোম্পানির বছরভিত্তিক প্রবণতা ও{" "}
            <Link href="/dsestockranking">স্কোর</Link> দেখে নিন।
          </>,
        ]}
        faq={[
          {
            q: "When do DSE companies post quarterly results?",
            a: "Usually within one to two months of each quarter's end: Q1 (the first three months), Q2 (the half year) and Q3 (nine months). There is no Q4 post: the full year comes with the dividend notice and the audited yearly accounts. We show that full year here too, with the fourth quarter worked out on its own.",
            qBn: "ডিএসইর কোম্পানিগুলো কখন প্রান্তিকের ফল প্রকাশ করে?",
            aBn: "সাধারণত প্রতিটি প্রান্তিক শেষ হওয়ার এক থেকে দুই মাসের মধ্যে: প্রথম প্রান্তিক (প্রথম তিন মাস), দ্বিতীয় প্রান্তিক (অর্ধবছর) আর তৃতীয় প্রান্তিক (নয় মাস)। চতুর্থ প্রান্তিকের আলাদা প্রতিবেদন নেই: পুরো বছরের ফল আসে ডিভিডেন্ডের নোটিশ আর নিরীক্ষিত বার্ষিক হিসাবের সঙ্গে। সেই বছরের ফলও এখানে দেখানো হয়, চতুর্থ প্রান্তিক আলাদা করে হিসাব করে।",
          },
          {
            q: "What does EPS mean?",
            a: "Earnings per share: the company's profit divided by its number of shares. EPS of ৳5 means each share earned ৳5 of profit in that period.",
            qBn: "ইপিএস মানে কী?",
            aBn: "শেয়ারপ্রতি আয়: কোম্পানির মুনাফাকে মোট শেয়ারসংখ্যা দিয়ে ভাগ করলে যা পাওয়া যায়। ইপিএস ৳5 মানে ওই সময়ে প্রতিটি শেয়ারের বিপরীতে ৳5 মুনাফা হয়েছে।",
          },
          {
            q: "Are quarterly results audited?",
            a: "No. Q1, Q2 and Q3 figures are un-audited; only the yearly accounts are checked by an auditor.",
            qBn: "প্রান্তিকের ফল কি নিরীক্ষিত?",
            aBn: "না। প্রথম, দ্বিতীয় ও তৃতীয় প্রান্তিকের হিসাব অনিরীক্ষিত; শুধু বার্ষিক হিসাব নিরীক্ষক যাচাই করেন।",
          },
        ]}
      />
      <PlaceNext place="market" />
    </>
  );
}
