"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * The sliding highlight behind the chosen tab (2026-12-21 design upgrade):
 * instead of the fill jumping from one tab to the next, one pill
 * (`<span className="glider" />` inside the tab row) slides there.
 *
 * Writes the chosen tab's box into `--gx/--gy/--gw/--gh` on the row and sets
 * `data-glide` once it has a place, so the server HTML keeps the plain filled
 * tab (no jump on first paint) and CSS hides that fill only once the glider
 * is drawn. Transitions start a frame after the first placement, so the
 * glider never slides in from the corner. Reduced motion: no slide (CSS).
 */
export function useGlider(host: RefObject<HTMLElement | null>, activeSelector: string, active: unknown) {
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const place = () => {
      const a = el.querySelector<HTMLElement>(activeSelector);
      if (!a || a.offsetWidth === 0) {
        delete el.dataset.glide;
        return;
      }
      el.style.setProperty("--gx", `${a.offsetLeft}px`);
      el.style.setProperty("--gy", `${a.offsetTop}px`);
      el.style.setProperty("--gw", `${a.offsetWidth}px`);
      el.style.setProperty("--gh", `${a.offsetHeight}px`);
      if (!el.dataset.glide) {
        el.dataset.glide = "ready";
        requestAnimationFrame(() => {
          if (el.dataset.glide) el.dataset.glide = "on";
        });
      }
    };
    place();
    const glideRO = new ResizeObserver(place);
    glideRO.observe(el);
    for (const child of Array.from(el.children)) glideRO.observe(child);
    return () => glideRO.disconnect();
  }, [host, activeSelector, active]);
}
