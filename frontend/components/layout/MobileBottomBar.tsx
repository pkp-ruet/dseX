"use client";
import Link from "@/components/ui/Link";
import { usePathname } from "next/navigation";
import { UpdatesBadge, useUnreadUpdates } from "@/components/notifications/NotificationBell";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import { TAB_PLACES, placeOf, type PlaceKey } from "@/lib/places";

/**
 * FIVE tabs (the menu plan, 2026-12-06, https://claude.ai/artifact/2j1gCBwsqsSC6qu8vTMZ3u):
 * Home · Buy List · Explore · Portfolio · Watchlist. Each tab is named for the
 * page it opens and stays lit on every page inside it (`lib/places.ts`):
 * Explore on the ranking, all companies, sectors, results, For you and research;
 * Portfolio on the builder; Watchlist on Updates (it was the Updates tab
 * until later on 2026-12-06). Home stays lit on the market pages
 * (Market today, the calendar), which open from its shortcuts. Explore opens
 * with a search field on top, so search is a thumb's reach away again
 * (menu A, 12-05, had moved it to a top-right icon). The Watchlist tab
 * carries Updates' unread count. Never add a sixth tab.
 *
 * The Bengali Buy List label ("কেনার তালিকা") is wider than a 72px tab, so
 * it wraps to two lines (`--two`) instead of taking a shorter name.
 */

// One icon language (2026-12-06, the bars' premium pass): every tab is a 2px
// line icon in its own colour (`data-tab`, globals.css): Home blue, Buy List
// green, Explore teal, Portfolio bronze, Watchlist amber. The lit tab is a
// filled pill in that colour with a white icon.
const S = { width: 22, height: 22, viewBox: "0 0 24 24", "aria-hidden": true } as const;
const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const HomeIcon = (
  <svg {...S} {...LINE}>
    <path d="M3.5 10.5 12 3.5l8.5 7" />
    <path d="M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9" />
  </svg>
);

const ICONS: Partial<Record<PlaceKey, React.ReactNode>> = {
  // A checklist: the Buy List.
  buylist: (
    <svg {...S} {...LINE}>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="m3.5 6 1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5" />
    </svg>
  ),
  // A compass: Explore (a magnifier read as search, 2026-12-06).
  find: (
    <svg {...S} {...LINE}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.8 8.2-2 5.6-5.6 2 2-5.6z" />
    </svg>
  ),
  // A briefcase: Portfolio.
  portfolio: (
    <svg {...S} {...LINE}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3 13h18" />
    </svg>
  ),
  // A star, like the follow button on every share.
  watchlist: (
    <svg {...S} {...LINE}>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
    </svg>
  ),
};

export default function MobileBottomBar() {
  const pathname = usePathname();
  const { bn } = useLang();
  const here = placeOf(pathname)?.place.key;
  const unread = useUnreadUpdates();
  const homeLit = pathname === "/" || here === "market";

  return (
    <nav className="mobile-bottom-bar" aria-label={bn ? "নিচের মেনু" : "Mobile navigation"}>
      <Link
        href="/"
        className={`mobile-bottom-bar-item${homeLit ? " active" : ""}`}
        data-tab="home"
        aria-current={pathname === "/" ? "page" : undefined}
      >
        <span className="mobile-bottom-bar-icon">
          <span className="mobile-bottom-bar-glyph">{HomeIcon}</span>
        </span>
        <span className="mobile-bottom-bar-label">
          <T en="Home" bn="হোম" />
        </span>
      </Link>

      {TAB_PLACES.map((place) => {
        const on = here === place.key;
        return (
          <Link
            key={place.key}
            href={place.href}
            className={`mobile-bottom-bar-item${on ? " active" : ""}${place.key === "buylist" ? " mobile-bottom-bar-item--two" : ""}`}
            data-tab={place.key}
            aria-current={on ? "page" : undefined}
            aria-label={
              place.key === "watchlist" && unread > 0
                ? bn
                  ? `ওয়াচলিস্ট, ${unread}টি নতুন আপডেট`
                  : `Watchlist, ${unread} new updates`
                : undefined
            }
          >
            <span className="mobile-bottom-bar-icon">
              <span className="mobile-bottom-bar-glyph">
                {ICONS[place.key]}
                {place.key === "watchlist" && <UpdatesBadge n={unread} />}
              </span>
            </span>
            <span className="mobile-bottom-bar-label">
              <T en={place.name.en} bn={place.name.bn} />
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
