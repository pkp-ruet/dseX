/**
 * A share's last month as a small line (2027-01-01, the homepage mockup): it
 * stands where the initials tile was on the home's share rows. Neutral ink,
 * and only the end dot takes the day's colour, like the market line's.
 */
export default function MonthLine({ closes, change }: { closes: number[]; change: number | null }) {
  const W = 48;
  const H = 40;
  const lo = Math.min(...closes);
  const span = Math.max(...closes) - lo;
  const xy = closes.map((v, i) => [
    3 + (i / (closes.length - 1)) * (W - 8),
    span > 0 ? H - 6 - ((v - lo) / span) * (H - 12) : H / 2,
  ]);
  const [ex, ey] = xy[xy.length - 1];
  const dot = !change ? "fill-current" : change > 0 ? "fill-positive" : "fill-negative";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="hm-sh-line" aria-hidden>
      <polyline
        points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={ex} cy={ey} r="3" className={dot} />
    </svg>
  );
}
