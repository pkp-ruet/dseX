/**
 * Tiny event tracker for the dashboard — one call per card tap so the next
 * homepage rework is driven by what people actually use, not taste.
 *
 * Rides on the Google Analytics tag the root layout already loads (no-op when
 * GA is off, e.g. locally or on admin pages). Never throws.
 */
import { getApiUrl } from "@/lib/api";
import { getToken } from "@/lib/auth";

type Gtag = (command: "event", name: string, params?: Record<string, string | number>) => void;

function gtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const g = (window as unknown as { gtag?: Gtag }).gtag;
  return typeof g === "function" ? g : null;
}

/** `card` = which dashboard card was tapped; `target` = where it led. */
export function trackHomeTap(card: string, target?: string): void {
  try {
    gtag()?.("event", "home_card_tap", { card, ...(target ? { target } : {}) });
  } catch {}
}

/** Generic UI event (language switch, tab change …). */
export function trackEvent(name: string, params?: Record<string, string | number>): void {
  try {
    gtag()?.("event", name, params);
  } catch {}
  toFunnel(name, params);
}

/**
 * The money funnel on the admin page (2026-12-11, backend money_funnel.py):
 * the Premium steps are also kept on our own server for signed-in readers,
 * since the admin page can't read Google Analytics. Each step is sent once a
 * tab for the same area and lock; the server keeps one row a reader a day.
 */
const FUNNEL_EVENTS = new Set([
  "premium_lock_view", "premium_lock_tap", "premium_sheet_open",
  "premium_pay_open", "premium_pay_sent", "free_week_start",
]);
const funnelSent = new Set<string>();

function toFunnel(name: string, params?: Record<string, string | number>): void {
  if (!FUNNEL_EVENTS.has(name) || typeof window === "undefined") return;
  try {
    const token = getToken();
    if (!token) return;
    const area = String(params?.area ?? params?.src ?? "").slice(0, 60);
    const lock = String(params?.lock ?? "").slice(0, 80);
    const key = `${name}|${area}|${lock}`;
    if (funnelSent.has(key)) return;
    funnelSent.add(key);
    void fetch(`${getApiUrl()}/api/user/premium/funnel`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, area, lock }),
    }).catch(() => {});
  } catch {}
}
