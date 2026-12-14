import { reportError } from "@/lib/report-error";

/**
 * Runs a page-level derivation (a report builder, a list sort) and returns
 * `fallback` if it throws, after reporting where. A `SectionBoundary` can't
 * catch work done in the parent's render, so the big builders that feed
 * several sections run through this instead.
 */
export function safely<T>(fn: () => T, fallback: T, where: string): T {
  try {
    return fn();
  } catch (e) {
    reportError(e, where, "derive");
    return fallback;
  }
}

/** `decodeURIComponent` that never throws: a cut-off `%E0%A6` in a shared
 *  link's #hash would otherwise crash the page that reads it. */
export function safeDecode(s: string | null | undefined): string {
  if (!s) return "";
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The page's #hash, decoded, without the "#". */
export function hashId(): string {
  if (typeof window === "undefined") return "";
  return safeDecode(window.location.hash.replace(/^#/, ""));
}

/** `fn`, or — if it throws — report it and run `fallback` (which may still
 *  throw: the route boundary reports that). For builders that can run again
 *  on less data. */
export function safelyThen<T>(fn: () => T, fallback: () => T, where: string): T {
  try {
    return fn();
  } catch (e) {
    reportError(e, where, "derive");
    return fallback();
  }
}
