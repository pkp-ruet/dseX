"use client";

import { PremiumGo } from "@/components/premium/FreeWeek";
import { useEffect, useRef } from "react";
import Link from "@/components/ui/Link";
import { IconCrown, IconLock } from "@/components/ui/icons";
import ReportKeyButton from "@/components/premium/ReportKeyButton";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { takaGroup } from "@/lib/formatters";
import { PREMIUM_PATH, usePremium } from "@/lib/premium";
import { savePremiumContext } from "@/lib/premium-context";
import { trackEvent } from "@/lib/track";
import type { Bi, StockAnalysis } from "@/lib/stock-report";
import { changesSince, shortDay, useLastRead } from "@/lib/last-read";
import { useMyStake } from "../YourPosition";

/** Which version of the card a GA event came from (v3 = the analysis card,
 *  2026-11-05; v4 = the "In short" shape, 2026-11-24; v5 = this share's
 *  findings counted, one line free, 2026-11-30). */
const VARIANT = "v5";

/** "1 Dec" — when the month's free analyses come back (Dhaka calendar). */
function comesBack(month: string | undefined): Bi {
  const m = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const en = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const bn = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
  const i = m ? Number(m[2]) % 12 : 0;
  return { en: `1 ${en[i]}`, bn: `1 ${bn[i]}` };
}

/** The shares they read, each a link back to its analysis. */
function ReadList({ codes }: { codes: string[] }) {
  return (
    <>
      {codes.map((c, i) => (
        <span key={c}>
          {i > 0 && ", "}
          <Link href={`/stock/${c}#ch-analysis`} prefetch={false} className="font-semibold underline">
            {c}
          </Link>
        </span>
      ))}
    </>
  );
}

/** "3 things" / "1 thing" / "3টি": a count, never the things. */
function things(n: number): Bi {
  return { en: `${n} ${n === 1 ? "thing" : "things"}`, bn: `${n}টি` };
}

/** "We read X. We found 3 good things and 2 to keep an eye on." — counts only. */
function foundLine(name: string, good: number, watch: number): Bi {
  const g = { en: `${good} good ${good === 1 ? "thing" : "things"}`, bn: `${good}টি ভালো দিক` };
  const w = { en: `${watch} ${watch === 1 ? "thing" : "things"} to keep an eye on`, bn: `খেয়াল রাখার মতো ${watch}টি বিষয়` };
  const read = { en: `We read ${name}.`, bn: `${name} বিশ্লেষণ করা হয়েছে।` };
  if (good && watch) return { en: `${read.en} We found ${g.en} and ${w.en}.`, bn: `${read.bn} পাওয়া গেছে ${g.bn} ও ${w.bn}।` };
  if (good) return { en: `${read.en} We found ${g.en}.`, bn: `${read.bn} পাওয়া গেছে ${g.bn}।` };
  if (watch) return { en: `${read.en} We found ${w.en}.`, bn: `${read.bn} পাওয়া গেছে ${w.bn}।` };
  return {
    en: `We read ${name}: its profit, loans, business, dividend, price and safety.`,
    bn: `${name}-এর মুনাফা, ঋণ, ব্যবসা, ডিভিডেন্ড, দাম ও নিরাপত্তা খুঁটিয়ে দেখা হয়েছে।`,
  };
}

/** Grey bars where the hidden lines go: as many as there are lines (at most
 *  three), or one wide bar for the price. */
function Ghosts({ n, bar = false }: { n: number; bar?: boolean }) {
  if (n <= 0) return null;
  const widths = bar ? ["100%"] : ["88%", "64%", "76%"].slice(0, Math.min(3, n));
  return (
    <span className="spa-ghosts" aria-hidden="true">
      {widths.map((w, i) => (
        <span key={i} className="spa-ghost" data-bar={bar ? "true" : undefined} style={{ width: w }} />
      ))}
    </span>
  );
}

