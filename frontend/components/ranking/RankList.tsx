"use client";

import { useMemo, type ReactNode } from "react";
import ListView from "@/components/lists/ListView";
import type { ListGroup } from "@/components/lists/ListRows";
import { T } from "@/components/i18n/T";
import { IconClipboardCheck } from "@/components/ui/icons";
import { usePremium } from "@/lib/premium";
import type { Bi, ListRow, ListSort } from "@/lib/lists";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import { CHECKS, CHECK_WORD, STRONG_GROUPS, type CheckKey, type CheckWord } from "@/lib/rank-groups";

/** One place on the ranking. */
export interface RankRow {
  rank: number;
  code: string;
  name: string;
  sector: string | null;
  tier: TierKey;
  /** Each business check's word (a check with no figures is absent). */
  checks: Partial<Record<CheckKey, CheckWord>>;
  /** One plain fact about the business (strong groups only), else null. */
  fact: Bi | null;
}

/** The four checks as labelled dots: green strong, an open ring fair, red
 *  weak, a dashed ring when the check had no figures. */
function CheckDots({ checks }: { checks: RankRow["checks"] }) {
  return (
    <span className="rk-dots">
      {CHECKS.map(({ key, label }) => {
        const w = checks[key];
        const word = w ? CHECK_WORD[w] : { en: "not measured", bn: "মাপা হয়নি" };
        return (
          <span key={key} className="rk-dot" data-w={w ?? "none"}>
            <i aria-hidden="true" />
            <T en={label.en} bn={label.bn} />
            <span className="sr-only">
              <T en={`: ${word.en}`} bn={`: ${word.bn}`} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** The dots' key, once above the list. */
function DotsKey() {
  return (
    <p className="rk-key">
      <span className="rk-dot" data-w="strong"><i aria-hidden="true" /><T en="strong" bn="শক্তিশালী" /></span>
      <span className="rk-dot" data-w="fair"><i aria-hidden="true" /><T en="fair" bn="মাঝারি" /></span>
      <span className="rk-dot" data-w="weak"><i aria-hidden="true" /><T en="weak" bn="দুর্বল" /></span>
    </p>
  );
}

/** The Buy List card sits after this many companies (2026-12-06, user: "move the 2nd card after 10 shares"). */
const CARD_AFTER = 10;

/** Rows per "Show more" while searching or past the strong groups' fold. */
const PAGE = 50;


/** One short line under each group heading. */
const GROUP_LINES: Record<TierKey, Bi> = {
  excellent: { en: "Strong on almost everything we check.", bn: "আমরা যা যাচাই করি, প্রায় সবকিছুতে শক্তিশালী।" },
  good: { en: "Strong on most of what we check.", bn: "আমরা যা যাচাই করি, তার বেশিরভাগে শক্তিশালী।" },
  average: { en: "Some strengths, some weak spots.", bn: "কিছু দিকে শক্তিশালী, কিছু দিকে দুর্বল।" },
  weak: { en: "Weak on several checks. Be careful with these.", bn: "কয়েকটি যাচাইয়ে দুর্বল। এগুলোতে সাবধান থাকুন।" },
};

const GROUPS: Record<TierKey, ListGroup> = Object.fromEntries(
  (Object.keys(GROUP_LINES) as TierKey[]).map((t) => [
    t,
    { id: t, title: { en: TIER_LABELS[t], bn: TIER_LABELS_BN[t] }, line: GROUP_LINES[t], anchor: `rk-g-${t}` },
  ]),
) as Record<TierKey, ListGroup>;

/** One order, strongest first (2026-12-06: no price, no weekly move, no sort
 *  box — the list view hides Sort by with one order). The ranking says how
 *  strong a business is; whether to buy it at today's price is the Buy List's. */
const SORTS: ListSort[] = [
  { id: "rank", label: { en: "Strongest first", bn: "সবচেয়ে শক্তিশালী আগে" }, dir: "asc" },
];

/**
 * All companies, ranked by strength (2026-12-06, "the ranking says how good a
 * business is, the Buy List what to buy now"). The real rank, the company,
 * its four business checks as dots and, for a strong company, one plain fact
 * ("the list is looking very empty") — no price, no weekly move. In its own order
 * the four groups are headings (the score is held inside its group's band, so
 * they come in order); the two strong groups are open and Mixed + Mostly weak
 * wait behind one button (every row stays in the HTML for search). `card` is
 * drawn after the 10th company shown (after the last when a sector has fewer):
 * the Buy List card, one of the page's three links to it.
 * A Premium reader also sees which rows are on today's Buy List (`members`)
 * as a small gold mark beside the name; a free reader never does, not even
 * as a lock.
 */
export default function RankList({
  rows,
  members = [],
  card,
}: {
  rows: RankRow[];
  members?: string[];
  card?: ReactNode;
}) {
  const { isPremium } = usePremium();
  const onList = useMemo(() => new Set(members.map((c) => c.toUpperCase())), [members]);
  const list = useMemo<ListRow<RankRow>[]>(
    () =>
      rows.map((r) => ({
        code: r.code,
        name: r.name,
        sector: r.sector,
        tier: r.tier,
        rank: r.rank,
        isNew: false,
        data: r,
      })),
    [rows],
  );

  return (
    <ListView
      id="ranking"
      track="ranking"
      rows={list}
      sorts={SORTS}
      defaultSort="rank"
      search
      sync
      allInHtml
      priceFilter={false}
      showPrice={false}
      showFig={false}
      pageSize={PAGE}
      groupOf={(r) => GROUPS[r.data!.tier]}
      foldTo={(shown) => {
        const n = shown.filter((r) => STRONG_GROUPS.includes(r.data!.tier)).length;
        return n > 0 ? n : null;
      }}
      insertAfter={card ? { after: CARD_AFTER, node: card } : undefined}
      above={() => <DotsKey />}
      renderLines={(r) => (
        <>
          <CheckDots checks={r.data!.checks} />
          {r.data!.fact && (
            <span className="rk-fact">
              <T en={r.data!.fact.en} bn={r.data!.fact.bn} />
            </span>
          )}
        </>
      )}
      renderBadge={
        isPremium && onList.size > 0
          ? (r) =>
              onList.has(r.code.toUpperCase()) ? (
                <span className="rk-onlist" title="On today's Buy List">
                  <IconClipboardCheck size={16} />
                  <span className="sr-only">
                    <T en="On today's Buy List" bn="আজকের কেনার তালিকায় আছে" />
                  </span>
                </span>
              ) : null
          : undefined
      }
      moreLabel={(left, folded) =>
        folded
          ? { en: `Show the other ${left}: mixed and mostly weak`, bn: `বাকি ${left}টি দেখুন: মিশ্র আর বেশিরভাগ দিকে দুর্বল` }
          : { en: `Show the other ${left}`, bn: `বাকি ${left}টি দেখুন` }
      }
      empty={{
        title: { en: "No company matches", bn: "কোনো কোম্পানি মেলেনি" },
        message: { en: "Check the spelling, or try another sector.", bn: "বানান দেখুন, অথবা অন্য সেক্টর বাছুন।" },
      }}
    />
  );
}
