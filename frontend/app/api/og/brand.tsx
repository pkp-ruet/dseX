/**
 * The brand for share images (next/og): the rising-T mark and the wordmark,
 * the same shapes as components/ui/BrandMark.tsx (2026-12-21 design upgrade).
 * Fixed colours, since share images have no CSS variables. `size` is the
 * wordmark's font size; the mark is drawn a little taller.
 */
export function OgBrand({
  size,
  ink = "#16202D",
  muted = "#435064",
  tile = "#1E5BB0",
}: {
  size: number;
  ink?: string;
  muted?: string;
  tile?: string;
}) {
  const mark = Math.round(size * 1.35);
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <svg width={mark} height={mark} viewBox="0 0 32 32">
        <rect width="32" height="32" rx="8" fill={tile} />
        <path d="M7.5 12.2 24.5 8v3.6L7.5 15.8z" fill="#FFFFFF" />
        <rect x="14.2" y="11.4" width="3.6" height="14" rx="1.2" fill="#FFFFFF" />
      </svg>
      <div
        style={{
          display: "flex",
          marginLeft: Math.round(size * 0.4),
          fontSize: size,
          fontWeight: 700,
          letterSpacing: -0.5,
          color: ink,
        }}
      >
        TopStock
        <span style={{ color: muted, fontWeight: 400, marginLeft: Math.round(size * 0.12) }}>BD</span>
      </div>
    </div>
  );
}
