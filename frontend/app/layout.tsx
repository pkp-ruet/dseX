import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, Hind_Siliguri } from "next/font/google";
import SectionBoundary from "@/components/ui/SectionBoundary";
import ErrorReporter from "@/components/system/ErrorReporter";
import "./globals.css";
// Page-area styles, layered AFTER globals.css so an equal-specificity rule here
// wins. One file per area; globals.css holds tokens + shared primitives only.
import "./styles/page-shell.css";
import "./styles/tables.css";
import "./styles/lists.css";
import "./styles/stock.css";
import "./styles/report.css";
import "./styles/report-visuals.css";
import "./styles/analysis.css";
import "./styles/stock-tabs.css";
import "./styles/nav.css";
import "./styles/states.css";
import "./styles/misc.css";
import "./styles/ranking.css";
import "./styles/premium.css";
import "./styles/research-reports.css";
import "./styles/market.css";
import "./styles/portfolio.css";
import "./styles/results.css";
import "./styles/dividends.css";
import "./styles/landing.css";
import "./styles/screener.css";
import "./styles/list-view.css";
import "./styles/compare.css";
import "./styles/portfolio-builder.css";
import "./styles/picks.css";
import "./styles/buy-list.css";
import "./styles/home.css";
import "./styles/notifications.css";
import "./styles/places.css";
import "./styles/watch-rules.css";
import "./styles/survey.css";
import "./styles/learn.css";
import "./styles/explore.css";

// One Latin family. Since the clean pass (2026-11-30) Inter is the variable
// font with its optical-size axis: large titles and big numbers draw with the
// display cut (tighter, crisper), body text with the text cut, from one file.
// Still three weights by role (400 / 600 / 700): tailwind.config.ts maps
// font-medium to 400 and font-extrabold / black to 700, and the CSS uses no other.
const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});

// Bengali web font. Inter (latin subset) has no Bengali glyphs, so the global
// font stack falls back to this one for every Bengali character; `.font-bn`
// only adds the taller line height.
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

import Navbar from "@/components/layout/Navbar";
import NavProgress from "@/components/layout/NavProgress";
import Footer from "@/components/layout/Footer";
import MobileBottomBar from "@/components/layout/MobileBottomBar";
import GlobalSearch from "@/components/layout/GlobalSearch";
import MarketDataBanner from "@/components/layout/MarketDataBanner";
import ConditionalAnalytics from "@/components/analytics/ConditionalAnalytics";
import { AuthProvider } from "@/context/AuthContext";
import { LangProvider } from "@/context/LangContext";
import { DEFAULT_LANG, LANG_BOOT_SCRIPT } from "@/lib/lang";
import { THEME_BOOT_SCRIPT, THEME_CHROME } from "@/lib/theme";
import { PLAN_BOOT_SCRIPT } from "@/lib/plan-boot";
import GoogleAuthProvider from "@/components/auth/GoogleAuthProvider";
import { T } from "@/components/i18n/T";
import Toaster from "@/components/ui/Toaster";
import LimitSheet from "@/components/premium/LimitSheet";
import WatchRulesHost from "@/components/watch-rules/WatchRulesHost";
import PingTracker from "@/components/analytics/PingTracker";
import SurveyHost from "@/components/survey/SurveyHost";
import { FreeWeekHost } from "@/components/premium/FreeWeek";
import PushOptInPrompt from "@/components/push/PushOptInPrompt";
import InstallPrompt from "@/components/pwa/InstallPrompt";

