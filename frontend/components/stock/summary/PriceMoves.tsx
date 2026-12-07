"use client";

import { useState } from "react";
import { T } from "@/components/i18n/T";
import { tx } from "@/components/stock/report/fmt";
import type { PriceMoves as Moves } from "@/lib/stock-report";

const LABEL: Record<Moves["periods"][number]["key"], { en: string; bn: string }> = {
  d: { en: "Today", bn: "আজ" },
  w: { en: "Week", bn: "সপ্তাহ" },
  m: { en: "Month", bn: "মাস" },
  y: { en: "Year", bn: "বছর" },
};

function Bar({ name, v }: { name: { en: string; bn: string }; v: number | null }) {
  if (v == null) return null;
  // Half the track each way; 15% fills a side.
  const w = Math.min(50, (Math.abs(v) / 15) * 50);
  const up = v >= 0;
  return (
    <div className="smv-row">
      <span className="smv-name">
        <T en={name.en} bn={name.bn} />
      </span>
      <span className="smv-track" aria-hidden="true">
        <i style={{ left: up ? "50%" : `${50 - w}%`, width: `${w}%` }} data-up={up ? "1" : "0"} />
      </span>
      <span className="smv-val nums" data-up={up ? "1" : "0"}>
        {up ? "+" : "−"}
        {Math.abs(v).toFixed(1)}%
      </span>
    </div>
  );
}

/**
 * "This share against the market" (2026-12-07; first titled "Why did the price
 * move?", which the user found made no sense): the share against the whole
 * market today, this week, this month and this year, and one plain sentence
 * on why (the company's news in that time, or none). Free: facts only.
 */
export default function PriceMoves({ moves }: { moves: Moves | null | undefined }) {
  const periods = moves?.periods ?? [];
  const [key, setKey] = useState(periods.find((p) => p.key === "m")?.key ?? periods[0]?.key);
  if (!periods.length) return null;
  const p = periods.find((x) => x.key === key) ?? periods[0];
  return (
    <section className="st-card" aria-labelledby="smv-t">
      <h2 id="smv-t" className="st-h">
        <T en="This share against the market" bn="বাজারের তুলনায় এই শেয়ার" />
      </h2>
      <p className="st-lead">
        <T
          en="How much its price went up or down, next to the whole market, and the news around it."
          bn="সার্বিক বাজারের তুলনায় শেয়ারটির দাম কতটা বেড়েছে বা কমেছে, সঙ্গে সে সময়ের খবর।"
        />
      </p>
      <div className="st-chips" role="group" aria-label="Period">
        {periods.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={x.key === p.key}
            className="st-chip"
            onClick={() => setKey(x.key)}
          >
            <T en={LABEL[x.key].en} bn={LABEL[x.key].bn} />
          </button>
        ))}
      </div>
      <Bar name={{ en: "This share", bn: "এই শেয়ার" }} v={p.share} />
      <Bar name={{ en: "Whole market", bn: "পুরো বাজার" }} v={p.market} />
      <p className="smv-why">{tx(p.line)}</p>
    </section>
  );
}
