/**
 * THE big number (clean pass 2026-11-30, rule 4 "numbers lead"): a figure the
 * page is about — a share's price, a portfolio's value. Takes an already
 * formatted amount ("৳3,48,920", "৳209.70", "−৳962") and draws the taka sign
 * smaller and lighter than the digits, and any decimals one step smaller, so
 * the digits lead. Equal-width digits, tight spacing, Inter's display cut
 * (styles: `.money` in app/globals.css). Size it with the parent's font-size.
 * Plain text ("--", "৳ ••••••") passes through unchanged.
 */
export default function Money({ text, className = "" }: { text: string; className?: string }) {
  const m = /^([−-]?)৳\s?([\d,]+)(?:\.(\d+))?(.*)$/.exec(text);
  if (!m) return <span className={className}>{text}</span>;
  const [, sign, whole, dec, rest] = m;
  return (
    <span className={`money ${className}`.trim()} aria-label={text}>
      <span aria-hidden="true">
        {sign}
        <span className="money-tk">৳</span>
        {whole}
        {dec != null && <span className="money-dec">.{dec}</span>}
        {rest}
      </span>
    </span>
  );
}
