import type { ReactNode } from "react";
import { T } from "@/components/i18n/T";

/**
 * The Numbers tab's small charts (2026-12-07): plain CSS / SVG, drawn on the
 * server, no chart library. Bars with their value on top and the year under,
 * negative bars below a zero line; grouped bars (quarters), stacked bars
 * (cash + bonus dividend), paired bars (profit vs cash), a half ring (owners)
 * and lines (owners over time). Styles `snc-*` in app/styles/stock-tabs.css.
 */

type Bi = { en: string; bn: string };

export interface BarPoint {
  x: string;
  v: number | null;
  /** The value as written on the bar. */
  label?: string;
}

const scale = (vals: number[]) => {
  const max = Math.max(0, ...vals);
  const min = Math.min(0, ...vals);
  const range = max - min || 1;
  return { zero: (-min / range) * 100, range, hasNeg: min < 0 };
};

/** One bar a point; the newest one in the strong colour. */
export function Bars({ points, aria, refLine }: { points: BarPoint[]; aria: string; refLine?: { v: number; label: Bi } | null }) {
  const vals = points.map((p) => p.v).filter((v): v is number => v != null);
  if (!vals.length) return null;
  const all = refLine ? [...vals, refLine.v] : vals;
  const { zero, range, hasNeg } = scale(all);
  const last = points.length - 1;
  return (
    <div className="snc" role="img" aria-label={aria}>
      <div className="snc-plot" data-neg={hasNeg ? "1" : undefined}>
        {hasNeg && <span className="snc-zero" style={{ bottom: `${zero}%` }} aria-hidden="true" />}
        {refLine && (
          <span className="snc-ref" style={{ bottom: `${zero + (refLine.v / range) * 100}%` }} aria-hidden="true">
            <em>
              <T en={refLine.label.en} bn={refLine.label.bn} />
            </em>
          </span>
        )}
        {points.map((p, i) => {
          if (p.v == null) return <span key={p.x} className="snc-col" />;
          const h = (Math.abs(p.v) / range) * 100;
          const neg = p.v < 0;
          return (
            <span key={p.x} className="snc-col">
              <i
                data-neg={neg ? "1" : undefined}
                data-now={i === last ? "1" : undefined}
                style={neg ? { top: `${100 - zero}%`, height: `${h}%` } : { bottom: `${zero}%`, height: `${Math.max(h, 0.8)}%` }}
              />
              <b
                className="nums"
                data-neg={neg ? "1" : undefined}
                style={neg ? { top: `calc(${100 - zero + h}% + 2px)` } : { bottom: `calc(${zero + h}% + 2px)` }}
              >
                {p.label ?? p.v.toFixed(1)}
              </b>
            </span>
          );
        })}
      </div>
      <div className="snc-x" aria-hidden="true">
        {points.map((p) => (
          <span key={p.x}>{p.x}</span>
        ))}
      </div>
    </div>
  );
}

export interface Series {
  key: string;
  name: Bi;
  color: string;
}

/** Bars side by side in each group (quarters in a year, profit vs cash). */
export function GroupBars({
  groups,
  series,
  aria,
  fmt,
}: {
  groups: { x: string; vals: (number | null)[] }[];
  series: Series[];
  aria: string;
  fmt: (v: number) => string;
}) {
  const vals = groups.flatMap((g) => g.vals).filter((v): v is number => v != null);
  if (!vals.length) return null;
  const { zero, range, hasNeg } = scale(vals);
  return (
    <div className="snc" role="img" aria-label={aria}>
      <div className="snc-plot snc-plot--grp" data-neg={hasNeg ? "1" : undefined}>
        {hasNeg && <span className="snc-zero" style={{ bottom: `${zero}%` }} aria-hidden="true" />}
        {groups.map((g) => (
          <span key={g.x} className="snc-grp">
            {series.map((s, i) => {
              const v = g.vals[i];
              if (v == null) return <span key={s.key} className="snc-col" />;
              const h = (Math.abs(v) / range) * 100;
              const neg = v < 0;
              return (
                <span key={s.key} className="snc-col" title={fmt(v)}>
                  <i
                    style={{
                      background: s.color,
                      ...(neg ? { top: `${100 - zero}%`, height: `${h}%` } : { bottom: `${zero}%`, height: `${Math.max(h, 0.8)}%` }),
                    }}
                  />
                </span>
              );
            })}
          </span>
        ))}
      </div>
      <div className="snc-x" aria-hidden="true">
        {groups.map((g) => (
          <span key={g.x}>{g.x}</span>
        ))}
      </div>
    </div>
  );
}

