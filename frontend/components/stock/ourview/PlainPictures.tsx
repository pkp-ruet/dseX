import { T } from "@/components/i18n/T";
import { tx } from "@/components/stock/report/fmt";
import { money } from "@/lib/formatters";
import type { PlainPicture, PlainTone } from "@/lib/stock-report";

const MARK: Record<PlainTone, string> = { good: "✓", okay: "!", bad: "✕", none: "–" };

/** The big answer: a coloured circle with ✓ / ! / ✕ and the word. */
export function PlainBadge({ tone, children, big = false }: { tone: PlainTone; children: React.ReactNode; big?: boolean }) {
  return (
    <span className="pv-badge" data-tone={tone} data-big={big ? "1" : undefined}>
      <i aria-hidden="true">{MARK[tone]}</i>
      <span>{children}</span>
    </span>
  );
}

function Place({ p }: { p: Extract<PlainPicture, { kind: "place" }> }) {
  const at = p.of > 1 ? ((p.rank - 1) / (p.of - 1)) * 100 : 0;
  return (
    <div className="pv-place">
      <p className="pv-place-t">{tx(p.label)}</p>
      <div className="pv-place-track" aria-hidden="true">
        <i style={{ left: `${at}%` }} />
      </div>
      <div className="pv-place-ends">
        <span>
          <T en="Most profit" bn="সবচেয়ে বেশি মুনাফা" />
        </span>
        <span>
          <T en="Least" bn="সবচেয়ে কম" />
        </span>
      </div>
    </div>
  );
}

/** An estimate as the backend says it (`stock_report._tk_est`): whole taka
 *  from ৳10, else two decimals. */
const est = (v: number) => (v >= 10 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2));

function Years({ p }: { p: Extract<PlainPicture, { kind: "years" }> }) {
  const max = Math.max(...p.bars.map((b) => Math.abs(b.value)), p.next?.high ?? 0, 0.0001);
  const nx = p.next;
  return (
    <div className="pv-years" role="img" aria-label={p.bars.map((b) => `${b.year}`).join(", ")}>
      {p.bars.map((b, i) => (
        <div key={b.year} data-last={i === p.bars.length - 1 ? "1" : undefined} data-bad={b.bad ? "1" : undefined}>
          {p.unit === "tk" && <b className="nums">{b.value > 0 ? money(b.value) : "–"}</b>}
          <i style={{ height: `${Math.max(4, (Math.abs(b.value) / max) * 72)}%` }} />
          <span>{b.year}</span>
        </div>
      ))}
      {/* Next year's dividend, roughly (2026-12-14): a dashed bar to the
          range's top, so it never reads as a dividend paid. */}
      {nx && (
        <div data-next="1">
          <b className="nums">{est(nx.low) === est(nx.high) ? `৳${est(nx.low)}` : `৳${est(nx.low)}–${est(nx.high)}`}</b>
          <i style={{ height: `${Math.max(4, (nx.high / max) * 72)}%` }} />
          <span>
            <T en="Next" bn="আগামী" />
          </span>
        </div>
      )}
    </div>
  );
}

function Bars({ p }: { p: Extract<PlainPicture, { kind: "bars" }> }) {
  return (
    <div className="pv-bars">
      {p.rows.map((r, i) => (
        <div key={i} className="pv-bar">
          <span className="pv-bar-l">{tx(r.label)}</span>
          <span className="pv-bar-t" aria-hidden="true">
            <i style={{ width: `${Math.max(1.5, r.share * 100)}%` }} data-tone={r.tone} />
          </span>
          <b className="pv-bar-v nums">{tx(r.text)}</b>
        </div>
      ))}
      {p.year && (
        <p className="pv-note">
          <T en={`In ${p.year}`} bn={`${p.year} সালে`} />
        </p>
      )}
    </div>
  );
}

