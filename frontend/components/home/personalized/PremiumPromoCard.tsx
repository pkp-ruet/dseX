"use client";

import { PremiumGo } from "@/components/premium/FreeWeek";
import { useEffect, useRef } from "react";
import Button from "@/components/ui/Button";
import type { Lang } from "@/context/LangContext";
import { useAuth } from "@/context/AuthContext";
import { usePremium } from "@/lib/premium";
import { YEARLY_PLAN } from "@/lib/premium-plans";
import { IconCrown } from "@/components/ui/icons";
import { trackEvent } from "@/lib/track";

const tk = (n: number) => `৳${n.toLocaleString("en-IN")}`;

/**
 * The home page's one Premium card (2026-11-26, user decision), right after
 * the market line, for signed-in readers without Premium. Three parts on one
 * line from 640px (stacked on phones): what it is (crown + "Get Premium for
 * one year"), the price (৳999 a year, about ৳83 a month; the struck-through
 * ৳1,499 was removed the same day), one button to the plans. This is the only place outside `/premium`
 * that names a price; every other Premium card, lock and wall says what
 * Premium shows and nothing about cost. No feature list, no countdown, no
 * close button. Styles `.hm-promo*` in `app/styles/home.css`.
 */
export default function PremiumPromoCard({ lang, hasPortfolio = false }: { lang: Lang; hasPortfolio?: boolean }) {
  const bn = lang === "bn";
  const { user } = useAuth();
  const { isPremium, freeWeek } = usePremium();
  const show = !!user && !user.is_admin && !isPremium;
  const seen = useRef(false);

  useEffect(() => {
    if (!show || seen.current) return;
    seen.current = true;
    trackEvent("premium_lock_view", { area: "home", lock: "home-promo", variant: freeWeek ? "free-week" : "price" });
  }, [show, freeWeek]);

  if (!show) return null;

  // The free week (2026-11-30): a reader who never had Premium is offered 7
  // free days instead of the price; with shares, the portfolio check leads.
  if (freeWeek) {
    return (
      <section
        className={`hm-promo hm-promo--fw ${bn ? "font-bn" : ""}`}
        lang={bn ? "bn" : undefined}
        aria-labelledby="hm-promo-h"
        data-card="premium-promo"
      >
        <div className="hm-promo-what">
          <span className="hm-promo-ic" aria-hidden>
            <IconCrown size={20} />
          </span>
          <div className="min-w-0">
            <p className="hm-promo-k">
              {bn ? "TopStockBD প্রিমিয়াম · 7 দিন ফ্রি" : "TopStockBD Premium · 7 days free"}
            </p>
            <h2 id="hm-promo-h" className="hm-promo-h">
              {hasPortfolio
                ? bn
                  ? "আপনার পোর্টফোলিওর মূল্যায়ন প্রস্তুত। 7 দিন বিনা খরচে দেখুন।"
                  : "Your portfolio check is ready. See it free for 7 days."
                : bn
                  ? "প্রিমিয়ামের সবকিছু 7 দিন বিনা খরচে ব্যবহার করুন"
                  : "Try all of Premium free for 7 days"}
            </h2>
          </div>
        </div>

        <div className="hm-promo-price">
          <p className="hm-promo-amt">
            <b>{bn ? "ফ্রি" : "Free"}</b>
            <span>{bn ? "/ 7 দিন" : "/ 7 days"}</span>
          </p>
          <p className="hm-promo-sub">
            {bn ? "কোনো কার্ড লাগে না, বাতিলও করতে হয় না" : "No card. Nothing to cancel."}
          </p>
        </div>

        <div className="hm-promo-go">
          <PremiumGo
            src="home-promo"
            href="/premium?plan=yearly&src=home-promo#pay"
            onClick={() => trackEvent("premium_lock_tap", { area: "home", lock: "home-promo", variant: "free-week" })}
            block
            short
          >
            {bn ? "প্রিমিয়াম নিন" : "Get Premium"}
          </PremiumGo>
        </div>
      </section>
    );
  }

  const year = YEARLY_PLAN.amount;
  const perMonth = Math.round(year / 12);

  return (
    <section
      className={`hm-promo ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      aria-labelledby="hm-promo-h"
      data-card="premium-promo"
    >
      <div className="hm-promo-what">
        <span className="hm-promo-ic" aria-hidden>
          <IconCrown size={20} />
        </span>
        <div className="min-w-0">
          <p className="hm-promo-k">
            {bn
              ? "TopStockBD প্রিমিয়াম · পূর্ণ কেনার তালিকা, বিক্রির সতর্কতা ও প্রতিটি বিশ্লেষণ"
              : "TopStockBD Premium · The whole Buy List, sell alerts and every analysis"}
          </p>
          <h2 id="hm-promo-h" className="hm-promo-h">
            {bn ? "এক বছরের প্রিমিয়াম নিন" : "Get Premium for one year"}
          </h2>
        </div>
      </div>

      <div className="hm-promo-price">
        <p className="hm-promo-amt">
          <b className="nums">{tk(year)}</b>
          <span>{bn ? "/ বছর" : "/ year"}</span>
        </p>
        <p className="hm-promo-sub">
          {bn ? `মাসে প্রায় ${tk(perMonth)}` : `About ${tk(perMonth)} a month`}
        </p>
      </div>

      <div className="hm-promo-go">
        <Button
          href="/premium?plan=yearly&src=home-promo#pay"
          onClick={() => trackEvent("premium_lock_tap", { area: "home", lock: "home-promo" })}
          block
        >
          {bn ? "প্রিমিয়াম নিন" : "Get Premium"}
        </Button>
      </div>
    </section>
  );
}
