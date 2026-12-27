"use client";

import { useEffect, useState } from "react";
import PfSubPage, { usePidParam } from "./PfSubPage";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import AnswerLock from "@/components/premium/AnswerLock";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { apiGetPortfolioMonth, type PortfolioMonth } from "@/lib/api";
import { bnMonth } from "@/lib/bn";
import { monthEn } from "@/lib/month-words";
import { formatDate, takaGroup } from "@/lib/formatters";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";

/** Shares named under "What moved your money"; the rest are one line. */
const NAMED = 5;

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${takaGroup(Math.abs(v))}`;
const tone = (v: number) => (v > 0 ? "pf-up" : v < 0 ? "pf-down" : "");

function eventWords(e: PortfolioMonth["events"][number]): { en: string; bn: string } {
  const n = e.qty.toLocaleString("en-US");
  const s = e.qty === 1 ? "share" : "shares";
  if (e.kind === "buy") return { en: `You bought ${n} ${e.code} ${s}`, bn: `${e.code}-এর ${n}টি শেয়ার কিনেছেন` };
  if (e.kind === "sell") return { en: `You sold ${n} ${e.code} ${s}`, bn: `${e.code}-এর ${n}টি শেয়ার বিক্রি করেছেন` };
  if (e.kind === "bonus") return { en: `${e.code} gave you ${n} bonus ${s}`, bn: `${e.code} থেকে ${n}টি বোনাস শেয়ার পেয়েছেন` };
  return { en: `Cash dividend from ${e.code}`, bn: `${e.code}-এর নগদ ডিভিডেন্ড` };
}

function Sheet({ m }: { m: PortfolioMonth }) {
  const named = m.shares.length > NAMED + 1 ? m.shares.slice(0, NAMED) : m.shares;
  const rest = m.shares.slice(named.length).reduce((a, s) => a + s.move, 0);
  const hasRest = named.length < m.shares.length;
  return (
    <article className="soft-card pf-card statement-sheet pmo">
      <h2 className="pft-why-t">
        <T en={monthEn(m.month)} bn={bnMonth(m.month)} />
      </h2>
      <dl className="pmo-top">
        <div>
          <dt>
            <T en={`Worth on ${formatDate(m.as_of)}`} bn={`${formatDate(m.as_of)} তারিখে মূল্য`} />
          </dt>
          <dd>{m.value != null ? takaGroup(m.value) : "—"}</dd>
        </div>
        <div>
          <dt><T en="Change in your profit" bn="লাভের পরিবর্তন" /></dt>
          <dd className={m.change != null ? tone(m.change) : ""}>{m.change != null ? signed(m.change) : "—"}</dd>
        </div>
        <div>
          <dt><T en="Dividends received" bn="পাওয়া ডিভিডেন্ড" /></dt>
          <dd>{takaGroup(m.dividends)}</dd>
        </div>
      </dl>

      <section>
        <h3 className="pf-card-title"><T en="What moved your money" bn="যেসব শেয়ারে টাকা বেড়েছে বা কমেছে" /></h3>
        {m.shares.length === 0 ? (
          <p className="pf-card-note">
            <T en="We have no prices for your shares in this month." bn="এই মাসে আপনার শেয়ারগুলোর কোনো দাম আমাদের কাছে নেই।" />
          </p>
        ) : (
          <ul className="pmo-rows">
            {named.map((s) => (
              <li key={s.code}>
                <span>{s.code}</span>
                <b className={`pf-num ${tone(s.move)}`}>{signed(s.move)}</b>
              </li>
            ))}
            {hasRest && (
              <li>
                <span><T en="Your other shares" bn="আপনার অন্য শেয়ারগুলো" /></span>
                <b className={`pf-num ${tone(rest)}`}>{signed(rest)}</b>
              </li>
            )}
          </ul>
        )}
        {m.unpriced.length > 0 && m.shares.length > 0 && (
          <p className="pf-fine">
            <T en={`No price that month: ${m.unpriced.join(", ")}.`} bn={`এ মাসে দাম পাওয়া যায়নি: ${m.unpriced.join(", ")}।`} />
          </p>
        )}
      </section>

      <section>
        <h3 className="pf-card-title"><T en="What happened" bn="মাসজুড়ে যা ঘটেছে" /></h3>
        <ul className="pmo-rows">
          {m.events.map((e, i) => {
            const w = eventWords(e);
            return (
              <li key={i}>
                <span>
                  <T en={w.en} bn={w.bn} />
                  <span className="dvy-when">{formatDate(e.date)}</span>
                </span>
                {e.amount != null && <b className="pf-num">{takaGroup(e.amount)}</b>}
              </li>
            );
          })}
          {m.events.length === 0 && (
            <li>
              <span><T en="You logged no buys, sales or dividends." bn="কোনো কেনা, বিক্রি বা ডিভিডেন্ড লেখা হয়নি।" /></span>
            </li>
          )}
          {m.check && (
            <li>
              <span><T en="Checks that look fine" bn="যতগুলো মানদণ্ডে অবস্থা ভালো" /></span>
              <b className="pf-num"><T en={`${m.check.fine} of ${m.check.total}`} bn={`${m.check.total}টির ${m.check.fine}টি`} /></b>
            </li>
          )}
        </ul>
      </section>

      <p className="pf-fine">
        <T
          en="TopStockBD. Built from what you logged here. Your broker's statement is the official record."
          bn="TopStockBD। এখানে আপনার লেখা তথ্য থেকে তৈরি। চূড়ান্ত হিসাবের জন্য ব্রোকারের স্টেটমেন্ট দেখুন।"
        />
      </p>
    </article>
  );
}

/**
 * "Your month, on one page" (2026-12-28, linked from Activity): one finished
 * month, to read or keep as a PDF. Premium (screen-only).
 */
export default function MonthClient() {
  const { isLoggedIn } = useAuth();
  const { lang } = useLang();
  const pid = usePidParam();
  const [months, setMonths] = useState<string[] | null>(null);
  const [data, setData] = useState<PortfolioMonth | null>(null);
  const [want, setWant] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isLoggedIn || pid === undefined) return;
    let cancelled = false;
    apiGetPortfolioMonth(pid, want)
      .then((r) => {
        if (cancelled) return;
        setMonths(r.months);
        setData(r.month);
      })
      .catch(() => {
        if (cancelled) return;
        if (!want) return setError(true);
        // The month on screen stays; the chooser goes back to it.
        setWant(null);
        toast({ message: <T en="We couldn't load that month. Please try again." bn="মাসটি লোড করা যায়নি। আবার চেষ্টা করুন।" />, tone: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, pid, want]);

  return (
    <PfSubPage
      path="/portfolio/month"
      signIn={<T en="Sign in to see your month" bn="আপনার মাসের হিসাব দেখতে সাইন ইন করুন" />}
      failed={<T en="We couldn't load your month" bn="মাসের হিসাব এখন লোড করা যাচ্ছে না" />}
      error={error}
      ready={months != null}
    >
      {months && !data && (
        <EmptyState
          title={<T en="Your first month isn't finished yet" bn="আপনার প্রথম মাস এখনো শেষ হয়নি" />}
          message={
            <T
              en="This page fills in when the first full month with your shares ends."
              bn="শেয়ার যোগ করার পর প্রথম মাস শেষ হলে এই পেজে হিসাব দেখা যাবে।"
            />
          }
        />
      )}
      {months && data && (
        <>
          <div className="pmo-bar print-hide">
            <label htmlFor="pmo-month" className="sr-only">
              <T en="Month" bn="মাস" />
            </label>
            <select id="pmo-month" className="pf-sort" value={want ?? data.month} onChange={(e) => setWant(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {lang === "bn" ? bnMonth(m) : monthEn(m)}
                </option>
              ))}
            </select>
          </div>
          <AnswerLock
            job="watch"
            lock="Your month"
            what={{ en: "Your month, on one page", bn: "আপনার মাসের হিসাব" }}
            lines={[
              { en: "Which shares moved your money, and by how much", bn: "কোন শেয়ারে কত টাকা বেড়েছে বা কমেছে" },
              { en: "Your trades, dividends and checks for the month, ready to save as a PDF", bn: "মাসের লেনদেন, ডিভিডেন্ড ও মানদণ্ডের ফল, PDF হিসেবে রাখার উপযোগী" },
            ]}
          >
            <Sheet m={data} />
            <div className="print-hide mt-3">
              <Button
                type="button"
                onClick={() => {
                  trackEvent("portfolio_month", { action: "print", month: data.month });
                  window.print();
                }}
              >
                <T en="Save as PDF" bn="PDF সেভ করুন" />
              </Button>
            </div>
          </AnswerLock>
        </>
      )}
    </PfSubPage>
  );
}
