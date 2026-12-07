"use client";

import { FreeWeekFine, PremiumGo } from "@/components/premium/FreeWeek";
import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import { IconCheck, IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { isoLocal, todayDhaka } from "@/lib/dividend-dates";
import { PREMIUM_PATH, usePremium } from "@/lib/premium";
import { savePremiumContext } from "@/lib/premium-context";
import { trackEvent } from "@/lib/track";
import type { PfFinding, PfPromo, PfTaste } from "@/lib/portfolio-report";
import { PfQuestion } from "./PfArea";

/** Which version of the card a GA event came from (old card = no variant). */
const VARIANT = "v8";

/** The free answer: one a month per reader, kept in this browser. */
const TASTE_KEY = (uid: string) => `dsex.pf.taste.${uid}`;
type TasteUse = { month: string; finding: PfFinding["key"] };
const readTaste = (uid: string): TasteUse | null => {
  try {
    const raw = localStorage.getItem(TASTE_KEY(uid));
    return raw ? (JSON.parse(raw) as TasteUse) : null;
  } catch {
    return null;
  }
};


const ticks = (checks: number): { en: string; bn: string }[] => [
  { en: "Each thing that needs your attention, with your own figures", bn: "মনোযোগ দরকার এমন প্রতিটি বিষয়, আপনার নিজের সংখ্যাসহ" },
  {
    en: checks > 0 ? `Which of your shares each of the ${checks} checks is about, and why` : "Which of your shares each check is about, and why",
    bn: checks > 0 ? `${checks}টি মানদণ্ডের প্রতিটি আপনার কোন শেয়ার নিয়ে, আর কেন` : "প্রতিটি মানদণ্ড আপনার কোন শেয়ার নিয়ে, আর কেন",
  },
  { en: "What your next share could bring, and a sensible size", bn: "পরের শেয়ার পোর্টফোলিওতে কী যোগ করতে পারে, আর কত টাকা রাখা যুক্তিসংগত" },
];

/**
 * THE Premium card on the portfolio page (`#pf-premium`), beside the five
 * questions' names. Since 2026-11-30 (the portfolio guide) it counts what the
 * guide found — things to be careful about, things that could be better —
 * never which share, never what to do; three ticks, one button, then "Not
 * sure yet?" (a sample check, and one answer free a month). The watcher's
 * teaser push lands on this id.
 */
/** The free answers that are observations (never the old Sell / buy rows). */
const TASTE_OK = new Set<PfFinding["key"]>(["weak", "spread", "paid", "cash", "loss", "warn", "results", "week"]);

export default function PortfolioPromo({
  findings,
  promo,
  guide,
  sampleHref,
}: {
  findings: PfFinding[];
  promo: PfPromo;
  /** What the guide found, counted. */
  guide: { careful: number; better: number; look: number; n: number; checks?: number };
  /** A sample portfolio's page: the full check, free. */
  sampleHref: string;
}) {
  const { user } = useAuth();
  const { state } = usePremium();
  const { bn } = useLang();
  const ref = useRef<HTMLElement>(null);
  const seen = useRef(false);

  const href = `${PREMIUM_PATH}#pay`;
  const things = guide.careful + guide.better;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (seen.current || !entries.some((e) => e.isIntersecting)) return;
        seen.current = true;
        trackEvent("premium_lock_view", { area: "portfolio", lock: "pf-guide", state, job: "watch", variant: VARIANT, careful: guide.careful, better: guide.better });
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state, guide.careful, guide.better]);

  const onTap = (where: string) => {
    trackEvent("premium_lock_tap", { area: "portfolio", lock: "pf-guide", state, job: "watch", variant: VARIANT, where });
    savePremiumContext({
      from: "portfolio",
      label: bn ? "আপনার পোর্টফোলিও গাইড" : "Your portfolio guide",
      stakes: findings.filter((x) => TASTE_OK.has(x.key)).slice(0, 3).map((x) => (bn ? x.title.bn : x.title.en)),
    });
  };

  return (
    <section ref={ref} id="pf-premium" className="soft-card pfk dash-section" aria-labelledby="pfk-t">
      <div className="pfk-top">
        <h2 id="pfk-t" className="pfh-title">
          <T en="Your portfolio guide" bn="আপনার পোর্টফোলিও গাইড" />
        </h2>
        <span className="pfk-tag">
          <IconCrown size={12} />
          <T en="Premium" bn="প্রিমিয়াম" />
        </span>
      </div>
      <p className="pfk-found">
        <T
          en={`See which of your ${guide.n} shares each thing is about, why it matters, and the questions to ask before you decide. The decisions stay yours.`}
          bn={`দেখুন প্রতিটি বিষয় আপনার ${guide.n}টি শেয়ারের কোনটি নিয়ে, কেন তা গুরুত্বপূর্ণ, আর সিদ্ধান্তের আগে কোন প্রশ্নগুলো ভাবা দরকার। সিদ্ধান্ত আপনার।`}
        />
      </p>
      <ul className="pfk-ticks">
        {ticks(guide.checks ?? 0).map((t) => (
          <li key={t.en}>
            <IconCheck size={16} />
            <T en={t.en} bn={t.bn} />
          </li>
        ))}
      </ul>
      <PremiumGo src="pf-guide" href={href} onClick={() => onTap("buy")} size="lg" block>
        {things > 0 ? (
          <T en="Open your guide" bn="আপনার গাইড খুলুন" />
        ) : (
          <T en="Open your full check" bn="পূর্ণ যাচাই খুলুন" />
        )}
      </PremiumGo>
      <p className="pfk-price">
        <FreeWeekFine>
          <T
            en="bKash, Nagad or bank. Nothing renews by itself."
            bn="বিকাশ, নগদ বা ব্যাংক। নিজে থেকে নবায়ন হয় না।"
          />
        </FreeWeekFine>
      </p>

      <TryFirst uid={user?.user_id ?? null} tastes={promo.tastes.filter((t) => TASTE_OK.has(t.finding))} sampleHref={sampleHref} state={state} />
    </section>
  );
}

