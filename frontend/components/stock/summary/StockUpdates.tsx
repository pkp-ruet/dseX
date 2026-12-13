import { T } from "@/components/i18n/T";
import { tx } from "@/components/stock/report/fmt";
import StockNews from "@/components/stock/news/StockNews";
import OwnerTrades from "@/components/stock/summary/OwnerTrades";
import { DateTile, type PlainNotice } from "@/components/stock/summary/shared";
import type { CompanyDetail } from "@/lib/api";
import type { AnalysisChange, NextSection, StockReport } from "@/lib/stock-report";


/** What each kind of date means, in one plain line. */
const DATE_NOTE: Record<string, { en: string; bn: string }> = {
  record: { en: "Own the share by then to get the dividend.", bn: "ডিভিডেন্ড পেতে এর আগে শেয়ার কিনে রাখতে হবে।" },
  results: { en: "We tell you the same day if it is better or worse.", bn: "ফল ভালো হলো না খারাপ, সেদিনই জানিয়ে দেওয়া হবে।" },
  agm: { en: "Shareholders meet and approve the dividend.", bn: "শেয়ারহোল্ডারদের সভায় ডিভিডেন্ড অনুমোদন হয়।" },
  board: { en: "The board meets; results or a dividend may follow.", bn: "পর্ষদ সভা; এরপর আর্থিক ফল বা ডিভিডেন্ডের ঘোষণা আসতে পারে।" },
};

export function ComingUp({ next, today }: { next: NextSection | undefined; today: string | null }) {
  const items = (next?.items ?? []).filter((it) => it.date && it.kind !== "spot" && (!today || it.date >= today)).slice(0, 3);
  if (!items.length) return null;
  return (
    <section className="st-card" aria-labelledby="sup-t" id="coming-up">
      <h2 id="sup-t" className="st-h">
        <T en="Coming up" bn="আসন্ন" />
      </h2>
      <ul className="sup">
        {items.map((it, i) => (
          <li key={i}>
            <DateTile iso={it.date!} />
            <div>
              <b>
                {tx(it.label)}
                {it.approx && (
                  <span className="sup-approx">
                    {" "}
                    <T en="(around this day)" bn="(এই দিনের কাছাকাছি)" />
                  </span>
                )}
              </b>
              {DATE_NOTE[it.kind] && <p>{tx(DATE_NOTE[it.kind])}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The Updates tab (2026-12-07, user: "i think only 3 section is enough here.
 * numbers, analysis and updates", then "first numbers, then analysis then
 * updates"): everything that changes from day to day, free. The dates coming
 * up, then every DSE notice in plain words (`StockNews`). The price chart and
 * "This share against the market" moved to Numbers the same day (user: they
 * "should belong to numbers"). It replaced the Summary and News tabs; the
 * Summary's quick facts went (the Numbers tiles say them) and its "What's new"
 * is the top of the notice list. Directors' trades (`OwnerTrades`) sit between
 * the dates and the notices since 2026-12-14.
 */
export default function StockUpdates({
  detail,
  report,
  notices,
  changes,
}: {
  detail: CompanyDetail;
  report: StockReport | null;
  notices: PlainNotice[];
  changes: AnalysisChange[];
}) {
  const code = detail.profile.trading_code;
  const today = (detail.latest_price.market_date ?? detail.latest_price.date ?? null) as string | null;
  const day = today ? String(today).slice(0, 10) : null;
  return (
    <div className="st-stack">
      <ComingUp next={report?.sections.next} today={day} />
      <OwnerTrades owners={report?.sections.owners} />
      <StockNews code={code} items={notices} changes={changes} today={day} />
    </div>
  );
}