/**
 * THE Premium card on the stock page (`#ch-premium`; rebuilt 2026-11-05, user:
 * "the way we are introducing our premium need to change … our main goal is
 * to present our fundamental analysis"). It sells OUR ANALYSIS of the company
 * and sits right under the cover, above the chart.
 *
 * 2026-11-30 (the stock analysis plan, GA `variant: "v5"`): the card names
 * what we found on THIS share, counted ("We read X. We found 3 good things
 * and 2 to keep an eye on"), says when a safety check found a serious
 * problem, opens the first good line for free, and says how many things
 * changed since the reader last looked at the share. Then the locked rows
 * (the rest counted with grey bars, the price, the dated changes, the six
 * parts), one button, and the free taste. Never a hidden line's words.
 *
 * A signed-in free reader's first 3 shares a month open by themselves (10
 * until 2026-11-30), so the card says first when those are read ("used_up").
 */
export default function PremiumPromo({
  code,
  name,
  analysis,
  ltp,
}: {
  code: string;
  name: string;
  analysis: StockAnalysis;
  ltp: number | null;
}) {
  const { user } = useAuth();
  const { state } = usePremium();
  const { bn } = useLang();
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);

  const first = (user?.display_name ?? "").trim().split(/\s+/)[0] || "";
  const { mine } = useMyStake(code);
  const qty = mine.reduce((s, h) => s + (Number(h.qty) || 0), 0);
  const held = qty > 0 && ltp != null ? qty * ltp : null;

  const g = analysis.grade;
  // Counts only: how many good things and things to watch, never which
  // (`tally` counts before the short lists are cut; older backends send none).
  // The Analysis tab's own lists (`plain.good` / `plain.worries`) when sent, so
  // the card and the tab count the same things (2026-12-19 review: KOHINOOR's
  // card said "2 good, 2 to watch" while its analysis listed 3 of each).
  const plain = analysis.plain ?? null;
  const nGood = plain ? plain.good.length : analysis.tally?.good ?? analysis.good?.length ?? 0;
  const nWatch = plain ? plain.worries.length : analysis.tally?.watch ?? analysis.watch?.length ?? 0;
  const serious = analysis.tally?.serious ?? 0;
  // One real line free on every share: the first good thing.
  const freeGood = (plain ? plain.good[0] : analysis.good?.[0]) ?? null;
  const restGood = Math.max(0, nGood - (freeGood ? 1 : 0));
  const found = foundLine(name, nGood, nWatch);
  const nChanges = analysis.changes?.length ?? 0;
  // "Since you last looked at it": how many things changed, never which.
  const { last } = useLastRead(code);
  const since = changesSince(analysis.changes, last);

  // The month's free analyses, all read (a guest has none; a failed open has some left).
  const keys = user?.report_keys;
  const usedUp = state === "free" && !!keys && keys.left <= 0;
  const read = (keys?.read ?? []).filter((c) => c !== code.toUpperCase());
  const shown = read.slice(0, 3);
  const more = read.length - shown.length;
  const back = comesBack(keys?.month);

  const href = user ? `${PREMIUM_PATH}#pay` : PREMIUM_PATH;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (seen.current || !entries.some((e) => e.isIntersecting)) return;
        seen.current = true;
        trackEvent("premium_lock_view", {
          area: "stock", lock: "stock-promo", state, stakes: analysis.parts.length, variant: VARIANT,
          holder: held ? 1 : 0, grade: g.word.en, used_up: usedUp ? 1 : 0,
          good: nGood, watch: nWatch, serious, since: since.length,
        });
        io.disconnect();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state, analysis.parts.length, held, g.word.en, usedUp, nGood, nWatch, serious, since.length]);

  const onTap = () => {
    trackEvent("premium_lock_tap", {
      area: "stock", lock: "stock-promo", state, stakes: analysis.parts.length, variant: VARIANT,
      holder: held ? 1 : 0, used_up: usedUp ? 1 : 0, since: since.length,
    });
    const stake = held ? (bn ? `${code}-এ আপনার ${takaGroup(held)}` : `Your ${takaGroup(held)} in ${code}`) : null;
    savePremiumContext({
      from: "stock",
      label: bn ? `${name}: আমাদের বিশ্লেষণ` : `Our analysis of ${name}`,
      stakes: [
        ...(stake ? [stake] : []),
        ...(bn
          ? [`${nGood}টি ভালো দিক`, `খেয়াল রাখার মতো ${nWatch}টি বিষয়`, "আজকের দাম কি ন্যায্য"]
          : [`${nGood} good ${nGood === 1 ? "thing" : "things"}`, `${nWatch} to keep an eye on`, "Is today's price fair"]
        ).slice(0, stake ? 2 : 3),
      ],
    });
  };

  return (
    <section ref={ref} id="ch-premium" className="sp stock-anchor" aria-labelledby="sp-t">
      <div className="sp-top">
        <p className="sp-tag">
          <span className="sp-medal" aria-hidden="true">
            <IconCrown size={16} />
          </span>
          <T en={`Premium · Our analysis of ${name}`} bn={`প্রিমিয়াম · ${name}: আমাদের বিশ্লেষণ`} />
        </p>
        {usedUp && keys && (
          <p className="spa-used">
            <T
              en={
                <>
                  You have read your {keys.per_month} free analyses this month
                  {shown.length > 0 && <>: <ReadList codes={shown} />{more > 0 && ` and ${more} more`}</>}. {keys.per_month} more come on {back.en}.
                </>
              }
              bn={
                <>
                  এ মাসের {keys.per_month}টি ফ্রি বিশ্লেষণ পড়া শেষ
                  {shown.length > 0 && <>: <ReadList codes={shown} />{more > 0 && ` এবং আরও ${more}টি`}</>}। {back.bn} থেকে আবার {keys.per_month}টি পাবেন।
                </>
              }
            />
          </p>
        )}
        {held != null && (
          <p className="spx-stake">
            <b className="pv">{takaGroup(held)}</b>
            <span>
              <T
                en={`${first ? `${first}, you` : "You"} have this much in ${code}.`}
                bn={`${first ? `${first}, ` : ""}${code}-এ আপনার বিনিয়োগ এই পরিমাণ।`}
              />
            </span>
          </p>
        )}
        <h2 id="sp-t" className="sp-title">
          <T en={found.en} bn={found.bn} />
        </h2>
        <p className="sp-lead">
          {serious > 0 ? (
            <T
              en={`Our safety checks also found ${serious === 1 ? "a serious problem" : `${serious} serious problems`}. Premium shows you each one, what we think today's price is worth, and why.`}
              bn={`নিরাপত্তা মানদণ্ডে ${serious}টি গুরুতর সমস্যাও ধরা পড়েছে। প্রিমিয়ামে প্রতিটি সমস্যা, আমাদের হিসাবে শেয়ারটির ন্যায্য দাম এবং তার কারণ দেখতে পাবেন।`}
            />
          ) : (
            <T
              en="Premium shows you each one, what we think today's price is worth, and why."
              bn="প্রিমিয়ামে প্রতিটি বিষয়, আমাদের হিসাবে শেয়ারটির ন্যায্য দাম এবং তার কারণ দেখতে পাবেন।"
            />
          )}
        </p>
        {last && since.length > 0 && (
          <p className="spa-since">
            <T
              en={`${since.length} ${since.length === 1 ? "thing has" : "things have"} changed in our analysis since you last looked at it on ${shortDay(last).en}.`}
              bn={`${shortDay(last).bn} শেষবার দেখার পর আমাদের বিশ্লেষণে ${since.length}টি পরিবর্তন এসেছে।`}
            />
          </p>
        )}
      </div>

      <div className="sp-body">
        {freeGood && (
          <div className="spa-free">
            <p className="spa-free-k">
              <T en="Free: the first thing we found" bn="ফ্রি: প্রথম পর্যবেক্ষণ" />
            </p>
            <p className="spa-free-t">
              <span className="spa-mk" data-tone="good" aria-hidden="true">✓</span>
              <span>
                <T en={freeGood.en} bn={freeGood.bn} />
              </span>
            </p>
          </div>
        )}
        <p className="sp-k">
          <T en="The rest of our analysis" bn="বিশ্লেষণের বাকি অংশ" />
        </p>
        <ul className="spa-rows">
          {restGood > 0 && (
            <li className="spa-row">
              <span className="spa-mk" data-tone="good" aria-hidden="true">✓</span>
              <span className="min-w-0">
                <b className="spa-name">
                  <T en={freeGood ? "More good things" : "What's good"} bn={freeGood ? "আরও ভালো দিক" : "ভালো দিক"} />
                </b>
                <Ghosts n={restGood} />
              </span>
              <span className="spa-cnt"><T en={things(restGood).en} bn={things(restGood).bn} /></span>
            </li>
          )}
          {nWatch > 0 && (
            <li className="spa-row">
              <span className="spa-mk" data-tone="fair" aria-hidden="true">!</span>
              <span className="min-w-0">
                <b className="spa-name"><T en="Keep an eye on" bn="যা খেয়াল রাখবেন" /></b>
                <Ghosts n={nWatch} />
              </span>
              <span className="spa-cnt"><T en={things(nWatch).en} bn={things(nWatch).bn} /></span>
            </li>
          )}
          <li className="spa-row">
            <span className="spa-mk spa-mk--lock" aria-hidden="true"><IconLock size={12} /></span>
            <span className="min-w-0">
              <b className="spa-name"><T en="Today's price, against what we think it is worth" bn="ন্যায্য দামের তুলনায় আজকের দাম" /></b>
              <Ghosts n={1} bar />
            </span>
          </li>
          {nChanges > 0 && (
            <li className="spa-row">
              <span className="spa-mk spa-mk--lock" aria-hidden="true"><IconLock size={12} /></span>
              <span className="min-w-0">
                <b className="spa-name"><T en="What changed in our analysis, with dates" bn="আমাদের বিশ্লেষণে কী বদলেছে, তারিখসহ" /></b>
              </span>
              <span className="spa-cnt"><T en={things(nChanges).en} bn={things(nChanges).bn} /></span>
            </li>
          )}
          <li className="spa-row">
            <span className="spa-mk spa-mk--lock" aria-hidden="true"><IconLock size={12} /></span>
            <span className="min-w-0">
              <b className="spa-name">
                <T
                  en="Why we say it: profit, loans, business, dividend, price and safety"
                  bn="মূল্যায়নের ভিত্তি: মুনাফা, ঋণ, ব্যবসা, ডিভিডেন্ড, দাম ও নিরাপত্তা"
                />
              </b>
            </span>
            <span className="spa-cnt"><T en={`${analysis.parts.length} parts`} bn={`${analysis.parts.length}টি অংশ`} /></span>
          </li>
        </ul>
        <p className="spa-every">
          <T
            en="Our analysis of every DSE share, kept up to date: read again after every result, with a note when our view of a share you read changes."
            bn="ডিএসইর প্রতিটি শেয়ারের হালনাগাদ বিশ্লেষণ: প্রতিটি আর্থিক ফলের পর নতুন করে মূল্যায়ন হয়, আর আপনার পড়া শেয়ারে আমাদের মূল্যায়ন বদলালে জানিয়ে দেওয়া হয়।"
          />
        </p>
      </div>
      <div className="sp-foot">
        <div className="sp-cta">
          <PremiumGo src="stock-promo" href={href} onClick={onTap} size="lg" block>
            <T en="Read the full analysis" bn="পুরো বিশ্লেষণ পড়ুন" />
          </PremiumGo>
        </div>
      </div>

      {!usedUp && (
        <div className="sp-body">
          <div className="spx-taste">
            <p className="spx-taste-k">
              <T en={`Try it free on ${code}`} bn={`${code}-এর বিশ্লেষণ ফ্রিতে দেখুন`} />
            </p>
            <div className="spx-taste-act">
              <ReportKeyButton code={code} />
            </div>
          </div>
        </div>
      )}

      <p className="sp-fine">
        {state === "guest" ? (
          <T
            en="Create a free account, then pay by bKash, Nagad or bank transfer. Nothing renews by itself."
            bn="ফ্রি অ্যাকাউন্ট খুলে বিকাশ, নগদ বা ব্যাংক ট্রান্সফারে মূল্য পরিশোধ করুন। মেয়াদ শেষে স্বয়ংক্রিয়ভাবে নবায়ন হয় না।"
          />
        ) : (
          <T en="Pay by bKash, Nagad or bank transfer. Nothing renews by itself." bn="বিকাশ, নগদ বা ব্যাংক ট্রান্সফারে মূল্য পরিশোধ করা যায়। মেয়াদ শেষে স্বয়ংক্রিয়ভাবে নবায়ন হয় না।" />
        )}
      </p>
    </section>
  );
}
