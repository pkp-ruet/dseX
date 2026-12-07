"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import ListView from "@/components/lists/ListView";
import type { ListGroup } from "@/components/lists/ListRows";
import WatchButton from "@/components/watch-rules/WatchButton";
import { T } from "@/components/i18n/T";
import { IconClipboardCheck, IconCheck, IconClose, IconArrowRight } from "@/components/ui/icons";
import { usePremium } from "@/lib/premium";
import { useUrlParams, useUrlSync } from "@/lib/use-url-state";
import { trackEvent } from "@/lib/track";
import type { Bi, ListChip, ListRow, ListSort } from "@/lib/lists";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import { CHECKS, STRONG_GROUPS, type CheckKey } from "@/lib/rank-groups";
import CheckDots, { DotsKey } from "./CheckDots";
import { RANK_GROUP_EVENT, TOP_IN_CARDS, type RankRow } from "./rank-types";

export type { RankRow } from "./rank-types";

/** Rows per "Show more" while searching or past the strong groups' fold. */
const PAGE = 50;


const ORDER: TierKey[] = ["excellent", "good", "average", "weak"];

/** One short line under each group heading. */
const GROUP_LINES: Record<TierKey, Bi> = {
  excellent: { en: "Strong on almost everything we check.", bn: "প্রায় সব মানদণ্ডে শক্তিশালী।" },
  good: { en: "Strong on most of what we check.", bn: "বেশিরভাগ মানদণ্ডে শক্তিশালী।" },
  average: { en: "Some strengths, some weak spots.", bn: "কিছু দিকে শক্তিশালী, কিছু দিকে দুর্বল।" },
  weak: { en: "Weak on several checks. Be careful with these.", bn: "কয়েকটি মানদণ্ডে দুর্বল। এগুলোর ক্ষেত্রে সতর্ক থাকুন।" },
};

const GROUPS: Record<TierKey, ListGroup> = Object.fromEntries(
  ORDER.map((t) => [
    t,
    { id: t, title: { en: TIER_LABELS[t], bn: TIER_LABELS_BN[t] }, line: GROUP_LINES[t], anchor: `rk-g-${t}` },
  ]),
) as Record<TierKey, ListGroup>;

const CHIPS: ListChip[] = ORDER.map((t) => ({ id: t, label: { en: TIER_LABELS[t], bn: TIER_LABELS_BN[t] } }));

/** One order, strongest first (2026-12-06: no price, no weekly move). */
const SORTS: ListSort[] = [
  { id: "rank", label: { en: "Strongest first", bn: "সবচেয়ে শক্তিশালী আগে" }, dir: "asc" },
];

const MARK: Record<string, { sign: string; cls: string }> = {
  strong: { sign: "✓", cls: "is-strong" },
  fair: { sign: "–", cls: "is-fair" },
  weak: { sign: "✕", cls: "is-weak" },
  none: { sign: "?", cls: "is-none" },
};

