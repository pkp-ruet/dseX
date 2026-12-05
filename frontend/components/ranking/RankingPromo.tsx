"use client";

import Link from "@/components/ui/Link";
import { IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import PremiumCard, { PremiumTicks } from "@/components/premium/PremiumCard";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";

export const RANKING_ANCHOR = "rk-premium";

const ORDER: TierKey[] = ["excellent", "good", "average", "weak"];
/** Locked rows drawn under the counts. */
const LOCKED_ROWS = 5;

const TICKS = [
  { en: "Every company in order, from the strongest business down", bn: "সবচেয়ে শক্তিশালী ব্যবসা থেকে শুরু করে ক্রম অনুযায়ী প্রতিটি কোম্পানি" },
  { en: "Its group and the four checks behind it: profit, finances, business, dividend", bn: "এর গ্রুপ আর তার পেছনের চারটি যাচাই: মুনাফা, আর্থিক অবস্থা, ব্যবসা, ডিভিডেন্ড" },
  { en: "Search and sort by sector, and which strong companies are on the Buy List", bn: "সেক্টর ধরে খোঁজা, আর কোন শক্তিশালী কোম্পানি কেনার তালিকায় আছে" },
];

/**
 * The ranking's one Premium card, for a reader without Premium (2026-12-06,
 * the Premium ranking plan: our grade across many companies is Premium). How
 * many companies sit in each group is free; which ones, and in what order, is
 * not. The first places are drawn as locked rows: the rank and a grey bar,
 * never a name, a sector or a group. The free company list is one link away.
 */
export default function RankingPromo({ counts, total }: { counts: Record<TierKey, number>; total: number }) {
  return (
    <PremiumCard
      anchor={RANKING_ANCHOR}
      area="ranking"
      lock="ranking"
      src="ranking"
      track={{ count: total, variant: "v1" }}
      className="rkp"
      tag={{ en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" }}
      title={
        <T
          en={`We ranked all ${total} DSE companies by how strong their business is`}
          bn={`ব্যবসা কতটা শক্তিশালী, সেই অনুযায়ী আমরা ডিএসইর ${total}টি কোম্পানিকে সাজিয়েছি`}
        />
      }
      lead={
        <T
          en="From four checks on each company's own accounts, after every close. Premium shows the whole order."
          bn="প্রতিটি কোম্পানির নিজের হিসাবের চারটি যাচাই থেকে, প্রতিদিন বাজার বন্ধের পর। পুরো ক্রমটি প্রিমিয়ামে দেখা যায়।"
        />
      }
      cta={{ en: "See the whole ranking", bn: "পুরো র‍্যাঙ্কিং দেখুন" }}
      context={{
        label: { en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" },
        stakes: [
          { en: `${counts.excellent} companies are strong all round`, bn: `${counts.excellent}টি কোম্পানি সব দিক থেকে শক্তিশালী` },
        ],
      }}
    >
      <ul className="rkp-groups">
        {ORDER.map((k) => (
          <li key={k} className="rkp-group" data-tier={k}>
            <span className="rkp-gname">
              <T en={TIER_LABELS[k]} bn={TIER_LABELS_BN[k]} />
            </span>
            <span className="rkp-gn nums">
              <T en={`${counts[k] ?? 0} companies`} bn={`${counts[k] ?? 0}টি কোম্পানি`} />
            </span>
          </li>
        ))}
      </ul>
      <ol className="rkp-rows">
        {Array.from({ length: Math.min(LOCKED_ROWS, total) }, (_, i) => (
          <li key={i} className="rkp-row">
            <span className="rkp-rank nums">{i + 1}</span>
            <span className="rkp-bar" style={{ width: `${45 + ((i * 17) % 40)}%` }} aria-hidden="true" />
            <span className="rkp-lock" aria-hidden="true">
              <IconLock size={16} />
            </span>
            <span className="sr-only">
              <T en="Company shown with Premium" bn="কোম্পানির নাম প্রিমিয়ামে দেখা যাবে" />
            </span>
          </li>
        ))}
      </ol>
      <PremiumTicks items={TICKS} />
      <p className="rkp-free">
        <T en="Free: every company with its price and plain facts, on " bn="বিনা খরচে: প্রতিটি কোম্পানির দাম আর মূল তথ্য, " />
        <Link href="/stocks" className="rk-link">
          <T en="All companies" bn="সব কোম্পানি" />
        </Link>
        <T en="." bn="-এ।" />
      </p>
    </PremiumCard>
  );
}
