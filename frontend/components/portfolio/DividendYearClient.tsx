"use client";

import { useEffect, useState } from "react";
import PfSubPage, { usePidParam } from "./PfSubPage";
import EmptyState from "@/components/ui/EmptyState";
import PremiumCard from "@/components/premium/PremiumCard";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { apiGetDividendYear, type DividendYear, type DividendYearItem } from "@/lib/api";
import { bnMonth } from "@/lib/bn";
import { monthEn } from "@/lib/month-words";
import { formatDate, takaGroup } from "@/lib/formatters";

/** Bar heights drawn for a free reader; they are said to be placeholders. */
const PLACEHOLDER = [30, 0, 55, 0, 80, 40, 0, 65, 0, 35, 100, 0];

/** Twelve bars, one a month. */
function Bars({ months, heights }: { months: string[]; heights: number[] }) {
  return (
    <div className="dvy-bars" aria-hidden="true">
      {months.map((m, i) => (
        <div key={m}>
          <i data-none={heights[i] > 0 ? undefined : ""} style={{ height: `${Math.max(2, heights[i])}%` }} />
          <span>
            <T en={monthEn(m).slice(0, 1)} bn={bnMonth(m, false).slice(0, 2)} />
          </span>
        </div>
      ))}
    </div>
  );
}

function ItemLine({ i }: { i: DividendYearItem }) {
  const day = formatDate(i.date);
  return (
    <li>
      <span>
        <b>{i.code}</b>
        {i.cut && (
          <span className="text-watch">
            {" "}
            <T en="(may be cut)" bn="(কমতে পারে)" />
          </span>
        )}
        <span className="dvy-when">
          {i.announced ? (
            <T en={`Announced, record date ${day}`} bn={`ঘোষণা হয়েছে, রেকর্ড ডেট ${day}`} />
          ) : (
            <T en={`Not announced yet, likely around ${day}`} bn={`এখনো ঘোষণা হয়নি, সম্ভাব্য সময় ${day}-এর কাছাকাছি`} />
          )}
        </span>
      </span>
      <span className="pf-num">{takaGroup(i.amount)}</span>
    </li>
  );
}

/**
 * "Your dividend year" (2026-12-28, from the Dividends row on the portfolio):
 * the cash the reader's shares are likely to pay over the next 12 months. The
 * yearly total is free; the months and the shares are Premium.
 */
