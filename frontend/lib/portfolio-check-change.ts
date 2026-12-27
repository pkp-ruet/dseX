/**
 * "It was 4 of 5 last week. What changed:" on the Check tab (2026-12-28).
 * Pure: today's views (`portfolio-guide` → `views`) against the check the
 * server kept about a week ago (`services/portfolio_check_log.py`). Words
 * only: what our view of a share was and is, never a price or a return.
 */

import type { EarlierCheck } from "@/lib/api";
import type { CompanyKey, DividendKey, PriceKey, ShareView } from "@/lib/portfolio-guide";
import type { Bi } from "@/lib/stock-report";
import { TIER_LABELS, TIER_LABELS_BN } from "@/lib/constants";
import { formatDate } from "@/lib/formatters";

export interface ChangeLine {
  code: string | null;
  tone: "good" | "fair" | "neutral";
  text: Bi;
}

export interface CheckChange {
  head: Bi;
  lines: ChangeLine[];
  more: number;
}

const SHOWN = 4;
const COMPANY_RANK: Record<string, number> = { weak: 0, average: 1, good: 2, excellent: 3 };
const PRICE_EN: Record<string, string> = { low: "a low price", fair: "a fair price", high: "a high price" };
const PRICE_BN: Record<string, string> = { low: "কম", fair: "ন্যায্য", high: "বেশি" };
const PRICE_RANK: Record<string, number> = { high: 0, fair: 1, low: 2 };
const DIV_RANK: Record<string, number> = { risk: 0, watch: 1, safe: 2 };

/** What today's check looks like to the server. */
export function checkRecord(views: ShareView[]): Record<string, string[]> {
  return Object.fromEntries(views.map((v) => [v.code, [v.company.key, v.price.key, v.dividend.key]]));
}

function companyLine(code: string, was: string, now: CompanyKey): ChangeLine | null {
  if (was === now || !(was in COMPANY_RANK) || !(now in COMPANY_RANK)) return null;
  const a = was as keyof typeof TIER_LABELS;
  const b = now as keyof typeof TIER_LABELS;
  return {
    code,
    tone: COMPANY_RANK[now] > COMPANY_RANK[was] ? "good" : "fair",
    text: {
      en: `went from ${TIER_LABELS[a].toLowerCase()} to ${TIER_LABELS[b].toLowerCase()}.`,
      bn: `আগে ছিল “${TIER_LABELS_BN[a]}”, এখন “${TIER_LABELS_BN[b]}”।`,
    },
  };
}

function priceLine(code: string, was: string, now: PriceKey): ChangeLine | null {
  if (was === now || !(was in PRICE_RANK) || !(now in PRICE_RANK)) return null;
  return {
    code,
    tone: PRICE_RANK[now] > PRICE_RANK[was] ? "good" : "fair",
    text: {
      en: `went from ${PRICE_EN[was]} to ${PRICE_EN[now]}.`,
      bn: `আগে দাম ছিল ${PRICE_BN[was]}, এখন ${PRICE_BN[now]}।`,
    },
  };
}

function dividendLine(code: string, was: string, now: DividendKey): ChangeLine | null {
  if (was === now || !(was in DIV_RANK) || !(now in DIV_RANK)) return null;
  const text: Bi =
    now === "risk"
      ? { en: "may now cut its dividend.", bn: "এখন ডিভিডেন্ড কমাতে পারে।" }
      : now === "safe"
        ? { en: "now has a dividend that looks steady.", bn: "এখন ডিভিডেন্ড স্থিতিশীল দেখাচ্ছে।" }
        : was === "risk"
          ? { en: "no longer looks likely to cut its dividend.", bn: "ডিভিডেন্ড কমার আশঙ্কা আর তেমন নেই।" }
          : { en: "now has a less certain dividend.", bn: "এখন ডিভিডেন্ড আগের চেয়ে কম নিশ্চিত।" };
  return { code, tone: DIV_RANK[now] > DIV_RANK[was] ? "good" : "fair", text };
}

const codeList = (codes: string[]) => (codes.length > 3 ? { list: codes.slice(0, 3).join(", "), more: codes.length - 3 } : { list: codes.join(", "), more: 0 });

export function checkChange(
  earlier: EarlierCheck | null,
  views: ShareView[],
  fine: number,
  total: number,
  todayIso: string,
): CheckChange | null {
  if (!earlier || !earlier.shares || earlier.fine == null) return null;
  const lines: ChangeLine[] = [];
  const now = new Map(views.map((v) => [v.code, v]));
  for (const v of views) {
    const was = earlier.shares[v.code];
    if (!Array.isArray(was) || was.length < 3) continue;
    for (const l of [companyLine(v.code, was[0], v.company.key), priceLine(v.code, was[1], v.price.key), dividendLine(v.code, was[2], v.dividend.key)]) {
      if (l) lines.push(l);
    }
  }
  lines.sort((a, b) => Number(a.tone === "good") - Number(b.tone === "good"));
  const added = views.map((v) => v.code).filter((c) => !(c in earlier.shares));
  const gone = Object.keys(earlier.shares).filter((c) => !now.has(c));
  if (added.length) {
    const { list, more } = codeList(added);
    lines.push({
      code: null,
      tone: "neutral",
      text: { en: `You added ${list}${more ? ` and ${more} more` : ""}.`, bn: `আপনি ${list}${more ? ` ও আরও ${more}টি শেয়ার` : ""} যোগ করেছেন।` },
    });
  }
  if (gone.length) {
    const { list, more } = codeList(gone);
    lines.push({
      code: null,
      tone: "neutral",
      text: { en: `You no longer hold ${list}${more ? ` and ${more} more` : ""}.`, bn: `${list}${more ? ` ও আরও ${more}টি শেয়ার` : ""} এখন আর আপনার কাছে নেই।` },
    });
  }

  const age = Math.round((Date.parse(todayIso) - Date.parse(earlier.date)) / 86_400_000);
  const lately = age <= 9;
  const day = formatDate(earlier.date);
  const when: Bi = lately ? { en: "last week", bn: "গত সপ্তাহে" } : { en: `on ${day}`, bn: `${day} তারিখে` };
  const same = earlier.fine === fine;
  const what: Bi = lines.length ? { en: " What changed:", bn: " যা বদলেছে:" } : { en: "", bn: "" };
  const head: Bi = same
    ? lines.length
      ? { en: `It was also ${fine} of ${total} ${when.en}.${what.en}`, bn: `${when.bn}ও ${total}টির মধ্যে ${fine}টি ভালো ছিল।${what.bn}` }
      : {
          en: `Our view of your shares is the same as ${lately ? "last week" : `on ${day}`}.`,
          bn: `${when.bn} আপনার শেয়ার নিয়ে যে মূল্যায়ন ছিল, এখনো তা-ই আছে।`,
        }
    : { en: `It was ${earlier.fine} of ${total} ${when.en}.${what.en}`, bn: `${when.bn} ${total}টির মধ্যে ${earlier.fine}টি ভালো ছিল।${what.bn}` };
  return { head, lines: lines.slice(0, SHOWN), more: Math.max(0, lines.length - SHOWN) };
}
