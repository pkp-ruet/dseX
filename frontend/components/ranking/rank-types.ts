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
  tier: TierKey;
  /** Each business check's word (a check with no figures is absent). */
  checks: Partial<Record<CheckKey, CheckWord>>;
  /** One plain fact about the business (strong groups only), else null. */
  fact: Bi | null;
  /** The four checks in plain lines (the row's quick look). */
  why: RankWhy[];
  /** What would move it up one group, or what holds it back. */
  lift: { title: Bi; line: Bi } | null;
}

/** A tile in the top panel or a chip asks the list to show one group. */
export const RANK_GROUP_EVENT = "rk:group";

/** The top of the list is drawn as cards above it (`TopTen`); in the list's
 *  own, unfiltered view it starts after them. Kept here, not in a client
 *  file, so the server page can read it (a constant exported from a
 *  "use client" file reaches the server as a client reference). */
export const TOP_IN_CARDS = 10;

/** The ranking page's Premium card id. */
export const RANKING_ANCHOR = "rk-premium";
