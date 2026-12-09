"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { DateT, tx } from "@/components/stock/report/fmt";
import { KIND_TONE, type PlainNotice } from "@/components/stock/summary/shared";
import { getPriceHistory, type PricePoint } from "@/lib/api";
import { KIND_WORD, type NoticeKind } from "@/lib/market-notices";
import type { AnalysisChange } from "@/lib/stock-report";

type Filter = "all" | "results" | "dividend" | "owners" | "warnings" | "ours";

const FILTER_OF: Partial<Record<NoticeKind, Filter>> = {
  results: "results",
  board: "results",
  dividend: "dividend",
  record: "dividend",
  agm: "dividend",
  insider: "owners",
  auditor: "warnings",
  category: "warnings",
  visit: "warnings",
  rating: "warnings",
};

const FILTERS: { key: Filter; en: string; bn: string }[] = [
  { key: "all", en: "All", bn: "সব" },
  { key: "results", en: "Results", bn: "আর্থিক ফল" },
  { key: "dividend", en: "Dividend", bn: "ডিভিডেন্ড" },
  { key: "owners", en: "Owners", bn: "মালিকানা" },
  { key: "warnings", en: "Warnings", bn: "সতর্কতা" },
  { key: "ours", en: "Our analysis", bn: "আমাদের বিশ্লেষণ" },
];

const MON_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

/** Which of our analysis's changes explains a notice ("What it means"). */
const MEANS_KIND: Partial<Record<NoticeKind, AnalysisChange["kind"]>> = { results: "results", dividend: "dividend" };

const SHOWN = 12;
const AFTER_DAYS = 3;
const MATCH_DAYS = 3;
const daysApart = (a: string, b: string) => Math.abs(Date.parse(b) - Date.parse(a)) / 86_400_000;

type Item =
  | { type: "notice"; date: string; n: PlainNotice; means: AnalysisChange | null }
  | { type: "ours"; date: string; c: AnalysisChange };

/** The share's move over the `AFTER_DAYS` trading days from a notice (the
 *  last close before it to the close `AFTER_DAYS` days later). */
function moveAfter(prices: PricePoint[], day: string): number | null {
  const i = prices.findIndex((p) => p.date.slice(0, 10) >= day);
  if (i <= 0 || i + AFTER_DAYS - 1 >= prices.length) return null;
  const before = prices[i - 1].ltp;
  const after = prices[i + AFTER_DAYS - 1].ltp;
  if (!before || !after) return null;
  return ((after - before) / before) * 100;
}

function Notice({ it, prices, open }: { it: Extract<Item, { type: "notice" }>; prices: PricePoint[] | null; open: boolean }) {
  const [raw, setRaw] = useState(false);
  const mv = prices ? moveAfter(prices, it.date) : null;
  return (
    <li className="snw-item">
      <div className="snw-top">
        <span className="st-tag" data-tone={KIND_TONE[it.n.kind] ?? "neutral"}>{tx(KIND_WORD[it.n.kind])}</span>
        <span className="snw-day">
          <DateT iso={it.date} />
        </span>
      </div>
      <p className="snw-text">{tx(it.n.text)}</p>
      {it.means && (
        <Locked>
          <div className="snw-means">
            <b>
              <T en="What it means" bn="তাৎপর্য" />
            </b>
            {tx(it.means.text)}
          </div>
        </Locked>
      )}
      {it.means && !open && (
        <a href="#ch-premium" className="snw-lock pl-free">
          <T en="What it means · Premium" bn="তাৎপর্য · প্রিমিয়াম" />
        </a>
      )}
      {mv != null && (
        <p className="snw-after">
          <T en={`Price in the ${AFTER_DAYS} trading days after: `} bn={`পরবর্তী ${AFTER_DAYS} কার্যদিবসে দাম: `} />
          <b className="nums" data-up={mv >= 0 ? "1" : "0"}>
            {mv >= 0 ? (
              <T en={`up ${mv.toFixed(1)}%`} bn={`${mv.toFixed(1)}% বেড়েছে`} />
            ) : (
              <T en={`down ${Math.abs(mv).toFixed(1)}%`} bn={`${Math.abs(mv).toFixed(1)}% কমেছে`} />
            )}
          </b>
        </p>
      )}
      <button type="button" className="snw-raw-btn" aria-expanded={raw} onClick={() => setRaw((v) => !v)}>
        {raw ? <T en="Hide DSE's words" bn="ডিএসইর লেখা লুকান" /> : <T en="See DSE's own words" bn="ডিএসইর মূল লেখা দেখুন" />}
      </button>
      {raw && (
        <div className="snw-raw" lang="en">
          <b>{it.n.title}</b>
          {it.n.body && <p>{it.n.body}</p>}
        </div>
      )}
    </li>
  );
}

/**
 * The News tab (2026-12-07): every DSE notice on the share as one plain
 * sentence, newest first by month, with the price over the three trading days
 * after it and DSE's own words one tap away (free). "What it means" under a
 * result or a dividend and the changes in our view are Premium. The next
 * results date sits on top. Prices are fetched only once the tab is opened.
 */
