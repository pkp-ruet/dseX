"use client";

/**
 * "Since you last looked at it" (2026-11-30, the stock analysis plan, step 2):
 * the newest day before today on which this reader opened a share's page
 * (`GET /api/user/stock-read/{code}`, from the page views the ping stores),
 * and the dated changes in our analysis after it. A free reader is told how
 * many changed; a reader with the analysis sees which.
 */
import { useEffect, useState } from "react";
import { apiGetStockRead } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { AnalysisChange, Bi } from "@/lib/stock-report";

/** One share on My shares' "Shares you read" (backend `read_shares`). */
export interface ReadShare {
  code: string;
  name: string | null;
  /** The last day they opened it (ISO). */
  last: string;
  /** Days they opened it in the last 60. */
  days: number;
  /** Our view of its price today, and the company's group. */
  price_word: Bi | null;
  group: Bi | null;
  /** What changed after `last`, newest first. */
  changes: AnalysisChange[];
}

const cache = new Map<string, string | null>();

export function useLastRead(code: string): { last: string | null; loaded: boolean } {
  const { user } = useAuth();
  const key = code.toUpperCase();
  const [last, setLast] = useState<string | null>(cache.get(key) ?? null);
  const [loaded, setLoaded] = useState(cache.has(key));
  useEffect(() => {
    if (!user || cache.has(key)) return;
    let gone = false;
    apiGetStockRead(key)
      .then((r) => {
        cache.set(key, r.last ?? null);
        if (!gone) {
          setLast(r.last ?? null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!gone) setLoaded(true);
      });
    return () => {
      gone = true;
    };
  }, [user, key]);
  return { last, loaded: loaded || !user };
}

/** The changes dated after `last` (ISO days compare as strings). */
export function changesSince(changes: AnalysisChange[] | undefined, last: string | null): AnalysisChange[] {
  if (!last || !changes) return [];
  return changes.filter((c) => c.date > last);
}

const EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

/** "12 Nov" / "12 নভেম্বর" from an ISO day. */
export function shortDay(iso: string): Bi {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return { en: iso, bn: iso };
  const d = Number(m[3]);
  const i = Number(m[2]) - 1;
  return { en: `${d} ${EN[i]}`, bn: `${d} ${BN[i]}` };
}