export default function DividendYearClient() {
  const { isLoggedIn } = useAuth();
  const pid = usePidParam();
  const open = usePremiumOpen();
  const [year, setYear] = useState<DividendYear | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isLoggedIn || pid === undefined) return;
    let cancelled = false;
    apiGetDividendYear(pid)
      .then((y) => !cancelled && setYear(y))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, pid]);

  const keys = (year?.months ?? []).map((m) => m.month);
  const paid = (year?.months ?? []).filter((m) => m.amount > 0);
  const max = Math.max(1, ...paid.map((m) => m.amount));
  const cuts = year?.cut.length ?? 0;

  return (
    <PfSubPage
      path="/portfolio/dividends"
      signIn={<T en="Sign in to see your dividend year" bn="আপনার ডিভিডেন্ডের হিসাব দেখতে সাইন ইন করুন" />}
      failed={<T en="We couldn't load your dividend year" bn="ডিভিডেন্ডের হিসাব এখন লোড করা যাচ্ছে না" />}
      error={error}
      ready={year != null}
    >
      {year && year.total <= 0 && (
        <EmptyState
          title={<T en="No cash dividend is likely in the next 12 months" bn="আগামী 12 মাসে নগদ ডিভিডেন্ডের সম্ভাবনা দেখা যাচ্ছে না" />}
          message={
            <T
              en="None of the shares you hold paid cash in the past year or has announced any."
              bn="আপনার কোনো শেয়ার গত এক বছরে নগদ ডিভিডেন্ড দেয়নি, নতুন ঘোষণাও নেই।"
            />
          }
        />
      )}
      {year && year.total > 0 && (
        <>
          <section className="soft-card pf-card" aria-labelledby="dvy-t">
            <h2 id="dvy-t" className="pft-why-sub">
              <T en="Cash likely in the next 12 months" bn="আগামী 12 মাসে সম্ভাব্য নগদ ডিভিডেন্ড" />
            </h2>
            <p className="dvy-sum">
              <T en={`About ${takaGroup(year.total)}`} bn={`প্রায় ${takaGroup(year.total)}`} />
            </p>
            <p className="pf-card-note">
              <T
                en="Before tax, if companies pay about what they paid last time."
                bn="কর কাটার আগে, কোম্পানিগুলো গতবারের মতোই ডিভিডেন্ড দেবে ধরে।"
              />
            </p>
            <Bars months={keys} heights={open ? year.months.map((m) => (m.amount / max) * 100) : PLACEHOLDER} />
            {!open && (
              <p className="pf-fine">
                <T en="The bars here are placeholders, not your months." bn="এখানকার বারগুলো শুধু নমুনা, আপনার মাসের হিসাব নয়।" />
              </p>
            )}
          </section>

          {open ? (
            <ul className="soft-card dvy-list">
              {paid.map((m) => (
                <li key={m.month}>
                  <div className="dvy-month">
                    <h3>
                      <T en={monthEn(m.month)} bn={bnMonth(m.month)} />
                    </h3>
                    <b className="pf-num">{takaGroup(m.amount)}</b>
                  </div>
                  <ul>
                    {m.items.map((i) => (
                      <ItemLine key={`${i.code}-${i.date}`} i={i} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <PremiumCard
              anchor="dvy-premium"
              area="portfolio"
              lock="dividend-year"
              src="dividend-year"
              tag={{ en: "Your dividends", bn: "আপনার ডিভিডেন্ড" }}
              title={<T en="See which months, and which shares" bn="কোন মাসে, কোন শেয়ার থেকে, দেখুন" />}
              lead={
                <T
                  en={`Cash is likely in ${paid.length} ${paid.length === 1 ? "month" : "months"}.${cuts ? ` ${cuts} of the dividends may be cut.` : ""}`}
                  bn={`${paid.length}টি মাসে নগদ আসতে পারে।${cuts ? ` এর মধ্যে ${cuts}টি শেয়ারের ডিভিডেন্ড কমতে পারে।` : ""}`}
                />
              }
              cta={{ en: "Open your dividend year", bn: "মাসভিত্তিক হিসাব খুলুন" }}
              context={{
                label: { en: "Your dividend year", bn: "আপনার মাসভিত্তিক ডিভিডেন্ড" },
                stakes: [
                  { en: "The months cash is likely to come in", bn: "কোন কোন মাসে নগদ আসতে পারে" },
                  { en: "Which shares pay it, and how much each", bn: "কোন শেয়ার থেকে কত আসতে পারে" },
                ],
              }}
            />
          )}

          <p className="pf-fine">
            {open && year.silent.length > 0 && (
              <>
                <T
                  en={`Nothing is expected from ${year.silent.join(", ")}.`}
                  bn={`${year.silent.join(", ")} থেকে কোনো ডিভিডেন্ড ধরা হয়নি।`}
                />{" "}
              </>
            )}
            <T
              en="Each month is the month of the record date. The cash usually arrives some weeks later. A company can change or skip its dividend, and the dates become certain only when it announces them."
              bn="প্রতিটি মাস রেকর্ড ডেটের মাস; টাকা সাধারণত কয়েক সপ্তাহ পরে আসে। কোম্পানি ডিভিডেন্ড বদলাতে বা বাদ দিতে পারে, আর ঘোষণার পরেই তারিখ নিশ্চিত হয়।"
            />
          </p>
        </>
      )}
    </PfSubPage>
  );
}