/**
 * "Not sure yet?": a sample portfolio's full check, and one answer free a
 * month on the reader's own shares (2026-11-04 — it bends the rule that every
 * answer on this page is Premium, on purpose). The opened answer stays open
 * for the rest of the Dhaka month, kept in this browser (a taste, not an
 * entitlement).
 */
function TryFirst({
  uid,
  tastes,
  sampleHref,
  state,
}: {
  uid: string | null;
  tastes: PfTaste[];
  sampleHref: string;
  state: string;
}) {
  const month = isoLocal(todayDhaka()).slice(0, 7);
  const [used, setUsed] = useState<TasteUse | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!uid) return;
    const u = readTaste(uid);
    setUsed(u && u.month === month ? u : null);
    setReady(true);
  }, [uid, month]);

  const canTaste = !!uid && ready && tastes.length > 0;
  const open = used ? tastes.find((t) => t.finding === used.finding) ?? null : null;

  const onOpen = () => {
    if (!uid) return;
    const pick = tastes[0];
    const u: TasteUse = { month, finding: pick.finding };
    try {
      localStorage.setItem(TASTE_KEY(uid), JSON.stringify(u));
    } catch {
      /* private mode: it opens for this visit only */
    }
    setUsed(u);
    trackEvent("premium_taste_open", { area: "portfolio", finding: pick.finding, state, variant: VARIANT });
  };

  return (
    <div className="pfx-try">
      <p className="pfx-try-k">
        <T en="Not sure yet? Try it first." bn="এখনো নিশ্চিত নন? আগে যাচাই করে দেখুন।" />
      </p>
      <div className="pfx-try-acts">
        <Button
          href={sampleHref}
          variant="quiet"
          size="md"
          onClick={() => trackEvent("premium_sample_tap", { area: "portfolio", state, variant: VARIANT })}
        >
          <T en="See a sample check" bn="নমুনা যাচাই দেখুন" />
        </Button>
        {canTaste && !used && (
          <Button type="button" variant="quiet" size="md" onClick={onOpen}>
            <T en="Open 1 answer free" bn="1টি উত্তর ফ্রি খুলুন" />
          </Button>
        )}
      </div>
      {canTaste && !used && (
        <p className="pfx-try-note">
          <T en="One free answer a month, on your own shares." bn="প্রতি মাসে আপনার নিজের শেয়ার নিয়ে একটি উত্তর বিনা খরচে।" />
        </p>
      )}
      {open && (
        <div className="pfx-taste">
          <p className="pfx-try-k">
            <T en="Your free answer this month" bn="এ মাসে আপনার ফ্রি উত্তর" />
          </p>
          <PfQuestion row={open.row} />
        </div>
      )}
    </div>
  );
}
