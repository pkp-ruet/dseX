"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import AllocationChart from "./AllocationChart";
import SectorBreakdownChart from "./SectorBreakdownChart";
import DividendIncomeCard from "./DividendIncomeCard";
import MoneyMadeCard from "./MoneyMadeCard";
import SectionBoundary from "@/components/ui/SectionBoundary";
import { IconChevronDown } from "@/components/ui/icons";
import { takaGroup } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import type { DividendCalendarData, DividendsUpcoming, DividendYear, PortfolioSettings, ScoreItem } from "@/lib/api";
import type { AnalysisLang, ComputedRow, PortfolioAnalysis } from "@/lib/portfolio-analysis";
import type { MoneyMade } from "@/lib/portfolio-ledger";

type RowKey = "share" | "business" | "dividends" | "made";

interface Row {
  key: RowKey;
  title: string;
  figure: ReactNode;
  body: ReactNode;
}

/**
 * "Your money in numbers" (2026-12-28): one card of four folded rows, each
 * with its main figure in plain sight and a labelled "Details" pill (user: a
 * bare arrow was not clear enough). `openAt` opens the row an old link names
 * (#dividends, #made).
 */
export default function MoneyRows({
  analysis,
  rows,
  priceMap,
  dividends,
  calendar,
  year,
  yearHref,
  made,
  settings,
  lang,
  onEditSettings,
  openAt,
}: {
  analysis: PortfolioAnalysis;
  rows: ComputedRow[];
  priceMap: Map<string, ScoreItem>;
  dividends: DividendsUpcoming | null;
  calendar: Pick<DividendCalendarData, "record_dates"> | null;
  /** The next 12 months' cash (null while loading, or when it couldn't load). */
  year: DividendYear | null;
  yearHref: string;
  made: MoneyMade;
  settings: PortfolioSettings;
  lang: AnalysisLang;
  onEditSettings: () => void;
  openAt?: { id: string; n: number } | null;
}) {
  const bn = lang === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const [open, setOpen] = useState<Set<RowKey>>(new Set());
  const done = useRef(0);

  useEffect(() => {
    if (!openAt || openAt.n === done.current) return;
    done.current = openAt.n;
    if (openAt.id === "dividends" || openAt.id === "made") {
      const key = openAt.id;
      setOpen((s) => new Set(s).add(key));
    }
  }, [openAt]);

  const worth = analysis.holdings.map((h) => ({ code: h.code, v: h.qty * (h.ltp ?? h.buyPrice) }));
  const sum = worth.reduce((a, h) => a + h.v, 0);
  const top = worth.reduce<{ code: string; v: number } | null>((a, h) => (!a || h.v > a.v ? h : a), null);
  const sector = analysis.sectorSpread[0];

  const list: Row[] = [];
  if (top && sum > 0) {
    const p = Math.round((top.v / sum) * 100);
    list.push({
      key: "share",
      title: L("By share", "শেয়ার অনুযায়ী"),
      figure: L(`Largest: ${top.code}, ${p}%`, `সবচেয়ে বেশি: ${top.code}, ${p}%`),
      body: <AllocationChart analysis={analysis} lang={lang} />,
    });
  }
  if (sector) {
    const p = sector.weightPct.toFixed(0);
    list.push({
      key: "business",
      title: L("By business", "ব্যবসা অনুযায়ী"),
      figure: L(`Largest: ${sector.name}, ${p}%`, `সবচেয়ে বেশি: ${sector.name}, ${p}%`),
      body: <SectorBreakdownChart analysis={analysis} lang={lang} />,
    });
  }
  list.push({
    key: "dividends",
    title: L("Dividends", "ডিভিডেন্ড"),
    figure: !year ? (
      L("Cash your shares may pay you", "শেয়ার থেকে যে নগদ আসতে পারে")
    ) : year.total > 0 ? (
      <>
        {L("About ", "প্রায় ")}
        <span className="pv">{takaGroup(year.total)}</span>
        {L(", likely in the next 12 months, before tax", ", আগামী 12 মাসে সম্ভাব্য, কর কাটার আগে")}
      </>
    ) : (
      L("None likely in the next 12 months", "আগামী 12 মাসে কোনো ডিভিডেন্ডের সম্ভাবনা দেখা যাচ্ছে না")
    ),
    body: <DividendIncomeCard rows={rows} priceMap={priceMap} dividends={dividends} calendar={calendar} yearHref={yearHref} lang={lang} />,
  });
  if (made.hasHistory) {
    const t = made.total;
    list.push({
      key: "made",
      title: L("Money made so far", "এ পর্যন্ত আপনার আয়"),
      figure:
        t == null ? (
          "—"
        ) : (
          <>
            <span className={`pv ${t > 0 ? "pf-up" : t < 0 ? "pf-down" : ""}`}>
              {t > 0 ? "+" : t < 0 ? "−" : ""}
              {takaGroup(Math.abs(t))}
            </span>
            {L(", before fees and tax", ", খরচ ও কর কাটার আগে")}
          </>
        ),
      body: <MoneyMadeCard made={made} settings={settings} lang={lang} onEditSettings={onEditSettings} bare />,
    });
  }

  function toggle(key: RowKey) {
    const willOpen = !open.has(key);
    setOpen((s) => {
      const next = new Set(s);
      if (willOpen) next.add(key);
      else next.delete(key);
      return next;
    });
    if (willOpen) trackEvent("pf_open", { what: "numbers", key });
  }

  return (
    <div className="soft-card pfm">
      {list.map((r) => {
        const on = open.has(r.key);
        const anchor = r.key === "dividends" || r.key === "made" ? r.key : undefined;
        return (
          <div key={r.key} id={anchor} className="pfm-item dash-section">
            <h3 className="pfm-h">
              <button type="button" className="pfm-row" aria-expanded={on} aria-controls={`pfm-${r.key}`} onClick={() => toggle(r.key)}>
                <span className="pfm-t">{r.title}</span>
                <span className="pfm-f">{r.figure}</span>
                <span className="pfm-pill" data-open={on ? "" : undefined}>
                  {on ? L("Close", "বন্ধ করুন") : L("Details", "বিস্তারিত")}
                  <IconChevronDown size={16} />
                </span>
              </button>
            </h3>
            <div id={`pfm-${r.key}`} className="pfm-body" hidden={!on}>
              {on && <SectionBoundary where={`portfolio:numbers:${r.key}`}>{r.body}</SectionBoundary>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
