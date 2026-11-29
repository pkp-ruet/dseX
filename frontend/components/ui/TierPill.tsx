import { getTier, TIER_LABELS, TIER_PILL_BN, TIER_VAR, type TierKey } from "@/lib/constants";
import { T } from "@/components/i18n/T";

interface Props {
  /** Pass tier directly, or a score to derive it. */
  tier?: TierKey;
  score?: number | null;
  /** sm = 12px (table rows, list chips) · md = 13px (card heads, the verdict). */
  size?: "sm" | "md";
  variant?: "soft" | "solid";
  /** Ignored — the label follows the page language (`<T>`). Kept so old callers compile. */
  lang?: "en" | "bn";
  className?: string;
}

/**
 * THE tier rendering — the grade's name (Strong all round / Mostly strong /
 * Mixed / Mostly weak, since 2026-10-31) as a tier-coloured pill; Bengali uses
 * the short pill forms. Since the clean pass (2026-11-30) the default is the
 * group name as coloured text with a small dot (`.word`), not a filled pill —
 * a row reads its answer as a word. `solid` (a filled pill) stays for the few
 * places that want a badge. No other component hand-rolls a tier pill; pair it with
 * `ScoreBadge` for the number and `SignalChip` for the action.
 */
export default function TierPill({
  tier,
  score,
  size = "sm",
  variant = "soft",
  className = "",
}: Props) {
  const t = tier ?? getTier(score ?? null);
  const color = TIER_VAR[t];
  if (variant === "soft") {
    return (
      <span
        className={`word ${className}`.trim()}
        data-dot="true"
        style={{ ["--w" as string]: color, fontSize: size === "md" ? "var(--fs-sm)" : "var(--fs-xs)" }}
      >
        <T en={TIER_LABELS[t]} bn={TIER_PILL_BN[t]} />
      </span>
    );
  }
  const padding = size === "md" ? "4px 12px" : "3px 9px";
  const fontSize = size === "md" ? "var(--fs-xs)" : "var(--fs-2xs)";

  const style =
    variant === "solid"
      ? { background: color, color: "var(--surface)", padding, fontSize, border: `1px solid ${color}` }
      : {
          background: `color-mix(in srgb, ${color} 12%, transparent)`,
          color,
          padding,
          fontSize,
          border: `1px solid color-mix(in srgb, ${color} 24%, transparent)`,
        };

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold whitespace-nowrap leading-tight ${className}`}
      style={style}
    >
      <T en={TIER_LABELS[t]} bn={TIER_PILL_BN[t]} />
    </span>
  );
}
