"use client";

import { useEffect, useState, useMemo } from "react";
import { useUrlParams, useUrlSync } from "@/lib/use-url-state";
import { pct } from "@/lib/formatters";
import StarButton from "@/components/ui/StarButton";
import Tag from "@/components/ui/Tag";
import EmptyState from "@/components/ui/EmptyState";
import { DataTable, SortTh, Th, StockIdent, Price, Change } from "@/components/ui/Table";
import type { DirectoryItem, DirectoryWarnKey, DirectoryWarning } from "@/lib/api";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import { sectorBn } from "@/lib/bn";

/**
 * The free company list (/stocks, 2026-12-06): every DSE company with public
 * facts only, and at most one warning built from public facts. No score, no
 * group word, no rank: our grade is Premium on every list (the ranking).
 */
type SortCol = "code" | "name" | "sector" | "cat" | "ltp" | "chg" | "mcap" | "pe" | "yld";
type WarnView = "all" | "hide" | "only";

const CATEGORIES = ["A", "B", "N", "Z"] as const;
const SORT_COLS: SortCol[] = ["code", "name", "sector", "cat", "ltp", "chg", "mcap", "pe", "yld"];
const TEXT_COLS: SortCol[] = ["code", "name", "sector", "cat"];
// Lowest first reads naturally for years of profit; biggest first for the rest.
const LOW_FIRST: SortCol[] = ["pe"];
const DEFAULT_SORT: SortCol = "mcap";
const COL_COUNT = 10;

export const BAD_WARNS: DirectoryWarnKey[] = ["z_category", "going_concern"];

function fmtCrore(v: number | null, bn: boolean): string {
  if (v == null) return "—";
  const n = v >= 100 ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1);
  return bn ? `৳${n} কোটি` : `৳${n} cr`;
}

