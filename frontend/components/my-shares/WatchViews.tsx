"use client";

import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { useUnreadUpdates } from "@/components/notifications/NotificationBell";
import { IconBell, IconChevronRight, IconStar } from "@/components/ui/icons";
import { useLang } from "@/context/LangContext";

/**
 * The Watchlist · Updates switch (2026-12-06, user: "my shares is only
 * accessible from home page … watchlist is a very common feature in stock
 * related site", then "Watchlist as a tab"). The Watchlist tab opens /my
 * (every share you own or watch, by share); Updates (/notifications) is the
 * news by time, plus the dates ahead, the 9 AM brief, the Friday letter and
 * screen alerts. Since later the same day the watchlist is prices only and
 * every update lives on Updates. One tab, two views, this switch on top of
 * both, where the back link would be. Both keep their own address (every
 * push still lands on /notifications). Updates carries its unread count here
 * while you are on the watchlist.
 *
 * It replaced the Portfolio · My shares switch (2026-12-06, the menu plan):
 * Portfolio is its own tab again and is about your money.
 */
export default function WatchViews({ on }: { on: "watchlist" | "updates" }) {
  const unread = useUnreadUpdates();
  const { bn } = useLang();
  // Made easier to see 2026-12-06 (user: "make this tab more visible so user
  // dont miss the updates"): full width, an icon on each side, the chosen
  // side filled, the unread count as a red pill beside "Updates", a line
  // under the switch while there are new updates and you are on the list.
  return (
    <div className="wv">
      <nav className="wv-tabs" aria-label={bn ? "ওয়াচলিস্ট আর আপডেট" : "Watchlist and Updates"}>
        <Link href="/my" className="wv-tab" aria-current={on === "watchlist" ? "page" : undefined} data-card="views-watchlist">
          <IconStar size={20} />
          <T en="Watchlist" bn="ওয়াচলিস্ট" />
        </Link>
        <Link
          href="/notifications"
          className="wv-tab"
          aria-current={on === "updates" ? "page" : undefined}
          data-card="views-updates"
          aria-label={unread > 0 && on !== "updates" ? (bn ? `আপডেট, ${unread}টি নতুন` : `Updates, ${unread} new`) : undefined}
        >
          <IconBell size={20} />
          <T en="Updates" bn="আপডেট" />
          {unread > 0 && on !== "updates" && (
            <span className="wv-n" aria-hidden="true">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
      </nav>
      {unread > 0 && on === "watchlist" && (
        <Link href="/notifications" className="wv-new" data-card="views-updates-line">
          <span className="wv-new-dot" aria-hidden="true" />
          <T
            en={`${unread} new ${unread === 1 ? "update" : "updates"} on your shares`}
            bn={`আপনার শেয়ারে ${unread}টি নতুন আপডেট`}
          />
          <IconChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}
