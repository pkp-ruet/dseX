import { initialsOf } from "@/lib/initials";
import Link from "@/components/ui/Link";
import CoverActions from "@/components/stock/CoverActions";
import CategoryChip from "@/components/stock/CategoryChip";
import CoverVerdict from "@/components/stock/analysis/CoverVerdict";
import { ReadAnalysisLink } from "@/components/stock/analysis/ReadAnalysis";
import DaysLeft from "@/components/stock/DaysLeft";
import { IconCalendar } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { taka, signed } from "@/lib/formatters";
import { range52wInfo, type Bi } from "@/lib/plain-language";
import { sectorSlug } from "@/lib/sector";
import { sectorBn } from "@/lib/bn";
import type { CompanyDetail } from "@/lib/api";
import { PLAIN_TO_TONE, type NextSection } from "@/lib/stock-report";
import Money from "@/components/ui/Money";
import BrandMark, { BrandWord } from "@/components/ui/BrandMark";

interface Props {
  detail: CompanyDetail;
}

const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

/** "Tue 4 Nov" / "মঙ্গল 4 নভেম্বর" from an ISO day (a calendar date, no time zone). */
function shortDay(iso: string, lang: "en" | "bn"): string {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return lang === "en" ? `${WD_EN[wd]} ${d} ${MON_EN[m - 1]}` : `${WD_BN[wd]} ${d} ${MON_BN[m - 1]}`;
}

/** "Sun 22 Nov 2026" / "রবি 22 নভেম্বর 2026": the cover's dateline. */
function longDay(iso: string, lang: "en" | "bn"): string {
  return `${shortDay(iso, lang)} ${iso.slice(0, 4)}`;
}

/** Token-tinted chip colours (CategoryChip takes raw CSS colour strings). */
const tint = (token: string, pct: number) => `color-mix(in srgb, var(--${token}) ${pct}%, transparent)`;

// DSE market category, in plain words. Tone mirrors how the score treats it.
const CATEGORY_INFO: Record<string, { note: Bi; color: string; bg: string; border: string }> = {
  A: {
    note: {
      en: "Category A companies pay regular dividends and hold their annual meeting on time. It is the top category.",
      bn: "A ক্যাটাগরির কোম্পানি নিয়মিত ডিভিডেন্ড দেয় এবং সময়মতো এজিএম করে। এটিই শীর্ষ ক্যাটাগরি।",
    },
    color: "var(--positive)", bg: tint("positive", 8), border: tint("positive", 30),
  },
  B: {
    note: {
      en: "Category B companies pay small or irregular dividends. It is below the top category.",
      bn: "B ক্যাটাগরির কোম্পানি কম বা অনিয়মিত ডিভিডেন্ড দেয়। অবস্থান শীর্ষ A ক্যাটাগরির নিচে।",
    },
    color: "var(--watch)", bg: tint("watch", 8), border: tint("watch", 30),
  },
  N: {
    note: {
      en: "Category N means the company is newly listed, so it has no dividend record yet.",
      bn: "N ক্যাটাগরি মানে কোম্পানিটি নতুন তালিকাভুক্ত, তাই ডিভিডেন্ডের কোনো রেকর্ড এখনো নেই।",
    },
    color: "var(--primary-ink)", bg: tint("primary", 8), border: tint("primary", 30),
  },
  Z: {
    note: {
      en: "Category Z companies have not paid dividends or held their annual meeting. These carry extra risk, so take care.",
      bn: "Z ক্যাটাগরির কোম্পানি ডিভিডেন্ড দেয়নি বা এজিএম করেনি। এসব শেয়ারে ঝুঁকি বেশি, তাই সতর্ক থাকা দরকার।",
    },
    color: "var(--negative)", bg: tint("negative", 8), border: tint("negative", 35),
  },
};

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** The next date worth knowing, from the report's "What's next" (a dividend's
 *  last day to buy, a results meeting, a record date, an AGM). */
function nextDate(next: NextSection | undefined, today: string | null): NextSection["items"][number] | null {
  if (!next) return null;
  return next.items.find((it) => it.date && (!today || it.date >= today) && it.kind !== "spot") ?? null;
}

/**
 * The cover, made to be a Facebook post as well as the top of the page
 * (2026-11-23, user: "post this screenshot … the follow, watch and all quick
 * buttons are useless"; mockup https://claude.ai/artifact/VTWHEAHf62EEqAj6wBWMDP).
 * ONE card: the brand + "Our analysis" date line, the name with one line of
 * tags, the price with today's move and the year's range, then OUR VERDICT in
 * four rows (2026-11-24, analysis only: the company — free —, its dividend,
 * today's price and problems; no Buy / Sell), and a foot with the next date
 * and the page's address. The quick facts moved to the numbers at the bottom.
 * The buttons sit under the card (`CoverActions`) so a screenshot stops at its
 * edge; the reader's own shares follow them.
 */
