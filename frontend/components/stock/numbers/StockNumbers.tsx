import type { ReactNode } from "react";
import type { CompanyDetail } from "@/lib/api";
import type { StockReport } from "@/lib/stock-report";
import { croreShares, formatDate, money } from "@/lib/formatters";
import { bnDate } from "@/lib/bn";
import NumbersLock from "@/components/stock/report/NumbersLock";
import PriceChart from "@/components/stock/PriceChart";
import { AnalysisNext } from "@/components/stock/analysis/ReadAnalysis";
import { T } from "@/components/i18n/T";
import {
  IconActivity, IconAlert, IconBlocks, IconBriefcase, IconChartBars, IconCoin, IconGrid, IconPie,
  IconCheckCircle, IconTag, IconTarget, IconTrendUp, IconWallet,
} from "@/components/ui/icons";
import { Bars, GroupBars, HalfRing, Legend, Lines, StackBars, type BarPoint, type Series } from "./charts";

/**
 * The Numbers tab (2026-12-07, user: "concept of number section should be
 * like this not texts" on a screenshot of number tiles and bar charts, "do not
 * full copy this design take the concepts only", then "Yes, build it").
 * Replaced the same day's text-led five-card view, which had replaced the data
 * room's five sub-tabs.
 *
 * Two parts, numbers first, almost no sentences:
 *   1 Key numbers — tiles: a small label, an icon, the big number, one small
 *     line (price, P/E, profit for each share this year vs last, NAV, company
 *     size, dividend, paid-up capital, saved profit, loans, category).
 *   2 Over the years — chart cards, each a title, the change on the year
 *     before in the corner and one small chart: profit for each share, net
 *     profit, sales, profit for each share by quarter, NAV, P/E at each year
 *     end + now, dividends (cash + bonus), profit vs the cash that came in,
 *     who owns it now (half ring), owners over time, P/E next to similar
 *     companies.
 * "Basics free, history Premium" (2026-11-30): every tile and the last three
 * points of each chart are free; the full chart and the similar companies open
 * with the analysis (a small gold line under the short chart).
 */

type Bi = { en: string; bn: string };
type Tone = "good" | "bad" | "watch" | null;

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const same = (s: string): Bi => ({ en: s, bn: s });
const crAbs = (v: number) => {
  const abs = Math.abs(v);
  return abs >= 100 ? Math.round(abs).toLocaleString("en-US") : abs >= 1 ? abs.toFixed(1) : abs.toFixed(2);
};
/** A crore figure on a bar: "1,833", "−6.3". */
const crBody = (v: number) => `${v < 0 ? "−" : ""}${crAbs(v)}`;
/** ৳ crore from a figure in crore: "৳1,833 Cr", "−৳6.3 Cr". */
const cr = (v: number): Bi => {
  const sign = v < 0 ? "−" : "";
  return { en: `${sign}৳${crAbs(v)} Cr`, bn: `${sign}৳${crAbs(v)} কোটি` };
};
const crMn = (mn: number): Bi => cr(mn / 10);
const px = (v: number) => (v >= 1000 ? money(v) : `৳${v.toFixed(1)}`);
const tk2 = (v: number) => `${v < 0 ? "−" : ""}৳${Math.abs(v).toFixed(2)}`;
const short = (v: number) =>
  Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(Math.abs(v) >= 10 ? 1 : 2);

/** The change on the point before: "+12.3%", toned. Null when it can't be read. */
function change(now: number | null, prev: number | null, upGood = true): { text: string; tone: Tone } | null {
  if (now == null || prev == null || prev <= 0) return null;
  const p = ((now - prev) / prev) * 100;
  const text = `${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%`;
  if (Math.abs(p) < 0.5) return { text, tone: null };
  return { text, tone: upGood ? (p > 0 ? "good" : "bad") : null };
}

// ---------------------------------------------------------------- tiles

interface Tile {
  key: string;
  label: Bi;
  icon: ReactNode;
  value: Bi;
  tone?: Tone;
  sub?: Bi | null;
  subTone?: Tone;
  body?: ReactNode;
}

