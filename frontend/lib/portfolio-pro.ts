/**
 * Premium portfolio read — five short sections on top of `analyzePortfolio`:
 * risk check, the price you paid, cash income, you vs the market, and an
 * action list. Built only from what the analysis and the `/api/scores` map
 * already hold; no request of its own. Bilingual like the analysis (Western
 * digits inside Bengali prose).
 *
 * Rendered by `components/portfolio/ProInsights.tsx`, behind one `AnswerLock`
 * for free accounts (`buildPremiumStakes` writes the page's stakes).
 */

import type { AnalysisLang, HoldingInsight, PortfolioAnalysis } from "@/lib/portfolio-analysis";
import type { ScoreItem } from "@/lib/api";
import { money } from "@/lib/formatters";
import { ONE_SHARE_FAIR_PCT } from "@/lib/portfolio-limits";

export type ProLevel = "good" | "watch" | "bad";

export interface ProLine {
  level: ProLevel;
  text: string;
}

export type ProActionKind = "sell" | "trim" | "review" | "buy_more" | "hold";

export interface ProAction {
  code: string;
  companyName: string | null;
  kind: ProActionKind;
  label: string;
  reason: string;
}

export interface ProInsights {
  risk: ProLine[];
  paid: ProLine[];
  income: { yearlyCash: number | null; lines: ProLine[] };
  vsMarket: ProLine[];
  actions: ProAction[];
}

/** A single holding above this share of the money leans on it (the shared line). */
const TRIM_WEIGHT_PCT = ONE_SHARE_FAIR_PCT;

const pct = (v: number) => `${Math.round(v)}%`;
const fix1 = (v: number) => v.toFixed(1);

function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function sumWeight(hs: HoldingInsight[], pred: (h: HoldingInsight) => boolean): number {
  return hs.filter(pred).reduce((a, h) => a + h.weightPct, 0);
}

function nameOf(h: HoldingInsight): string {
  return h.code;
}

