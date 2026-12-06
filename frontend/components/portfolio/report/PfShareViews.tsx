"use client";

import { useState } from "react";
import { T } from "@/components/i18n/T";
import type { NotificationItem } from "@/lib/api";
import FeedRow, { itemRowProps } from "@/components/feed/FeedRow";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { IconChevronRight } from "@/components/ui/icons";

/*
 * "Each of your shares" (the share cards) left the Check tab 2026-12-06 (the
 * simpler check): a share that needs a look is a card in "Needs your
 * attention", with its sell alert inside. What is left here is the updates
 * list, now on the Activity tab.
 */

/** How many updates show before "Show all". */
const SHOWN = 8;

/**
 * "Updates on your shares" on the Activity tab (2026-12-06): the Updates feed's
 * own rows on the shares in this portfolio, newest first (a free reader's
 * counted ones never name a share, so they aren't here). Was each share's
 * sheet's "Lately on this share".
 */
export function PfShareUpdates({ items }: { items: NotificationItem[] }) {
  const [all, setAll] = useState(false);
  return (
    <section id="pf-updates" className="pft dash-section" aria-labelledby="pf-updates-t">
      <h2 id="pf-updates-t" className="pft-why-t">
        <T en="Updates on your shares" bn="আপনার শেয়ারের আপডেট" />
      </h2>
      {items.length === 0 ? (
        <p className="pft-why-sub">
          <T en="Nothing in the last 30 days." bn="গত 30 দিনে কিছু নেই।" />
        </p>
      ) : (
        <div className="soft-card pfv-upd">
          <ul className="nt-list">
            {(all ? items : items.slice(0, SHOWN)).map((i) => (
              <FeedRow key={i.id} href={i.url} {...itemRowProps(i, "day")} />
            ))}
          </ul>
          <div className="pfv-upd-foot">
            {items.length > SHOWN && (
              <Button type="button" variant="link" size="sm" onClick={() => setAll((v) => !v)}>
                {all ? <T en="Show fewer" bn="কম দেখান" /> : <T en={`Show all ${items.length}`} bn={`সব ${items.length}টি দেখুন`} />}
              </Button>
            )}
            <Link href="/notifications" className="pfs-feed-all">
              <T en="All updates" bn="সব আপডেট" />
              <IconChevronRight size={16} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
