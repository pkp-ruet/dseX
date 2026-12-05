import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import WatchlistDot from "@/components/watchlist/WatchlistDot";

/**
 * The Portfolio · My shares switch (2026-12-06, the menu plan
 * https://claude.ai/artifact/2j1gCBwsqsSC6qu8vTMZ3u): one tab, two views.
 * Page views 6 Nov – 6 Dec: 1,135 trips went from My shares straight to
 * Portfolio and 706 the other way, so the two sit side by side on top of
 * both pages, where the back link would be. Both keep their own address.
 * The watchlist's news dot rides on My shares.
 */
export default function ShareViews({ on }: { on: "portfolio" | "shares" }) {
  return (
    <nav className="pf-views" aria-label="Portfolio and My shares">
      <Link
        href="/portfolio"
        className="pf-view"
        aria-current={on === "portfolio" ? "page" : undefined}
        data-card="views-portfolio"
      >
        <T en="Portfolio" bn="পোর্টফোলিও" />
      </Link>
      <Link href="/my" className="pf-view" aria-current={on === "shares" ? "page" : undefined} data-card="views-shares">
        <span className="pf-view-in">
          <T en="My shares" bn="আমার শেয়ার" />
          {on !== "shares" && <WatchlistDot />}
        </span>
      </Link>
    </nav>
  );
}
