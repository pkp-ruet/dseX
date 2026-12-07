"use client";

import Link from "@/components/ui/Link";
import { IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import PremiumCard, { PremiumTicks } from "@/components/premium/PremiumCard";

import { RANKING_ANCHOR } from "./rank-types";

/** Locked rows drawn in the card. */
const LOCKED_ROWS = 5;

const TICKS = [
  { en: "Every company in order, with its four checks: profit, finances, business, dividend", bn: "ক্রম অনুযায়ী প্রতিটি কোম্পানি, চারটি মানদণ্ডসহ: মুনাফা, আর্থিক অবস্থা, ব্যবসা, ডিভিডেন্ড" },
  { en: "Why each ranks where it does, and what would move it up", bn: "প্রতিটি কেন সেই অবস্থানে, আর কী হলে উপরে উঠবে" },
  { en: "Where your own shares rank, and the No. 1 in each business", bn: "আপনার শেয়ার কোথায় আছে, আর প্রতিটি ব্যবসার সেরা কোম্পানি" },
];

/**
 * The ranking's one Premium card, for a reader without Premium (2026-12-06,
 * the Premium ranking plan: our grade across many companies is Premium).
 * Since 2026-12-08 the ranking shows no groups, so neither does this card:
 * the first places are drawn as locked rows (the rank and a grey bar, never
 * a name or a sector). The free company list is one link away.
 */
export default function RankingPromo({ total }: { total: number }) {
  return (
    <PremiumCard
      anchor={RANKING_ANCHOR}
      area="ranking"
      lock="ranking"
      src="ranking"
      track={{ count: total, variant: "v3" }}
      className="rkp"
      tag={{ en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" }}
      title={
        <T
          en={`We ranked all ${total} DSE companies by how strong their business is`}
          bn={`ব্যবসার শক্তি অনুযায়ী ডিএসইর ${total}টি কোম্পানির ক্রম`}
        />
      }
      lead={
        <T
          en="From four checks on each company's own accounts, after every close. Premium shows the whole order."
          bn="প্রতিটি কোম্পানির নিজস্ব হিসাবের চারটি মানদণ্ডে, প্রতিদিন লেনদেন শেষে হালনাগাদ। পুরো ক্রম দেখা যায় প্রিমিয়ামে।"
        />
      }
      cta={{ en: "See the whole ranking", bn: "পুরো র‍্যাঙ্কিং দেখুন" }}
      context={{
        label: { en: "Company ranking", bn: "কোম্পানির র‍্যাঙ্কিং" },
        stakes: [{ en: `All ${total} DSE companies, in order`, bn: `ডিএসইর ${total}টি কোম্পানি, ক্রম অনুযায়ী` }],
      }}
    >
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
