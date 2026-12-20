/**
 * THE TopStockBD mark (2026-12-21 design upgrade): a "T" whose crossbar
 * rises to the right, on a rounded blue tile. Replaces the generic
 * rising-arrow icon. The same shapes are drawn into the app icons
 * (`scripts/make-brand-icons.py`), the share images and the emails, so keep
 * them in step when the mark changes.
 *
 * `size` is the square's side in px. Colours come from tokens (`.brand-mark`
 * in app/globals.css), so dark mode follows.
 */
export const BRAND_MARK_PATHS = {
  bar: "M7.5 12.2 24.5 8v3.6L7.5 15.8z",
  stem: { x: 14.2, y: 11.4, width: 3.6, height: 14, rx: 1.2 },
} as const;

export default function BrandMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  const s = BRAND_MARK_PATHS.stem;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={`brand-mark ${className}`.trim()}
    >
      <rect width="32" height="32" rx="8" className="brand-mark-tile" />
      <path d={BRAND_MARK_PATHS.bar} className="brand-mark-glyph" />
      <rect x={s.x} y={s.y} width={s.width} height={s.height} rx={s.rx} className="brand-mark-glyph" />
    </svg>
  );
}

/** "TopStock" in ink, "BD" quieter: the wordmark beside the mark. */
export function BrandWord({ className = "" }: { className?: string }) {
  return (
    <span className={`brand-word ${className}`.trim()}>
      TopStock<span className="brand-word-bd">BD</span>
    </span>
  );
}