export function buildProInsights(
  analysis: PortfolioAnalysis,
  priceMap: Map<string, ScoreItem>,
  lang: AnalysisLang = "en",
): ProInsights {
  const bn = lang === "bn";
  const L = (en: string, bnText: string) => (bn ? bnText : en);
  const hs = analysis.holdings;

  // ---- 1. Risk check -------------------------------------------------------
  const risk: ProLine[] = [];
  const top = [...hs].sort((a, b) => b.weightPct - a.weightPct)[0];
  if (top) {
    const w = top.weightPct;
    risk.push({
      level: w > 40 ? "bad" : w > TRIM_WEIGHT_PCT ? "watch" : "good",
      text: w > TRIM_WEIGHT_PCT
        ? L(
            `${nameOf(top)} is ${pct(w)} of your money. Above ${TRIM_WEIGHT_PCT}%, one bad result from one company hurts the whole portfolio.`,
            `${nameOf(top)}-এ রয়েছে আপনার টাকার ${pct(w)}। এক শেয়ারে ${TRIM_WEIGHT_PCT}%-এর বেশি থাকলে একটি কোম্পানির খারাপ ফলের ধাক্কা পুরো পোর্টফোলিওতে লাগে।`,
          )
        : L(
            `Your biggest share, ${nameOf(top)}, is ${pct(w)} of your money, so no single company can sink you.`,
            `সবচেয়ে বড় বিনিয়োগ ${nameOf(top)}-এ, মোট টাকার ${pct(w)}। তাই কোনো একটি কোম্পানি একাই বড় ক্ষতি করতে পারবে না।`,
          ),
    });
  }
  if (hs.length > 1) {
    const eff = analysis.effectiveStocks;
    risk.push({
      level: eff < 3 ? "bad" : eff < 5 ? "watch" : "good",
      text: L(
        `Your ${hs.length} stocks behave like about ${fix1(eff)} separate ones, because the money isn't spread evenly.${eff < 5 ? " Five or more is a safer spread." : ""}`,
        `টাকা সমানভাবে ছড়ানো না থাকায় আপনার ${hs.length}টি শেয়ার কার্যত প্রায় ${fix1(eff)}টির মতো কাজ করছে।${eff < 5 ? " 5টি বা তার বেশি হলে ঝুঁকি কমে।" : ""}`,
      ),
    });
  }
  const zW = sumWeight(hs, (h) => h.marketCategory === "Z");
  const bW = sumWeight(hs, (h) => h.marketCategory === "B");
  if (zW > 0) {
    risk.push({
      level: "bad",
      text: L(
        `${pct(zW)} of your money is in Z category shares, companies that skipped a dividend or an AGM. They carry the most risk on the DSE.`,
        `আপনার টাকার ${pct(zW)} Z ক্যাটাগরির শেয়ারে, অর্থাৎ যেসব কোম্পানি ডিভিডেন্ড দেয়নি বা এজিএম করেনি। ডিএসইতে এগুলোর ঝুঁকিই সবচেয়ে বেশি।`,
      ),
    });
  } else if (bW > 30) {
    risk.push({
      level: "watch",
      text: L(
        `${pct(bW)} of your money is in B-category stocks, which paid less than 10% dividend.`,
        `আপনার টাকার ${pct(bW)} রয়েছে B ক্যাটাগরির শেয়ারে, যেগুলো 10%-এর কম ডিভিডেন্ড দিয়েছে।`,
      ),
    });
  }
  const weakW = sumWeight(hs, (h) => h.tierKey === "weak");
  if (weakW > 0) {
    risk.push({
      level: weakW > 20 ? "bad" : "watch",
      text: L(
        `${pct(weakW)} of your money is in companies that are mostly weak on our checks.`,
        `আপনার টাকার ${pct(weakW)} রয়েছে এমন কোম্পানিতে, যেগুলো বেশিরভাগ দিকে দুর্বল।`,
      ),
    });
  }
  const staleW = sumWeight(hs, (h) => h.staleData);
  if (staleW > 0) {
    risk.push({
      level: "watch",
      text: L(
        `${pct(staleW)} of your money is in companies whose latest accounts are 2 or more years old, so their grade rests on old numbers.`,
        `আপনার টাকার ${pct(staleW)} রয়েছে এমন কোম্পানিতে, যেগুলোর সর্বশেষ আর্থিক হিসাব 2 বছরের বেশি পুরোনো। ফলে এগুলোর গ্রেড পুরোনো সংখ্যার ওপর নির্ভরশীল।`,
      ),
    });
  }
  const highW = sumWeight(hs, (h) => h.flags.nearHigh);
  if (highW > 30) {
    risk.push({
      level: "watch",
      text: L(
        `${pct(highW)} of your money is in shares near their highest price of the past year. That has helped so far, but a fall would hit a big part of your money at once.`,
        `আপনার টাকার ${pct(highW)} রয়েছে এমন শেয়ারে, যেগুলোর দাম গত এক বছরের সর্বোচ্চের কাছে। এ পর্যন্ত তা ভালোই গেছে, তবে দাম কমলে বিনিয়োগের বড় অংশ একসঙ্গে কমবে।`,
      ),
    });
  }

  // ---- 2. The price you paid ----------------------------------------------
  const paid: ProLine[] = [];
  const judged = hs.filter((h) => h.entryPe != null && h.sectorPe != null && h.entryValuation !== "unknown");
  const over = judged.filter((h) => h.entryValuation === "expensive").sort((a, b) => b.weightPct - a.weightPct);
  const under = judged.filter((h) => h.entryValuation === "cheap").sort((a, b) => b.weightPct - a.weightPct);
  for (const h of over.slice(0, 3)) {
    paid.push({
      level: "watch",
      text: L(
        `You paid more than usual for ${nameOf(h)}: ${fix1(h.entryPe as number)} times its yearly profit, where its sector usually trades at ${fix1(h.sectorPe as number)}.`,
        `${nameOf(h)} কিনতে বেশি দাম দিয়েছেন: কেনা দামে পিই ${fix1(h.entryPe as number)}, যেখানে সেক্টরে সাধারণত ${fix1(h.sectorPe as number)}।`,
      ),
    });
  }
  for (const h of under.slice(0, 2)) {
    paid.push({
      level: "good",
      text: L(
        `Good buy on ${nameOf(h)}: ${fix1(h.entryPe as number)} times profit against ${fix1(h.sectorPe as number)} for its sector.`,
        `${nameOf(h)} ভালো দামে কিনেছেন: কেনা দামে পিই ${fix1(h.entryPe as number)}, সেক্টরে ${fix1(h.sectorPe as number)}।`,
      ),
    });
  }
  if (!paid.length && judged.length) {
    paid.push({
      level: "good",
      text: L(
        "Nothing stands out. You paid about normal prices for what these companies earn.",
        "উল্লেখ করার মতো কিছু নেই। কোম্পানিগুলোর মুনাফার তুলনায় স্বাভাবিক দামেই কিনেছেন।",
      ),
    });
  }

  // ---- 3. Cash income ------------------------------------------------------
  const income: ProInsights["income"] = { yearlyCash: null, lines: [] };
  let cash = 0;
  let cost = 0;
  let payersW = 0;
  let best: { h: HoldingInsight; yoc: number } | null = null;
  for (const h of hs) {
    const y = priceMap.get(h.code.toUpperCase())?.div_yield_pct ?? null;
    cost += h.qty * h.buyPrice;
    if (y == null || y <= 0 || h.ltp == null) continue;
    cash += (h.qty * h.ltp * y) / 100;
    payersW += h.weightPct;
    const yoc = h.buyPrice > 0 ? (y * h.ltp) / h.buyPrice : 0;
    if (!best || yoc > best.yoc) best = { h, yoc };
  }
  if (cash > 0) {
    income.yearlyCash = cash;
    const yocAll = cost > 0 ? (cash / cost) * 100 : null;
    income.lines.push({
      level: "good",
      text: L(
        `At last year's dividends you would get about ${money(cash)} a year in cash${yocAll != null ? `, or ${yocAll.toFixed(1)}% of what you paid` : ""}, before tax.`,
        `গত বছরের ডিভিডেন্ড ধরে বছরে প্রায় ${money(cash)} নগদ পাবেন${yocAll != null ? `, যা কেনা দামের ${yocAll.toFixed(1)}%` : ""}, কর কাটার আগে।`,
      ),
    });
    if (best && best.yoc > 0) {
      income.lines.push({
        level: "good",
        text: L(
          `${nameOf(best.h)} pays you the most for what you paid: ${best.yoc.toFixed(1)}% a year.`,
          `কেনা দামের তুলনায় ${nameOf(best.h)} সবচেয়ে বেশি দেয়: বছরে ${best.yoc.toFixed(1)}%।`,
        ),
      });
    }
  }
  const nonPayW = 100 - payersW;
  if (hs.length && nonPayW >= 30) {
    income.lines.push({
      level: "watch",
      text: L(
        `${pct(nonPayW)} of your money is in stocks that paid no cash dividend last year.`,
        `আপনার টাকার ${pct(nonPayW)} রয়েছে এমন শেয়ারে, যেগুলো গত বছর নগদ ডিভিডেন্ড দেয়নি।`,
      ),
    });
  }

  // ---- 4. You vs the market -----------------------------------------------
  const vsMarket: ProLine[] = [];
  const all = Array.from(priceMap.values());
  const mktScore = median(all.map((s) => s.score).filter((v): v is number => typeof v === "number"));
  const scored = hs.filter((h) => h.score != null);
  const scoredW = scored.reduce((a, h) => a + h.weightPct, 0);
  if (mktScore != null && scoredW > 0) {
    const mine = scored.reduce((a, h) => a + (h.score as number) * h.weightPct, 0) / scoredW;
    const better = mine >= mktScore;
    vsMarket.push({
      level: better ? "good" : mine >= mktScore - 5 ? "watch" : "bad",
      text: L(
        `Your money sits in companies scoring ${Math.round(mine)} on average; the typical DSE company scores ${Math.round(mktScore)}.`,
        `আপনার কোম্পানিগুলোর গড় স্কোর ${Math.round(mine)}; ডিএসইর সাধারণ কোম্পানির স্কোর ${Math.round(mktScore)}।`,
      ),
    });
  }
  const mktPe = median(
    all
      .map((s) => (s.ltp != null && s.eps != null && s.eps > 0 ? s.ltp / s.eps : NaN))
      .filter((v) => v > 0 && v < 200),
  );
  let value = 0;
  let earnings = 0;
  for (const h of hs) {
    const eps = priceMap.get(h.code.toUpperCase())?.eps ?? null;
    if (h.ltp == null || eps == null || eps <= 0) continue;
    value += h.qty * h.ltp;
    earnings += h.qty * eps;
  }
  if (mktPe != null && earnings > 0) {
    const myPe = value / earnings;
    vsMarket.push({
      level: myPe <= mktPe ? "good" : myPe <= mktPe * 1.3 ? "watch" : "bad",
      text: L(
        `Today your stocks cost ${fix1(myPe)} times what they earn in a year; the typical DSE share costs ${fix1(mktPe)} times.`,
        `আজ আপনার শেয়ারগুলোর পিই ${fix1(myPe)}; ডিএসইর সাধারণ শেয়ারের পিই ${fix1(mktPe)}।`,
      ),
    });
  }

  // ---- 5. Your action list -------------------------------------------------
  const LABEL: Record<ProActionKind, string> = {
    sell: L("Think about selling", "বিক্রির কথা ভাবুন"),
    trim: L("Trim it", "কিছুটা কমান"),
    review: L("Read the warning", "সতর্কতাটি পড়ুন"),
    buy_more: L("Good to add", "আরও কেনা যায়"),
    // No Hold advice exists (signal_service): a share with no signal says so.
    hold: L("No signal today", "আজ কোনো সংকেত নেই"),
  };
  const ORDER: Record<ProActionKind, number> = { sell: 0, trim: 1, review: 2, buy_more: 3, hold: 4 };
  const actions: ProAction[] = hs
    .map((h): ProAction => {
      // The backend's advice decides (signal_service.holding_signal, weight-aware
      // since 2026-11-05) — the list no longer adds its own "Trim" for any big
      // share, so a big share at a fair price isn't told to sell some.
      const s = h.signal.signal;
      const kind: ProActionKind =
        s === "sell" ? "sell" : s === "trim" ? "trim" : s === "review" ? "review" : s === "buy_more" ? "buy_more" : "hold";
      const reason =
        kind === "trim"
          ? L(
              `It is ${pct(h.weightPct)} of your money and its price is high or near its top this year. Selling some lowers the risk.`,
              `আপনার টাকার ${pct(h.weightPct)} এতে রয়েছে, আর দাম এখন বেশি বা বছরের সর্বোচ্চের কাছে। কিছুটা বিক্রি করলে ঝুঁকি কমে।`,
            )
          : kind === "hold"
            ? [h.descriptor, h.signal.reason].filter(Boolean).join(" ")
            : h.signal.reason || h.oneLiner;
      return { code: h.code, companyName: h.companyName, kind, label: LABEL[kind], reason };
    })
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);

  return { risk, paid, income, vsMarket, actions };
}

