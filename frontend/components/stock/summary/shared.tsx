import { T } from "@/components/i18n/T";
import { readNotice, type NoticeKind } from "@/lib/market-notices";
import type { CompanyDetail } from "@/lib/api";

/** A notice kind's colour on the page (green good news, red a warning). */
export const KIND_TONE: Partial<Record<NoticeKind, "good" | "fair" | "bad" | "info">> = {
  dividend: "good",
  results: "info",
  auditor: "bad",
  insider: "fair",
  category: "fair",
  rating: "info",
};

export interface PlainNotice {
  date: string;
  kind: NoticeKind;
  text: { en: string; bn: string };
  title: string;
  body: string;
}

/** The share's DSE posts read as plain sentences, newest first (NAV posts and
 *  titles we can't read are left out). */
export function readNews(news: CompanyDetail["news"], code: string): PlainNotice[] {
  const out: PlainNotice[] = [];
  for (const n of news ?? []) {
    const r = readNotice(n.title, code);
    if (!r || !n.post_date) continue;
    out.push({ date: String(n.post_date).slice(0, 10), kind: r.kind, text: r.text, title: n.title, body: n.body });
  }
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return out;
}

const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_BN = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলাই", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];

export function DateTile({ iso }: { iso: string }) {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return (
    <span className="st-tile" aria-hidden="true">
      <T en={MON_EN[m - 1]} bn={MON_BN[m - 1]} />
      <b>{d}</b>
    </span>
  );
}

