"use client";

import { useId, useMemo, useState } from "react";
import PfCard from "./PfCard";
import AnswerLock, { BRIEF_CARD } from "@/components/premium/AnswerLock";
import { takaGroup } from "@/lib/formatters";
import { analyzePortfolio, type AnalysisLang, type ComputedRow, type PortfolioAnalysis } from "@/lib/portfolio-analysis";
import type { GlanceRow, ScoreItem } from "@/lib/api";
import { checkSummary, type CheckSummary } from "@/lib/portfolio-checks";

function rowFor(code: string, qty: number, price: number, ltp: number | null, name: string | null): ComputedRow {
  const cost = qty * price;
  const value = ltp != null ? qty * ltp : null;
  const pnl = value != null ? value - cost : null;
  return {
    holding: { id: code, trading_code: code, qty, buy_price: price, added_at: new Date().toISOString().slice(0, 10) },
    ltp,
    company_name: name,
    cost_basis: cost,
    current_value: value,
    pnl,
    pnl_pct: pnl != null && cost > 0 ? (pnl / cost) * 100 : null,
  };
}

/** The portfolio after selling `sellQty` of `sellCode` and putting `buyAmount` into `buyCode` at today's price. */
function simulate(
  rows: ComputedRow[],
  priceMap: Map<string, ScoreItem>,
  sellCode: string,
  sellQty: number,
  buyCode: string,
  buyAmount: number,
): ComputedRow[] {
  let out = rows.map((r) => {
    if (r.holding.trading_code !== sellCode || sellQty <= 0) return r;
    const left = r.holding.qty - sellQty;
    return left > 0 ? rowFor(r.holding.trading_code, left, r.holding.buy_price, r.ltp, r.company_name) : null;
  }).filter((r): r is ComputedRow => r != null);
  const item = priceMap.get(buyCode);
  const ltp = item?.ltp ?? null;
  if (buyCode && ltp && buyAmount > 0) {
    const qty = Math.floor(buyAmount / ltp);
    if (qty > 0) {
      const existing = out.find((r) => r.holding.trading_code === buyCode);
      if (existing) {
        const q = existing.holding.qty + qty;
        const avg = (existing.holding.qty * existing.holding.buy_price + qty * ltp) / q;
        out = out.map((r) => (r === existing ? rowFor(buyCode, q, avg, ltp, r.company_name) : r));
      } else {
        out = [...out, rowFor(buyCode, qty, ltp, ltp, item?.company_name ?? null)];
      }
    }
  }
  return out;
}

const biggest = (a: PortfolioAnalysis) => [...a.holdings].sort((x, y) => y.weightPct - x.weightPct)[0];

function Delta({ before, after, label, fmt = (v: number) => String(Math.round(v)) }: {
  before: number;
  after: number;
  label: string;
  fmt?: (v: number) => string;
}) {
  const d = after - before;
  const tone = Math.abs(d) < 0.05 ? "text-text-muted" : d > 0 ? "text-positive" : "text-negative";
  return (
    <li className="flex items-baseline justify-between gap-3 py-2.5">
      <span className="min-w-0 text-sm text-text-main">{label}</span>
      <span className="nums shrink-0 text-sm font-semibold">
        <span className="text-text-muted">{fmt(before)}</span> <span className="text-text-muted" aria-hidden>→</span>{" "}
        <span className={`font-bold ${tone}`}>{fmt(after)}</span>
      </span>
    </li>
  );
}

/** "3 of 5" in the tone of its count (all fine = green, or muted for "before"). */
function ChecksBox({ c, muted = false }: { c: CheckSummary; muted?: boolean }) {
  const cls = muted ? "text-text-muted" : c.fine === c.total ? "text-positive" : "text-watch";
  return (
    <span className={`${cls} grid h-11 min-w-11 shrink-0 place-items-center rounded-lg border-2 border-current px-1.5 text-sm font-semibold leading-none nums`}>
      {c.fine}/{c.total}
    </span>
  );
}

/**
 * "What if I…" — try a sale and/or a buy and see how many of the five checks
 * look fine and the money that needs a look (2026-12-06: no more A–F
 * letter), the sub-scores, the spread and the biggest position before acting.
 * Runs the same check as the page above (`checkSummary`), on a copy of the
 * holdings priced at today's close. Nothing is saved. Premium: free readers can fill
 * the form; the result sits behind an `AnswerLock`.
 */