/** A row opened: why it sits in its group, what would move it, and links. */
function RankOpen({ row, onList }: { row: RankRow; onList: boolean }) {
  const g = { en: TIER_LABELS[row.tier], bn: TIER_LABELS_BN[row.tier] };
  return (
    <div className="rko">
      <div className="rko-why">
        <p className="rko-h">
          <T en={`Why it is “${g.en}”`} bn={`কেন “${g.bn}”`} />
        </p>
        <ul className="rko-list">
          {row.why.map((w) => {
            const m = MARK[w.word ?? "none"];
            return (
              <li key={w.key}>
                <span className={`rko-mark ${m.cls}`} aria-hidden="true">{m.sign}</span>
                <span>
                  <b>
                    <T en={`${w.label.en}:`} bn={`${w.label.bn}:`} />
                  </b>{" "}
                  <T en={w.line.en} bn={w.line.bn} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {row.lift && (
        <p className="rko-next">
          <b>
            <T en={row.lift.title.en} bn={row.lift.title.bn} />
          </b>
          <T en={row.lift.line.en} bn={row.lift.line.bn} />
        </p>
      )}
      {onList && (
        <p className="rko-onlist">
          <IconClipboardCheck size={16} />
          <Link href={`/buy-list#bl-${encodeURIComponent(row.code)}`}>
            <T en="On today's Buy List" bn="আজকের কেনার তালিকায় আছে" />
          </Link>
        </p>
      )}
      <div className="rko-acts">
        <Link href={`/stock/${encodeURIComponent(row.code)}#analysis`} className="btn-primary btn-sm">
          <T en="Read our analysis" bn="আমাদের এনালাইসিস পড়ুন" />
          <IconArrowRight size={16} />
        </Link>
        <WatchButton code={row.code} name={row.name} />
      </div>
    </div>
  );
}

/**
 * The full ranking (2026-12-07, the Premium ranking page). THE list view over
 * every company: the four groups as chips (the top panel's tiles pick them
 * too, through `RANK_GROUP_EVENT`), a search, sector, and "Strong on" — tap
 * a check to keep only companies strong on it (more than one = strong on
 * all). A tap on a row opens why it sits in its group and what would move it
 * up. In its own, unfiltered view the list starts after the top 10 (drawn as
 * cards above it), the strong groups open and Mixed + Mostly weak wait
 * behind one button (every row stays in the HTML for search).
 */
export default function RankList({ rows, members = [] }: { rows: RankRow[]; members?: string[] }) {
  const { isPremium } = usePremium();
  const onList = useMemo(() => new Set(members.map((c) => c.toUpperCase())), [members]);
  const [group, setGroup] = useState("");
  const [strongOn, setStrongOn] = useState<CheckKey[]>([]);

  // The top panel's tiles pick a group here.
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<string>).detail;
      if (ORDER.includes(t as TierKey)) setGroup(t);
    };
    window.addEventListener(RANK_GROUP_EVENT, on);
    return () => window.removeEventListener(RANK_GROUP_EVENT, on);
  }, []);

  const params = useUrlParams();
  useEffect(() => {
    const s = params?.get("strong");
    if (!s) return;
    const keys = s.split(",").filter((k): k is CheckKey => CHECKS.some((c) => c.key === k));
    if (keys.length) setStrongOn(keys);
  }, [params]);
  useUrlSync({ strong: strongOn.length ? strongOn.join(",") : null }, params !== null);

  const toggleStrong = (k: CheckKey) => {
    setStrongOn((cur) => {
      const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      trackEvent("ranking_strong_on", { checks: next.join(",") || "none" });
      return next;
    });
  };

  const list = useMemo<ListRow<RankRow>[]>(
    () =>
      rows
        .filter((r) => strongOn.every((k) => r.checks[k] === "strong"))
        .map((r) => ({
          code: r.code,
          name: r.name,
          sector: r.sector,
          tier: r.tier,
          rank: r.rank,
          isNew: false,
          data: r,
        })),
    [rows, strongOn],
  );

  const strongBar = (shown: number): ReactNode => (
    <div className="rk-strong">
      <div className="rk-strong-row" role="group" aria-label="Strong on">
        <span className="rk-strong-t">
          <T en="Strong on:" bn="শক্তিশালী যেখানে:" />
        </span>
        {CHECKS.map(({ key, label }) => {
          const on = strongOn.includes(key);
          return (
            <button
              key={key}
              type="button"
              className={`rk-strong-c${on ? " is-on" : ""}`}
              aria-pressed={on}
              onClick={() => toggleStrong(key)}
            >
              {on && <IconCheck size={12} />}
              <T en={label.en} bn={label.bn} />
            </button>
          );
        })}
        {strongOn.length > 0 && (
          <button type="button" className="rk-strong-x" onClick={() => setStrongOn([])}>
            <IconClose size={12} />
            <T en="Clear" bn="মুছুন" />
          </button>
        )}
      </div>
      <div className="rk-strong-foot">
        <DotsKey />
        {strongOn.length > 0 && (
          <span className="rk-strong-n nums">
            <T en={`${shown} companies`} bn={`${shown}টি কোম্পানি`} />
          </span>
        )}
      </div>
    </div>
  );

  return (
    <ListView
      id="ranking"
      track="ranking"
      rows={list}
      sorts={SORTS}
      defaultSort="rank"
      chips={CHIPS}
      chipParam="group"
      chipValue={group}
      onChipChange={setGroup}
      chipTest={(r, c) => (r.data as RankRow | undefined)?.tier === c}
      mineChip
      search
      sync
      allInHtml
      priceFilter={false}
      showPrice={false}
      showFig={false}
      compare={false}
      pageSize={PAGE}
      hideFirst={strongOn.length ? 0 : Math.min(TOP_IN_CARDS, rows.length)}
      groupOf={(r) => GROUPS[r.data!.tier]}
      foldTo={(shown) => {
        const n = shown.filter((r) => STRONG_GROUPS.includes(r.data!.tier)).length;
        return n > 0 ? n : null;
      }}
      above={strongBar}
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
      renderOpen={(r) => <RankOpen row={r.data!} onList={isPremium && onList.has(r.code.toUpperCase())} />}
      onToggle={(code, open) => {
        if (open) trackEvent("ranking_row_open", { code });
      }}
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
          ? { en: `Show the other ${left}: mixed and mostly weak`, bn: `বাকি ${left}টি দেখুন: মিশ্র ও বেশিরভাগ দিকে দুর্বল` }
          : { en: `Show the other ${left}`, bn: `বাকি ${left}টি দেখুন` }
      }
      empty={{
        title: { en: "No company matches", bn: "কোনো কোম্পানি মেলেনি" },
        message: {
          en: "Try fewer checks under “Strong on”, another group, or another sector.",
          bn: "“শক্তিশালী যেখানে”-তে কম মানদণ্ড বাছুন, অথবা অন্য গ্রুপ বা সেক্টর দেখুন।",
        },
      }}
    />
  );
}
