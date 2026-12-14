/**
 * Sends a crash to the backend (`POST /api/client-errors`), which groups it,
 * stores it and alerts the admins on a new kind (/admin/errors). Before this
 * (2026-12-15) a page crash was found only when a reader wrote in.
 *
 * Called by every route `error.tsx` (`RouteError`), `SectionBoundary`, and the
 * window listeners in `components/system/ErrorReporter.tsx`. Never throws;
 * one report per kind per page load, at most a handful per load.
 */
import { getApiUrl } from "@/lib/api";
import { TOKEN_KEY } from "@/lib/auth";
import { CACHE_PREFIX, clearCachePrefix } from "@/lib/swr-cache";

const sent = new Set<string>();
const MAX_PER_LOAD = 8;
const BUILD = process.env.NEXT_PUBLIC_COMMIT ?? "";

export function reportError(error: unknown, where: string, kind = "crash"): void {
  if (typeof window === "undefined") return;
  try {
    const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : safeJson(error));
    const message = `${e.name && e.name !== "Error" ? `${e.name}: ` : ""}${e.message || "Unknown error"}`;
    const key = `${where}|${message}`;
    if (sent.has(key) || sent.size >= MAX_PER_LOAD) return;
    sent.add(key);
    const digest = (e as Error & { digest?: string }).digest;
    const body = JSON.stringify({
      message: digest ? `${message} (digest ${digest})` : message,
      stack: (e.stack || "").slice(0, 8000),
      path: window.location.pathname + window.location.search,
      where,
      kind,
      build: BUILD,
    });
    let token: string | null = null;
    try {
      token = window.localStorage.getItem(TOKEN_KEY);
    } catch {}
    void fetch(`${getApiUrl()}/api/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // reporting must never add a second failure
  }
}

/** After a crash, drop every page cache: a cached reply in an old shape
 *  would crash the next paint too, before the fresh fetch could replace it. */
export function clearPageCaches(): void {
  clearCachePrefix(CACHE_PREFIX);
}

function safeJson(v: unknown): string {
  try {
    return JSON.stringify(v)?.slice(0, 300) ?? String(v);
  } catch {
    return String(v);
  }
}