export default function WhatIfCard({
  rows,
  priceMap,
  allCodes,
  lang,
  glance,
}: {
  rows: ComputedRow[];
  priceMap: Map<string, ScoreItem>;
  allCodes: string[];
  lang: AnalysisLang;
  /** The portfolio's glance rows (warnings, price lines) for the five checks. */
  glance: Map<string, GlanceRow>;
}) {
  const bn = lang === "bn";
  const L = (en: string, b: string) => (bn ? b : en);
  const ids = useId();
  const [sellCode, setSellCode] = useState("");
  const [sellQty, setSellQty] = useState("");
  const [buyCode, setBuyCode] = useState("");
  const [buyAmount, setBuyAmount] = useState("");

  const sellRow = rows.find((r) => r.holding.trading_code === sellCode) ?? null;
  const qtyNum = Math.min(sellRow?.holding.qty ?? 0, Math.max(0, parseInt(sellQty || "0", 10) || 0));
  const proceeds = sellRow?.ltp != null ? qtyNum * sellRow.ltp : 0;
  const buyNorm = buyCode.trim().toUpperCase();
  const buyItem = priceMap.get(buyNorm);
  const amountNum = buyAmount === "" ? proceeds : Math.max(0, parseFloat(buyAmount) || 0);

  const before = useMemo(() => analyzePortfolio(rows, priceMap, lang), [rows, priceMap, lang]);
  const afterRows = useMemo(
    () => simulate(rows, priceMap, sellCode, qtyNum, buyItem ? buyNorm : "", amountNum),
    [rows, priceMap, sellCode, qtyNum, buyItem, buyNorm, amountNum],
  );
  const changed = qtyNum > 0 || (buyItem != null && amountNum >= (buyItem.ltp ?? Infinity));
  const after = useMemo(
    () => (changed && afterRows.length ? analyzePortfolio(afterRows, priceMap, lang) : null),
    [changed, afterRows, priceMap, lang],
  );
  const checksBefore = useMemo(() => checkSummary(rows, priceMap, glance, lang), [rows, priceMap, glance, lang]);
  const checksAfter = useMemo(
    () => (changed && afterRows.length ? checkSummary(afterRows, priceMap, glance, lang) : null),
    [changed, afterRows, priceMap, glance, lang],
  );


  if (rows.length === 0) return null;

  // Better = more checks look fine; on a tie, less money needs a look.
  const better =
    checksBefore && checksAfter
      ? checksAfter.fine !== checksBefore.fine
        ? checksAfter.fine - checksBefore.fine
        : Math.abs(checksAfter.lookMoney - checksBefore.lookMoney) < 1
          ? 0
          : checksBefore.lookMoney - checksAfter.lookMoney
      : 0;
  const verdict =
    better === 0
      ? { text: L("About the same", "প্রায় একই"), cls: "text-text-muted" }
      : better > 0
        ? { text: L("Better", "ভালো হবে"), cls: "text-positive" }
        : { text: L("Worse", "খারাপ হবে"), cls: "text-negative" };

  return (
    <PfCard
      title={L("What if I…", "যদি আমি…")}

      note={L(
        "Try a sale or a buy and see how your check changes before you act.",
        "একটি বিক্রি বা কেনা বসিয়ে দেখুন; বাস্তবে কিছু করার আগেই মূল্যায়ন কীভাবে বদলায়, জেনে নিন।",
      )}
      lang={lang}
      dataCard="what-if"
    >
      <div className={`flex flex-col gap-5 ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined}>
        <div className="grid grid-cols-1 gap-5 border-t border-border pt-5 sm:grid-cols-2 sm:gap-6">
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-text-main">{L("1. Sell", "1. বিক্রি")}</legend>
            <label htmlFor={`${ids}-sc`} className="text-xs text-text-muted">
              {L("Stock to sell", "যে শেয়ার বিক্রি করবেন")}
            </label>
            <select
              id={`${ids}-sc`}
              value={sellCode}
              onChange={(e) => {
                setSellCode(e.target.value);
                const r = rows.find((x) => x.holding.trading_code === e.target.value);
                setSellQty(r ? String(r.holding.qty) : "");
              }}
              className="input-field"
            >
              <option value="">{L("Nothing", "কিছু না")}</option>
              {rows.map((r) => (
                <option key={r.holding.trading_code} value={r.holding.trading_code}>
                  {r.holding.trading_code} ({r.holding.qty.toLocaleString()})
                </option>
              ))}
            </select>
            {sellRow && (
              <>
                <label htmlFor={`${ids}-sq`} className="mt-1 text-xs text-text-muted">
                  {L("Shares", "শেয়ারের সংখ্যা")}
                </label>
                <input
                  id={`${ids}-sq`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={sellRow.holding.qty}
                  value={sellQty}
                  onChange={(e) => setSellQty(e.target.value)}
                  className="input-field tabular-nums"
                />
                <p className="nums text-sm text-text-muted">
                  {L("At today's price ≈ ", "আজকের দামে ≈ ")}
                  <span className="pv font-semibold text-text-main">{takaGroup(proceeds)}</span>
                </p>
              </>
            )}
          </fieldset>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-text-main">{L("2. Buy", "2. কেনা")}</legend>
            <label htmlFor={`${ids}-bc`} className="text-xs text-text-muted">
              {L("Stock to buy", "যে শেয়ার কিনবেন")}
            </label>
            <input
              id={`${ids}-bc`}
              list={`${ids}-codes`}
              value={buyCode}
              onChange={(e) => setBuyCode(e.target.value)}
              placeholder={L("Stock code, e.g. GP", "শেয়ারের কোড, যেমন GP")}
              className="input-field uppercase"
              autoComplete="off"
            />
            <datalist id={`${ids}-codes`}>
              {allCodes.slice(0, 800).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <label htmlFor={`${ids}-ba`} className="mt-1 text-xs text-text-muted">
              {L("Amount (৳)", "টাকা (৳)")}
            </label>
            <input
              id={`${ids}-ba`}
              type="number"
              inputMode="decimal"
              min={0}
              value={buyAmount}
              placeholder={proceeds > 0 ? String(Math.round(proceeds)) : "10000"}
              onChange={(e) => setBuyAmount(e.target.value)}
              className="input-field tabular-nums"
            />
            {buyNorm && !buyItem && <p className="form-error">{L("No price for that code.", "এই কোডের দাম নেই।")}</p>}
            {buyItem?.ltp != null && amountNum > 0 && (
              <p className="nums text-sm text-text-muted">
                ≈ {Math.floor(amountNum / buyItem.ltp).toLocaleString()} {L("shares at", "টি শেয়ার,")} {takaGroup(buyItem.ltp)}
              </p>
            )}
          </fieldset>
        </div>

        {after ? (
          <AnswerLock
            job="watch" brief={BRIEF_CARD}
            lock="Portfolio: what-if"
            lines={[
              { en: "How many of the 5 checks look fine after this change", bn: "এই পরিবর্তনের পর 5টি মানদণ্ডের কয়টিতে অবস্থা ভালো থাকে" },
              { en: "How your spread, company quality and price paid move", bn: "বিনিয়োগের বণ্টন, কোম্পানির মান আর দাম কীভাবে বদলায়" },
            ]}
          >
          <div className="rounded-lg bg-surface-2 p-4" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-text-main">{L("Checks that look fine", "যে মানদণ্ডে অবস্থা ভালো")}</h4>
                <p className={`text-sm font-semibold ${verdict.cls}`}>{verdict.text}</p>
                {checksBefore && checksAfter && (checksBefore.lookMoney > 0 || checksAfter.lookMoney > 0) && (
                  <p className="nums text-xs text-text-muted">
                    {L(
                      `Needs a look: ${takaGroup(checksBefore.lookMoney)} → ${takaGroup(checksAfter.lookMoney)}`,
                      `নজর দেওয়া দরকার: ${takaGroup(checksBefore.lookMoney)} → ${takaGroup(checksAfter.lookMoney)}`,
                    )}
                  </p>
                )}
              </div>
              {checksBefore && checksAfter && (
                <div className="flex shrink-0 items-center gap-2">
                  <ChecksBox c={checksBefore} muted />
                  <span className="text-text-muted" aria-hidden>→</span>
                  <ChecksBox c={checksAfter} />
                  <span className="sr-only">
                    {L(
                      `From ${checksBefore.fine} to ${checksAfter.fine} of ${checksAfter.total} checks looking fine`,
                      `${checksAfter.total}টি মানদণ্ডের মধ্যে ভালো অবস্থা ${checksBefore.fine}টি থেকে ${checksAfter.fine}টি`,
                    )}
                  </span>
                </div>
              )}
            </div>
            <ul className="pf-rows mt-3 border-t border-border">
              <Delta label={L("Spread", "বণ্টন")} before={before.subScores.spread} after={after.subScores.spread} />
              <Delta label={L("Company quality", "কোম্পানির মান")} before={before.subScores.quality} after={after.subScores.quality} />
              <Delta label={L("Price today", "আজকের দাম")} before={before.subScores.price} after={after.subScores.price} />
              <Delta
                label={L("Behaves like this many stocks", "কার্যত কয়টি শেয়ার")}
                before={before.effectiveStocks}
                after={after.effectiveStocks}
                fmt={(v) => v.toFixed(1)}
              />
              <Delta
                label={L(`Biggest holding (${biggest(after)?.code ?? "—"})`, `সবচেয়ে বড় শেয়ার (${biggest(after)?.code ?? "—"})`)}
                before={biggest(before)?.weightPct ?? 0}
                after={biggest(after)?.weightPct ?? 0}
                fmt={(v) => `${Math.round(v)}%`}
              />
            </ul>
            {after.bad[0] && (
              <p className="mt-3 flex items-start gap-3 border-t border-border pt-3 text-sm leading-relaxed text-text-main">
                <span className="pf-dot pf-dot--bad mt-2" aria-hidden />
                <span className="min-w-0">
                  <span className="font-semibold">{L("Still to watch: ", "এখনো খেয়াল রাখুন: ")}</span>
                  {after.bad[0]}
                </span>
              </p>
            )}
          </div>
          </AnswerLock>
        ) : (
          <p className="text-sm text-text-muted">
            {L("Pick a stock to sell, a stock to buy, or both.", "বিক্রি বা কেনার জন্য একটি শেয়ার বাছুন, বা দুটোই।")}
          </p>
        )}

        <p className="text-xs leading-relaxed text-text-muted">
          {L(
            "Priced at today's close, before fees. Nothing is saved; this is only a check, not advice.",
            "হিসাব আজকের সমাপনী দামে, খরচ ধরার আগে। কিছুই সেভ হয় না; এটি শুধু অনুশীলন, পরামর্শ নয়।",
          )}
        </p>
      </div>
    </PfCard>
  );
}
