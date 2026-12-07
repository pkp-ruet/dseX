"use client";

import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { RANKING_ANCHOR } from "@/components/ranking/rank-types";
import { trackEvent } from "@/lib/track";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import { RANK_GROUP_EVENT } from "./rank-types";

type Bi = { en: string; bn: string };

const ORDER: TierKey[] = ["excellent", "good", "average", "weak"];

/**
 * The top of the ranking, kept short (2026-12-07, later the same day — user:
 * "lots of things on top before starting the ranking. minimize this"): one
 * soft blue panel with the date, the title, one line, and the four groups as
 * small count pills. A pill shows that group in the list (`RANK_GROUP_EVENT`);
 * for a reader without Premium it leads to the page's Premium card. Counts
 * only, so every reader sees it. No search button (the list has its own) and
 * no Buy List line.
 */
export default function RankingHero({
  counts,
  total,
  day,
}: {
  counts: Record<TierKey, number>;
  total: number;
  day: Bi | null;
}) {
  const open = usePremiumOpen();

  const pickGroup = (t: TierKey) => {
    trackEvent("ranking_tile", { group: t, open: open ? 1 : 0 });
    const el = document.getElementById(open ? "lv-ranking" : RANKING_ANCHOR);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (open) window.dispatchEvent(new CustomEvent(RANK_GROUP_EVENT, { detail: t }));
  };

  return (
    <section className="rkh" aria-label="The company ranking at a glance">
      <PageHeader
        className="rkh-header"
        eyebrow={
          <span className="bl-eyebrow">
            <span className="blh-crown">
              <IconCrown size={16} />
              <T en="Premium" bn="প্রিমিয়াম" />
            </span>
            {day && (
              <span className="blh-live">
                <i aria-hidden="true" />
                <T en={`Ranked after the close, ${day.en}`} bn={`লেনদেন শেষে সাজানো, ${day.bn}`} />
              </span>
            )}
          </span>
        }
        title={<T en="DSE company ranking" bn="ডিএসই কোম্পানি র‍্যাঙ্কিং" />}
        lead={
          <T
            en={`All ${total} listed companies, in order of how strong the business is.`}
            bn={`তালিকাভুক্ত ${total}টি কোম্পানি, ব্যবসার শক্তি অনুযায়ী সাজানো।`}
          />
        }
      />
      <div className="rkh-pills" role="group" aria-label="The four groups">
        {ORDER.map((t) => (
          <button key={t} type="button" className={`rkh-pill rkh-pill--${t}`} onClick={() => pickGroup(t)}>
            <i aria-hidden="true" />
            <b className="nums">{counts[t] ?? 0}</b>
            <T en={TIER_LABELS[t]} bn={TIER_LABELS_BN[t]} />
          </button>
        ))}
      </div>
    </section>
  );
}
