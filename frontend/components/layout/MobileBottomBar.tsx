"use client";
import Link from "@/components/ui/Link";
import { usePathname } from "next/navigation";
import WatchlistDot from "@/components/watchlist/WatchlistDot";
import { UpdatesBadge, useUnreadUpdates } from "@/components/notifications/NotificationBell";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import { TAB_PLACES, placeOf, type PlaceKey } from "@/lib/places";

/**
 * FIVE tabs = menu A, the four jobs (2026-12-05, the four-jobs plan
 * https://claude.ai/artifact/UCs1a7pRcjRddjgh4Wy5jz): Home · Signals ·
 * Companies · Portfolio · Updates. Each job tab opens its page (the Buy List,
 * the ranking, the portfolio, Updates) and stays lit on every page inside it
 * (`lib/places.ts`). Home stays lit on the market pages (Market today, the
 * calendar), which open from it. Search moved to the navbar; Learn, Premium
 * and the account live in the menu. The Updates tab carries the unread count
 * (it replaced the phone's bell). Never add a sixth tab.
 */

const S = { width: 21, height: 21, viewBox: "0 0 24 24", "aria-hidden": true } as const;
const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const HomeIcon = (
  <svg {...S} fill="currentColor">
    <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
  </svg>
);

const ICONS: Partial<Record<PlaceKey, React.ReactNode>> = {
  // A target: what to buy, what to sell.
  signals: (
    <svg {...S} {...LINE}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  ),
  // A building: the companies.
  companies: (
    <svg {...S} {...LINE}>
      <path d="M4 21V8l8-5 8 5v13" />
      <path d="M9 21v-6h6v6M3 21h18" />
    </svg>
  ),
  portfolio: (
    <svg {...S} fill="currentColor">
      <path d="M9 4a2 2 0 0 0-2 2v1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-3V6a2 2 0 0 0-2-2H9zm0 2h6v1H9V6z" />
    </svg>
  ),
  updates: (
    <svg {...S} {...LINE}>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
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
            className={`mobile-bottom-bar-item${on ? " active" : ""}`}
            aria-current={on ? "page" : undefined}
            aria-label={
              place.key === "updates" && unread > 0
                ? bn
                  ? `আপডেট, ${unread}টি নতুন`
                  : `Updates, ${unread} new`
                : undefined
            }
          >
            <span className="mobile-bottom-bar-icon">
              <span className="mobile-bottom-bar-glyph">
                {ICONS[place.key]}
                {place.key === "portfolio" && <WatchlistDot />}
                {place.key === "updates" && <UpdatesBadge n={unread} />}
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
