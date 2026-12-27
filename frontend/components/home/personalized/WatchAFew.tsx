"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { ScoreItem } from "@/lib/api";
import { changePct, money } from "@/lib/formatters";
import { initialsOf } from "@/lib/initials";
import { shortName } from "@/lib/market-notices";
import { SHOWCASE } from "@/lib/premium-line";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";
import { addToWatchlist, isWatched, removeFromWatchlist } from "@/lib/watchlist";

/**
 * A new account's first step (2026-12-24, the homepage mockup, "Build all
 * eight"): five big, well-known companies with a Watch button each, so one tap
 * fills "Your shares" without leaving the home. They are the five whose full
 * analysis is free for everyone (`SHOWCASE`); we call them known, never picks.
 * Adding owned shares is the money card's job, right above.
 */
export default function WatchAFew({
  lang,
  codes,
  priceMap,
}: {
  lang: Lang;
  /** The reader's watchlist now. */
  codes: string[];
  priceMap: Map<string, ScoreItem>;
}) {
  const bn = lang === "bn";
  const [busy, setBusy] = useState<string | null>(null);
  const watched = new Set(codes.map((c) => c.toUpperCase()));

  async function toggle(code: string) {
    setBusy(code);
    const on = !isWatched(code);
    let failed = false;
    if (on) {
      failed = (await addToWatchlist(code)) === "error";
    } else {
      await removeFromWatchlist(code);
      failed = isWatched(code);
    }
    setBusy(null);
    if (failed) {
      toast({ message: bn ? "সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" : "We couldn't save that. Please try again." });
      return;
    }
    trackEvent("home_watch_a_few", { code, on: on ? 1 : 0 });
  }

  return (
    <section
      className={`hm-one hm-tcard ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      data-card="watch-a-few"
      aria-labelledby="hm-waf-h"
    >
      <div className="hm-waf-head">
        <h2 id="hm-waf-h" className="hm-sl-title">
          {bn ? "অথবা কয়েকটি শেয়ার নজরে রাখুন" : "Or watch a few shares"}
        </h2>
        <p className="hm-sl-body">
          {bn
            ? "পাঁচটি পরিচিত কোম্পানি দিয়ে শুরু করতে পারেন। আর্থিক ফল, ডিভিডেন্ড বা সতর্কতা এলে এখানেই জানানো হবে।"
            : "Five well-known companies to start with. We tell you here when results, a dividend or a warning comes."}
        </p>
      </div>
      <ul className="hm-slist hm-waf-list">
        {SHOWCASE.map((code) => {
          const s = priceMap.get(code);
          const name = shortName(s?.company_name, code);
          const on = watched.has(code);
          const chg = s?.change_pct ?? null;
          return (
            <li key={code} className="hm-waf-row">
              <Link href={`/stock/${code}`} className="hm-waf-co">
                <span className="hm-sh-tile" aria-hidden>
                  {initialsOf(s?.company_name, code)}
                </span>
                <span className="hm-srow2-txt">
                  <span className="hm-srow2-name">{name}</span>
                  <span className="hm-srow2-sub nums">
                    {code}
                    {s?.ltp != null && ` · ${money(s.ltp)}`}
                    {chg != null && (
                      <>
                        {" · "}
                        <span className={chg > 0 ? "text-positive" : chg < 0 ? "text-negative" : undefined}>{changePct(chg)}</span>
                      </>
                    )}
                  </span>
                </span>
              </Link>
              <Button
                variant="quiet"
                active={on}
                aria-pressed={on}
                disabled={busy === code}
                onClick={() => toggle(code)}
                aria-label={bn ? `${name} নজরে রাখুন` : `Watch ${name}`}
              >
                {on ? (bn ? "নজরে আছে" : "Watching") : bn ? "নজর রাখুন" : "Watch"}
              </Button>
            </li>
          );
        })}
      </ul>
      <Link href={bn ? "/blog#getting-started" : "/learn#getting-started"} className="hm-dmore hm-ours-all">
        {bn ? "শেয়ারে নতুন? ছোট গাইড পড়ুন" : "New to shares? Read a short guide"}
      </Link>
    </section>
  );
}
