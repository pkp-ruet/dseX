"use client";

import { useEffect, useState } from "react";
import { T } from "@/components/i18n/T";
import { readPremiumContext, type PremiumContext } from "@/lib/premium-context";
import { usePremium } from "@/lib/premium";
import { trackEvent } from "@/lib/track";

const FROM: Record<string, { en: string; bn: string }> = {
  portfolio: { en: "From your portfolio", bn: "আপনার পোর্টফোলিও থেকে" },
  stock: { en: "From the share page", bn: "শেয়ারের পেজ থেকে" },
  "stock-analysis": { en: "From the in-depth report", bn: "বিস্তারিত রিপোর্ট থেকে" },
  "dividend-calendar": { en: "From the dividend calendar", bn: "ডিভিডেন্ড ক্যালেন্ডার থেকে" },
  "research-risks": { en: "From companies with serious problems", bn: "গুরুতর সমস্যার কোম্পানি থেকে" },
  "research-auditors": { en: "From what the auditors found", bn: "নিরীক্ষকের সতর্কতা থেকে" },
  "research-season": { en: "From the results season report", bn: "আর্থিক ফলের মৌসুমের রিপোর্ট থেকে" },
  "research-owners": { en: "From who is buying, who is selling", bn: "কারা কিনছেন, কারা বিক্রি করছেন, সেখান থেকে" },
  "research-quality": { en: "From is the profit real?", bn: "মুনাফা কি আসল? রিপোর্ট থেকে" },
  "research-dividends": { en: "From dividends you can count on", bn: "নির্ভরযোগ্য ডিভিডেন্ড রিপোর্ট থেকে" },
};

/**
 * /premium opens on the reader's own reason: the lock they tapped and the
 * stakes it showed them (lib/premium-context.ts — stored in the reader's
 * language at tap time). Renders nothing when they arrived any other way, or
 * are already premium.
 */
export default function PremiumContextCard() {
  const [ctx, setCtx] = useState<PremiumContext | null>(null);
  const { state } = usePremium();

  useEffect(() => {
    const c = readPremiumContext();
    setCtx(c);
    if (c) trackEvent("premium_page_context", { from: c.from, lock: c.label ?? "premium", stakes: c.stakes?.length ?? 0 });
  }, []);

  if (!ctx || state === "premium") return null;
  const from = FROM[ctx.from] ?? { en: "What you just tried to open", bn: "আপনি যা খুলতে চেয়েছিলেন" };
  const stakes = ctx.stakes ?? [];

  // A short note above the plans (2026-11-26): where they came from, what they
  // tried to open and its stakes. No button or price — the plans sit right
  // under it.
  return (
    <div className="pm-came" role="note">
      <p className="text-sm text-text-muted">
        <T en={from.en} bn={from.bn} />
      </p>
      {ctx.label && <p className="mt-1 font-semibold text-text-main">{ctx.label}</p>}
      {stakes.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {stakes.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-text-main">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-text-main">
        <T en="Premium opens all of it." bn="প্রিমিয়ামে এর সবটাই দেখা যায়।" />
      </p>
    </div>
  );
}
