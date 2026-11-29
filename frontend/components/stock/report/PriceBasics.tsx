import { T } from "@/components/i18n/T";

function fmt(v: number | null | undefined, digits = 1): string | null {
  return v == null || !Number.isFinite(v) || v <= 0 ? null : v.toFixed(digits);
}

/**
 * The free "Price and peers" tab (2026-11-30, "basics free, history
 * Premium"): today's price for its profit (P/E), for what it owns (P/B) and
 * the cash dividend a year (yield). Three plain figures, no history and no
 * comparison: those are Premium.
 */
export default function PriceBasics({
  pe,
  pb,
  yieldPct,
}: {
  pe: number | null;
  pb: number | null;
  yieldPct: number | null;
}) {
  const items = [
    { k: "pe", v: fmt(pe), en: "Years of profit you pay (P/E)", bn: "যত বছরের মুনাফার সমান দাম (পিই)" },
    { k: "pb", v: fmt(pb, 2), en: "Price against what it owns (P/B)", bn: "সম্পদের তুলনায় দাম (পিবি)" },
    { k: "yield", v: yieldPct != null && yieldPct > 0 ? `${yieldPct.toFixed(1)}%` : null, en: "Cash dividend a year", bn: "বছরে নগদ ডিভিডেন্ড" },
  ].filter((i) => i.v != null);
  if (!items.length) return null;
  return (
    <div className="room-basics">
      {items.map((i) => (
        <div key={i.k} className="room-basic">
          <b className="nums">{i.v}</b>
          <span>
            <T en={i.en} bn={i.bn} />
          </span>
        </div>
      ))}
    </div>
  );
}
