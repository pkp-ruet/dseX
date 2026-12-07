import type { Metadata } from "next";
import NotificationsClient from "@/components/notifications/NotificationsClient";
import Link from "@/components/ui/Link";
import { IconChevronRight, IconEye } from "@/components/ui/icons";
import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import WatchViews from "@/components/my-shares/WatchViews";
import SharesYouRead from "@/components/my-shares/SharesYouRead";

// Personal: noindex, no sitemap entry (SEO rule 3 — only indexable URLs).
export const metadata: Metadata = {
  title: "Updates",
  description: "Everything on your DSE shares in one place: the dates coming up and what we noticed in the last 30 days.",
  robots: { index: false, follow: false },
};

/**
 * Updates (2026-11-20, the app map): THE one feed of news on the reader's
 * shares. The dates coming up (from the watchlist's old "Coming up" card),
 * what we noticed in the last 30 days, then one line to the watchlist, where
 * each share's Watch sheet sets what we tell you (rules and price alerts,
 * 2026-11-25; /alerts and /watch-rules 301 there). Same URL as Notifications, so
 * every push and the navbar bell still land here.
 *
 * Since 2026-12-06 it is a view of the Watchlist tab (it was its own tab):
 * the Watchlist · Updates switch sits on top. The watchlist became a plain
 * price list the same day, so every update on the reader's shares lives
 * here, and "Shares you read" moved here too (`#read`).
 */
export default function UpdatesPage() {
  return (
    <div className="page-narrow">
      <PageHeader
        top={<WatchViews on="updates" />}
        title={<T en="Updates" bn="আপডেট" />}
        lead={
          <T
            en="The dates coming up and everything we noticed on the shares you own or follow, newest first."
            bn="আপনার কেনা ও ওয়াচলিস্টের শেয়ারের সামনের তারিখ এবং সেগুলোর সব খবর, নতুনগুলো আগে।"
          />
        }
      />
      <NotificationsClient />
      {/* Shares they keep reading (moved here from the watchlist 2026-12-06). */}
      <div className="mt-8">
        <SharesYouRead />
      </div>
      <Link href="/my" className="wrp-link">
        <span className="wrp-link-ic" aria-hidden="true">
          <IconEye size={24} />
        </span>
        <span className="wrp-link-text">
          <strong>
            <T en="Choose what we tell you" bn="কোন খবর পাবেন, বেছে নিন" />
          </strong>
          <T
            en="On any share's page, tap Watching: results, a dividend, its grade, a big fall, a price."
            bn="যেকোনো শেয়ারের পেজে ‘নজরে আছে’ বোতামে ট্যাপ করুন। জানতে পারবেন আর্থিক ফল, ডিভিডেন্ড, গ্রেড বদল, বড় দরপতন বা নির্দিষ্ট দামের খবর।"
          />
        </span>
        <IconChevronRight size={20} />
      </Link>
    </div>
  );
}
