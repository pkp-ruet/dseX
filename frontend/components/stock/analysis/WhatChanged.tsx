"use client";

import { useState } from "react";
import { T } from "@/components/i18n/T";
import { DateT, tx } from "@/components/stock/report/fmt";
import { changesSince, shortDay, useLastRead } from "@/lib/last-read";
import type { AnalysisChange } from "@/lib/stock-report";

/** Shown before "Show all". */
const SHOWN = 5;

const MARK: Record<string, string> = { good: "✓", bad: "!", fair: "!", neutral: "•", info: "•" };

function ChangeRow({ c }: { c: AnalysisChange }) {
  return (
    <li className="an-ch-row">
      <span className="an-ch-date">
        <DateT iso={c.date} />
      </span>
      <span className="an-mk" data-tone={c.tone === "neutral" ? "info" : c.tone} aria-hidden="true">
        {MARK[c.tone] ?? "•"}
      </span>
      <span className="an-ch-text">{tx(c.text)}</span>
    </li>
  );
}

/**
 * "Since you last looked at it" (2026-11-30, the stock analysis plan, step 2):
 * one line at the top of "Our analysis, in short" for a reader who opened
 * this share before today, with the changes after that day. Nothing when
 * nothing changed or they never looked before. Inside the open analysis only
 * (the Premium card counts them for everyone else).
 */
export function SinceLooked({ code, changes }: { code: string; changes: AnalysisChange[] | undefined }) {
  const { last } = useLastRead(code);
  const fresh = changesSince(changes, last);
  if (!last || fresh.length === 0) return null;
  const d = shortDay(last);
  return (
    <div className="an-since" role="note">
      <p className="an-since-h">
        <T
          en={`Since you last looked at it on ${d.en}, ${fresh.length} ${fresh.length === 1 ? "thing has" : "things have"} changed`}
          bn={`${d.bn} শেষবার দেখার পর ${fresh.length}টি পরিবর্তন এসেছে`}
        />
      </p>
      <ul className="an-ch">
        {fresh.slice(0, 3).map((c, i) => (
          <ChangeRow key={`${c.date}-${i}`} c={c} />
        ))}
      </ul>
      {fresh.length > 3 && (
        <a className="an-since-more" href="#an-changes">
          <T en={`See all ${fresh.length}`} bn={`সব ${fresh.length}টি দেখুন`} />
        </a>
      )}
    </div>
  );
}

/**
 * "What changed in our analysis" (step 2): every dated change in the last
 * four months, newest first: our view of the price, the company's group, a
 * serious problem found or gone, results posted, dividends declared. From the
 * daily snapshots we already keep. Part of the open analysis.
 */
export default function WhatChanged({ changes }: { changes: AnalysisChange[] | undefined }) {
  const [all, setAll] = useState(false);
  const list = changes ?? [];
  if (list.length === 0) return null;
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <section id="an-changes" className="stock-anchor soft-card an-card" aria-labelledby="an-changes-t">
      <h2 id="an-changes-t" className="an-sec-h">
        <T en="What changed in our analysis" bn="আমাদের বিশ্লেষণে কী বদলেছে" />
      </h2>
      <p className="an-sec-sub">
        <T
          en="The last four months, newest first. Our view moves when the company's figures or its price move."
          bn="গত চার মাসের পরিবর্তন, সাম্প্রতিকটি আগে। কোম্পানির হিসাব বা দাম বদলালে আমাদের মূল্যায়নও বদলায়।"
        />
      </p>
      <ul className="an-ch">
        {shown.map((c, i) => (
          <ChangeRow key={`${c.date}-${i}`} c={c} />
        ))}
      </ul>
      {list.length > SHOWN && (
        <button type="button" className="an-more" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? <T en="Show fewer" bn="কম দেখুন" /> : <T en={`Show all ${list.length}`} bn={`সব ${list.length}টি দেখুন`} />}
        </button>
      )}
    </section>
  );
}
