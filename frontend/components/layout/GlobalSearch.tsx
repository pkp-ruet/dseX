"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getInsightScores } from "@/lib/api";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import { ALL_PAGES } from "@/lib/places";
import { COMPARE_PATH, MAX_COMPARE, compareHref, joinBn, joinEn, shortName } from "@/lib/compare";
import { trackEvent } from "@/lib/track";
import { readRecentStocks } from "@/lib/recent-stocks";
import { changePct, changeTone } from "@/lib/formatters";

interface Company {
  trading_code: string;
  company_name: string | null;
  change_pct?: number | null;
}

/** Recently opened shares shown when the search opens empty (2026-12-06). */
const RECENT_SHOWN = 6;

/**
 * Page shortcuts — so typing "market" or "dividend" finds the page, not just
 * a stock whose name happens to contain the word. Matched on the label and
 * on plain keywords a reader might type (English + a few Bengali), shown above
 * the stock matches, at most three.
 */
interface PageShortcut {
  href: string;
  label: string;
  labelBn: string;
  sub: string;
  subBn: string;
  keys: string[];
}

/**
 * Names and lines come from the map (lib/places.ts, 2026-11-20) so a page is
 * called the same thing here as in the menu. Only the keywords live here.
 * Folded pages (trending, today's news, all stocks, price alerts) are found
 * through their owner's keywords.
 */
const PAGE_KEYS: Record<string, string[]> = {
  today: [
    "market", "today", "dse today", "analysis", "mood", "up or down", "dsex", "index", "movers", "gainers",
    "losers", "news", "notices", "trending", "hot", "popular", "share bazar", "bazar",
    "বাজার", "বিশ্লেষণ", "আজ", "আজকের", "শেয়ার বাজার", "খবর", "আলোচিত",
  ],
  results: ["result", "results", "quarter", "quarterly", "earnings", "eps", "profit", "q1", "q2", "q3", "annual",
    "ফল", "আর্থিক ফল", "প্রান্তিক", "মুনাফা"],
  calendar: ["dividend", "record date", "agm", "cash", "calendar", "dates", "board meeting", "results meeting",
    "ডিভিডেন্ড", "রেকর্ড ডেট", "ক্যালেন্ডার", "তারিখ", "এজিএম"],
  sectors: ["sector", "industry", "industries", "সেক্টর"],
  buylist: ["buy", "buy list", "buy signal", "signals", "what to buy", "best shares", "best stocks", "undervalued",
    "কেনার তালিকা", "কী কিনব", "কোন শেয়ার কিনব", "সিগন্যাল"],
  builder: ["portfolio builder", "build portfolio", "build a portfolio", "invest", "invest money", "how to invest",
    "1 lakh", "lakh", "plan", "where to invest", "বিনিয়োগ", "টাকা", "পোর্টফোলিও বানান", "কোথায় বিনিয়োগ"],
  companies: ["all stocks", "all shares", "all companies", "company list", "share price", "prices", "price list",
    "a to z", "z category", "সব শেয়ার", "সব কোম্পানি", "শেয়ারের দাম", "শেয়ারদর"],
  ranking: ["ranking", "rank", "top stocks", "strongest", "best companies", "score", "র‍্যাঙ্কিং", "স্কোর", "সেরা কোম্পানি"],
  lists: ["lists", "list", "screener", "screen", "filter", "find", "cheap", "low pe", "pe", "pb", "book value",
    "high dividend", "yield", "market cap", "growing", "52 week", "52-week", "near low", "near high",
    "তালিকা", "বাছাই", "স্ক্রিনার", "সস্তা", "লভ্যাংশ"],
  compare: ["compare", "comparison", "vs", "versus", "side by side", "which is better", "better share",
    "তুলনা", "পাশাপাশি", "কোনটা ভালো"],
  research: ["insights", "research", "report", "reports", "risk", "auditor", "qualified", "going concern",
    "results season", "owners", "গবেষণা", "ঝুঁকি", "নিরীক্ষক", "রিপোর্ট"],
  portfolio: ["portfolio", "holdings", "my stocks", "my shares", "profit", "loss", "পোর্টফোলিও", "আমার শেয়ার"],
  shares: ["my shares", "watchlist", "watch", "follow", "watch rules", "rules", "watch this share", "alert", "alerts",
    "price alert", "target", "tell me when", "আমার শেয়ার", "ওয়াচলিস্ট", "নিয়ম", "নজর", "অ্যালার্ট", "প্রাইস অ্যালার্ট"],
  updates: ["notification", "notifications", "inbox", "bell", "updates", "নোটিফিকেশন", "আপডেট"],
  foryou: ["for you", "based on", "picked", "picks", "similar", "like my shares", "discover", "explore",
    "recommend", "recommendation", "suggest", "watch next", "ideas", "আপনার জন্য", "বাছাই", "মতো শেয়ার", "পরামর্শ"],
  guides: ["learn", "guide", "guides", "beginner", "how to", "tutorial", "blog", "শিখুন", "গাইড", "নতুন"],
  about: ["about", "how we score", "method", "grade", "methodology", "পদ্ধতি", "গ্রেড", "আমাদের সম্পর্কে"],
};