// The navbar's surface in each mode, so the browser chrome continues it. The
// media pair is right for readers on auto; the theme boot script rewrites both
// metas when a reader picked light or dark themselves.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_CHROME.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_CHROME.dark },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com"),
  title: {
    default: "TopStockBD | DSE Stock Analysis, Rankings & Share Price",
    template: "%s | TopStockBD",
  },
  description:
    "Free fundamental analysis and stock scores for every Dhaka Stock Exchange (DSE) listed company. See which companies are strong all round, mostly strong, mixed or mostly weak before you invest.",
  keywords: [
    "DSE", "Dhaka Stock Exchange", "DSEX", "Bangladesh stock market",
    "share market Bangladesh", "BD stock market", "DSE share price",
    "DSE share price list", "DSE today", "DSE live", "DSE news",
    "DSEF score", "stock analysis", "DSE stock screener",
    "Bangladesh stock analysis", "DSE undervalued stocks", "top stocks Bangladesh",
    "how to invest in DSE", "how to invest in stock market Bangladesh",
    "how to buy shares in Bangladesh", "how to open BO account Bangladesh",
    "fundamental analysis Bangladesh", "DSE fundamental analysis",
    "PE ratio Bangladesh", "DSE PE ratio",
    "best stocks in Bangladesh", "top stocks DSE",
    "dividend stocks Bangladesh", "high dividend DSE",
    "blue chip stocks Bangladesh", "undervalued stocks DSE",
    "DSE top gainers", "DSE top losers today",
    "Bangladesh stock market guide",
  ],
  openGraph: {
    siteName: "TopStockBD",
    type: "website",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TopStockBD",
  },
  verification: {
    google: "IEdSLL4EJwfqeGpnYWMoAS3v7Kgx05grQIapfE9f0CQ",
  },
  other: {
    "google-adsense-account": "ca-pub-5290023077207312",
  },
};

const ORG_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "TopStockBD",
  url: "https://www.topstockbd.com",
  description:
    "Free DSE share price live data, Dhaka Stock Exchange (DSEX) rankings, Bangladesh stock market news, DSE share price list, BD stock market analysis, and DSE news — fundamental analysis for every DSE-listed company.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Bengali is the default; the boot script swaps in the reader's saved
    // choice before first paint, so the server value is only a starting point.
    <html
      lang={DEFAULT_LANG}
      data-lang={DEFAULT_LANG}
      data-theme="light"
      // globals.css sets smooth scrolling; this tells Next to keep turning it
      // off during page changes (it warns without it, and will stop doing so).
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${hindSiliguri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PLAN_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="skip-link">
          <T en="Skip to content" bn="মূল অংশে যান" />
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_JSON_LD) }}
        />
        <AuthProvider>
          <LangProvider>
          <GoogleAuthProvider>
            <ErrorReporter />
            <SectionBoundary where="layout:PingTracker" fallback="hide"><PingTracker /></SectionBoundary>
            <SectionBoundary where="layout:NavProgress" fallback="hide"><NavProgress /></SectionBoundary>
            <SectionBoundary where="layout:Navbar" fallback="hide"><Navbar /></SectionBoundary>
            {/* Spacer occupies the fixed navbar's 56px so the banner sits just below it */}
            <div aria-hidden="true" className="h-14 shrink-0" />
            <SectionBoundary where="layout:MarketDataBanner" fallback="hide"><MarketDataBanner /></SectionBoundary>
            {/* Bottom-bar clearance lives on the Footer (it is the last thing on the page) */}
            <main id="main" tabIndex={-1} className="flex-1 max-w-5xl mx-auto w-full min-w-0 px-4 sm:px-6 pb-8 md:pb-10">
              {children}
            </main>
            <SectionBoundary where="layout:Footer" fallback="hide"><Footer /></SectionBoundary>
            <SectionBoundary where="layout:MobileBottomBar" fallback="hide"><MobileBottomBar /></SectionBoundary>
            <SectionBoundary where="layout:GlobalSearch" fallback="hide"><GlobalSearch /></SectionBoundary>
            <SectionBoundary where="layout:Toaster" fallback="hide"><Toaster /></SectionBoundary>
            <SectionBoundary where="layout:LimitSheet" fallback="hide"><LimitSheet /></SectionBoundary>
            <SectionBoundary where="layout:WatchRulesHost" fallback="hide"><WatchRulesHost /></SectionBoundary>
            <SectionBoundary where="layout:SurveyHost" fallback="hide"><SurveyHost /></SectionBoundary>
            <SectionBoundary where="layout:FreeWeekHost" fallback="hide"><FreeWeekHost /></SectionBoundary>
            <SectionBoundary where="layout:PushOptInPrompt" fallback="hide"><PushOptInPrompt /></SectionBoundary>
            <SectionBoundary where="layout:InstallPrompt" fallback="hide"><InstallPrompt /></SectionBoundary>
          </GoogleAuthProvider>
          </LangProvider>
        </AuthProvider>
        {process.env.NEXT_PUBLIC_GA_ID && (
          <ConditionalAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
        {process.env.NODE_ENV === "production" && (
          <Script
            id="adsense-loader"
            src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5290023077207312"
            strategy="afterInteractive"
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  );
}