function TileCard({ t }: { t: Tile }) {
  return (
    <li className="snt" data-k={t.key}>
      <div className="snt-top">
        <span className="snt-k">
          <T en={t.label.en} bn={t.label.bn} />
        </span>
        <span className="snt-ic" aria-hidden="true">
          {t.icon}
        </span>
      </div>
      <b className="snt-v nums" data-tone={t.tone ?? undefined}>
        <T en={t.value.en} bn={t.value.bn} />
      </b>
      {t.body}
      {t.sub && (
        <span className="snt-s" data-tone={t.subTone ?? undefined}>
          <T en={t.sub.en} bn={t.sub.bn} />
        </span>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- chart cards

type Chip = { label: Bi; text: string; tone: Tone } | null;

function ChartCard({
  id,
  aliases = [],
  title,
  icon,
  chip,
  children,
}: {
  id?: string;
  aliases?: string[];
  title: Bi;
  icon: ReactNode;
  chip?: Chip;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`snk${id ? " stock-anchor" : ""}`}>
      {aliases.map((a) => (
        <span key={a} id={a} className="stock-anchor block" aria-hidden="true" />
      ))}
      <div className="snk-head">
        <span className="snk-ic" aria-hidden="true">
          {icon}
        </span>
        <h3 className="snk-t">
          <T en={title.en} bn={title.bn} />
        </h3>
        {chip && (
          <span className="snk-chip">
            <T en={chip.label.en} bn={chip.label.bn} />{" "}
            <b className="nums" data-tone={chip.tone ?? undefined}>
              {chip.text}
            </b>
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

const FREE_POINTS = 3;
/** "On 2025:" — the year the change is measured from. */
const onYear = (x: string): Bi => ({ en: `On ${x}:`, bn: `${x}-এর চেয়ে:` });
const yearsWhat = (n: number): Bi => ({ en: `All ${n} years`, bn: `সব ${n} বছর` });

/** A chart whose older points open with the analysis: the last three while
 *  locked (with a small gold line), all of them once open. */
function Split({
  n,
  tab,
  lockHref,
  what,
  short: shortChart,
  full,
}: {
  n: number;
  tab: string;
  lockHref: string;
  what: Bi;
  short: ReactNode;
  full: ReactNode;
}) {
  if (n <= FREE_POINTS) return <>{full}</>;
  return (
    <NumbersLock tab={tab} line swap href={lockHref} what={what} free={shortChart}>
      {full}
    </NumbersLock>
  );
}

const QUARTER_SERIES: Series[] = [
  { key: "q1", name: same("Q1"), color: "var(--primary)" },
  { key: "q2", name: same("Q2"), color: "var(--info)" },
  { key: "q3", name: same("Q3"), color: "var(--warm)" },
  { key: "q4", name: same("Q4"), color: "var(--navy-soft)" },
];

const CASH_SERIES: Series[] = [
  { key: "profit", name: { en: "Profit", bn: "মুনাফা" }, color: "var(--primary)" },
  { key: "cash", name: { en: "Cash that came in", bn: "ব্যবসা থেকে নগদ" }, color: "var(--positive)" },
];

type OwnerKey = "sponsor" | "govt" | "institute" | "foreign" | "public";
const OWNERS: { key: OwnerKey; detailKey: string; name: Bi; color: string }[] = [
  { key: "sponsor", detailKey: "sponsor_director_pct", name: { en: "Founders and directors", bn: "উদ্যোক্তা-পরিচালক" }, color: "var(--primary)" },
  { key: "govt", detailKey: "govt_pct", name: { en: "Government", bn: "সরকার" }, color: "var(--navy-soft)" },
  { key: "institute", detailKey: "institute_pct", name: { en: "Institutions", bn: "প্রতিষ্ঠান" }, color: "var(--info)" },
  { key: "foreign", detailKey: "foreign_pct", name: { en: "Foreign investors", bn: "বিদেশি বিনিয়োগকারী" }, color: "var(--warm)" },
  { key: "public", detailKey: "public_pct", name: { en: "General public", bn: "সাধারণ বিনিয়োগকারী" }, color: "var(--gold-ink)" },
];

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_BN = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];
const monthText = (iso: string | undefined) => {
  const [y, m] = (iso ?? "").split("-").map(Number);
  return y && m ? { en: `${MON[m - 1]} ${y}`, bn: `${MON_BN[m - 1]} ${y}` } : { en: "", bn: "" };
};
const monthLabel = (iso: string | undefined) => {
  if (!iso) return null;
  const [y, m] = iso.split("-").map(Number);
  return <T en={`${MON[m - 1]} ${y}`} bn={`${MON_BN[m - 1]} ${y}`} />;
};

/** Each recent dividend with its dates (2026-12-19 review: the yearly bars hid
 *  a smaller new interim and every declared / record / paid day). */
function DividendPayments({ rows }: { rows: NonNullable<NonNullable<StockReport["sections"]["dividend"]>["payments"]> }) {
  const day = (iso: string | null) =>
    iso ? <T en={formatDate(iso)} bn={bnDate(iso) || formatDate(iso)} /> : <T en="not posted yet" bn="এখনো জানানো হয়নি" />;
  return (
    <div className="snk-pay">
      <h4 className="snk-pay-h">
        <T en="Recent payments" bn="সাম্প্রতিক ডিভিডেন্ড" />
      </h4>
      <ul>
        {rows.map((p, i) => (
          <li key={`${p.declared}-${i}`}>
            <p className="snk-pay-what">
              <span className="font-semibold">
                <T
                  en={`${p.fy ? `${p.fy} ` : ""}${p.kind.en.toLowerCase()}`}
                  bn={`${p.fy ? `${p.fy} সালের ` : ""}${p.kind.bn}`}
                />
              </span>
              <span className="nums">
                {" "}
                <T
                  en={`${p.cash_ps > 0 ? `${money(p.cash_ps)} a share (${p.cash_pct}%)` : "no cash"}${p.stock_pct ? ` + ${p.stock_pct}% bonus shares` : ""}`}
                  bn={`${p.cash_ps > 0 ? `শেয়ারপ্রতি ${money(p.cash_ps)} (${p.cash_pct}%)` : "নগদ নেই"}${p.stock_pct ? ` + ${p.stock_pct}% বোনাস শেয়ার` : ""}`}
                />
              </span>
            </p>
            <p className="snk-pay-days">
              <T en="Declared " bn="ঘোষণা " />
              {day(p.declared)}
              <T en=" · record date " bn=" · রেকর্ড ডেট " />
              {day(p.record_date)}
              {p.agm && (
                <>
                  <T en=" · AGM " bn=" · এজিএম " />
                  {day(p.agm)}
                </>
              )}
              <T en=" · paid " bn=" · পরিশোধ " />
              {day(p.paid)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "the 6 months to Sep 2026" → "6 months to Sep 2026": the cumulative figure
 *  named by its period, never as one quarter (it read "Q2 ৳102.82" for a
 *  6-month total). */
function periodWords(p: string | null | undefined): string {
  const t = (p ?? "").replace(/^the /, "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Latest results";
}

export default function StockNumbers({ detail, report }: { detail: CompanyDetail; report: StockReport | null }) {
  const { profile, latest_price: lp, financials, extended_financials, score_row, valuation, related_stocks, shareholding } = detail;
  const sr = score_row ?? {};
  const face = num(profile.face_value) ?? 10;
  const ltp = num(lp.ltp);
  const shares = num(profile.total_shares);
  const mcapMn = ltp != null && shares != null && shares > 0 ? (ltp * shares) / 1e6 : null;
  const lender = sr.p2_capital != null || /bank|financial institution|leasing/i.test(profile.sector ?? "");
  const lockHref = report?.analysis ? "#ch-premium" : "/premium";

  // ---- yearly figures, oldest first (DSE's table + the dividend notice)
  const fins = [...(financials as Record<string, unknown>[])]
    .filter((f) => num(f.year) != null)
    .sort((a, b) => num(a.year)! - num(b.year)!)
    .slice(-10);
  const yr = (f: Record<string, unknown>) => String(num(f.year));
  const epsOf = (f: Record<string, unknown>) => num(f.eps) ?? num(f.eps_cont_basic) ?? num(f.eps_basic);
  const epsPts: BarPoint[] = fins.filter((f) => epsOf(f) != null).map((f) => ({ x: yr(f), v: epsOf(f), label: short(epsOf(f)!) }));
  // Years profit a share fell while total profit rose (more shares, KOHINOOR 2023).
  const splitYears = fins
    .map((f, i) => ({ f, p: fins[i - 1] }))
    .filter(({ f, p }) => {
      if (!p) return false;
      const e1 = epsOf(f), e0 = epsOf(p), n1 = num(f.profit_mn), n0 = num(p.profit_mn);
      return e1 != null && e0 != null && n1 != null && n0 != null && e0 > 0 && n0 > 0 && e1 < e0 && n1 > n0;
    })
    .map(({ f }) => yr(f));
  const navPts: BarPoint[] = fins
    .filter((f) => num(f.nav_per_share) != null)
    .map((f) => ({ x: yr(f), v: num(f.nav_per_share), label: short(num(f.nav_per_share)!) }));
  // A big fall in NAV in a year it paid more cash than it earned (MARICO
  // 2026, −61.5%: ৳384 a share paid on ৳187 of profit): say why.
  const navPaidOut = (() => {
    const a = navPts[navPts.length - 2], b = navPts[navPts.length - 1];
    if (!a || !b || a.v == null || b.v == null || a.v <= 0 || b.v > a.v * 0.85) return null;
    const paidMore = fins.slice(-2).some((f) => {
      const e = epsOf(f), c = num(f.cash_dividend_pct);
      return e != null && e > 0 && c != null && (c * face) / 100 > e;
    });
    return paidMore ? b.x : null;
  })();
  const pe = num(valuation?.current_pe) ?? num(sr.current_pe);
  const pePts: BarPoint[] = fins
    .filter((f) => (num(f.pe_ratio_basic) ?? 0) > 0)
    .map((f) => ({ x: yr(f), v: num(f.pe_ratio_basic), label: num(f.pe_ratio_basic)!.toFixed(1) }));
  if (pe != null && pe > 0 && pePts.length) pePts.push({ x: "Now", v: pe, label: pe.toFixed(1) });
  const payments = report?.sections.dividend?.payments ?? [];
  const divPts = fins
    .filter((f) => num(f.cash_dividend_pct) != null || num(f.stock_dividend_pct) != null)
    .map((f) => ({ x: yr(f), a: num(f.cash_dividend_pct) ?? 0, b: num(f.stock_dividend_pct) ?? 0 }));

  // Profit in ৳ crore: DSE's own table first (the year a dividend notice
  // reported, before the table has it, as its EPS × today's shares), the
  // report's story only for a company DSE's table gives too little for. The
  // story came first until 2026-12-09, and its Amarstock line runs a year late.
  const story = report?.sections.story?.years ?? [];
  const profitByYear = new Map<number, number>();
  for (const f of fins) {
    const y = num(f.year);
    const mn = num(f.profit_mn);
    const eps = epsOf(f);
    if (y == null) continue;
    if (mn != null) profitByYear.set(y, mn / 10);
    else if (f.provisional && eps != null && shares) profitByYear.set(y, Math.round((eps * shares) / 1e6) / 10);
  }
  if (profitByYear.size < 2) {
    profitByYear.clear();
    for (const y of story) if (y.profit_cr != null) profitByYear.set(y.year, y.profit_cr);
  }
  const profitPts: BarPoint[] = [...profitByYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(-10)
    .map(([y, v]) => ({ x: String(y), v, label: crBody(v) }));
  const salesPts: BarPoint[] = story
    .filter((y) => y.revenue_cr != null && y.revenue_cr > 0)
    .slice(-10)
    .map((y) => ({ x: String(y.year), v: y.revenue_cr, label: crBody(y.revenue_cr!) }));

  // Profit vs the cash that came in (company accounts, in taka → ৳ crore).
  // Profit from the accounts, else DSE's table for that year (GP's accounts
  // carry cash but no profit line, so the chart was missing, 2026-12-19).
  const acctProfit = (e: Record<string, unknown>) => {
    const np = num(e.net_profit);
    return np != null ? np / 1e7 : profitByYear.get(num(e.year)!) ?? null;
  };
  const cashGroups = [...(extended_financials as Record<string, unknown>[])]
    .filter((e) => num(e.year) != null && num(e.operating_cf) != null && acctProfit(e) != null)
    .sort((a, b) => num(a.year)! - num(b.year)!)
    .slice(-6)
    .map((e) => ({ x: String(num(e.year)), vals: [acctProfit(e)!, num(e.operating_cf)! / 1e7] }));
  // The year the dividend notice reported, before the accounts have it: the
  // analysis reads that year ("about half came in as cash in 2026"), so the
  // chart shows it too (2026-12-19 review: KOHINOOR's chart ended on 2025,
  // where cash was above profit). Cash = its profit × the notice's ratio.
  const noticeCash = (report?.sections.cash?.years ?? []).slice(-1)[0];
  if (noticeCash && noticeCash.basis === "notice" && cashGroups.length) {
    const lastY = Number(cashGroups[cashGroups.length - 1].x);
    const p = profitByYear.get(noticeCash.year);
    if (noticeCash.year > lastY && p != null && p > 0) {
      cashGroups.push({ x: String(noticeCash.year), vals: [p, (p * noticeCash.ratio) / 100] });
      if (cashGroups.length > 6) cashGroups.shift();
    }
  }

  // Quarters, grouped by fiscal year (backend services/number_series.py).
  const qRows = detail.series?.quarters ?? [];
  const qYears = [...new Set(qRows.map((r) => r.fy))].sort((a, b) => a - b);
  const qGroups = qYears.map((fy) => ({
    x: qRows.find((r) => r.fy === fy)?.label ?? String(fy),
    vals: [1, 2, 3, 4].map((q) => qRows.find((r) => r.fy === fy && r.q === q)?.eps ?? null),
  }));
  const lastQ = qRows[qRows.length - 1];
  const sameQLastYear = lastQ ? qRows.find((r) => r.fy === lastQ.fy - 1 && r.q === lastQ.q) : undefined;

  // Owners: now (the latest report) and by month.
  const sh = shareholding as Record<string, unknown> | null;
  const ownersNow = sh ? OWNERS.map((o) => ({ ...o, pct: num(sh[o.detailKey]) ?? 0 })).filter((o) => o.pct >= 0.05) : [];
  const ownerSeries = detail.series?.owners ?? [];
  const ownerRows = ownerSeries.map((r) => ({ sponsor: r.sponsor, govt: r.govt, institute: r.institute, foreign: r.foreign, public: r.public }));
  const ownerDates = ownerSeries.map((r) => r.date);
  const lineSeries: Series[] = OWNERS.filter((o) => ownerRows.some((r) => r[o.key] > 0.05)).map((o) => ({ key: o.key, name: o.name, color: o.color }));
  const sponsorMove = ownerRows.length >= 2 ? ownerRows[ownerRows.length - 1].sponsor - ownerRows[0].sponsor : null;

  // Similar companies' P/E, this one last.
  const peerPts: BarPoint[] = (related_stocks ?? [])
    .filter((p) => (p.pe ?? 0) > 0)
    .slice(0, 5)
    .map((p) => ({ x: p.trading_code, v: p.pe!, label: p.pe!.toFixed(1) }));
  if (peerPts.length && pe != null && pe > 0) peerPts.push({ x: profile.trading_code, v: pe, label: pe.toFixed(1) });

  // A year that doesn't end in December is named by its end ("year to Mar
  // 2026"): MARICO's "2026" (Apr 2025 to Mar 2026, +9.9%) read as the same
  // year as its 6 months to Sep 2026 (−7%) (2026-12-19 review).
  const yeMonth = num(sr.ye_month);
  const odd = yeMonth != null && yeMonth >= 1 && yeMonth <= 11;
  const fyName = {
    en: (y: string) => (odd ? `year to ${MON[yeMonth! - 1]} ${y}` : y),
    bn: (y: string) => (odd ? `${MON_BN[yeMonth! - 1]} ${y}-এ শেষ বছর` : y),
  };

  // ---- tiles
  const lastFin = fins[fins.length - 1];
  const prevFin = fins[fins.length - 2];
  const epsNow = lastFin ? epsOf(lastFin) : null;
  const epsPrev = prevFin ? epsOf(prevFin) : null;
  const res = detail.results_explained ?? null;
  const tiles: Tile[] = [];
  if (ltp != null) {
    const chg = num(lp.change_pct);
    const ycp = num(lp.ycp);
    tiles.push({
      key: "price",
      label: { en: "Price", bn: "দাম" },
      icon: <IconTag size={20} />,
      value: same(px(ltp)),
      sub:
        chg != null
          ? {
              en: `${chg >= 0 ? "+" : "−"}${Math.abs(chg).toFixed(2)}% today${ycp != null ? ` · yesterday ${px(ycp)}` : ""}`,
              bn: `আজ ${chg >= 0 ? "+" : "−"}${Math.abs(chg).toFixed(2)}%${ycp != null ? ` · গতকাল ${px(ycp)}` : ""}`,
            }
          : null,
      subTone: chg == null || chg === 0 ? null : chg > 0 ? "good" : "bad",
    });
  }
  tiles.push({
    key: "pe",
    label: { en: "Price for its profit (P/E)", bn: "পিই" },
    icon: <IconTarget size={20} />,
    value: pe != null && pe > 0 ? same(pe.toFixed(2)) : same("–"),
    sub: pe != null && pe > 0 ? { en: "Lower is cheaper", bn: "কম হলে সস্তা" } : { en: "No profit, so none", bn: "মুনাফা নেই, তাই প্রযোজ্য নয়" },
  });
  if (epsNow != null && lastFin) {
    const c = change(epsNow, epsPrev);
    tiles.push({
      key: "eps",
      label: { en: `Profit for each share, ${fyName.en(yr(lastFin))}`, bn: `ইপিএস, ${fyName.bn(yr(lastFin))}` },
      icon: <IconTrendUp size={20} />,
      value: same(tk2(epsNow)),
      tone: epsNow < 0 ? "bad" : null,
      body: (
        <span className="snt-pairs">
          {epsPrev != null && (
            <span>
              <T en={`Year before ${tk2(epsPrev)}`} bn={`আগের বছর ${tk2(epsPrev)}`} />
              {c && (
                <b className="nums" data-tone={c.tone ?? undefined}>
                  {` ${c.text}`}
                </b>
              )}
            </span>
          )}
          {res && (
            <span>
              <T
                en={`${periodWords(res.period_en)} ${tk2(res.eps_cum)} · a year ago ${tk2(res.eps_cum_prev)}`}
                bn={`${res.period_bn || "সর্বশেষ"} ${tk2(res.eps_cum)} · এক বছর আগে ${tk2(res.eps_cum_prev)}`}
              />
              {res.eps_yoy_pct != null && (
                <b className="nums" data-tone={res.eps_yoy_pct > 0.5 ? "good" : res.eps_yoy_pct < -0.5 ? "bad" : undefined}>
                  {` ${res.eps_yoy_pct >= 0 ? "+" : "−"}${Math.abs(res.eps_yoy_pct).toFixed(1)}%`}
                </b>
              )}
            </span>
          )}
        </span>
      ),
    });
  }
  const nav = num(sr.nav_ps) ?? (navPts.length ? navPts[navPts.length - 1].v : null);
  const navDate = typeof sr.interim_nav_date === "string" && num(sr.interim_nav) != null && num(sr.interim_nav) === num(sr.nav_ps) ? sr.interim_nav_date : null;
  const navWhen = navDate
    ? { en: formatDate(navDate), bn: bnDate(navDate) || formatDate(navDate) }
    : num(sr.nav_ps) == null && navPts.length
      ? { en: `year end ${navPts[navPts.length - 1].x}`, bn: `${navPts[navPts.length - 1].x} সালের শেষে` }
      : null;
  const pb = num(valuation?.current_pb);
  if (nav != null) {
    tiles.push({
      key: "nav",
      label: { en: "What it owns for each share (NAV)", bn: "শেয়ারপ্রতি এনএভি" },
      icon: <IconBlocks size={20} />,
      value: same(tk2(nav)),
      tone: nav < 0 ? "bad" : null,
      // Said with its date: the interim figure (PRIMEBANK ৳41.09 at Sep 2026)
      // differs from the chart's last year end (৳40.0) (2026-12-19 review).
      sub:
        navWhen || (pb != null && pb > 0)
          ? {
              en: [navWhen ? `At ${navWhen.en}` : null, pb != null && pb > 0 ? `price against it (P/B) ${pb.toFixed(2)}` : null].filter(Boolean).join(" · "),
              bn: [navWhen ? `${navWhen.bn} অনুযায়ী` : null, pb != null && pb > 0 ? `পিবি ${pb.toFixed(2)}` : null].filter(Boolean).join(" · "),
            }
          : null,
    });
  }
  if (mcapMn != null) {
    tiles.push({
      key: "size",
      label: { en: "Company size", bn: "কোম্পানির আকার" },
      icon: <IconBriefcase size={20} />,
      value: crMn(mcapMn),
      sub: { en: "Market value at today's price", bn: "আজকের দামে বাজার মূলধন" },
    });
  }
  const lastDiv = [...divPts].reverse().find((d) => d.a > 0 || d.b > 0) ?? divPts[divPts.length - 1];
  if (lastDiv) {
    const yld = num(sr.div_yield_pct);
    const cashPs = (lastDiv.a * face) / 100;
    const srDps = num(sr.div_latest_dps);
    const adjDps = srDps != null && String(num(sr.div_latest_fy)) === lastDiv.x && Math.abs(srDps - cashPs) > cashPs * 0.01 ? srDps : null;
    tiles.push({
      key: "dividend",
      label: { en: `Dividend, ${fyName.en(lastDiv.x)}`, bn: `ডিভিডেন্ড, ${fyName.bn(lastDiv.x)}` },
      icon: <IconCoin size={20} />,
      value: lastDiv.a > 0 ? { en: `${lastDiv.a}% cash`, bn: `${lastDiv.a}% নগদ` } : { en: "No cash", bn: "নগদ নেই" },
      tone: lastDiv.a > 0 ? null : "watch",
      sub:
        lastDiv.a > 0
          ? {
              // After bonus shares the yield is on today's larger share count
              // (PRIMEBANK: ৳2.50 ÷ 1.05 = ৳2.38, 7.0%), so it says so beside ৳2.50.
              en: `${tk2(cashPs)} a share${lastDiv.b > 0 ? ` + ${lastDiv.b}% bonus` : ""}${yld != null && yld > 0 ? ` · ${yld.toFixed(1)}% of price${adjDps ? ` (${tk2(adjDps)} on today's shares)` : ""}` : ""}`,
              bn: `শেয়ারপ্রতি ${tk2(cashPs)}${lastDiv.b > 0 ? ` + ${lastDiv.b}% বোনাস` : ""}${yld != null && yld > 0 ? ` · ইল্ড ${yld.toFixed(1)}%${adjDps ? ` (বর্তমান শেয়ারে ${tk2(adjDps)})` : ""}` : ""}`,
            }
          : lastDiv.b > 0
            ? { en: `+${lastDiv.b}% bonus shares`, bn: `+${lastDiv.b}% বোনাস শেয়ার` }
            : null,
    });
  }
  const paidUp = num(profile.paid_up_capital_mn);
  if (paidUp != null) {
    tiles.push({
      key: "paidup",
      label: { en: "Paid-up capital", bn: "পরিশোধিত মূলধন" },
      icon: <IconWallet size={20} />,
      value: crMn(paidUp),
      sub:
        shares != null && shares > 0
          ? { en: `${croreShares(shares).replace(/ Cr$/, " crore")} shares`, bn: `${croreShares(shares).replace(/ Cr$/, " কোটি")} শেয়ার` }
          : null,
    });
  }
  const reserve = num(profile.reserve_surplus_mn);
  if (reserve != null) {
    tiles.push({
      key: "reserve",
      label: { en: "Saved profit (reserve)", bn: "রিজার্ভ" },
      icon: <IconPie size={20} />,
      value: crMn(reserve),
      tone: reserve < 0 ? "bad" : null,
      sub: { en: "Kept in the company over the years", bn: "বছরের পর বছর কোম্পানিতে রেখে দেওয়া মুনাফা" },
    });
  }
  const loan = num(profile.total_loan_mn);
  const debtLevel = typeof sr.debt_level === "string" ? sr.debt_level : null;
  if (!lender && loan != null) {
    tiles.push({
      key: "loans",
      label: { en: "Loans", bn: "ঋণ" },
      icon: <IconAlert size={20} />,
      value: loan === 0 ? { en: "None", bn: "নেই" } : crMn(loan),
      tone: debtLevel === "over_mcap" ? "bad" : debtLevel === "over_reserve" ? "watch" : null,
      sub:
        debtLevel === "over_mcap"
          ? { en: "More than the company is worth", bn: "বাজার মূলধনের চেয়েও বেশি" }
          : debtLevel === "over_reserve"
            ? { en: "More than its saved profit", bn: "রিজার্ভের চেয়ে বেশি" }
            : loan > 0 && reserve != null && reserve > loan
              ? { en: "Less than its saved profit", bn: "রিজার্ভের চেয়ে কম" }
              : null,
    });
  }
  const listed = num(profile.listing_year);
  if (profile.market_category) {
    const cat = String(profile.market_category).toUpperCase();
    tiles.push({
      key: "category",
      label: { en: "DSE category", bn: "ডিএসই ক্যাটাগরি" },
      icon: <IconGrid size={20} />,
      value: same(cat),
      tone: cat === "Z" ? "bad" : null,
      sub: listed != null && listed > 1900 ? { en: `On the DSE since ${listed}`, bn: `${listed} সাল থেকে ডিএসইতে` } : profile.sector ? same(profile.sector) : null,
    });
  }
  // Credit rating (2026-12-14, user: "build all but 4" on
  // https://claude.ai/artifact/23ZpNruT42iKWVSAPwRuW2): the newest rating
  // notice (`safety.rating`). Free: a published fact. AAA / AA read green,
  // BB and lower amber ("below the safe grades": under BBB-).
  const rating = report?.sections.safety?.rating ?? null;
  if (rating?.long_term) {
    const g = rating.long_term.trim().toUpperCase();
    const base = g.replace(/[+-]+$/, "");
    const low = ["BB", "B", "CCC", "CC", "C", "D"].includes(base);
    const lead = g === "AAA" ? { en: "The highest grade · ", bn: "সর্বোচ্চ রেটিং · " } : low ? { en: "Below the safe grades · ", bn: "নিরাপদ মানের নিচে · " } : { en: "", bn: "" };
    tiles.push({
      key: "rating",
      label: { en: "Credit rating", bn: "ক্রেডিট রেটিং" },
      icon: <IconCheckCircle size={20} />,
      value: same(g),
      tone: base === "AAA" || base === "AA" ? "good" : low ? "watch" : null,
      sub: {
        en: `${lead.en}${rating.agency}, ${formatDate(rating.date)}`,
        bn: `${lead.bn}${rating.agency}, ${bnDate(rating.date) || formatDate(rating.date)}`,
      },
    });
  }

  const chipOf = (p: BarPoint[], upGood = true): Chip => {
    const before = p[p.length - 2];
    const c = change(p[p.length - 1]?.v ?? null, before?.v ?? null, upGood);
    return c && before ? { label: onYear(before.x), text: c.text, tone: c.tone } : null;
  };
  const divChip: Chip = (() => {
    const before = divPts[divPts.length - 2];
    const c = change(divPts[divPts.length - 1]?.a ?? null, before?.a ?? null);
    return c && before ? { label: onYear(before.x), text: c.text, tone: c.tone } : null;
  })();
  const qChip: Chip = (() => {
    if (!lastQ || !sameQLastYear) return null;
    const c = change(lastQ.eps, sameQLastYear.eps);
    return c ? { label: { en: `Q${lastQ.q} on a year ago:`, bn: `Q${lastQ.q}, আগের বছরের তুলনায়:` }, text: c.text, tone: c.tone } : null;
  })();
  const lastGroup = qGroups[qGroups.length - 1];
  const lastCash = cashGroups[cashGroups.length - 1];

  return (
    <div className="st-stack" id="ch-data">
      {/* 1 · key numbers */}
      <section id="numbers" className="stock-anchor" aria-labelledby="snt-h">
        <span id="valuation" className="stock-anchor block" aria-hidden="true" />
        <span id="momentum" className="stock-anchor block" aria-hidden="true" />
        <h2 id="snt-h" className="snum-h">
          <T en="Key numbers" bn="মূল সংখ্যা" />
          {lp.date && <span className="snum-h-d">{formatDate(String(lp.date))}</span>}
        </h2>
        <ul className="snt-grid">
          {tiles.map((t) => (
            <TileCard key={t.key} t={t} />
          ))}
        </ul>
      </section>

      {/* How the price has moved (moved here from Updates 2026-12-07). "This
          share against the market" was removed the same day (user decision). */}
      <PriceChart code={profile.trading_code} />

      {/* 2 · over the years */}
      <section aria-labelledby="snk-h">
        <h2 id="snk-h" className="snum-h">
          <T en="Over the years" bn="বছরওয়ারি চিত্র" />
        </h2>
        <div className="snk-grid">
          {epsPts.length > 0 && (
            <ChartCard
              id="financials"
              aliases={["latest-results"]}
              title={{ en: "Profit for each share (EPS)", bn: "শেয়ারপ্রতি মুনাফা (ইপিএস)" }}
              icon={<IconTrendUp size={16} />}
              chip={chipOf(epsPts)}
            >
              <Split
                n={epsPts.length}
                tab="eps"
                lockHref={lockHref}
                what={yearsWhat(epsPts.length)}
                short={<Bars points={epsPts.slice(-FREE_POINTS)} aria="Profit for each share by year" />}
                full={<Bars points={epsPts} aria="Profit for each share by year" />}
              />
              {splitYears.length > 0 && (
                <p className="snk-note">
                  <T
                    en={`In ${splitYears.join(", ")} profit for each share fell while total profit rose: new shares (often bonus shares) split the profit over more shares.`}
                    bn={`${splitYears.join(", ")} সালে মোট মুনাফা বাড়লেও শেয়ারপ্রতি মুনাফা কমেছে, কারণ নতুন শেয়ার (সাধারণত বোনাস শেয়ার) যোগ হওয়ায় মুনাফা বেশি শেয়ারে ভাগ হয়েছে।`}
                  />
                </p>
              )}
            </ChartCard>
          )}
          {profitPts.length > 0 && (
            <ChartCard title={{ en: "Net profit (৳ crore)", bn: "নিট মুনাফা (৳ কোটি)" }} icon={<IconChartBars size={16} />} chip={chipOf(profitPts)}>
              <Split
                n={profitPts.length}
                tab="profit"
                lockHref={lockHref}
                what={yearsWhat(profitPts.length)}
                short={<Bars points={profitPts.slice(-FREE_POINTS)} aria="Net profit by year" />}
                full={<Bars points={profitPts} aria="Net profit by year" />}
              />
            </ChartCard>
          )}
          {salesPts.length > 0 && !lender && (
            <ChartCard title={{ en: "Sales (৳ crore)", bn: "বিক্রি (৳ কোটি)" }} icon={<IconActivity size={16} />} chip={chipOf(salesPts)}>
              <Split
                n={salesPts.length}
                tab="sales"
                lockHref={lockHref}
                what={yearsWhat(salesPts.length)}
                short={<Bars points={salesPts.slice(-FREE_POINTS)} aria="Sales by year" />}
                full={<Bars points={salesPts} aria="Sales by year" />}
              />
            </ChartCard>
          )}
          {lastGroup && (
            <ChartCard title={{ en: "Profit for each share, by quarter", bn: "প্রান্তিকভিত্তিক ইপিএস" }} icon={<IconChartBars size={16} />} chip={qChip}>
              <GroupBars groups={qGroups} series={QUARTER_SERIES} aria="Profit for each share by quarter" fmt={(v) => tk2(v)} />
              <Legend
                items={QUARTER_SERIES.map((s, i) => ({
                  name: s.name,
                  color: s.color,
                  value: lastGroup.vals[i] != null ? tk2(lastGroup.vals[i]!) : undefined,
                }))}
              />
              <p className="snk-note">
                <T
                  en={`The figures are for ${lastGroup.x}. Q4 is the full year less its first nine months.`}
                  bn={`${lastGroup.x} সালের হিসাব। Q4 = পুরো বছরের ইপিএস থেকে প্রথম নয় মাস বাদ দিয়ে।`}
                />
              </p>
            </ChartCard>
          )}
          {navPts.length > 0 && (
            <ChartCard title={{ en: "What it owns for each share (NAV)", bn: "শেয়ারপ্রতি এনএভি" }} icon={<IconBlocks size={16} />} chip={chipOf(navPts)}>
              <Split
                n={navPts.length}
                tab="nav"
                lockHref={lockHref}
                what={yearsWhat(navPts.length)}
                short={<Bars points={navPts.slice(-FREE_POINTS)} aria="What it owns for each share by year" />}
                full={<Bars points={navPts} aria="What it owns for each share by year" />}
              />
              {navPaidOut && (
                <p className="snk-note">
                  <T
                    en={`It fell in ${navPaidOut} because the company paid out more in dividends than it earned, from money it had kept in earlier years.`}
                    bn={`${navPaidOut} সালে এটি কমেছে, কারণ কোম্পানি আয়ের চেয়ে বেশি ডিভিডেন্ড দিয়েছে, আগের বছরগুলোতে জমানো মুনাফা থেকে।`}
                  />
                </p>
              )}
            </ChartCard>
          )}
          {pePts.length > 1 && (
            <ChartCard title={{ en: "Price for its profit (P/E)", bn: "পিই" }} icon={<IconTarget size={16} />}>
              <Split
                n={pePts.length}
                tab="pe"
                lockHref={lockHref}
                what={{ en: "Every year end", bn: "প্রতি বছর শেষে" }}
                short={<Bars points={pePts.slice(-FREE_POINTS)} aria="P/E at each year end and now" />}
                full={<Bars points={pePts} aria="P/E at each year end and now" />}
              />
              <p className="snk-note">
                <T en="At each year end, and now. Lower is cheaper for its profit." bn="প্রতি বছর শেষের ও বর্তমান পিই। পিই যত কম, শেয়ার তত সস্তা।" />
              </p>
            </ChartCard>
          )}
          {divPts.length > 0 && (
            <ChartCard id="dividends" title={{ en: "Dividend (% of face value)", bn: "ডিভিডেন্ড (অভিহিত মূল্যের %)" }} icon={<IconCoin size={16} />} chip={divChip}>
              <Split
                n={divPts.length}
                tab="dividends"
                lockHref={lockHref}
                what={yearsWhat(divPts.length)}
                short={<StackBars points={divPts.slice(-FREE_POINTS)} aria="Dividend by year" />}
                full={<StackBars points={divPts} aria="Dividend by year" />}
              />
              <Legend
                items={[
                  { name: { en: "Cash", bn: "নগদ" }, color: "var(--primary)" },
                  { name: { en: "Bonus shares", bn: "বোনাস শেয়ার" }, color: "var(--gold-ink)" },
                ]}
              />
              <p className="snk-note">
                <T en={`100% = ৳${face} a share (the face value).`} bn={`100% = শেয়ারপ্রতি ৳${face} (অভিহিত মূল্য)।`} />
              </p>
              {payments.length > 0 && <DividendPayments rows={payments} />}
            </ChartCard>
          )}
          {!lender && lastCash && cashGroups.length > 1 && (
            <ChartCard title={{ en: "Profit and the cash that came in (৳ crore)", bn: "মুনাফা ও ব্যবসা থেকে আসা নগদ (৳ কোটি)" }} icon={<IconWallet size={16} />}>
              <Split
                n={cashGroups.length}
                tab="cash"
                lockHref={lockHref}
                what={yearsWhat(cashGroups.length)}
                short={<GroupBars groups={cashGroups.slice(-FREE_POINTS)} series={CASH_SERIES} aria="Profit and cash by year" fmt={(v) => cr(v).en} />}
                full={<GroupBars groups={cashGroups} series={CASH_SERIES} aria="Profit and cash by year" fmt={(v) => cr(v).en} />}
              />
              <Legend
                items={CASH_SERIES.map((s, i) => ({
                  name: s.name,
                  color: s.color,
                  value: lastCash.vals[i] != null ? `${lastCash.x}: ${cr(lastCash.vals[i]!).en}` : undefined,
                }))}
              />
            </ChartCard>
          )}
          {ownersNow.length > 0 && (
            <ChartCard
              id="ownership"
              title={{ en: "Who owns it", bn: "শেয়ারের মালিকানা" }}
              icon={<IconPie size={16} />}
              chip={sh?.as_of_date ? { label: { en: "On", bn: "তারিখ:" }, text: formatDate(String(sh.as_of_date)), tone: null } : null}
            >
              <div className="snk-ring">
                <HalfRing parts={ownersNow.map((o) => ({ key: o.key, pct: o.pct, color: o.color }))} aria="Who owns the shares" />
                <Legend items={ownersNow.map((o) => ({ name: o.name, color: o.color, value: `${o.pct.toFixed(1)}%` }))} />
              </div>
            </ChartCard>
          )}
          {lineSeries.length > 0 && ownerRows.length >= 2 && (
            <ChartCard
              title={{ en: "Owners over time (%)", bn: "মালিকানার পরিবর্তন (%)" }}
              icon={<IconActivity size={16} />}
              chip={
                sponsorMove != null
                  ? {
                      // Its period said (2026-12-19 review: PRIMEBANK's −4.81 ran from
                      // Dec 2024 while the text spoke of a later fall).
                      label: {
                        en: `Founders since ${monthText(ownerDates[0]).en}:`,
                        bn: `${monthText(ownerDates[0]).bn} থেকে উদ্যোক্তা:`,
                      },
                      text: Math.abs(sponsorMove) < 0.05 ? "±0" : `${sponsorMove >= 0 ? "+" : "−"}${Math.abs(sponsorMove).toFixed(1)}`,
                      tone: sponsorMove > 0.05 ? "good" : sponsorMove < -0.05 ? "bad" : null,
                    }
                  : null
              }
            >
              <Split
                n={ownerRows.length}
                tab="owners"
                lockHref={lockHref}
                what={{ en: `All ${ownerRows.length} monthly reports`, bn: `${ownerRows.length}টি মাসিক প্রতিবেদন` }}
                short={
                  <Lines
                    rows={ownerRows.slice(-FREE_POINTS)}
                    series={lineSeries}
                    aria="Owners over time"
                    first={monthLabel(ownerDates[ownerDates.length - FREE_POINTS])}
                    last={monthLabel(ownerDates[ownerDates.length - 1])}
                  />
                }
                full={
                  <Lines
                    rows={ownerRows}
                    series={lineSeries}
                    aria="Owners over time"
                    first={monthLabel(ownerDates[0])}
                    last={monthLabel(ownerDates[ownerDates.length - 1])}
                  />
                }
              />
              <Legend items={lineSeries.map((s) => ({ name: s.name, color: s.color }))} />
            </ChartCard>
          )}
          {peerPts.length > 1 && (
            <ChartCard id="peers" title={{ en: "P/E next to similar companies", bn: "একই ধরনের কোম্পানির সঙ্গে পিইর তুলনা" }} icon={<IconTarget size={16} />}>
              <NumbersLock
                tab="peers"
                line
                swap
                href={lockHref}
                what={{ en: `${peerPts.length - 1} similar companies side by side`, bn: `একই ধরনের ${peerPts.length - 1}টি কোম্পানি পাশাপাশি` }}
                free={<Bars points={peerPts.slice(-1)} aria="This company's P/E" />}
              >
                <Bars points={peerPts} aria="P/E of similar companies and this one" />
              </NumbersLock>
              <p className="snk-note">
                <T
                  en={`The last bar is ${profile.trading_code}. Lower is cheaper for its profit.`}
                  bn={`শেষ বারটি ${profile.trading_code}-এর। পিই যত কম, শেয়ার তত সস্তা।`}
                />
              </p>
            </ChartCard>
          )}
        </div>
        <p className="st-source">
          <T en="From DSE and the company's own accounts." bn="সূত্র: ডিএসই ও কোম্পানির আর্থিক প্রতিবেদন।" />
        </p>
      </section>
      {/* After the charts, the question they raise (2026-12-14). */}
      <AnalysisNext plain={report?.analysis?.plain} />
    </div>
  );
}
