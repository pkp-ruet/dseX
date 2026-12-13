"use client";
import ScoreBadge from "@/components/ui/ScoreBadge";
import { IconChevronRight, IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { OpenScope, useLockScope } from "@/components/premium/LockScope";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { tx } from "@/components/stock/report/fmt";
import { getTier, TIER_LABELS, TIER_LABELS_BN } from "@/lib/constants";
import { ANALYSIS_ID, type VerdictRow } from "@/lib/stock-report";

/** The question in the Analysis tab each open row answers (2026-12-14: a
 *  tap on a row opens the tab there; `StockTabs` catches the link). */
const QUESTION_OF: Record<string, string> = { dividend: "pq-dividend", price: "pq-price", problems: "pq-danger" };

function Row({ row, score, linked = false }: { row: VerdictRow; score?: number | null; linked?: boolean }) {
  const target = linked ? QUESTION_OF[row.key] : undefined;
  const body = (
    <>
      <span className="cv-v-label">{tx(row.label)}</span>
      <span className="cv-v-val">
        <span className="cv-v-word" data-tone={row.tone}>{tx(row.word)}</span>
        {row.line && <span className="cv-v-line">{tx(row.line)}</span>}
      </span>
      {score != null && <ScoreBadge score={score} size="sm" />}
      {target && (
        <span className="cv-v-go" aria-hidden="true">
          <IconChevronRight size={16} />
        </span>
      )}
    </>
  );
  if (target) {
    return (
      <li>
        <a href={`#${target}`} data-from="cover-row" className="cv-vrow cv-vrow-a">
          {body}
        </a>
      </li>
    );
  }
  return <li className="cv-vrow">{body}</li>;
}

/** A row a reader without the analysis sees (2026-11-30): what we found on
 *  this share, counted or as a public fact, and the question the lock answers
 *  ("1 serious · 2 small · Which?"). Never the word. */
function LockedRow({ row }: { row: VerdictRow }) {
  const ask = row.ask ?? { en: "Premium", bn: "প্রিমিয়াম" };
  return (
    <li className="cv-vrow">
      <span className="cv-v-label">{tx(row.label)}</span>
      <span className="cv-v-hint">
        {row.hint && <span className="cv-v-hinttext">{tx(row.hint)}</span>}
        <a href="#ch-premium" className="cv-v-lock">
          <IconLock size={12} />
          {tx(ask)}
        </a>
      </span>
    </li>
  );
}

/**
 * Our verdict on the cover (2026-11-24, user: "the philosophy of a stock page
 * should be only analysis … what's good or bad we think about the company,
 * what we think about current price"; mockup
 * https://claude.ai/artifact/2shfh7wSivDZXcExSTabQB). Four rows: the company
 * (our grade, free — it always was), its dividend, today's price and problems
 * (open to whoever can see our analysis, else a gold lock each). Replaced the
 * grade medal, the Buy / Sell split and the six part words. The open rows are
 * always in the HTML under `Locked`, so a Premium reader sees them from the
 * first paint.
 */
export default function CoverVerdict({
  rows,
  score,
  linked = false,
}: {
  rows: VerdictRow[] | null;
  score: number | null;
  /** The rows open their question in the Analysis tab (plain view only). */
  linked?: boolean;
}) {
  const open = usePremiumOpen();
  const opening = !!useLockScope()?.opening;
  const tier = getTier(score);
  const company: VerdictRow =
    rows?.find((r) => r.key === "company") ??
    (score == null
      ? {
          key: "company",
          label: { en: "The company", bn: "কোম্পানি" },
          word: { en: "Not graded yet", bn: "এখনো গ্রেড দেওয়া হয়নি" },
          tone: "neutral",
          line: { en: "We grade a company once it has enough audited accounts", bn: "যথেষ্ট নিরীক্ষিত হিসাব পাওয়া গেলেই গ্রেড দেওয়া হয়" },
        }
      : { key: "company", label: { en: "The company", bn: "কোম্পানি" }, word: { en: TIER_LABELS[tier], bn: TIER_LABELS_BN[tier] }, tone: "neutral", line: null });
  const rest = (rows ?? []).filter((r) => r.key !== "company");
  return (
    <div className="cv-verdict">
      <p className="cv-v-k">
        <a href={`#${ANALYSIS_ID}`}>
          <T en="Our verdict" bn="আমাদের মূল্যায়ন" />
        </a>
      </p>
      {/* The group word is free, one share at a time; the score ring and the
          standing line ("No. 4 of 353") are Premium since 2026-12-06, so the
          order can't be rebuilt by opening pages one by one. */}
      <ul className="cv-vrows">
        <Row row={open ? company : { ...company, line: null }} score={open ? score : null} />
      </ul>
      {rest.length > 0 && !open && !opening && (
        <ul className="cv-vrows pl-free">
          {rest.map((r) => (
            <LockedRow key={r.key} row={r} />
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <Locked>
          <OpenScope>
            <ul className="cv-vrows">
              {rest.map((r) => (
                <Row key={r.key} row={r} linked={linked} />
              ))}
            </ul>
          </OpenScope>
        </Locked>
      )}
    </div>
  );
}