const PAGES: PageShortcut[] = [
  ...ALL_PAGES.map((p) => ({
    href: p.href,
    label: p.name.en,
    labelBn: p.name.bn,
    sub: p.line.en,
    subBn: p.line.bn,
    keys: PAGE_KEYS[p.key] ?? [],
  })),
  {
    href: "/blog",
    label: "Bangla blog",
    labelBn: "বাংলা ব্লগ",
    sub: "Beginner guides in Bengali",
    subBn: "নতুনদের জন্য বাংলায় গাইড",
    keys: ["bangla", "blog", "ব্লগ", "বাংলা"],
  },
  {
    href: "/premium",
    label: "Premium",
    labelBn: "প্রিমিয়াম",
    sub: "What Premium adds, and the plans",
    subBn: "প্রিমিয়ামে কী আছে, আর প্ল্যান",
    keys: ["premium", "plan", "plans", "price", "pay", "bkash", "nagad", "subscribe", "upgrade", "প্রিমিয়াম", "প্ল্যান", "বিকাশ", "নগদ"],
  },
];

const MAX_PAGES = 3;

function pageMatches(q: string): PageShortcut[] {
  const lower = q.trim().toLowerCase();
  if (lower.length < 2) return [];
  return PAGES.filter(
    (p) =>
      (lower.length >= 3 ? p.label.toLowerCase().includes(lower) : p.label.toLowerCase().startsWith(lower)) ||
      (lower.length >= 3 ? p.labelBn.includes(lower) : p.labelBn.startsWith(lower)) ||
      // Two letters (a code like "GP" or "RE…") only match a whole keyword,
      // so short codes still lead with shares, not pages.
      p.keys.some((k) => k === lower || (lower.length >= 3 && k.includes(lower)) || (k.length >= 3 && lower.includes(k))),
  ).slice(0, MAX_PAGES);
}

type Item =
  | { kind: "page"; href: string; label: string; labelBn: string; sub: string; subBn: string }
  | { kind: "stock"; code: string; name: string | null; chg?: number | null; recent?: boolean }
  | { kind: "compare"; codes: string[]; names: (string | null)[] };

/**
 * "GP vs ROBI" (2026-11-25, Compare moved onto the shares): a query with
 * "vs", "versus", "বনাম" or a comma between shares, or two or more exact
 * trading codes ("gp robi"), is a comparison. The parts are split here; the
 * component resolves each to a company.
 */
const VS_TEST = /\s(?:vs\.?|versus|বনাম)(?=\s|$)|,/i;
const VS_SPLIT = /\s+(?:vs\.?|versus|বনাম)(?=\s|$)\s*|\s*,\s*/i;

function compareParts(raw: string, isCode: (s: string) => boolean): string[] | null {
  const q = raw.trim();
  if (!q) return null;
  if (VS_TEST.test(` ${q}`)) {
    const parts = q.split(VS_SPLIT).map((s) => s.trim());
    return parts.length >= 2 ? parts.slice(0, MAX_COMPARE) : null;
  }
  const toks = q.split(/\s+/);
  return toks.length >= 2 && toks.every(isCode) ? toks.slice(0, MAX_COMPARE) : null;
}

const OPEN_EVENT = "dsex:open-search";

export function openGlobalSearch() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
}

