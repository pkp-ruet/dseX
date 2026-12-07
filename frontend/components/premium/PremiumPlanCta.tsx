"use client";

import { authHref } from "@/lib/next-path";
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
    const plan = planByKey(paidPlan);
    const name =
      premiumSource === "free_week" ? (
        <T en="Your free Premium week" bn="আপনার ফ্রি প্রিমিয়াম সপ্তাহ" />
      ) : premiumSource === "trial" ? (
        <T en="Your free month" bn="আপনার ফ্রি মাস" />
      ) : premiumSource === "paid" ? (
        <T en={`Premium · ${plan?.name ?? "paid"} plan`} bn={`প্রিমিয়াম · ${plan?.bn ?? ""} প্ল্যান`} />
      ) : (
        "Premium"
      );
    const until = premiumUntil ? (
      <T
        en={` · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left (until ${formatDate(premiumUntil)})`}
        bn={` · আর ${daysLeft} দিন (${bnDate(premiumUntil)} পর্যন্ত)`}
      />
    ) : null;
    return (
      <div className={`flex flex-col gap-1 ${justify}`}>
        <span className="premium-chip">Premium</span>
        <p className="text-sm font-semibold text-text-main">
          {name}
          {until}
        </p>
        <p className="text-sm text-text-muted">
          <T en="Every Premium feature is on." bn="প্রিমিয়ামের সব সুবিধা চালু আছে।" />
        </p>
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
