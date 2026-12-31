import type { NextConfig } from "next";

// ---------------------------------------------------------------------------
// Content-Security-Policy (2026-12-18, after a scripted probe). Login tokens
// live in localStorage, so the policy's job is to keep an injected script from
// loading code or sending data anywhere but here, the API and Google.
// 'unsafe-inline' stays in script-src: Next writes each page's data as inline
// scripts, and nonces would make every ISR page dynamic. Hosts allowed:
//   API (NEXT_PUBLIC_API_URL) · Google Analytics (googletagmanager, GA) ·
//   Google sign-in (accounts.google.com/gsi). Nothing else loads from outside.
// Anything the browser blocks is reported to /admin/errors as "CSP blocked …"
// (components/system/ErrorReporter.tsx). A new outside service goes here.
// ---------------------------------------------------------------------------
const API_ORIGIN = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL || "https://dsex.onrender.com").origin;
  } catch {
    return "https://dsex.onrender.com";
  }
})();
const DEV = process.env.NODE_ENV !== "production";
const GA = "https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com";
const GSI = "https://accounts.google.com/gsi/";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ""} https://*.googletagmanager.com https://accounts.google.com/gsi/client`,
  `style-src 'self' 'unsafe-inline' ${GSI}style`,
  `img-src 'self' data: blob: ${GA}`,
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN} ${GA} ${GSI}${DEV ? " ws: wss:" : ""}`,
  `frame-src ${GSI}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(API_ORIGIN.startsWith("https:") ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  trailingSlash: false,
  env: {
    API_URL: process.env.API_URL || "https://dsex.onrender.com",
  },
  async headers() {
    // Deterministic, non-personalized machine routes — identical for every
    // visitor and change at most once/day. Let CDNs (Cloudflare/Vercel) cache
    // them so crawler/bot hits don't keep reaching the origin.
    const CDN_DAILY = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "Content-Security-Policy", value: CSP },
          // HTTPS only for a year; browsers ignore it on plain-http localhost.
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
      {
        source: "/sitemap.xml",
        headers: [{ key: "Cache-Control", value: CDN_DAILY }],
      },
      {
        source: "/robots.txt",
        headers: [{ key: "Cache-Control", value: CDN_DAILY }],
      },
    ];
  },
  async redirects() {
    return [
      // Lists (2026-11-25, step 4 of the simplify review): the Find doors page,
      // the stock screener and the research hub folded into one Lists page.
      // The incoming query rides along, so an old screener link's ?ready= or a
      // saved-screen push's ?list= opens the same list there. The six report
      // pages keep their own addresses under /stock-insights/.
      { source: "/find", destination: "/lists", permanent: true },
      { source: "/screener", destination: "/lists", permanent: true },
      { source: "/stock-insights", destination: "/lists", permanent: true },
      // Learn, rebuilt (2026-11-25): old posts folded into a new post that has
      // no address of its own. Posts the new ones replaced one for one kept
      // their slugs (lib/learn/slugs.ts).
      { source: "/learn/how-to-start-investing", destination: "/learn", permanent: true },
      { source: "/blog/how-to-start-investing", destination: "/blog", permanent: true },
      { source: "/blog/find-good-stocks-with-topstockbd", destination: "/blog/good-stock-key-numbers", permanent: true },
      { source: "/blog/pick-quality-avoid-weak", destination: "/blog/good-stock-key-numbers", permanent: true },
      // Your Desk became Notifications (2026-11-06); old push links keep working.
      { source: "/desk", destination: "/notifications", permanent: true },
      // One Watch button (2026-11-25): the Watch rules page folded into the
      // watchlist, then into My shares, price alerts with it (they were a section of Updates from
      // 2026-11-20, then of Watch rules from 2026-11-22).
      { source: "/alerts", destination: "/my", permanent: true },
      { source: "/watch-rules", destination: "/my", permanent: true },
      // My shares (2026-11-25): the watchlist folded into one list with the
      // shares you own (a shared ?codes= link keeps its query).
      { source: "/watchlist", destination: "/my", permanent: true },
      {
        source: "/dse-top-20",
        destination: "/dse-trending-stocks",
        permanent: true,
      },
      // Every stock list is gone: twelve retired 2026-10-24, then the four free
      // rankings and the six research lists on 2026-11-05 (user decision, the
      // hub became Premium research). Each old URL goes to the closest page
      // left: a screener ready-made screen, a sector, the ranking or the hub.
      ...([
        ["top-stocks-bangladesh-2025", "/lists?ready=biggest"],
        ["largest-companies-dse", "/lists?ready=biggest"],
        ["top-dividend-stocks-bangladesh", "/lists?ready=high_dividend"],
        ["most-traded-stocks-dse", "/lists?ready=most_traded"],
        ["top-performing-stocks-dse", "/lists?sort=ret_1y&dir=desc"],
        ["dividend-cash-machines-dse", "/lists?ready=a_payers"],
        ["cheap-quality-stocks-dse", "/lists?ready=low_pe"],
        ["profits-rising-stocks-dse", "/lists?ready=profit_up"],
        ["debt-free-growth-stocks-dse", "/lists?ready=no_loans"],
        ["fallen-strong-stocks-dse", "/lists?ready=near_low"],
        ["sponsors-buying-stocks-dse", "/stock-insights/who-is-buying"],
        ["highest-eps-stocks-bangladesh", "/lists"],
        ["most-profitable-companies-bangladesh", "/lists?ready=biggest"],
        ["best-growth-stocks-bangladesh", "/lists?ready=profit_up"],
        ["high-growth-stocks-2026", "/lists?ready=profit_up"],
        ["undervalued-stocks-2026", "/lists?ready=low_pe"],
        ["best-bank-stocks-bangladesh", "/sector/bank"],
        ["best-bank-stocks-2026", "/sector/bank"],
        ["best-pharma-stocks-bangladesh", "/sector/pharmaceuticals-and-chemicals"],
        ["best-dse-stocks-2026", "/dsestockranking"],
        ["best-stocks-this-month", "/dsestockranking"],
        ["best-sector-this-month", "/sectors"],
      ] as const).flatMap(([slug, destination]) => [
        { source: `/stock-insights/${slug}`, destination, permanent: true },
        { source: `/stock-lists/${slug}`, destination, permanent: true },
      ]),
      // Merged 2026-10-25: five "what should I buy?" pages became Buy signals
      // (tips folded in) + the Trending / Popular / Find-my-stocks tabs, and
      // Market Intelligence's condition tables overlapped /market-analysis.
      // The buy page came back as the Buy List (2026-11-08, Premium): the old
      // Buy signals page (hidden 2026-11-01) and its merged pages land there.
      { source: "/top-picks", destination: "/buy-list", permanent: true },
      { source: "/daily-tips", destination: "/buy-list", permanent: true },
      { source: "/buy-sell-signals", destination: "/buy-list", permanent: true },
      // For you (Picked for you, Discover before it) was retired 2027-01-01:
      // its tie to the reader's shares is a line in the Buy List's sheet.
      { source: "/for-you", destination: "/buy-list", permanent: true },
      { source: "/picked-for-you", destination: "/buy-list", permanent: true },
      { source: "/discover", destination: "/buy-list", permanent: true },
      // TopStock AI was removed (2026-11-23); it sat under Find.
      { source: "/assistant", destination: "/lists", permanent: true },
      // One market page (2026-11-05): DSE today, Market analysis and the
      // Bengali daily page (/share-bazar) merged into /dse-today, "Market today".
      { source: "/market-analysis", destination: "/dse-today", permanent: true },
      { source: "/share-bazar", destination: "/dse-today", permanent: true },
      { source: "/market-intelligence", destination: "/dse-today", permanent: true },
      // The in-depth analysis sub-page folded into the stock report as its
      // analyst note (2026-10-28); since 2026-11-05 (the note's data-room tab
      // was removed) it lands on our analysis.
      { source: "/stock/:code/analysis", destination: "/stock/:code#ch-analysis", permanent: true },
      // The quiz gave way to the screener's goal starts and the list builder
      // became its Saved tab (2026-10-26). The incoming query rides along, so a
      // saved-list push's ?list= still opens it.
      { source: "/stock-recommendation", destination: "/lists", permanent: true },
      { source: "/my-lists", destination: "/lists?tab=saved", permanent: true },
      {
        source: "/stock-lists",
        destination: "/lists",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