export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [navLabel, setNavLabel] = useState<string | null>(null);
  // The shares opened lately on this device, read each time the search opens.
  const [recent, setRecent] = useState<string[]>([]);
  const { bn } = useLang();
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // Listen for global open event
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // Keyboard: "/" (when not typing) or Ctrl/Cmd+K opens the search anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isK = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k";
      const isSlash = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!isK && !isSlash) return;
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (isSlash && typing) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Lazy-fetch companies on first open — once per open. Without the guard a
  // failed or empty fetch flipped `loading` back and re-fired the effect in a
  // loop, re-requesting the whole scores payload every second or two.
  const fetchTriedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      fetchTriedRef.current = false;
      return;
    }
    if (companies.length > 0 || loading || fetchTriedRef.current) return;
    fetchTriedRef.current = true;
    setLoading(true);
    getInsightScores()
      .then((items) => {
        setCompanies(
          items.map((c) => ({
            trading_code: c.trading_code,
            company_name: c.company_name,
            change_pct: c.change_pct,
          }))
        );
      })
      .catch(() => {
        /* silent — search by code still works */
      })
      .finally(() => setLoading(false));
  }, [open, companies.length, loading]);

  // The recently opened shares, read fresh on every open.
  useEffect(() => {
    if (open) setRecent(readRecentStocks().slice(0, RECENT_SHOWN));
  }, [open]);

  // Auto-focus on open & lock body scroll
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Reset query when closing
  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(-1);
    }
  }, [open]);

  const close = useCallback(() => setOpen(false), []);

  const getSuggestions = useCallback(
    (q: string): Company[] => {
      if (q.length < 1) return [];
      const lower = q.toLowerCase();
      return companies
        .filter(
          (c) =>
            c.trading_code.toLowerCase().includes(lower) ||
            (c.company_name && c.company_name.toLowerCase().includes(lower))
        )
        .slice(0, 10);
    },
    [companies]
  );

  const byCode = useMemo(() => new Map(companies.map((c) => [c.trading_code.toUpperCase(), c])), [companies]);

  /** One part of "GP vs ROBI" → the company it most likely means. */
  const bestMatch = useCallback(
    (part: string): Company | null => {
      const p = part.trim().toLowerCase();
      if (p.length < 1) return null;
      const exact = byCode.get(p.toUpperCase());
      if (exact) return exact;
      if (p.length < 2) return null;
      return (
        companies.find((c) => c.trading_code.toLowerCase().startsWith(p)) ??
        companies.find((c) => (c.company_name ?? "").toLowerCase().startsWith(p)) ??
        getSuggestions(p)[0] ??
        null
      );
    },
    [byCode, companies, getSuggestions],
  );

  /** "GP vs ROBI": the whole comparison first, then the last part's other
   *  matches, each completing the comparison ("GP vs ro" → GP and ROBI). */
  const compareItems = useMemo<Item[] | null>(() => {
    const parts = compareParts(query, (s) => byCode.has(s.toUpperCase()));
    if (!parts) return null;
    const done: Company[] = [];
    for (const part of parts.slice(0, -1)) {
      const c = bestMatch(part);
      if (c && !done.some((d) => d.trading_code === c.trading_code)) done.push(c);
    }
    const last = parts[parts.length - 1];
    const lastPick = bestMatch(last);
    const lastMatches = last.trim().length >= 1 ? getSuggestions(last.trim()) : [];
    const ends = [lastPick, ...lastMatches].filter(
      (c, i, all): c is Company =>
        !!c && !done.some((d) => d.trading_code === c.trading_code) && all.findIndex((x) => x?.trading_code === c.trading_code) === i,
    );
    const out: Item[] = [];
    const seen = new Set<string>();
    const add = (list: Company[]) => {
      if (list.length < 2) return;
      const codes = list.map((c) => c.trading_code.toUpperCase());
      const key = codes.join(",");
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ kind: "compare", codes, names: list.map((c) => c.company_name) });
    };
    if (ends.length === 0) add(done);
    for (const c of ends.slice(0, 5)) add([...done, c]);
    return out;
  }, [query, byCode, bestMatch, getSuggestions]);

  // Pages first, then stocks — one flat list so arrow keys walk both. A
  // comparison ("GP vs ROBI") lists only the comparisons it could mean.
  const items = useMemo<Item[]>(() => {
    // Nothing typed yet: the shares opened lately, so arrow keys walk them too.
    if (!query.trim()) {
      return recent.map<Item>((code) => {
        const c = byCode.get(code);
        return { kind: "stock", code, name: c?.company_name ?? null, chg: c?.change_pct ?? null, recent: true };
      });
    }
    if (compareItems) return compareItems;
    const pages = pageMatches(query).map<Item>((p) => ({
      kind: "page",
      href: p.href,
      label: p.label,
      labelBn: p.labelBn,
      sub: p.sub,
      subBn: p.subBn,
    }));
    const stocks = getSuggestions(query).map<Item>((c) => ({ kind: "stock", code: c.trading_code, name: c.company_name }));
    return [...pages, ...stocks];
  }, [query, getSuggestions, compareItems, recent, byCode]);

  const go = useCallback(
    (item: Item) => {
      const href =
        item.kind === "page" ? item.href : item.kind === "compare" ? compareHref(item.codes) : `/stock/${item.code.toUpperCase()}`;
      if (item.kind === "compare") trackEvent("search_compare", { n: item.codes.length });
      if (item.kind === "stock" && item.recent) trackEvent("search_recent_tap");
      setNavLabel(
        item.kind === "page"
          ? bn ? item.labelBn : item.label
          : item.kind === "compare"
            ? item.codes.join(" · ")
            : item.code.toUpperCase(),
      );
      // Keep the overlay up and show a loading state instead of freezing on
      // the current view; isPending stays true until the destination is ready.
      startTransition(() => {
        router.push(href);
      });
    },
    [router]
  );

  // Once the navigation settles, dismiss the search modal.
  useEffect(() => {
    if (!pending && navLabel) {
      close();
      setNavLabel(null);
    }
  }, [pending, navLabel, close]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && items[activeIndex]) {
        go(items[activeIndex]);
      } else if (items.length > 0) {
        go(items[0]);
      } else if (companies.length === 0 && /^[A-Za-z0-9&.-]{2,15}$/.test(query.trim())) {
        // The company list didn't load: a typed code is the reader's best
        // guess, so open it. With the list loaded, no match means no such
        // share, and Enter stays put instead of opening a 404.
        go({ kind: "stock", code: query.trim().toUpperCase(), name: null });
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  if (!open) return null;

  // While the destination loads, replace the search panel with a loading card
  // so the user gets instant feedback instead of a frozen screen.
  if (pending && navLabel) {
    return (
      <div className="global-search-overlay" role="status" aria-live="polite">
        <div className="global-search-panel">
          <div className="nav-loading-card nav-loading-card--panel">
            <div className="nav-loading-spinner" aria-hidden="true" />
            <div className="nav-loading-label">
              {bn ? (
                <>
                  <span className="nav-loading-code">{navLabel}</span> খোলা হচ্ছে…
                </>
              ) : (
                <>
                  Opening <span className="nav-loading-code">{navLabel}</span>…
                </>
              )}
            </div>
            <div className="nav-loading-sub">
              <T en="Loading the latest data" bn="সর্বশেষ তথ্য আনা হচ্ছে" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="global-search-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={bn ? "শেয়ার আর পেজ খুঁজুন" : "Search stocks and pages"}
    >
      <div className="global-search-panel">
        <div className="search-bar-box search-bar-open">
          <svg className="search-bar-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            className="search-bar-input"
            type="text"
            placeholder={bn ? "শেয়ার বা কোম্পানি খুঁজুন…" : "Search a stock or company…"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-label={bn ? "কোম্পানি আর পেজ খুঁজুন" : "Search companies and pages"}
            aria-autocomplete="list"
            aria-expanded={items.length > 0}
            aria-controls="global-search-listbox"
            aria-activedescendant={
              activeIndex >= 0 ? `global-search-option-${activeIndex}` : undefined
            }
          />
          <button
            className="global-search-close"
            onClick={close}
            aria-label={bn ? "খোঁজা বন্ধ করুন" : "Close search"}
            type="button"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </div>

        {query.trim() !== "" && items.length > 0 ? (
          <ul
            id="global-search-listbox"
            className="search-suggestions global-search-suggestions"
            role="listbox"
          >
            {items.map((it, i) => (
              <li
                key={it.kind === "page" ? it.href : it.kind === "compare" ? `cmp-${it.codes.join(",")}` : it.code}
                id={`global-search-option-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                className={`search-suggestion-item${
                  i === activeIndex ? " search-suggestion-active" : ""
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(it);
                }}
                onMouseEnter={() => setActiveIndex(i)}
              >
                {it.kind === "page" ? (
                  <>
                    <span className="search-suggestion-code">
                      <T en={it.label} bn={it.labelBn} />
                    </span>
                    <span className="search-suggestion-name">
                      <T en={it.sub} bn={it.subBn} />
                    </span>
                    <span className="search-suggestion-tag">
                      <T en="Page" bn="পেজ" />
                    </span>
                  </>
                ) : it.kind === "compare" ? (
                  <>
                    <span className="search-suggestion-code">
                      <T en={`Compare ${joinEn(it.codes)}`} bn={`${joinBn(it.codes)} তুলনা`} />
                    </span>
                    <span className="search-suggestion-name">
                      {it.names.map((n, j) => shortName(n, it.codes[j])).join(" · ")}
                    </span>
                    <span className="search-suggestion-tag">
                      <T en="Compare" bn="তুলনা" />
                    </span>
                  </>
                ) : (
                  <>
                    <span className="search-suggestion-code">{it.code}</span>
                    {it.name && <span className="search-suggestion-name">{it.name}</span>}
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : query.length > 0 ? (
          <div className="global-search-empty">
            {loading ? (
              <T en="Loading companies…" bn="কোম্পানির তালিকা আনা হচ্ছে…" />
            ) : compareItems ? (
              <T
                en="Type the other share's code or name to compare, for example GP vs ROBI."
                bn="তুলনা করতে অন্য শেয়ারের কোড বা নাম লিখুন, যেমন GP vs ROBI।"
              />
            ) : (
              <T
                en="No share or page matches that. Try the trading code (for example GP) or the company's name in English."
                bn="এ নামে কোনো শেয়ার বা পেজ পাওয়া যায়নি। ট্রেডিং কোড (যেমন GP) বা কোম্পানির ইংরেজি নাম লিখে দেখুন।"
              />
            )}
          </div>
        ) : (
          <div className="global-search-hint">
            {items.length > 0 && (
              <div className="global-search-recent">
                <p className="global-search-recent-h" id="global-search-recent-h">
                  <T en="Recently opened" bn="সম্প্রতি দেখেছেন" />
                </p>
                <ul id="global-search-listbox" role="listbox" aria-labelledby="global-search-recent-h">
                  {items.map((it, i) =>
                    it.kind === "stock" ? (
                      <li
                        key={it.code}
                        id={`global-search-option-${i}`}
                        role="option"
                        aria-selected={i === activeIndex}
                        className={`global-search-recent-row${i === activeIndex ? " search-suggestion-active" : ""}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          go(it);
                        }}
                        onMouseEnter={() => setActiveIndex(i)}
                      >
                        <span className="global-search-recent-ic" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" />
                          </svg>
                        </span>
                        <span className="global-search-recent-text">
                          <span className="global-search-recent-code">{it.code}</span>
                          {it.name && <span className="global-search-recent-name">{it.name}</span>}
                        </span>
                        {it.chg != null && (
                          <span className={`global-search-recent-chg nums ${changeTone(it.chg)}`}>{changePct(it.chg)}</span>
                        )}
                      </li>
                    ) : null,
                  )}
                </ul>
              </div>
            )}
            <T
              en={
                <>
                  Type a code (for example <strong>GP</strong> or <strong>BATBC</strong>), a company name, or a
                  page such as <strong>market</strong> or <strong>dividend</strong>.
                </>
              }
              bn={
                <>
                  কোড (যেমন <strong>GP</strong> বা <strong>BATBC</strong>), কোম্পানির ইংরেজি নাম, অথবা{" "}
                  <strong>বাজার</strong> বা <strong>ডিভিডেন্ড</strong>-এর মতো পেজের নাম লিখুন।
                </>
              }
            />
            {/* Compare starts from search too (2026-11-25): "GP vs ROBI". */}
            <button
              type="button"
              className="global-search-tool"
              onClick={() =>
                go({
                  kind: "page",
                  href: COMPARE_PATH,
                  label: "Compare",
                  labelBn: "তুলনা",
                  sub: "",
                  subBn: "",
                })
              }
            >
              <span className="global-search-tool-ic" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 7h12l-3.5-3.5" />
                  <path d="M17 17H5l3.5 3.5" />
                </svg>
              </span>
              <span className="global-search-tool-text">
                <span className="global-search-tool-t">
                  <T en="Compare shares" bn="শেয়ার তুলনা করুন" />
                </span>
                <span className="global-search-tool-d">
                  <T en="Or type two codes, like GP vs ROBI" bn="অথবা দুটি কোড লিখুন, যেমন GP vs ROBI" />
                </span>
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