const valueOf = (h: HoldingInsight) => h.qty * (h.ltp ?? h.buyPrice);

/**
 * The reader's own stakes for the portfolio page's one Premium lock: up to
 * three lines, in taka where there is a figure, most pressing first. Each line
 * names money the reader already has at stake — the *what* stays free on the
 * page (Sell chips, the warnings list, the allocation chart); the plan for it
 * is what sits behind the lock.
 */
export function buildPremiumStakes(
  analysis: PortfolioAnalysis,
  insights: ProInsights,
  watchCount: number,
  lang: AnalysisLang = "en",
): string[] {
  const bn = lang === "bn";
  const L = (en: string, bnText: string) => (bn ? bnText : en);
  const hs = analysis.holdings;
  const out: string[] = [];

  const sells = hs.filter((h) => h.signal.signal === "sell");
  if (sells.length) {
    const v = sells.reduce((a, h) => a + valueOf(h), 0);
    out.push(L(
      `${money(v)} of your money is in ${sells.length === 1 ? `${sells[0].code}, marked Sell` : `${sells.length} shares marked Sell`}: what to do about it`,
      `আপনার ${money(v)} ${sells.length === 1 ? `${sells[0].code}-এ, যেটিতে এখন বিক্রির সংকেত` : `বিক্রির সংকেতে থাকা ${sells.length}টি শেয়ারে`}: এখন করণীয় কী`,
    ));
  }

  const top = [...hs].sort((a, b) => b.weightPct - a.weightPct)[0];
  if (top && hs.length > 1 && top.weightPct > TRIM_WEIGHT_PCT) {
    out.push(L(
      `${money(valueOf(top))}, or ${pct(top.weightPct)} of your money, sits in ${top.code} alone`,
      `${money(valueOf(top))}, অর্থাৎ আপনার টাকার ${pct(top.weightPct)}, শুধু ${top.code}-এ`,
    ));
  }

  const shaky = hs.filter((h) => h.marketCategory === "Z" || h.tierKey === "weak");
  if (shaky.length) {
    const v = shaky.reduce((a, h) => a + valueOf(h), 0);
    out.push(L(
      `${money(v)} is in weak or Z-category companies`,
      `${money(v)} দুর্বল বা Z ক্যাটাগরির কোম্পানিতে`,
    ));
  }

  const over = hs.filter((h) => h.entryValuation === "expensive");
  if (over.length) {
    const v = over.reduce((a, h) => a + h.qty * h.buyPrice, 0);
    out.push(L(
      `You paid above the usual price on ${money(v)} of shares`,
      `${money(v)}-এর শেয়ার স্বাভাবিকের চেয়ে বেশি দামে কিনেছেন`,
    ));
  }

  if (watchCount > 0) {
    out.push(L(
      `${watchCount} thing${watchCount === 1 ? "" : "s"} spotted on your stocks in 30 days`,
      `গত 30 দিনে আপনার শেয়ার নিয়ে ${watchCount}টি খবর`,
    ));
  }

  const cash = insights.income.yearlyCash;
  if (cash != null && cash > 0) {
    out.push(L(
      `About ${money(cash)} a year in dividends, and when each one arrives`,
      `বছরে প্রায় ${money(cash)} ডিভিডেন্ড, আর কোনটি কবে আসবে`,
    ));
  }

  return out.slice(0, 3);
}