export default function StockNews({
  code,
  items: notices,
  changes,
  today,
}: {
  code: string;
  items: PlainNotice[];
  changes: AnalysisChange[];
  today: string | null;
}) {
  const open = usePremiumOpen();
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(SHOWN);
  const [prices, setPrices] = useState<PricePoint[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Fetch prices the first time the tab is on screen (a hidden tab never is).
  useEffect(() => {
    const el = box.current;
    if (!el || prices) return;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      getPriceHistory(code, "1y")
        .then((rows) => setPrices(rows.filter((r) => r.ltp != null && r.ltp > 0)))
        .catch(() => setPrices([]));
    });
    io.observe(el);
    return () => io.disconnect();
  }, [code, prices]);

  const all: Item[] = useMemo(() => {
    const used = new Set<AnalysisChange>();
    // A change belongs to a notice only when it came within MATCH_DAYS of it.
    // Any later change used to qualify, so April's "Q3 Financials" notice took
    // October's yearly results (which DSE posts inside the dividend notice) and
    // a full year read as third-quarter results (UPGDCL, OLYMPIC; 2026-12-09).
    // A dividend notice also claims that same-day yearly results change.
    const near = (c: AnalysisChange, n: PlainNotice) => c.date >= n.date && daysApart(n.date, c.date) <= MATCH_DAYS;
    const out: Item[] = notices.map((n) => {
      const want = MEANS_KIND[n.kind];
      const kinds: AnalysisChange["kind"][] = !want ? [] : want === "dividend" ? ["dividend", "results"] : [want];
      let means: AnalysisChange | null = null;
      for (const k of kinds) {
        means = changes.find((c) => c.kind === k && !used.has(c) && near(c, n)) ?? null;
        if (means) break;
      }
      if (means) used.add(means);
      return { type: "notice", date: n.date, n, means };
    });
    // Our view's own changes are Premium: a reader without it never gets an
    // empty row for them.
    if (open) {
      for (const c of changes) {
        if (!used.has(c)) out.push({ type: "ours", date: c.date, c });
      }
    }
    out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return out;
  }, [notices, changes, open]);

  const shown = all.filter((it) =>
    filter === "all" ? true : filter === "ours" ? it.type === "ours" || (it.type === "notice" && it.means) : it.type === "notice" && FILTER_OF[it.n.kind] === filter,
  );
  const counts = (f: Filter) =>
    all.filter((it) =>
      f === "all" ? true : f === "ours" ? it.type === "ours" || (it.type === "notice" && it.means) : it.type === "notice" && FILTER_OF[it.n.kind] === f,
    ).length;


  // Month headings over the list.
  const groups: { key: string; items: Item[] }[] = [];
  for (const it of shown.slice(0, limit)) {
    const k = it.date.slice(0, 7);
    if (!groups.length || groups[groups.length - 1].key !== k) groups.push({ key: k, items: [] });
    groups[groups.length - 1].items.push(it);
  }

  return (
    <div className="st-stack" ref={box} id="news">
      <span id="stock-news" className="stock-anchor block" aria-hidden="true" />
      <section className="st-card" aria-labelledby="snw-t">
        <h2 id="snw-t" className="st-h">
          <T en="What the company told DSE" bn="কোম্পানি ডিএসইকে যা জানিয়েছে" />
        </h2>
        <p className="st-lead">
          <T en="Every notice in plain words. Tap to see DSE's own words." bn="প্রতিটি নোটিশ সহজ ভাষায়। ডিএসইর মূল লেখা দেখতে ট্যাপ করুন।" />
        </p>
        <div className="st-chips" role="group" aria-label="Filter">
          {FILTERS.filter((f) => (f.key === "ours" ? open && counts("ours") > 0 : f.key === "all" || counts(f.key) > 0)).map((f) => (
            <button
              key={f.key}
              type="button"
              className="st-chip"
              aria-pressed={filter === f.key}
              onClick={() => {
                setFilter(f.key);
                setLimit(SHOWN);
              }}
            >
              <T en={f.en} bn={f.bn} />
              <span className="st-chip-n">{counts(f.key)}</span>
            </button>
          ))}
        </div>
        {!all.length && (
          <p className="st-lead">
            <T en="No notices from this company in the last year." bn="গত এক বছরে এই কোম্পানির কোনো নোটিশ নেই।" />
          </p>
        )}
        {groups.map((g) => {
          const [y, m] = g.key.split("-").map(Number);
          return (
            <div key={g.key} className="snw-month">
              <h3 className="snw-m">
                <T en={`${MON_EN[m - 1]} ${y}`} bn={`${MON_BN[m - 1]} ${y}`} />
              </h3>
              <ul className="snw-list">
                {g.items.map((it, i) =>
                  it.type === "notice" ? (
                    <Notice key={i} it={it} prices={prices} open={open} />
                  ) : (
                    <li key={i} className="snw-item snw-ours">
                      <Locked>
                        <div className="snw-top">
                          <span className="st-tag" data-tone="info">
                            <T en="Our analysis" bn="আমাদের বিশ্লেষণ" />
                          </span>
                          <span className="snw-day">
                            <DateT iso={it.date} />
                          </span>
                        </div>
                        <p className="snw-text">{tx(it.c.text)}</p>
                      </Locked>
                    </li>
                  ),
                )}
              </ul>
            </div>
          );
        })}
        {shown.length > limit && (
          <button type="button" className="st-showmore" onClick={() => setLimit((l) => l + SHOWN)}>
            <T en={`Show ${Math.min(SHOWN, shown.length - limit)} more`} bn={`আরও ${Math.min(SHOWN, shown.length - limit)}টি দেখুন`} />
          </button>
        )}
        <p className="st-source">
          <T en="From DSE's news for this company." bn="সূত্র: ডিএসইতে প্রকাশিত কোম্পানির খবর।" />
        </p>
      </section>
    </div>
  );
}
