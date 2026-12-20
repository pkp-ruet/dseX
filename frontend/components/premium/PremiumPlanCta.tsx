"use client";

import { useEffect, useState } from "react";
import { authHref } from "@/lib/next-path";
import { apiGetMyPayments, type PremiumPayment } from "@/lib/api";
import { IconCheck, IconCrown } from "@/components/ui/icons";
import Button from "@/components/ui/Button";
import { T } from "@/components/i18n/T";
import { formatDate } from "@/lib/formatters";
import { bnDate } from "@/lib/bn";
import { PREMIUM_PATH, usePremium } from "@/lib/premium";
import { LOWEST_PRICE, planByKey } from "@/lib/premium-plans";
import { PremiumGo } from "@/components/premium/FreeWeek";
import { FREE_WEEK_FINE } from "@/lib/free-week";

/** The plan's call to action — what the reader can do next, by account state.
 *  Used in the /premium hero and in the profile "Your plan" card (`linkOnly`,
 *  where the buttons point at /premium instead of the plan picker below).
 *  Every line carries both languages (`<T>`), so the server HTML never
 *  flashes the wrong one. */
export default function PremiumPlanCta({
  align = "start",
  linkOnly = false,
}: {
  align?: "start" | "center";
  linkOnly?: boolean;
}) {
  const { state, daysLeft, premiumUntil, premiumSource, paidPlan, freeWeek } = usePremium();
  const justify = align === "center" ? "items-center text-center" : "items-start";
  const payHref = linkOnly ? `${PREMIUM_PATH}#pay` : "#pay";

  if (state === "premium") {
    return <MemberPlan linkOnly={linkOnly} justify={justify} />;
  }

  if (state === "guest") {
    return (
      <div className={`flex flex-col gap-2 ${justify}`}>
        <div className="flex flex-wrap gap-2">
          <Button href={authHref("/register", "/premium#pay")} size="lg">
            <T en="Sign up free" bn="ফ্রি অ্যাকাউন্ট খুলুন" />
          </Button>
          {!linkOnly && (
            <Button href="#pay" size="lg" variant="quiet">
              <T en="See the plans" bn="প্ল্যান দেখুন" />
            </Button>
          )}
        </div>
        <p className="text-sm text-text-muted">
          <T
            en={`First a free account, then a plan from ৳${LOWEST_PRICE}.`}
            bn={`প্রথমে একটি ফ্রি অ্যাকাউন্ট খুলুন, তারপর প্ল্যান নিন ৳${LOWEST_PRICE} থেকে।`}
          />
        </p>
      </div>
    );
  }

  if (linkOnly) {
    return (
      <div className={`flex flex-col gap-2 ${justify}`}>
        <p className="text-sm font-semibold text-text-main">
          <T en="Free plan" bn="ফ্রি প্ল্যান" />
        </p>
        <PremiumGo src="profile-plan" href={PREMIUM_PATH}>
          <T en="See Premium" bn="প্রিমিয়াম দেখুন" />
        </PremiumGo>
        <p className="text-sm text-text-muted">
          {freeWeek ? (
            <T en={FREE_WEEK_FINE.en} bn={FREE_WEEK_FINE.bn} />
          ) : (
            <T
              en={`See what it adds. Plans start at ৳${LOWEST_PRICE}, paid by bKash or Nagad.`}
              bn={`প্রিমিয়ামে কী কী যোগ হয়, দেখে নিন। প্ল্যান শুরু ৳${LOWEST_PRICE} থেকে, পেমেন্ট বিকাশ বা নগদে।`}
            />
          )}
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${justify}`}>
      <Button href={payHref} size="lg">
        <T en="Get Premium" bn="প্রিমিয়াম নিন" />
      </Button>
    </div>
  );
}

const METHOD_NAME: Record<string, { en: string; bn: string }> = {
  bkash: { en: "bKash", bn: "বিকাশ" },
  nagad: { en: "Nagad", bn: "নগদ" },
  bank: { en: "bank transfer", bn: "ব্যাংক ট্রান্সফার" },
};

/** How long a just-accepted payment's confirmation stays on the card. */
const RECEIPT_DAYS = 14;

/**
 * A Premium reader's plan as a member card (2026-12-21 design upgrade): the
 * crown and "Premium member", since when (their first accepted payment),
 * the plan and its end date, and for two weeks after an admin accepts a
 * payment, its confirmation — the plan and how it was paid, never the amount
 * (no price on cards). The parent gives the card its navy (`.sig`).
 */
function MemberPlan({ linkOnly, justify }: { linkOnly: boolean; justify: string }) {
  const { daysLeft, premiumUntil, premiumSource, paidPlan } = usePremium();
  const [pays, setPays] = useState<PremiumPayment[] | null>(null);
  useEffect(() => {
    let live = true;
    apiGetMyPayments()
      .then((r) => live && setPays(r.items ?? []))
      .catch(() => live && setPays(null));
    return () => {
      live = false;
    };
  }, []);

  const payHref = linkOnly ? `${PREMIUM_PATH}#pay` : "#pay";
  const accepted = (pays ?? []).filter((p) => p.status === "accepted" && p.created_at);
  const first = accepted.reduce<PremiumPayment | null>((a, p) => (!a || p.created_at! < a.created_at! ? p : a), null);
  const latest = accepted.reduce<PremiumPayment | null>((a, p) => {
    const at = p.reviewed_at ?? p.created_at!;
    return !a || at > (a.reviewed_at ?? a.created_at!) ? p : a;
  }, null);
  const latestAt = latest ? latest.reviewed_at ?? latest.created_at : null;
  const fresh = latestAt != null && Date.now() - Date.parse(latestAt) < RECEIPT_DAYS * 86400000;
  const plan = planByKey(paidPlan);
  const name =
    premiumSource === "free_week" ? (
      <T en="Your free Premium week" bn="আপনার ফ্রি প্রিমিয়াম সপ্তাহ" />
    ) : premiumSource === "trial" ? (
      <T en="Your free month" bn="আপনার ফ্রি মাস" />
    ) : premiumSource === "paid" ? (
      <T en={`${plan?.name ?? "Paid"} plan`} bn={`${plan?.bn ?? ""} প্ল্যান`} />
    ) : (
      "Premium"
    );
  const since = first?.created_at ? (
    <T en={` · since ${formatDate(first.created_at)}`} bn={` · ${bnDate(first.created_at.slice(0, 10))} থেকে`} />
  ) : null;

  return (
    <div className={`member flex flex-col gap-1 ${justify}`}>
      <p className="member-badge">
        <IconCrown size={16} />
        <T en="Premium member" bn="প্রিমিয়াম সদস্য" />
        {since}
      </p>
      <p className="member-plan">{name}</p>
      {premiumUntil && (
        <p className="text-sm text-text-muted">
          <T
            en={`Open until ${formatDate(premiumUntil)} · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}
            bn={`${bnDate(premiumUntil)} পর্যন্ত চালু · আর ${daysLeft} দিন`}
          />
        </p>
      )}
      <p className="text-sm text-text-muted">
        <T en="Every Premium feature is on." bn="প্রিমিয়ামের সব সুবিধা চালু আছে।" />
      </p>
      {fresh && latest && (
        <div className="member-receipt" role="status">
          <p className="member-receipt-head">
            <span className="member-tick" aria-hidden="true">
              <IconCheck size={12} />
            </span>
            <T en="Payment received. Premium is open." bn="পেমেন্ট পাওয়া গেছে। প্রিমিয়াম চালু হয়েছে।" />
          </p>
          <dl className="member-receipt-rows">
            <div>
              <dt>
                <T en="Plan" bn="প্ল্যান" />
              </dt>
              <dd>
                <T en={planByKey(latest.plan)?.name ?? latest.plan} bn={planByKey(latest.plan)?.bn ?? latest.plan} />
              </dd>
            </div>
            <div>
              <dt>
                <T en="Paid by" bn="পেমেন্ট" />
              </dt>
              <dd>
                <T
                  en={`${METHOD_NAME[latest.method]?.en ?? latest.method} · ${formatDate(latestAt!)}`}
                  bn={`${METHOD_NAME[latest.method]?.bn ?? latest.method} · ${bnDate(latestAt!.slice(0, 10))}`}
                />
              </dd>
            </div>
          </dl>
        </div>
      )}
      {premiumSource === "free_week" && (
        <p className="text-sm text-text-muted">
          <T
            en="It simply ends: no card, nothing to cancel. A plan bought now starts after your free days."
            bn="মেয়াদ শেষে নিজেই বন্ধ হবে: কোনো কার্ড লাগে না, বাতিলও করতে হয় না। এখন প্ল্যান কিনলে তা শুরু হবে ফ্রি দিনগুলো শেষ হওয়ার পর।"
          />
        </p>
      )}
      {premiumUntil && (
        <Button href={payHref} variant="link" size="sm">
          {premiumSource === "free_week" ? (
            <T en="Keep Premium after it" bn="এরপরও প্রিমিয়াম রাখুন" />
          ) : (
            <T en="Add more days" bn="আরও দিন যোগ করুন" />
          )}
        </Button>
      )}
    </div>
  );
}
