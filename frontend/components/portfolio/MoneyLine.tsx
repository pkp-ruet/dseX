"use client";

import { useMemo, useState, type PointerEvent } from "react";
import Button from "@/components/ui/Button";
import { formatDate, takaGroup } from "@/lib/formatters";
import type { PortfolioHistory } from "@/lib/api";
import type { AnalysisLang } from "@/lib/portfolio-analysis";

type RangeKey = "1m" | "3m" | "1y";
const RANGES: { key: RangeKey; days: number; en: string; bn: string }[] = [
  { key: "1m", days: 31, en: "1 month", bn: "1 মাস" },
  { key: "3m", days: 92, en: "3 months", bn: "3 মাস" },
  { key: "1y", days: 366, en: "1 year", bn: "1 বছর" },
];

/** Below this many of their own daily snapshots, the line replays today's shares instead. */
const MIN_SNAPSHOTS = 10;
/** Records that start this many days into the range are said by their date, not the range. */
const LATE_DAYS = 7;
const DAY = 86_400_000;

const W = 320;
const H = 96;
const PAD = 6;

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${takaGroup(Math.abs(v))}`;

/**
 * The line inside the money card (2026-12-28). Two sources, each said for what
 * it is: the reader's own daily snapshots once there are ten (the line is the
 * profit, value less cost, so money added isn't read as a gain); before that,
 * the shares they hold today at past prices (a change in value, not a profit).
 * Moving a finger or the mouse over the line reads one day.
 */
export default function MoneyLine({ history, lang }: { history: PortfolioHistory | null; lang: AnalysisLang }) {
  const bn = lang === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const [range, setRange] = useState<RangeKey>("3m");
  const [at, setAt] = useState<number | null>(null);

  const own = useMemo(() => (history?.snapshots ?? []).filter((p) => p.value > 0 && p.cost != null), [history]);
  const useOwn = own.length >= MIN_SNAPSHOTS;
  const r = RANGES.find((x) => x.key === range) ?? RANGES[1];

  const { pts, late } = useMemo(() => {
    const base = useOwn
      ? own.map((p) => ({ date: p.date.slice(0, 10), v: p.value - (p.cost as number) }))
      : (history?.replay ?? []).map((p) => ({ date: p.date.slice(0, 10), v: p.value }));
    const start = Date.now() - r.days * DAY;
    const cut = new Date(start).toISOString().slice(0, 10);
    const list = base.filter((p) => p.date >= cut);
    return { pts: list, late: list.length > 0 && Date.parse(list[0].date) - start > LATE_DAYS * DAY };
  }, [useOwn, own, history, r.days]);

  const total = useOwn ? own.length : (history?.replay ?? []).length;
  if (total < 2) return null;

  const first = pts[0];
  const last = pts[pts.length - 1];
  const drawn = pts.length >= 2;
  const change = drawn ? last.v - first.v : null;
  const lo = Math.min(...pts.map((p) => p.v));
  const hi = Math.max(...pts.map((p) => p.v));
  const x = (i: number) => PAD + (i / Math.max(1, pts.length - 1)) * (W - PAD * 2);
  const y = (v: number) => (hi === lo ? H / 2 : H - PAD - ((v - lo) / (hi - lo)) * (H - PAD * 2));
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const point = at != null ? pts[at] : undefined;

  function read(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    if (!box.width || pts.length < 2) return;
    const k = (((e.clientX - box.left) / box.width) * W - PAD) / (W - PAD * 2);
    setAt(Math.max(0, Math.min(pts.length - 1, Math.round(k * (pts.length - 1)))));
  }

  const since = late && first ? L(`since ${formatDate(first.date)}`, `${formatDate(first.date)} থেকে`) : L(`in ${r.en}`, `${r.bn}ে`);
  const words = change == null ? null : useOwn
    ? { before: L("The profit on your shares changed by ", `${since} শেয়ারগুলোর লাভের পরিবর্তন `), after: L(` ${since}.`, "।") }
    : { before: L("The shares you hold today changed by ", `${since} আজকের শেয়ারগুলোর মূল্যের পরিবর্তন `), after: L(` ${since}. Past buys and sales aren't counted.`, "। আগের কেনাবেচা এতে ধরা নেই।") };

  return (
    <div className="pf-line">
      {drawn && (
        <>
          <div
            className="pf-line-box"
            onPointerDown={read}
            onPointerMove={read}
            onPointerLeave={() => setAt(null)}
            onPointerCancel={() => setAt(null)}
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={line} vectorEffect="non-scaling-stroke" />
            </svg>
            <span
              className="pf-line-dot"
              aria-hidden="true"
              style={{
                left: `${(x(at != null && point ? at : pts.length - 1) / W) * 100}%`,
                top: `${(y((point ?? last).v) / H) * 100}%`,
              }}
            />
          </div>
          <p className="pf-line-ends" aria-hidden="true">
            {point ? (
              <span>
                {formatDate(point.date)}: <span className="pv">{useOwn ? signed(point.v) : takaGroup(point.v)}</span>
              </span>
            ) : (
              <>
                <span>{formatDate(first.date)}</span>
                <span>{formatDate(last.date)}</span>
              </>
            )}
          </p>
        </>
      )}
      <div className="pf-line-per" role="group" aria-label={L("Time range", "সময়")}>
        {RANGES.map((o) => (
          <Button
            key={o.key}
            type="button"
            variant="tab"
            active={o.key === range}
            aria-pressed={o.key === range}
            onClick={() => {
              setRange(o.key);
              setAt(null);
            }}
          >
            {L(o.en, o.bn)}
          </Button>
        ))}
      </div>
      <p className="pf-line-t">
        {words && change != null ? (
          <>
            {words.before}
            <b className={`pv pf-money-a--${change > 0 ? "up" : change < 0 ? "down" : "flat"}`}>{signed(change)}</b>
            {words.after}
          </>
        ) : (
          L("There is no record for these days yet.", "এই সময়ের কোনো হিসাব এখনো নেই।")
        )}
      </p>
    </div>
  );
}
