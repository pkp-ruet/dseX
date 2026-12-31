/**
 * Next and previous share (2027-01-01): a list remembers its order when the
 * reader opens a share from it, and the share's page walks that order
 * (`components/stock/ShareWalk.tsx`). Kept in the tab only.
 * Never pass a list whose names the reader can't see (Premium lists for a
 * free reader): the arrows would name them.
 */
import type { BiText } from "@/lib/api";

const KEY = "dsex.shareWalk";

export const WALKS = {
  portfolio: { en: "Your portfolio", bn: "আপনার পোর্টফোলিও" },
  watchlist: { en: "Your watchlist", bn: "আপনার ওয়াচলিস্ট" },
  home: { en: "Your shares", bn: "আপনার শেয়ার" },
  buylist: { en: "Buy List", bn: "কেনার তালিকা" },
  ranking: { en: "Company ranking", bn: "কোম্পানি র‍্যাঙ্কিং" },
} satisfies Record<string, BiText>;

export type WalkKey = keyof typeof WALKS;

export function saveWalk(from: WalkKey, codes: string[]): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ from, codes: [...new Set(codes.map((c) => c.toUpperCase()))] }));
  } catch {}
}

export interface WalkSpot {
  from: WalkKey;
  /** 1-based place of this share. */
  at: number;
  of: number;
  prev: string | null;
  next: string | null;
}

/** Where `code` sits in the list it was opened from; null when it isn't on it. */
export function readWalk(code: string): WalkSpot | null {
  try {
    const w = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { from?: unknown; codes?: unknown } | null;
    if (!w || typeof w.from !== "string" || !(w.from in WALKS) || !Array.isArray(w.codes)) return null;
    const codes = w.codes.filter((c): c is string => typeof c === "string");
    const i = codes.indexOf(code.toUpperCase());
    if (i < 0 || codes.length < 2) return null;
    return { from: w.from as WalkKey, at: i + 1, of: codes.length, prev: codes[i - 1] ?? null, next: codes[i + 1] ?? null };
  } catch {
    return null;
  }
}