/**
 * Four key numbers under the year bar (2026-12-07, user: the desktop cover
 * had "too much blank space" beside the verdict): company size, P/E, profit
 * for each share and the cash dividend. Shown from 768px, where the price
 * sits beside the verdict; phones get them in the Numbers tab right below.
 */
function CoverFacts({ detail }: { detail: CompanyDetail }) {
  const { profile, latest_price, financials, score_row, valuation } = detail;
  const sr = score_row ?? {};
  const ltp = num(latest_price.ltp);
  const shares = num(profile.total_shares);
  const face = num(profile.face_value) ?? 10;
  const fins = [...(financials as Record<string, unknown>[])].sort((a, b) => (num(b.year) ?? 0) - (num(a.year) ?? 0));
  const epsFin = fins.find((f) => (num(f.eps) ?? num(f.eps_cont_basic) ?? num(f.eps_basic)) != null);
  // The P/E beside it is on the last 12 months when interim results exist, so
  // the EPS is too, and says so: the Numbers tab shows the full-year figure.
  const ttmEps = num(valuation?.eps);
  const eps = ttmEps ?? (epsFin ? num(epsFin.eps) ?? num(epsFin.eps_cont_basic) ?? num(epsFin.eps_basic) : null);
  const epsBasis = ttmEps != null ? valuation?.eps_basis : null;
  const epsYear = epsFin ? num(epsFin.year) : null;
  const epsWhen: Bi | null = epsBasis
    ? { en: epsBasis.short_en, bn: epsBasis.short_bn ?? epsBasis.short_en }
    : ttmEps == null && epsYear != null
      ? { en: `year ${epsYear}`, bn: `${epsYear} সাল` }
      : null;
  const divFin = fins.find((f) => num(f.cash_dividend_pct) != null);
  const cashPs = divFin ? ((num(divFin.cash_dividend_pct) ?? 0) * face) / 100 : null;
  const yld = num(sr.div_yield_pct);
  const srDps = num(sr.div_latest_dps);
  const adjDps =
    cashPs != null && srDps != null && divFin && num(sr.div_latest_fy) === num(divFin.year) && Math.abs(srDps - cashPs) > cashPs * 0.01 ? srDps : null;
  const pe = num(valuation?.current_pe) ?? num(sr.current_pe);
  const mcapCr = ltp != null && shares ? (ltp * shares) / 1e7 : null;
  const facts: { k: Bi; v: Bi; s?: Bi | null }[] = [];
  if (mcapCr != null) {
    const v = mcapCr >= 100 ? Math.round(mcapCr).toLocaleString("en-US") : mcapCr.toFixed(1);
    facts.push({ k: { en: "Company size", bn: "কোম্পানির আকার" }, v: { en: `৳${v} Cr`, bn: `৳${v} কোটি` } });
  }
  facts.push({
    k: { en: "Price for its profit (P/E)", bn: "পিই" },
    v: pe != null && pe > 0 ? { en: pe.toFixed(1), bn: pe.toFixed(1) } : { en: "–", bn: "–" },
  });
  if (eps != null) {
    const t = `${eps < 0 ? "−" : ""}৳${Math.abs(eps).toFixed(2)}`;
    facts.push({ k: { en: "Profit for each share (EPS)", bn: "ইপিএস (শেয়ারপ্রতি মুনাফা)" }, v: { en: t, bn: t }, s: epsWhen });
  }
  if (cashPs != null) {
    const t = cashPs > 0 ? `৳${cashPs.toFixed(2)}` : null;
    facts.push({
      k: { en: "Cash dividend for each share", bn: "শেয়ারপ্রতি নগদ ডিভিডেন্ড" },
      v: t ? { en: t, bn: t } : { en: "None", bn: "নেই" },
      // The yield is on today's share count after bonus shares: say the
      // figure it uses when that differs (PRIMEBANK ৳2.50 → ৳2.38, 7.0%).
      s:
        t && yld != null && yld > 0
          ? adjDps
            ? { en: `${yld.toFixed(1)}% of price on today's shares (৳${adjDps.toFixed(2)})`, bn: `ইল্ড ${yld.toFixed(1)}% (বর্তমান শেয়ারে ৳${adjDps.toFixed(2)})` }
            : { en: `${yld.toFixed(1)}% of price`, bn: `ইল্ড ${yld.toFixed(1)}%` }
          : null,
    });
  }
  if (!facts.length) return null;
  return (
    <dl className="cv-facts">
      {facts.slice(0, 4).map((f) => (
        <div key={f.k.en}>
          <dt>
            <T en={f.k.en} bn={f.k.bn} />
          </dt>
          <dd className="nums">
            <T en={f.v.en} bn={f.v.bn} />
            {f.s && (
              <span>
                {" "}
                <T en={f.s.en} bn={f.s.bn} />
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function HeroSection({ detail }: Props) {
  const { profile, latest_price, score_row } = detail;
  const code = profile.trading_code;
  const score = num(score_row?.score);
  const report = detail.report ?? null;

  const ltp = latest_price.ltp;
  // A share whose latest row is older than the market's latest day didn't
  // trade since: no "today" on an old change (2026-11-04, audit SP4).
  const priceDay = latest_price.date ? String(latest_price.date).slice(0, 10) : null;
  const marketDay = latest_price.market_date ? String(latest_price.market_date).slice(0, 10) : null;
  const notTraded = priceDay != null && marketDay != null && priceDay < marketDay;
  const chg = notTraded ? null : latest_price.change_pct;
  const isPositive = chg != null && chg > 0;
  const isNegative = chg != null && chg < 0;

  // The year bar shows the range as traded, like DSE's own page (user decision
  // 2026-11-22); an older backend without it falls back to the adjusted range.
  const traded = latest_price.w52_high_traded != null && latest_price.w52_low_traded != null;
  const yearHigh = traded ? latest_price.w52_high_traded! : latest_price.w52_high;
  const yearLow = traded ? latest_price.w52_low_traded! : latest_price.w52_low;
  const range = range52wInfo(ltp, yearHigh, yearLow);
  const rangeTextCls =
    range?.tone === "high" ? "text-watch" : range?.tone === "low" ? "text-negative" : "text-info";
  const rangeDotCls =
    range?.tone === "high" ? "bg-watch" : range?.tone === "low" ? "bg-negative" : "bg-info";

  const category = (profile.market_category ?? "").trim().toUpperCase();
  const categoryInfo = CATEGORY_INFO[category];
  const name = profile.company_name ?? code;

  // Quick facts: public figures with plain names (the market word small).
  const nx = nextDate(report?.sections.next, marketDay ?? priceDay);

  const brandDay = marketDay ?? priceDay;
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="flex items-center gap-1 text-xs text-text-muted">
          <li>
            <Link href="/" className="inline-flex items-center min-h-10 hover:text-primary transition-colors">
              <T en="Home" bn="হোম" />
            </Link>
          </li>
          <li aria-hidden="true" className="opacity-40">/</li>
          <li>
            <Link href="/dsestockranking" className="inline-flex items-center min-h-10 hover:text-primary transition-colors">
              <T en="Company ranking" bn="কোম্পানির র‍্যাঙ্কিং" />
            </Link>
          </li>
          <li aria-hidden="true" className="opacity-40">/</li>
          <li aria-current="page" className="font-semibold text-text-main">{code}</li>
        </ol>
      </nav>

      <header id="ch-overview" className="stock-anchor cv soft-card sig">
        {/* Who made it and when, inside the card, so a cropped screenshot
            still carries both (2026-11-23, the post-ready cover). */}
        <div className="cv-brand">
          <span className="cv-mark" aria-hidden="true">
            <BrandMark size={20} />
            <BrandWord />
          </span>
          {brandDay && (
            <span className="cv-brand-day">
              <T en={`Our analysis · ${longDay(brandDay, "en")}`} bn={`আমাদের বিশ্লেষণ · ${longDay(brandDay, "bn")}`} />
            </span>
          )}
        </div>

        <div className="cv-id">
          <span className="cv-logo" aria-hidden="true">{initialsOf(name, code)}</span>
          <div className="min-w-0">
            <h1 className="cv-name">{name}</h1>
            <div className="cv-meta">
              <span className="cv-code">{code}</span>
              {profile.sector && (
                <Link href={`/sector/${sectorSlug(profile.sector)}`} prefetch={false} className="cv-sector">
                  <T en={profile.sector} bn={sectorBn(profile.sector)} /> <span aria-hidden="true">→</span>
                </Link>
              )}
              {categoryInfo && (
                <CategoryChip
                  category={category}
                  note={<T en={categoryInfo.note.en} bn={categoryInfo.note.bn} />}
                  color={categoryInfo.color}
                  bg={categoryInfo.bg}
                  border={categoryInfo.border}
                />
              )}
            </div>
          </div>
        </div>

        <div className="cv-body">
          <div className="cv-pricebox">
            <div className="cv-price">
              <Money className="cv-ltp" text={ltp != null ? taka(ltp, 1) : "--"} />
              {chg != null && (
                <span className="cv-chg nums" data-dir={isPositive ? "up" : isNegative ? "down" : "flat"}>
                  {(isPositive || isNegative) && <span aria-hidden="true">{isPositive ? "▲" : "▼"}</span>}
                  <span>{signed(chg)}%</span>
                  <T en="today" bn="আজ" />
                </span>
              )}
            </div>
            <p className="cv-close">
              {notTraded && priceDay ? (
                <T en={`No trade since ${shortDay(priceDay, "en")}`} bn={`${shortDay(priceDay, "bn")}-এর পর লেনদেন হয়নি`} />
              ) : latest_price.official === false ? (
                <T en="Last trade today · the official close comes after 2:30 PM" bn="আজকের সর্বশেষ লেনদেনের দাম · সমাপনী দাম আসবে বেলা 2:30-এর পর" />
              ) : priceDay ? (
                <T en={`Official close, ${shortDay(priceDay, "en")}`} bn={`সমাপনী দাম, ${shortDay(priceDay, "bn")}`} />
              ) : (
                <T en="Official closing price" bn="ডিএসইর অফিশিয়াল সমাপনী দাম" />
              )}
            </p>
            {range && yearHigh != null && yearLow != null && (
              <div className="cv-year">
                {/* Grid, not justify-between: at 360px the caption wraps in the middle
                    cell while Low / High stay pinned to the bar's two ends. */}
                <div className="cv-year-top">
                  <span className="nums whitespace-nowrap">
                    <T en="Year low" bn="বছরের সর্বনিম্ন" /> {taka(yearLow, 1)}
                  </span>
                  <span className={`text-center font-bold leading-tight ${rangeTextCls}`}>
                    <T en={range.caption.en} bn={range.caption.bn} />
                  </span>
                  <span className="nums whitespace-nowrap">
                    <T en="Year high" bn="বছরের সর্বোচ্চ" /> {taka(yearHigh, 1)}
                  </span>
                </div>
                <div className="cv-year-bar">
                  <div className={`cv-year-dot ${rangeDotCls}`} style={{ left: `${range.position * 100}%` }} />
                </div>
              </div>
            )}
            <CoverFacts detail={detail} />
          </div>

          {/* Our verdict (2026-11-24): the company (free), its dividend, today's
              price and problems (open with the analysis, else locked). */}
          {/* 2026-12-07: in the plain words of "Our view" when the backend
              sends them (Company · Dividend · Price · Danger). */}
          <CoverVerdict
            rows={
              report?.analysis?.plain?.cover?.length
                ? report.analysis.plain.cover.map((r) => ({ ...r, tone: PLAIN_TO_TONE[r.tone] }))
                : report?.analysis?.verdict ?? null
            }
            score={score}
            linked={!!report?.analysis?.plain}
          />
        </div>

        {/* The next date and the page's address: what a reader types after
            seeing a shared screenshot. */}
        <div className="cv-foot">
          {nx?.date ? (
            <p className="cv-next">
              <IconCalendar size={16} />
              <span className="min-w-0">
                <T en={nx.label.en} bn={nx.label.bn} />
                {": "}
                <b>
                  {nx.approx && <T en="around " bn="আনুমানিক " />}
                  <T en={shortDay(nx.date, "en")} bn={shortDay(nx.date, "bn")} />
                </b>
                {!nx.approx && (
                  <>
                    {" · "}
                    <DaysLeft date={nx.date} />
                  </>
                )}
              </span>
            </p>
          ) : (
            <span />
          )}
          <span className="cv-url">topstockbd.com/stock/{code}</span>
        </div>
      </header>

      {/* The buttons sit under the card, so a screenshot of the card stops at
          its edge. First the way into the analysis (2026-12-14, user: a new
          reader "may not find it" under a tab). */}
      <div className="cv-under">
        <ReadAnalysisLink plain={report?.analysis?.plain} />
        <CoverActions
          code={code}
          name={name}
          ltp={ltp}
          score={score}
          peers={(detail.related_stocks ?? []).slice(0, 6).map((r) => ({ code: r.trading_code, name: r.company_name }))}
        />
      </div>

      {/* "You own this share" (YourPosition) left the page 2026-12-07 (user
          decision); the reader's own money lives on their portfolio. */}
      <div className="mb-6" />
    </>
  );
}
