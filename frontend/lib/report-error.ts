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
const COMMIT = process.env.NEXT_PUBLIC_COMMIT ?? "";
/** This tab's deploy (the workflow's run id); empty in local builds. */
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
const BUILD = BUILD_ID ? `${COMMIT.slice(0, 12)}/${BUILD_ID}` : COMMIT;

/* A tab left open across a deploy runs the old build's code against the new
 * build's files: a chunk it asks for is gone ("ChunkLoadError"), or a new
 * chunk reads the old one's exports and gets undefined (2026-12-15: eight of
 * thirteen reports, all from one commit deployed more than once). That is not
 * a bug to fix, so such a tab reloads once and reports nothing. */
let liveCheck: { at: number; build: Promise<string> } | null = null;

function liveBuild(): Promise<string> {
  if (!liveCheck || Date.now() - liveCheck.at > 60_000) {
    const build = fetch("/version.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { build?: unknown } | null) => (typeof j?.build === "string" ? j.build : ""))
      .catch(() => "");
    liveCheck = { at: Date.now(), build };
  }
  return liveCheck.build;
}

/** True when the server runs a newer deploy than this tab loaded. Unknown
 *  (local build, offline, check failed) counts as not stale. */
export async function isStaleTab(): Promise<boolean> {
  if (!BUILD_ID) return false;
  const live = await liveBuild();
  return Boolean(live) && live !== BUILD_ID;
}

function isChunkError(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown } | null;
  return e?.name === "ChunkLoadError" || /Loading (CSS )?chunk \S+ failed/i.test(String(e?.message ?? ""));
}

/* Code from an older deploy that the browser still had saved, running beside
 * this build's files (2026-12-18: Chrome reused 30-day-old pages and page data
 * from its own cache; `worker.ts` now stops that, but copies already saved
 * live on). It shows as an error thrown while a module first runs (the top
 * frame is a webpack module factory, named by its number: "at 26251 (…)", in
 * Safari "31825@https://…", missed until 2027-01-01), or
 * React getting `undefined` for a component (React error 130). The tab has the current
 * build, so `isStaleTab` can't see it; one reload fetches fresh pages. */
const MODULE_FACTORY_FRAME = /(?:^|\n)\s*(?:at \d+ \(|\d+@)[^)\s]*\/_next\/static\/chunks\//;

function isOldCodeError(error: unknown): boolean {
  const e = error as { message?: unknown; stack?: unknown } | null;
  const stack = String(e?.stack ?? "");
  return MODULE_FACTORY_FRAME.test(stack) || /Minified React error \x23130\b/.test(String(e?.message ?? ""));
}

const RELOAD_KEY = "dsex.stale-reload";

/** Reload once per page and build; false when already tried (or no storage
 *  to remember it), so a crash that survives a reload never loops. */
function reloadOnce(): boolean {
  try {
    const mark = `${window.location.pathname}|${BUILD_ID}`;
    if (window.sessionStorage.getItem(RELOAD_KEY) === mark) return false;
    window.sessionStorage.setItem(RELOAD_KEY, mark);
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * A page-level crash (route `error.tsx`, `global-error`): a stale tab, or a
 * chunk file that failed to load, reloads the page once — the fresh page
 * loads the current files — and reports nothing. Anything else, or a crash
 * that survives that one reload, is reported.
 */
export function reportPageCrash(error: unknown, where: string, kind: string): void {
  if (typeof window === "undefined") return;
  void isStaleTab().then((stale) => {
    if ((stale || isChunkError(error) || isOldCodeError(error)) && reloadOnce()) return;
    if (!stale) send(error, where, kind);
  });
}

export function reportError(error: unknown, where: string, kind = "crash"): void {
  if (typeof window === "undefined") return;
  // Checked before sending: a stale tab's crash is not ours to fix. Old saved
  // code reloads once; if the crash survives the reload, it is reported.
  void isStaleTab().then((stale) => {
    if (!stale && isOldCodeError(error) && reloadOnce()) return;
    if (!stale) send(error, where, kind);
  });
}

function send(error: unknown, where: string, kind: string): void {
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