/** Cash and bonus dividend a year, side by side, each its own figure. They
 *  were stacked and labelled with their sum until 2026-12-09 (WALTONHIL
 *  "190%" = 180% cash + 10% bonus), but taka of cash and new shares are not
 *  one quantity. The label is the cash; a bonus adds a gold "+10%" over it. */
export function StackBars({ points, aria }: { points: { x: string; a: number; b: number }[]; aria: string }) {
  if (!points.length) return null;
  const max = Math.max(1, ...points.map((p) => Math.max(p.a, p.b)));
  return (
    <div className="snc snc-pair" role="img" aria-label={aria}>
      <div className="snc-plot">
        {points.map((p) => {
          const ha = (p.a / max) * 100;
          const hb = (p.b / max) * 100;
          const top = Math.max(ha, hb);
          return (
            <span key={p.x} className="snc-col">
              {p.a > 0 && <i data-side={p.b > 0 ? "l" : undefined} style={{ bottom: 0, height: `${ha}%` }} />}
              {p.b > 0 && <i data-alt="1" data-side={p.a > 0 ? "r" : undefined} style={{ bottom: 0, height: `${hb}%` }} />}
              <b className="nums" style={{ bottom: `calc(${top}% + 2px)` }}>
                {p.b > 0 && <small data-alt="1">+{Math.round(p.b * 10) / 10}%</small>}
                {p.a > 0 ? `${Math.round(p.a * 10) / 10}%` : p.b > 0 ? "" : "0"}
              </b>
            </span>
          );
        })}
      </div>
      <div className="snc-x" aria-hidden="true">
        {points.map((p) => (
          <span key={p.x}>{p.x}</span>
        ))}
      </div>
    </div>
  );
}

/** Who owns it now: a half ring, one arc a group. */
export function HalfRing({ parts, aria }: { parts: { key: string; pct: number; color: string }[]; aria: string }) {
  const r = 80;
  const len = Math.PI * r;
  const total = parts.reduce((a, p) => a + p.pct, 0) || 100;
  let at = 0;
  return (
    <svg viewBox="0 0 200 110" className="snc-ring" role="img" aria-label={aria}>
      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="var(--surface-2)" strokeWidth="30" />
      {parts.map((p) => {
        const seg = (p.pct / total) * len;
        const el = (
          <path
            key={p.key}
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={p.color}
            strokeWidth="30"
            strokeDasharray={`${Math.max(0, seg - 1.5)} ${len}`}
            strokeDashoffset={-at}
          />
        );
        at += seg;
        return el;
      })}
    </svg>
  );
}

/** Lines over time (owners by month). y from 0 to the highest value. */
export function Lines({
  rows,
  series,
  aria,
  first,
  last,
}: {
  rows: Record<string, number>[];
  series: Series[];
  aria: string;
  first: ReactNode;
  last: ReactNode;
}) {
  if (rows.length < 2) return null;
  const W = 300;
  const H = 120;
  const max = Math.max(1, ...rows.flatMap((r) => series.map((s) => r[s.key] ?? 0))) * 1.1;
  const x = (i: number) => (i / (rows.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  return (
    <div className="snc" role="img" aria-label={aria}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="snc-lines">
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        {series.map((s) => (
          <polyline
            key={s.key}
            fill="none"
            stroke={s.color}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            points={rows.map((r, i) => `${x(i)},${y(r[s.key] ?? 0)}`).join(" ")}
          />
        ))}
      </svg>
      <div className="snc-x snc-x--ends" aria-hidden="true">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}

/** The colour key under a chart. */
export function Legend({ items }: { items: { name: Bi; color: string; value?: string }[] }) {
  return (
    <ul className="snc-key">
      {items.map((it) => (
        <li key={it.name.en}>
          <i style={{ background: it.color }} aria-hidden="true" />
          <T en={it.name.en} bn={it.name.bn} />
          {it.value && <b className="nums">{it.value}</b>}
        </li>
      ))}
    </ul>
  );
}
