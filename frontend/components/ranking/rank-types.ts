import type { Bi } from "@/lib/lists";
import type { TierKey } from "@/lib/constants";
import type { CheckKey, CheckWord } from "@/lib/rank-groups";

/** One check on a company's row: its word and one plain line. */
export interface RankWhy {
  key: CheckKey;
  label: Bi;
  word: CheckWord | null;
  line: Bi;
}

/** One place on the ranking (built on the server page). */
export interface RankRow {
  rank: number;
  code: string;
  name: string;
  sector: string | null;
  /** Our grade's key: only picks which rows get a standout fact. Never shown
   *  on the ranking (no groups on it since 2026-12-08). */
  tier: TierKey;
  /** Each business check's word (a check with no figures is absent). */
  checks: Partial<Record<CheckKey, CheckWord>>;
  /** One plain fact about the business (strong companies only), else null. */
  fact: Bi | null;
  /** The four checks in plain lines (the row's quick look). */
  why: RankWhy[];
  /** What would move it up, or what holds it back. */
  lift: { title: Bi; line: Bi } | null;
}

/** The ranking page's Premium card id. Kept here, not in a client file, so
 *  the server page can read it (a constant exported from a "use client" file
 *  reaches the server as a client reference). */
export const RANKING_ANCHOR = "rk-premium";
