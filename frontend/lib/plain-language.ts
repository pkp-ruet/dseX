

/**
 * The stock page's plain-language captions. Every caption is a pair — render it
 * with `<T {...pair} />` so the page reads in one language. Voice and words:
 * docs/voice.md (calm advisor; Bengali uses the words investors say; Western
 * digits).
 */
export type Bi = { en: string; bn: string };

// ---------------------------------------------------------------------------
// Hero — this year's range
// ---------------------------------------------------------------------------

export interface Range52w {
  caption: Bi;
  position: number; // 0..1, where current sits between low and high
  tone: "high" | "mid" | "low";
}

export function range52wInfo(
  ltp: number | null,
  w52high: number | null,
  w52low: number | null,
): Range52w | null {
  if (ltp == null || w52high == null || w52low == null || w52high <= w52low) return null;
  const raw = (ltp - w52low) / (w52high - w52low);
  const position = Math.max(0, Math.min(1, raw));
  if (position > 0.85) {
    return { caption: { en: "Close to its highest price this year", bn: "এ বছরের সর্বোচ্চ দামের কাছাকাছি" }, position, tone: "high" };
  }
  if (position < 0.15) {
    return { caption: { en: "Close to its lowest price this year", bn: "এ বছরের সর্বনিম্ন দামের কাছাকাছি" }, position, tone: "low" };
  }
  return { caption: { en: "Within its usual range this year", bn: "এ বছরের স্বাভাবিক দামের সীমায়" }, position, tone: "mid" };
}

// ---------------------------------------------------------------------------
// Price chart — caption based on first/last/peak in selected range
// ---------------------------------------------------------------------------

const RANGE_WORDS: Record<string, Bi> = {
  "1M": { en: "over the past month", bn: "গত এক মাসে" },
  "6M": { en: "over the past 6 months", bn: "গত 6 মাসে" },
  "1Y": { en: "over the past year", bn: "গত এক বছরে" },
  "2Y": { en: "over the past 2 years", bn: "গত 2 বছরে" },
  "5Y": { en: "over the past 5 years", bn: "গত 5 বছরে" },
  All: { en: "across all the history we have", bn: "সংরক্ষিত পুরো সময়ে" },
};

export function priceTrendCaption(data: { ltp: number }[], rangeLabel: string): Bi | null {
  if (data.length < 2) return null;
  const first = data[0].ltp;
  const last = data[data.length - 1].ltp;
  if (first <= 0) return null;

  const peak = data.reduce((m, d) => Math.max(m, d.ltp), -Infinity);
  const pct = ((last - first) / first) * 100;
  const fromPeak = peak > 0 ? ((last - peak) / peak) * 100 : 0;
  const w = RANGE_WORDS[rangeLabel] ?? { en: `over the past ${rangeLabel.toLowerCase()}`, bn: `গত ${rangeLabel}-এ` };
  const p = Math.abs(pct).toFixed(0);

  if (pct < -15 && Math.abs(fromPeak) > Math.abs(pct) + 5) {
    const fp = Math.abs(fromPeak).toFixed(0);
    return {
      en: `The price fell ${p}% ${w.en}. It is ${fp}% below its highest point.`,
      bn: `${w.bn} দাম ${p}% কমেছে। এখন সর্বোচ্চ দামের চেয়ে ${fp}% নিচে রয়েছে।`,
    };
  }
  if (pct >= 0) return { en: `The price rose ${p}% ${w.en}.`, bn: `${w.bn} দাম ${p}% বেড়েছে।` };
  return { en: `The price fell ${p}% ${w.en}.`, bn: `${w.bn} দাম ${p}% কমেছে।` };
}
