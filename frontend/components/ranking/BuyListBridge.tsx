"use client";

import type { ReactNode } from "react";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown, IconChevron } from "@/components/ui/icons";
import { BUY_LIST_PATH } from "@/lib/buy-list";
import { trackEvent } from "@/lib/track";

/** Where on the ranking a Buy List link sits (2026-12-06): the line under
 *  the title, the card after the first group, the bottom line. */
export type BridgePlace = "top" | "card" | "foot";

/** A link to the Buy List that says where it was tapped, both in the address
 *  (`?src=ranking-top`) and as GA `ranking_buylist_tap {place}`, so two weeks
 *  on the weakest of the three can go. */
export function BuyListLink({
  place,
  className,
  children,
}: {
  place: BridgePlace;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={`${BUY_LIST_PATH}?src=ranking-${place}`}
      className={className}
      onClick={() => trackEvent("ranking_buylist_tap", { place })}
    >
      {children}
    </Link>
  );
}

/**
 * The ranking's card (2026-12-06), drawn after the 10th company in the list's
 * own order. It answers the question
 * a reader has there, "what should I buy?", by naming what the Buy List adds
 * to this first look, in counts only: never which companies passed or their
 * price label (that is the Premium list). `passed` = on today's Buy List,
 * `now` = labelled "Buy now".
 */
export default function BuyListBridge({ passed, now }: { passed: number; now: number | null }) {
  const nowEn = now != null ? ` · ${now} at a good price` : "";
  const nowBn = now != null ? ` · ${now}টি ভালো দামে` : "";
  return (
    <div className="rk-bridge">
      <div className="rk-bridge-text">
        <p className="rk-bridge-t">
          <T en="Looking for what to buy now?" bn="এখন কী কিনবেন খুঁজছেন?" />
        </p>
        <p className="rk-bridge-l">
          <T
            en="This ranking is a first look at how each business is doing. The Buy List goes further: years of steady profit and cash dividends, no serious problems, enough trading, and today's price."
            bn="এই র‍্যাঙ্কিং প্রতিটি ব্যবসার অবস্থার প্রাথমিক চিত্র। কেনার তালিকা আরও গভীরে যায়: বহু বছরের স্থিতিশীল মুনাফা ও নগদ ডিভিডেন্ড, গুরুতর সমস্যা না থাকা, পর্যাপ্ত লেনদেন, আর আজকের দাম।"
          />
        </p>
        <p className="rk-bridge-n">
          <T en={`${passed} companies pass today${nowEn}`} bn={`আজ ${passed}টি কোম্পানি উত্তীর্ণ${nowBn}`} />
        </p>
      </div>
      <BuyListLink place="card" className="rk-bridge-go">
        <IconCrown size={16} />
        <T en="Open the Buy List" bn="কেনার তালিকা খুলুন" />
        <IconChevron size={16} />
      </BuyListLink>
    </div>
  );
}
