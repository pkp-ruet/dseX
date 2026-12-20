"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { T } from "@/components/i18n/T";
import { IconChartBars, IconClipboardCheck, IconNews } from "@/components/ui/icons";
import { trackEvent } from "@/lib/track";
import { hashId, safeDecode } from "@/lib/safe";
import SectionBoundary from "@/components/ui/SectionBoundary";
import { useGlider } from "@/lib/use-glider";

export type StockTabKey = "numbers" | "view" | "updates";

export interface StockTabPanel {
  key: StockTabKey;
  body: ReactNode;
  /** A small count on the tab (Updates: new notices this week). */
  badge?: number | null;
}

const TABS: { key: StockTabKey; en: string; bn: string; icon: ReactNode }[] = [
  { key: "numbers", en: "Numbers", bn: "আর্থিক তথ্য", icon: <IconChartBars size={20} /> },
  { key: "view", en: "Analysis", bn: "এনালাইসিস", icon: <IconClipboardCheck size={20} /> },
  { key: "updates", en: "Updates", bn: "আপডেট", icon: <IconNews size={20} /> },
];

/** The hash that names a tab itself (#analysis …). */
const TAB_HASH: Record<StockTabKey, string> = { numbers: "numbers-tab", view: "analysis", updates: "updates" };
/** Older names of a tab: "Our view" became "Analysis", and Summary + News
 *  became Updates (all 2026-12-07). */
const TAB_ALIAS: Record<string, StockTabKey> = { "our-view": "view", summary: "updates", "news-tab": "updates" };

/** Which tab holds the element with this id (its panel carries `data-stock-panel`). */
function panelOf(id: string): StockTabKey | null {
  const tab = (Object.keys(TAB_HASH) as StockTabKey[]).find((k) => TAB_HASH[k] === id) ?? TAB_ALIAS[id];
  if (tab) return tab;
  const el = id ? document.getElementById(id) : null;
  const p = el?.closest<HTMLElement>("[data-stock-panel]")?.dataset.stockPanel;
  return (p as StockTabKey | undefined) ?? null;
}

/**
 * The stock page's tabs (2026-12-07, first four from
 * https://claude.ai/artifact/3DsWF7nvRPXSge7H34vRDL, then the same day, user:
 * "only 3 section is enough here … first numbers, then analysis then
 * updates"): Numbers · Analysis · Updates. Numbers opens first. Every panel stays in the HTML (search reads all four);
 * only the chosen one shows. The bar sticks under the navbar.
 *
 * A link to an id inside a hidden tab (the cover's "Will it continue?", a
 * push to `#an-price`, an old bookmark to `#dividends`) opens that tab, then
 * scrolls to it. A tab tap writes its name in the hash, so a link can open a
 * tab (`#analysis`, `#news-tab`; the old `#our-view` still works).
 */
export default function StockTabs({ panels }: { panels: StockTabPanel[] }) {
  // The first tab (Numbers) opens unless a link names another.
  const [active, setActive] = useState<StockTabKey>(panels[0]?.key ?? "numbers");
  const bar = useRef<HTMLDivElement>(null);
  const tabRow = useRef<HTMLDivElement>(null);
  useGlider(tabRow, ".st-tab[data-on]", active);
  const keys = panels.map((p) => p.key);

  const open = useCallback(
    (id: string, scroll: boolean) => {
      const tab = panelOf(id);
      if (!tab || !keys.includes(tab)) return false;
      setActive(tab);
      if (scroll) {
        // Two frames: the panel was display:none a moment ago.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const isTab = TAB_HASH[tab] === id || TAB_ALIAS[id] === tab;
            let el: HTMLElement | null = isTab ? bar.current : document.getElementById(id);
            // A part a free reader can't see (inside a Premium lock): land
            // on the tab's Premium card instead, else on the tab itself.
            if (el && el.offsetParent === null) {
              const card = document.getElementById("ch-premium");
              el = card && card.offsetParent !== null && card.closest("[data-stock-panel]")?.getAttribute("data-stock-panel") === tab
                ? card
                : bar.current;
            }
            el?.scrollIntoView({ block: "start" });
          }),
        );
      }
      return true;
    },
    [keys.join(",")],
  );

  // Open the tab a hash points into, on load and on every hash change.
  useEffect(() => {
    const pick = () => {
      const id = hashId();
      if (id) open(id, true);
    };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, [open]);

  // A same-page link into a hidden tab: open the tab before the browser
  // scrolls (it can't scroll to an element that isn't shown).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!a) return;
      const id = safeDecode((a.getAttribute("href") ?? "").slice(1));
      const el = id ? document.getElementById(id) : null;
      const tab = panelOf(id);
      if (!tab) return;
      const hidden = TAB_HASH[tab] === id || TAB_ALIAS[id] === tab || (el != null && el.offsetParent === null);
      if (!hidden) return;
      e.preventDefault();
      window.history.replaceState(null, "", `#${id}`);
      open(id, true);
      // The pointers into the analysis (cover button, cover rows, the end of
      // Numbers, 2026-12-14) say which one was tapped.
      if (a.dataset.from) trackEvent("stock_tab", { tab, from: a.dataset.from });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  const choose = (k: StockTabKey) => {
    setActive(k);
    window.history.replaceState(null, "", `#${TAB_HASH[k]}`);
    trackEvent("stock_tab", { tab: k });
    // Bring the bar back to the top when the reader is far down the page.
    const top = bar.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > 160) bar.current?.scrollIntoView({ block: "start" });
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const shown = TABS.filter((t) => keys.includes(t.key));
    const i = shown.findIndex((t) => t.key === active);
    const next = shown[(i + (e.key === "ArrowRight" ? 1 : shown.length - 1)) % shown.length];
    choose(next.key);
    document.getElementById(`st-tab-${next.key}`)?.focus();
  };

  return (
    <div className="st-wrap">
      <div ref={bar} id="st-bar" className="st-bar-wrap stock-anchor">
        <div ref={tabRow} className="st-bar glide-host" role="tablist" aria-label="Stock page" onKeyDown={onKey}>
          <span className="glider" aria-hidden="true" />
          {TABS.filter((t) => keys.includes(t.key)).map((t) => {
            const on = t.key === active;
            const badge = panels.find((p) => p.key === t.key)?.badge;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`st-tab-${t.key}`}
                aria-selected={on}
                aria-controls={`st-panel-${t.key}`}
                tabIndex={on ? 0 : -1}
                data-on={on ? "1" : undefined}
                className="st-tab"
                onClick={() => choose(t.key)}
              >
                <span className="st-tab-ic" aria-hidden="true">{t.icon}</span>
                <span className="st-tab-t">
                  <T en={t.en} bn={t.bn} />
                </span>
                {badge ? <span className="st-tab-badge">{badge}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      {panels.map((p) => (
        <div
          key={p.key}
          id={`st-panel-${p.key}`}
          role="tabpanel"
          aria-labelledby={`st-tab-${p.key}`}
          data-stock-panel={p.key}
          data-active={p.key === active ? "1" : "0"}
          className="st-panel"
        >
          <SectionBoundary where={`stock:${p.key}`}>{p.body}</SectionBoundary>
        </div>
      ))}
    </div>
  );
}
