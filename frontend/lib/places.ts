/**
 * THE map of the app.
 *
 * The menu plan (2026-12-06, https://claude.ai/artifact/2j1gCBwsqsSC6qu8vTMZ3u,
 * "Yes, build it"): every tab is named for the page it opens — Buy List ·
 * Explore · Portfolio · Watchlist (+ Home). Explore opens /lists ("Find your next
 * share", search on top) and stays lit on every companies page; Portfolio
 * stays lit on the builder. Watchlist (the Updates tab until later the same
 * day) opens /my and stays lit on Updates: one switch, Watchlist · Updates,
 * sits on top of both.
 * The menu no longer repeats the tabs: it is `MENU_GROUPS` (Companies ·
 * Market · Tools · Learn), after the account and search. The home's
 * shortcuts are only pages that are not tabs (`lib/home-today.ts`).
 *
 * The places, each answering one question:
 *
 *   Buy List   "What should I buy now?"          the Buy List (+ sell alerts on your shares)
 *   Explore    "Which shares should I look at?"  Explore (/lists) · Company ranking ♛ · All companies ·
 *                                                Sectors · Results · For you · Research
 *   Portfolio  "How is my money doing?"          Portfolio · Portfolio builder
 *   Watchlist  "What is happening on my shares?" Watchlist (/my) · Updates (2026-12-06: the
 *                                                Updates tab became Watchlist, Updates a view in it)
 *
 * and two that are not tabs (`tab: false`): Market (Market today · Calendar,
 * which open from Home — Home's tab stays lit on them) and Learn (Lessons ·
 * How we score). A tab opens its own page, so `placeOf` gives no `page` there.
 *
 * Menu A (2026-12-05, https://claude.ai/artifact/UCs1a7pRcjRddjgh4Wy5jz) had
 * the same four jobs as "Signals" and "Companies" (opening /stocks), and the
 * menu repeated them.
 *
 * Before menu A (2026-11-20 → 12-05) the places were Market · Lists ·
 * My shares · Learn, with Search as the bottom bar's middle tab.
 *
 * The two tools (2026-11-25, "Compare and Builder Homes",
 * https://claude.ai/artifact/CJhx3MYvMxSpJSkiiHWzH4): they sat in the Lists
 * menu as if they were lists. The Portfolio builder makes a portfolio, so it
 * lives in My shares beside Portfolio. Compare works on shares wherever they
 * are, so like a share's page it belongs to no place (`everyPlace`): no tab
 * lights on it, its back link goes to the place the reader came from, the
 * menu shows it once under the search field, and it opens from a share's
 * page, every list, My shares and search ("GP vs ROBI"). It stays listed
 * under Lists here so the footer, the home's explore card, search and the
 * admin areas still find it.
 *
 * Lists (2026-11-25, step 4 of the simplify review): Find became Lists. Every
 * list of shares opens from one page (/lists) and in one view
 * (components/lists/ListView.tsx); the list pages keep their own addresses
 * (search finds them) but leave the menus (`menu: false`): they stay in the
 * map so the back link, the lit tab, the search shortcuts and the admin areas
 * still know them.
 *
 * The menu (Navbar), the footer, the bottom bar, the place pages
 * (/market, /lists, /my), the back link above inner pages, the guest home's
 * "New here?" and the search shortcuts all read this file, so a page has ONE
 * name everywhere. Plain data (no React), so server components can import it.
 * A new page goes into a place here, never straight into a menu.
 */

export type Bi = { en: string; bn: string };
export type PlaceKey = "buylist" | "find" | "portfolio" | "watchlist" | "market" | "learn";