function Ranks({ p }: { p: Extract<PlainPicture, { kind: "ranks" }> }) {
  return (
    <div className="pv-ranks">
      {p.rows.map((r, i) => (
        <div key={i}>
          <span>{tx(r.label)}</span>
          <b data-tone={r.tone}>
            {/* The number once, outside the language pair: both halves sit in
                the HTML, and "No. 5" + "5 নম্বর" read as "No. 55" to anything
                that reads the page's text (2026-12-09). */}
            <T en="No. " bn="" />
            {r.rank}
            <T en="" bn=" নম্বর" />
          </b>
          <small>
            <T en={`of ${r.of}`} bn={`${r.of}টির মধ্যে`} />
          </small>
        </div>
      ))}
    </div>
  );
}

function Scale({ p }: { p: Extract<PlainPicture, { kind: "scale" }> }) {
  // Three equal zones: under low · low to high · over high.
  let at: number | null = null;
  if (p.today != null) {
    const t = p.today;
    if (t < p.low) at = Math.max(2, (1 - (p.low - t) / (p.low * 0.25)) * 33.3);
    else if (t <= p.high) at = 33.3 + ((t - p.low) / (p.high - p.low || 1)) * 33.3;
    else at = Math.min(98, 66.6 + ((t - p.high) / (p.high * 0.25)) * 33.3);
  }
  return (
    <div className="pv-scale">
      <div className="pv-scale-bar">
        <span data-z="cheap" />
        <span data-z="okay" />
        <span data-z="costly" />
        {at != null && (
          <em style={{ left: `${at}%` }}>
            <T en={`Today ${money(p.today!)}`} bn={`আজ ${money(p.today!)}`} />
          </em>
        )}
      </div>
      <div className="pv-scale-l">
        <span>
          <b className="pv-t-good">
            <T en="Cheap" bn="সস্তা" />
          </b>
          <T en={`under ${money(p.low)}`} bn={`${money(p.low)}-এর নিচে`} />
        </span>
        <span>
          <b className="pv-t-okay">
            <T en="Okay" bn="ন্যায্য" />
          </b>
        </span>
        <span>
          <b className="pv-t-bad">
            <T en="Costly" bn="দামি" />
          </b>
          <T en={`over ${money(p.high)}`} bn={`${money(p.high)}-এর বেশি`} />
        </span>
      </div>
    </div>
  );
}

function List({ p }: { p: Extract<PlainPicture, { kind: "list" }> }) {
  return (
    <div className="pv-list">
      <ul>
        {p.items.map((it, i) => (
          <li key={i} data-tone={it.tone}>
            <i aria-hidden="true">{MARK[it.tone]}</i>
            <span>{tx(it.text)}</span>
          </li>
        ))}
      </ul>
      {p.fine && <p className="pv-fine">{tx(p.fine)}</p>}
    </div>
  );
}

/** Hard · Slowly · Yes · Easily, the answer's step coloured (2026-12-14). */
function Steps({ p, tone }: { p: Extract<PlainPicture, { kind: "steps" }>; tone: PlainTone }) {
  return (
    <div className="pv-steps" data-tone={tone}>
      <div className="pv-steps-bar" aria-hidden="true">
        {p.steps.map((_, i) => (
          <span key={i} data-on={i === p.at ? "1" : undefined} />
        ))}
      </div>
      <div className="pv-steps-l">
        {p.steps.map((st, i) => (
          <span key={i} data-on={i === p.at ? "1" : undefined}>
            {tx(st)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One question's picture, in the shape its data calls for. */
export default function PlainPictureView({ p, tone = "none" }: { p: PlainPicture | null; tone?: PlainTone }) {
  if (!p) return null;
  switch (p.kind) {
    case "place":
      return <Place p={p} />;
    case "years":
      return p.bars.length >= 2 ? <Years p={p} /> : null;
    case "bars":
      return <Bars p={p} />;
    case "ranks":
      return <Ranks p={p} />;
    case "scale":
      return <Scale p={p} />;
    case "list":
      return <List p={p} />;
    case "steps":
      return <Steps p={p} tone={tone} />;
    default:
      return null;
  }
}