export default function StocksTable({ items, warnings }: { items: DirectoryItem[]; warnings: DirectoryWarning[] }) {
  const { lang } = useLang();
  const bn = lang === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const [search, setSearch] = useState("");
  const [activeSector, setActiveSector] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [warnView, setWarnView] = useState<WarnView>("all");
  const [sortCol, setSortCol] = useState<SortCol>(DEFAULT_SORT);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const warnWord = useMemo(() => {
    const m = new Map<string, DirectoryWarning>();
    for (const w of warnings) m.set(w.key, w);
    return m;
  }, [warnings]);

  const sectors = useMemo(() => {
    const s = new Set<string>();
    for (const i of items) if (i.sector) s.add(i.sector);
    return Array.from(s).sort();
  }, [items]);

  // ---- URL ⇄ state: ?q=…&sector=…&cat=A&warn=hide&sort=pe&dir=asc ----
  const urlParams = useUrlParams();
  const [urlReady, setUrlReady] = useState(false);
  useEffect(() => {
    if (!urlParams) return;
    const q = urlParams.get("q");
    if (q) setSearch(q);
    const sec = urlParams.get("sector");
    if (sec && sectors.includes(sec)) setActiveSector(sec);
    const cat = urlParams.get("cat");
    if (cat && (CATEGORIES as readonly string[]).includes(cat)) setActiveCategory(cat);
    const w = urlParams.get("warn");
    if (w === "hide" || w === "only") setWarnView(w);
    const sort = urlParams.get("sort");
    if (sort && (SORT_COLS as string[]).includes(sort)) setSortCol(sort as SortCol);
    const dir = urlParams.get("dir");
    if (dir === "asc" || dir === "desc") setSortDir(dir);
    setUrlReady(true);
  }, [urlParams, sectors]);
  const isDefaultSort = sortCol === DEFAULT_SORT && sortDir === "desc";
  useUrlSync(
    {
      q: search.trim() || null,
      sector: activeSector,
      cat: activeCategory,
      warn: warnView === "all" ? null : warnView,
      sort: isDefaultSort ? null : sortCol,
      dir: isDefaultSort ? null : sortDir,
    },
    urlReady
  );

  function handleSort(col: SortCol) {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir(TEXT_COLS.includes(col) || LOW_FIRST.includes(col) ? "asc" : "desc");
    }
  }

  const filtered = useMemo(() => {
    let r = [...items];
    const q = search.trim().toLowerCase();
    if (q) r = r.filter((i) => i.code.toLowerCase().includes(q) || (i.name ?? "").toLowerCase().includes(q));
    if (activeSector) r = r.filter((i) => i.sector === activeSector);
    if (activeCategory) r = r.filter((i) => i.cat === activeCategory);
    if (warnView === "hide") r = r.filter((i) => !i.warn);
    if (warnView === "only") r = r.filter((i) => !!i.warn);

    r.sort((a, b) => {
      const av: string | number | null = a[sortCol] ?? null;
      const bv: string | number | null = b[sortCol] ?? null;
      // Missing values sort last whichever direction is picked.
      if (av === null && bv === null) return a.code.localeCompare(b.code);
      if (av === null) return 1;
      if (bv === null) return -1;
      const cmp = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv) : (av as number) - (bv as number);
      return (sortDir === "asc" ? cmp : -cmp) || a.code.localeCompare(b.code);
    });
    return r;
  }, [items, search, activeSector, activeCategory, warnView, sortCol, sortDir]);

  const warnCount = useMemo(() => items.filter((i) => i.warn).length, [items]);
  const th = { active: sortCol, dir: sortDir, onSort: handleSort };

  return (
    <div className="pb-8">
      <div className="dt-toolbar">
        <input
          className="dt-search"
          type="search"
          placeholder={L("Search code or company…", "কোড বা কোম্পানির নাম লিখুন…")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={L("Search companies", "কোম্পানি খুঁজুন")}
        />

        <select
          className="dt-select"
          value={activeSector ?? ""}
          onChange={(e) => setActiveSector(e.target.value || null)}
          aria-label={L("Filter by sector", "সেক্টর বাছুন")}
        >
          <option value="">{L("All sectors", "সব সেক্টর")}</option>
          {sectors.map((s) => (
            <option key={s} value={s}>{bn ? sectorBn(s) : s}</option>
          ))}
        </select>

        <select
          className="dt-select"
          value={warnView}
          onChange={(e) => setWarnView(e.target.value as WarnView)}
          aria-label={L("Warnings", "সতর্কতা")}
        >
          <option value="all">{L("All companies", "সব কোম্পানি")}</option>
          <option value="hide">{L(`Hide the ${warnCount} with a warning`, `সতর্কতাসহ ${warnCount}টি বাদ দিন`)}</option>
          <option value="only">{L(`Only the ${warnCount} with a warning`, `শুধু সতর্কতাসহ ${warnCount}টি`)}</option>
        </select>

        <div className="dt-pills" role="group" aria-label={L("Market category", "ক্যাটাগরি")}>
          <button
            type="button"
            className={`dt-pill${activeCategory === null ? " is-active" : ""}`}
            aria-pressed={activeCategory === null}
            onClick={() => setActiveCategory(null)}
          ><T en="All" bn="সব" /></button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`dt-pill${activeCategory === cat ? " is-active" : ""}`}
              aria-pressed={activeCategory === cat}
              aria-label={L(`Category ${cat}`, `${cat} ক্যাটাগরি`)}
              onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
            >{cat}</button>
          ))}
        </div>

        <span className="dt-count" aria-live="polite">
          <T en={`${filtered.length} companies`} bn={`${filtered.length}টি কোম্পানি`} />
        </span>
      </div>

      <DataTable>
        <thead>
          <tr>
            <Th align="right">#</Th>
            <Th srLabel={L("Watchlist", "ওয়াচলিস্ট")} />
            <SortTh col="code"   label={<T en="Company" bn="কোম্পানি" />} {...th} />
            <SortTh col="sector" label={<T en="Sector" bn="সেক্টর" />} {...th} secondary />
            <SortTh col="cat"    label={<T en="Cat" bn="ক্যাটাগরি" />} {...th} />
            <SortTh col="ltp"    label={<T en="Price" bn="দাম" />} {...th} align="right" />
            <SortTh col="chg"    label={<T en="Today" bn="আজ" />} {...th} align="right" />
            <SortTh col="mcap"   label={<T en="Size" bn="আকার" />} {...th} align="right" />
            <SortTh col="pe"     label={<T en="P/E" bn="পিই" />} {...th} align="right" />
            <SortTh col="yld"    label={<T en="Yield" bn="ইল্ড" />} {...th} align="right" />
          </tr>
        </thead>
        <tbody>
          {filtered.map((item, idx) => {
            const w = item.warn ? warnWord.get(item.warn) : null;
            return (
              <tr key={item.code}>
                <td data-cell="rank">{idx + 1}</td>
                <td data-cell="star"><StarButton code={item.code} /></td>
                <td data-cell="ident">
                  <StockIdent code={item.code} name={item.name} />
                  {w && (
                    <span className="sd-warn">
                      <Tag tone={BAD_WARNS.includes(w.key) ? "bad" : "warn"}>
                        <T en={w.en} bn={w.bn} />
                      </Tag>
                    </span>
                  )}
                </td>
                <td data-secondary className="dt-muted">
                  {item.sector ? <T en={item.sector} bn={sectorBn(item.sector)} /> : "—"}
                </td>
                <td data-cell="meta" data-label={L("Cat", "ক্যাটাগরি")} className="dt-muted">{item.cat ?? "—"}</td>
                <td data-cell="price" className="dt-num"><Price value={item.ltp} /></td>
                <td data-cell="change" className="dt-num"><Change value={item.chg} /></td>
                <td data-cell="meta" data-label={L("Size", "আকার")} className="dt-num nums">{fmtCrore(item.mcap, bn)}</td>
                <td data-cell="meta" data-label={L("P/E", "পিই")} className="dt-num nums">{item.pe != null ? item.pe.toFixed(1) : "—"}</td>
                <td data-cell="meta" data-label={L("Yield", "ইল্ড")} className="dt-num nums">{item.yld != null ? pct(item.yld, 1) : "—"}</td>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={COL_COUNT} className="dt-empty">
                <EmptyState
                  variant="bare"
                  title={<T en="No company matches your filters" bn="এই ফিল্টারে কোনো কোম্পানি মিলছে না" />}
                  message={<T en="Try a shorter search, or clear the filters." bn="আরও ছোট করে খুঁজুন, অথবা ফিল্টারগুলো মুছে দেখুন।" />}
                />
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </div>
  );
}