export interface PlacePage {
  key: string;
  href: string;
  /** The Bengali reader's door when it differs (Learn: the Bangla blog). */
  hrefBn?: string;
  name: Bi;
  /** One line on what the page does (menu row, place page). */
  line: Bi;
  /** The reader's question, as the place page asks it. */
  ask: Bi;
  /** Menu / place-page icon name (Navbar `MenuIcon`). */
  icon: string;
  /** Most of the page is Premium: a small gold crown after the name. */
  premium?: boolean;
  /** Other paths that belong to this page (sub-pages, folded pages). */
  paths?: string[];
  /** false: in the map (back link, lit tab, search, admin) but not in the
   *  menu, the footer or a place page's doors: the lists that open from /lists. */
  menu?: boolean;
  /** A tool reached where it is needed (Compare, the portfolio builder). */
  tool?: boolean;
  /** Belongs to every place, like a share's page (Compare): `placeOf` skips
   *  it, so no tab lights and the back link points to the place the reader
   *  came from. It stays in a place's `pages` for the footer and search. */
  everyPlace?: boolean;
}

export interface Place {
  key: PlaceKey;
  /** A bottom-bar tab (menu A: the four jobs). Market and Learn are groups in
   *  the menu only: Market opens from Home, Learn from the menu. */
  tab: boolean;
  /** The place page the bottom tab opens (Learn has none: it opens its hub). */
  href: string;
  name: Bi;
  question: Bi;
  /** "Go to Lists" / "তালিকায় যান" (PlaceNext). */
  go: Bi;
  pages: PlacePage[];
}

