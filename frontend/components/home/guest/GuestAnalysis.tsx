"use client";

import { useState } from "react";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import Chip from "@/components/ui/Chip";
import Money from "@/components/ui/Money";
import { money } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import { IconAlert, IconCheck, IconChevronRight } from "@/components/ui/icons";
import type { GuestAnalysisRow } from "@/lib/guest-home";

/**
 * A real analysis on the guest home (2027-01-01, the homepage mockup): the
 * five showcase shares, whose full analysis is free, in the stock page's own
 * words. A chip changes the card in place. All five are in the HTML for
 * search; the ones not picked are `hidden`.
 */
export default function GuestAnalysis({ rows }: { rows: GuestAnalysisRow[] }) {
  const [on, setOn] = useState(rows[0]?.code);
  return (
    <div data-card="guest-analysis">
      <ul className="hm-g-chips">
        {rows.map((r) => (
          <li key={r.code}>
            <Chip
              active={r.code === on}
              onClick={() => {
                setOn(r.code);
                trackEvent("guest_analysis_pick", { code: r.code });
              }}
            >
              {r.code}
            </Chip>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {rows.map((r) => (
          <article key={r.code} className="hm-tcard hm-g-an" hidden={r.code !== on}>
            <div className="hm-g-an-body">
              <p className="hm-g-an-top">
                <span className="hm-g-an-name">{r.name}</span>
                {r.price != null && <Money text={money(r.price)} />}
              </p>
              <h2 className="hm-g-an-line">
                <T en={r.line.en} bn={r.line.bn} />
              </h2>
              <ul className="hm-g-an-list">
                {r.good.map((g) => (
                  <li key={g.en} className="hm-g-an-good">
                    <IconCheck size={16} />
                    <T en={g.en} bn={g.bn} />
                  </li>
                ))}
                {r.worry && (
                  <li className="hm-g-an-worry">
                    <IconAlert size={16} />
                    <T en={r.worry.en} bn={r.worry.bn} />
                  </li>
                )}
              </ul>
            </div>
            <Link href={`/stock/${r.code}#analysis`} className="hm-dmore hm-ours-all">
              <T en="Read the full analysis, free" bn="পুরো বিশ্লেষণ পড়ুন, বিনা খরচে" />
              <IconChevronRight size={16} />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
