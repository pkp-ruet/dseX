"use client";

import type { ReactNode } from "react";
import { T } from "@/components/i18n/T";
import { IconActivity, IconClipboardCheck, IconWallet } from "@/components/ui/icons";

export type PfView = "holdings" | "check" | "activity";

/** Which tab an old link's #anchor belongs to (2026-12-06, the three tabs). */
const CHECK_IDS = /^(check|ch-answer|ch-plan|pf-premium|pf-path|pf-better|pf-next|pf-next-t|pf-whatif|pf-checklist|pf-why|pf-attn|pf-each|pf-s-.+|pf-t-.+|pf-q-.+)$/;
const ACTIVITY_IDS = /^(activity|ch-money|pf-corrections|pf-news|news|pf-history|pf-updates)$/;

export function viewOfHash(hash: string): PfView {
  const id = hash.replace(/^#/, "");
  if (CHECK_IDS.test(id)) return "check";
  if (ACTIVITY_IDS.test(id)) return "activity";
  return "holdings";
}

/** A hash that only names a tab (nothing to scroll to inside it). */
export function isTabHash(hash: string): boolean {
  return /^#?(holdings|check|activity)?$/.test(hash);
}

const TABS: { key: PfView; en: string; bn: string; icon: ReactNode }[] = [
  { key: "holdings", en: "Holdings", bn: "শেয়ার", icon: <IconWallet size={20} /> },
  { key: "check", en: "Check", bn: "যাচাই", icon: <IconClipboardCheck size={20} /> },
  { key: "activity", en: "Activity", bn: "হিসাব", icon: <IconActivity size={20} /> },
];

/**
 * The portfolio page's three tabs (2026-12-06, mockup
 * https://claude.ai/artifact/WHEpvsV2E1HALHgP1eK1VX): Holdings (your money and
 * your shares) · Check (our analysis) · Activity (your records). Sticks under
 * the navbar; the Activity tab counts the bonus / dividend entries waiting.
 */
export default function PfTabs({
  view,
  onChange,
  waiting,
}: {
  view: PfView;
  onChange: (v: PfView) => void;
  /** Bonus / dividend entries waiting to be confirmed (Activity's badge). */
  waiting: number;
}) {
  return (
    <div className="pf-tabs-wrap">
      <div className="pf-tabs" role="tablist" aria-label="Portfolio">
        {TABS.map((t) => {
          const on = t.key === view;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`pf-tab-${t.key}`}
              aria-selected={on}
              aria-controls={`pf-panel-${t.key}`}
              tabIndex={on ? 0 : -1}
              className="pf-tab"
              data-on={on ? "1" : undefined}
              onClick={() => onChange(t.key)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const i = TABS.findIndex((x) => x.key === view);
                const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                onChange(next.key);
                document.getElementById(`pf-tab-${next.key}`)?.focus();
              }}
            >
              <span className="pf-tab-ic" aria-hidden="true">{t.icon}</span>
              <T en={t.en} bn={t.bn} />
              {t.key === "activity" && waiting > 0 && (
                <span className="pf-tab-badge" aria-label={`${waiting} to confirm`}>
                  {waiting}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