export const PLACES: Place[] = [
  {
    // The Buy List, with the sell alerts on the reader's own shares under it.
    // The tab was "Signals" 2026-12-05 → 12-06; a tab is named for its page.
    key: "buylist",
    tab: true,
    href: "/buy-list",
    name: { en: "Buy List", bn: "কেনার তালিকা" },
    question: { en: "What should I buy now?", bn: "আজ কোন শেয়ার কেনার মতো?" },
    go: { en: "Go to the Buy List", bn: "কেনার তালিকায় যান" },
    pages: [
      {
        key: "buylist",
        href: "/buy-list",
        name: { en: "Buy List", bn: "কেনার তালিকা" },
        line: { en: "What we would buy today, the same for everyone", bn: "আজ কেনার উপযোগী শেয়ার, সবার জন্য একই তালিকা" },
        ask: { en: "What would we buy today?", bn: "আজ কোন শেয়ারগুলো কেনার উপযোগী?" },
        icon: "buylist",
        premium: true,
      },
    ],
  },
  {
    // Explore (2026-12-06; "Find" with a magnifier earlier the same day, which
    // read as search; "Companies" opening /stocks 12-05 → 12-06). The key stays
    // "find" so stored trails and analytics keep working.
    // the Lists page with search on top, and every companies page under it.
    key: "find",
    tab: true,
    href: "/lists",
    name: { en: "Explore", bn: "এক্সপ্লোর" },
    question: { en: "Which shares should I look at?", bn: "কোন শেয়ারগুলো দেখার মতো?" },
    go: { en: "Go to Explore", bn: "এক্সপ্লোরে যান" },
    pages: [
      {
        // Free: every company with plain facts and junk warnings, no grade.
        key: "companies",
        href: "/stocks",
        name: { en: "All companies", bn: "সব কোম্পানি" },
        line: { en: "Every DSE company, its price and plain facts", bn: "ডিএসইর সব কোম্পানি: দাম ও মূল তথ্য" },
        ask: { en: "Which companies are on the DSE?", bn: "ডিএসইতে কোন কোম্পানিগুলো তালিকাভুক্ত?" },
        icon: "browse",
      },
      {
        // Premium since 2026-12-06: our grade, in order, across every company.
        key: "ranking",
        href: "/dsestockranking",
        name: { en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" },
        line: { en: "Every company in order of how strong its business is", bn: "ব্যবসার শক্তি অনুযায়ী ডিএসইর সব কোম্পানির ক্রম" },
        ask: { en: "Which companies are the strongest?", bn: "কোন কোম্পানিগুলো সবচেয়ে শক্তিশালী?" },
        icon: "rankings",
        premium: true,
      },
      {
        // The Explore tab's own page: one name with its tab.
        key: "lists",
        href: "/lists",
        name: { en: "Explore", bn: "এক্সপ্লোর" },
        line: { en: "Search, and lists by what you want from a share", bn: "শেয়ার খুঁজুন, আর আপনার চাহিদা অনুযায়ী তালিকা দেখুন" },
        ask: { en: "Which shares should I look at?", bn: "কোন শেয়ারগুলো দেখার মতো?" },
        icon: "lists",
        // The screener and the Find doors page folded into it (2026-11-25).
        paths: ["/find", "/screener", "/my-lists", "/stock-recommendation"],
      },
      {
        key: "sectors",
        href: "/sectors",
        name: { en: "Sectors", bn: "সেক্টর" },
        line: { en: "Whole industries side by side", bn: "সেক্টরগুলোর পাশাপাশি তুলনা" },
        ask: { en: "Which industries are doing well?", bn: "কোন সেক্টর ভালো করছে?" },
        icon: "sectors",
        paths: ["/sector"],
      },
      {
        key: "results",
        href: "/results",
        name: { en: "Results", bn: "আর্থিক ফল" },
        line: { en: "Each company's latest profit", bn: "প্রতিটি কোম্পানির সর্বশেষ আর্থিক ফল" },
        ask: { en: "Who made more profit?", bn: "কোন কোম্পানির মুনাফা বাড়ল?" },
        icon: "results",
        menu: false,
      },
      {
        key: "foryou",
        href: "/for-you",
        name: { en: "For you", bn: "আপনার জন্য" },
        line: { en: "Companies like the ones you hold", bn: "আপনার শেয়ারের মতো কোম্পানি" },
        ask: { en: "What else should I look at?", bn: "আর কোন কোম্পানি দেখার মতো?" },
        icon: "picks",
        premium: true,
        menu: false,
      },
      {
        key: "research",
        href: "/lists#research",
        name: { en: "Research", bn: "গবেষণা" },
        line: { en: "Six reports on the whole market", bn: "পুরো বাজার নিয়ে ছয়টি রিপোর্ট" },
        ask: { en: "Who is in trouble, who pays well?", bn: "কোন কোম্পানি সমস্যায়, কোনটি ভালো ডিভিডেন্ড দেয়?" },
        icon: "browse",
        premium: true,
        paths: ["/stock-insights"],
        menu: false,
      },
      {
        key: "compare",
        href: "/compare-stocks",
        name: { en: "Compare", bn: "তুলনা" },
        line: { en: "Put shares side by side", bn: "শেয়ার পাশাপাশি মিলিয়ে দেখুন" },
        ask: { en: "Which of these is stronger?", bn: "কোনটি বেশি শক্তিশালী?" },
        icon: "compare",
        tool: true,
        // Every place leads to it, like a share's page: out of the Lists menu
        // group (the menu shows it under search), no lit tab, a back link to
        // where the reader came from.
        menu: false,
        everyPlace: true,
      },
    ],
  },
  {
    key: "portfolio",
    tab: true,
    href: "/portfolio",
    name: { en: "Portfolio", bn: "পোর্টফোলিও" },
    question: { en: "How is my money doing, and what should I do?", bn: "আপনার বিনিয়োগের অবস্থা কেমন, করণীয় কী?" },
    go: { en: "Go to Portfolio", bn: "পোর্টফোলিওতে যান" },
    pages: [
      {
        key: "portfolio",
        href: "/portfolio",
        name: { en: "Portfolio", bn: "পোর্টফোলিও" },
        line: { en: "Your money, your check and what to do", bn: "আপনার বিনিয়োগ, পোর্টফোলিও যাচাই ও করণীয়" },
        ask: { en: "How is my money doing?", bn: "আপনার বিনিয়োগ কেমন চলছে?" },
        icon: "portfolio",
        paths: ["/sample-portfolio"],
      },
      {
        // The builder makes a portfolio, so it sits beside Portfolio
        // (2026-11-25; it was a "tool" in the Lists menu).
        key: "builder",
        href: "/portfolio-builder",
        name: { en: "Portfolio builder", bn: "পোর্টফোলিও বানান" },
        line: { en: "A whole portfolio for your money, first plan free", bn: "আপনার বাজেটে পূর্ণ পোর্টফোলিও, প্রথম পরিকল্পনা ফ্রি" },
        ask: { en: "How should I invest my money?", bn: "টাকা কীভাবে বিনিয়োগ করবেন?" },
        icon: "builder",
        tool: true,
      },
    ],
  },
  {
    // Watchlist (2026-12-06): the shares you own and watch, by share (/my) and
    // by time (Updates, /notifications), one tab with a switch on top of both
    // pages. It replaced the Updates tab (twice as many readers opened My
    // shares as Updates, and both answer "what is happening on my shares");
    // the tab carries Updates' unread count.
    key: "watchlist",
    tab: true,
    href: "/my",
    name: { en: "Watchlist", bn: "ওয়াচলিস্ট" },
    question: { en: "What is happening on my shares?", bn: "আপনার শেয়ারে কী ঘটছে?" },
    go: { en: "Go to your watchlist", bn: "ওয়াচলিস্টে যান" },
    pages: [
      {
        // My shares (2026-11-25), named "Watchlist" since 2026-12-06 (user: "my
        // shares is only accessible from home page … watchlist is a very common
        // feature in stock related site"): what is happening on every share the
        // reader owns or watches (New · Coming up · Nothing new), the same row
        // for both, no money. The watchlist page, Watch rules and the price
        // alerts folded into it; the money is on Portfolio.
        key: "shares",
        href: "/my",
        name: { en: "Watchlist", bn: "ওয়াচলিস্ট" },
        line: { en: "What's new and what's coming on the shares you own and watch", bn: "আপনার কেনা ও নজরে রাখা শেয়ারের সর্বশেষ খবর ও সামনের তারিখ" },
        ask: { en: "What is happening with my shares?", bn: "আপনার শেয়ারগুলোতে কী ঘটছে?" },
        icon: "watchlist",
        paths: ["/watchlist", "/watch-rules", "/alerts"],
      },
      {
        key: "updates",
        href: "/notifications",
        name: { en: "Updates", bn: "আপডেট" },
        line: { en: "News and dates on your shares", bn: "আপনার শেয়ারের খবর ও গুরুত্বপূর্ণ তারিখ" },
        ask: { en: "What's new on my shares?", bn: "আপনার শেয়ারে নতুন কী ঘটল?" },
        icon: "updates",
      },
    ],
  },
  {
    // Not a tab since menu A (2026-12-05): it opens from the home's
    // shortcuts and the menu; Home's tab stays lit on it.
    key: "market",
    tab: false,
    href: "/market",
    name: { en: "Market", bn: "বাজার" },
    question: { en: "What happened in the market?", bn: "আজ বাজারে কী ঘটল?" },
    go: { en: "Go to Market", bn: "বাজারে যান" },
    pages: [
      {
        key: "today",
        href: "/dse-today",
        name: { en: "Market today", bn: "আজকের বাজার" },
        line: { en: "Mood, index, movers and company notices", bn: "বাজারের মেজাজ, সূচক, দর ওঠানামা ও কোম্পানির ঘোষণা" },
        ask: { en: "How did the market do today?", bn: "আজ বাজার কেমন গেল?" },
        icon: "today",
        paths: ["/dse-trending-stocks", "/dse-popular-stocks", "/todays-news"],
      },
      {
        key: "calendar",
        href: "/dividend-calendar",
        name: { en: "Calendar", bn: "ক্যালেন্ডার" },
        line: { en: "Dividends, results meetings and AGMs", bn: "ডিভিডেন্ড, আর্থিক ফলের পর্ষদ সভা ও এজিএম" },
        ask: { en: "What dates are coming?", bn: "সামনে কোন তারিখগুলো গুরুত্বপূর্ণ?" },
        icon: "dividend",
        premium: true,
      },
    ],
  },
  {
    key: "learn",
    tab: false,
    href: "/learn",
    name: { en: "Learn", bn: "শিখুন" },
    question: { en: "How does the market work?", bn: "শেয়ার বাজার কীভাবে চলে?" },
    go: { en: "Go to Learn", bn: "শেখা শুরু করুন" },
    pages: [
      {
        key: "guides",
        href: "/learn",
        hrefBn: "/blog",
        name: { en: "Lessons", bn: "পাঠ" },
        line: { en: "The share market step by step, from zero", bn: "শূন্য থেকে ধাপে ধাপে শেয়ার বাজার শিখুন" },
        ask: { en: "Where do I start?", bn: "কোথা থেকে শুরু করবেন?" },
        icon: "blog",
        paths: ["/blog"],
      },
      {
        key: "about",
        href: "/about",
        name: { en: "How we score", bn: "আমরা কীভাবে স্কোর করি" },
        line: { en: "The checks behind the grade", bn: "গ্রেডের পেছনের মানদণ্ড" },
        ask: { en: "How do you grade a company?", bn: "কোম্পানির গ্রেড কীভাবে ঠিক হয়?" },
        icon: "about",
      },
    ],
  },
];

/** The four bottom tabs after Home: Buy List · Explore · Portfolio · Watchlist. */
export const TAB_PLACES = PLACES.filter((p) => p.tab);

/**
 * The menu's groups (2026-12-06, the menu plan): only what the tabs don't
 * hold, by page key. The tabs themselves are always on screen (bottom bar on
 * phones, navbar row on desktop), so the menu doesn't repeat them. A page may
 * sit in a group of another place (the builder belongs to Portfolio — its
 * tab lights — but the menu shows it under Tools beside Compare).
 */
export interface MenuGroup {
  key: string;
  name: Bi;
  pages: string[];
}

export const MENU_GROUPS: MenuGroup[] = [
  { key: "companies", name: { en: "Companies", bn: "কোম্পানি" }, pages: ["ranking", "companies", "sectors", "results", "foryou", "research"] },
  { key: "market", name: { en: "Market", bn: "বাজার" }, pages: ["today", "calendar"] },
  { key: "tools", name: { en: "Tools", bn: "টুলস" }, pages: ["compare", "builder"] },
  { key: "learn", name: { en: "Learn", bn: "শিখুন" }, pages: ["guides", "about"] },
];

export function placeByKey(key: PlaceKey): Place {
  return PLACES.find((p) => p.key === key)!;
}

const under = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(path + "/");

/**
 * Which place (and page) a path belongs to. The stock page and Compare belong
 * to no place: every place leads to them. Place pages themselves return
 * `page: null`.
 */
export function placeOf(pathname: string): { place: Place; page: PlacePage | null } | null {
  for (const place of PLACES) {
    if (place.href === pathname && place.key !== "learn") return { place, page: null };
    for (const page of place.pages) {
      if (page.everyPlace) continue;
      const paths = [page.href, ...(page.hrefBn ? [page.hrefBn] : []), ...(page.paths ?? [])];
      if (paths.some((p) => under(pathname, p))) return { place, page };
    }
  }
  return null;
}

/** A share's page and Compare: every place leads to them, so the back link
 *  points to the place the reader last came from. */
export function inEveryPlace(pathname: string): boolean {
  if (pathname.startsWith("/stock/")) return true;
  return PLACES.some((pl) => pl.pages.some((p) => p.everyPlace && under(pathname, p.href)));
}

/** The pages a menu, the footer or a place page lists (not the lists that open from /lists). */
export function menuPages(place: Place): PlacePage[] {
  return place.pages.filter((p) => p.menu !== false);
}

/** Every page, flat (search shortcuts, admin areas). */
export const ALL_PAGES: (PlacePage & { place: PlaceKey })[] = PLACES.flatMap((pl) =>
  pl.pages.map((p) => ({ ...p, place: pl.key })),
);

export function pageByKey(key: string): PlacePage {
  const p = ALL_PAGES.find((x) => x.key === key);
  if (!p) throw new Error(`No page ${key} in lib/places.ts`);
  return p;
}
