"use client";

import { FreeWeekFine, PremiumGo } from "@/components/premium/FreeWeek";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { T } from "@/components/i18n/T";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import { IconCheck, IconCrown } from "@/components/ui/icons";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LangContext";
import { FREE_LIMITS, PREMIUM_PATH, storedLimit, type LimitKind } from "@/lib/premium";
import { areaOf, savePremiumContext } from "@/lib/premium-context";
import { trackEvent } from "@/lib/track";
import { LIMIT_EVENT } from "./LimitNotice";

type Bi = { en: string; bn: string };

/** Per limit: the popup's title, what the reader can still do, and the first
 *  thing Premium gives them here. */
// No "holdings" entry since 2026-11-02: free accounts have no shares cap any more.
const COPY: Partial<Record<LimitKind, (n: number) => { title: Bi; line: Bi; gets: Bi }>> = {
  watchlist: (n) => ({
    title: { en: `You follow ${n} shares, the most a free account can`, bn: `আপনার ওয়াচলিস্টে ${n}টি শেয়ার আছে, ফ্রি অ্যাকাউন্টের সর্বোচ্চ সীমা` },
    line: {
      en: "To follow a new share, stop following one first. With Premium you can follow as many as you like.",
      bn: "নতুন শেয়ার রাখতে আগে একটি সরিয়ে নিন। প্রিমিয়ামে ওয়াচলিস্টে যত খুশি শেয়ার রাখা যায়।",
    },
    gets: { en: "Follow as many shares as you like", bn: "ওয়াচলিস্টে যত খুশি শেয়ার" },
  }),
  alerts: (n) => ({
    title: {
      en: `You have ${n} rules and price alerts on, the most a free account can`,
      bn: `আপনার ${n}টি নিয়ম ও প্রাইস অ্যালার্ট চালু আছে, ফ্রি অ্যাকাউন্টের সর্বোচ্চ সীমা`,
    },
    line: {
      en: "Turn one off to set a new one. With Premium you can watch as many as you need, and hear the same evening.",
      bn: "নতুন একটি চালু করতে আগে একটি বন্ধ করুন। প্রিমিয়ামে যত দরকার তত নিয়ম ও অ্যালার্ট রাখা যায়, আর খবর পৌঁছায় সেদিন সন্ধ্যায়ই।",
    },
    gets: { en: "As many watch rules and price alerts as you need", bn: "যত দরকার তত নিয়ম ও প্রাইস অ্যালার্ট" },
  }),
  portfolios: () => ({
    title: { en: "A free account has one portfolio", bn: "ফ্রি অ্যাকাউন্টে একটি পোর্টফোলিও থাকে" },
    line: {
      en: "Premium lets you keep up to six, so a parent's or spouse's BO account can sit apart from yours.",
      bn: "প্রিমিয়ামে ছয়টি পর্যন্ত পোর্টফোলিও রাখা যায়। মা-বাবা বা স্বামী/স্ত্রীর বিও অ্যাকাউন্ট আলাদাভাবে রাখতে পারবেন।",
    },
    gets: { en: "Up to six portfolios", bn: "ছয়টি পর্যন্ত পোর্টফোলিও" },
  }),
  compare: (n) => ({
    title: { en: `A free account compares ${n} shares at a time`, bn: `ফ্রি অ্যাকাউন্টে একসঙ্গে ${n}টি শেয়ার তুলনা করা যায়` },
    line: {
      en: "Take one share off to add another. With Premium you can put up to 10 side by side, with our analysis of each.",
      bn: "নতুন শেয়ার যোগ করতে একটি সরিয়ে নিন। প্রিমিয়ামে 10টি পর্যন্ত শেয়ার পাশাপাশি তুলনা করা যায়, প্রতিটির বিশ্লেষণসহ।",
    },
    gets: { en: "Compare up to 10 shares at once", bn: "একসঙ্গে 10টি পর্যন্ত শেয়ার তুলনা" },
  }),
  custom_lists: () => ({
    title: { en: "Saving screens is part of Premium", bn: "স্ক্রিন সেভ করা প্রিমিয়ামের অংশ" },
    line: {
      en: "Save your own screens, and we tell you each day when a new share joins one.",
      bn: "নিজের স্ক্রিন সেভ করে রাখুন। কোনো স্ক্রিনে নতুন শেয়ার যুক্ত হলে আমরা সেদিনই জানিয়ে দেব।",
    },
    gets: { en: "Your screens checked every day", bn: "প্রতিদিন আপনার স্ক্রিনে নজরদারি" },
  }),
};

const ALSO: Bi[] = [
  { en: "The full report on every share", bn: "প্রতিটি শেয়ারের পূর্ণ রিপোর্ট" },
  { en: "Your shares checked every day", bn: "প্রতিদিন আপনার শেয়ারে নজরদারি" },
];

/**
 * The free-limit popup (2026-10-30, user: "while hitting limit show a premium
 * banner in popup"; it was a toast). Mounted once in the root layout and
 * opened by `showLimitNotice(kind)`: what the limit is, what the reader can
 * still do, then a Premium banner in the `.ans` gold look — what Premium
 * gives here, the price and one
 * button. Fires `premium_lock_view` / `premium_lock_tap` with `lock: "limit-<kind>"`.
 */
export default function LimitSheet() {
  const [kind, setKind] = useState<LimitKind | null>(null);
  const { user } = useAuth();
  const { bn } = useLang();
  const area = areaOf(usePathname() || "/");

  useEffect(() => {
    const onLimit = (e: Event) => {
      const k = (e as CustomEvent<LimitKind>).detail;
      if (!k || !(k in COPY)) return;
      setKind(k);
      trackEvent("premium_lock_view", { area, lock: `limit-${k}`, state: user ? "free" : "guest", job: "watch" });
    };
    window.addEventListener(LIMIT_EVENT, onLimit);
    return () => window.removeEventListener(LIMIT_EVENT, onLimit);
  }, [area, user]);

  if (!kind) return null;

  // The compare cap is screen-only (the page enforces FREE_LIMITS.compare
  // itself), so the popup says the page's number, not a stored one.
  const n = kind === "compare" ? FREE_LIMITS.compare : (storedLimit(kind) ?? FREE_LIMITS[kind]);
  const make = COPY[kind];
  if (!make || n == null) return null;
  const c = make(n);
  const href = user ? `${PREMIUM_PATH}#pay` : PREMIUM_PATH;
  const close = () => setKind(null);

  function onTap() {
    if (!kind) return;
    trackEvent("premium_lock_tap", { area, lock: `limit-${kind}`, state: user ? "free" : "guest", job: "watch" });
    savePremiumContext({ from: area, label: bn ? c.gets.bn : c.gets.en, stakes: [bn ? c.title.bn : c.title.en] });
    close();
  }

  return (
    <Sheet
      open
      onClose={close}
      title={<T en={c.title.en} bn={c.title.bn} />}
      footer={
        <Button variant="quiet" onClick={close}>
          <T en="Not now" bn="এখন নয়" />
        </Button>
      }
    >
      <p className="text-sm leading-relaxed text-text-main">
        <T en={c.line.en} bn={c.line.bn} />
      </p>

      <div className="ans" data-open="false">
        <div className="ans-top">
          <span className="ans-medal" aria-hidden="true">
            <IconCrown size={24} />
          </span>
          <div className="min-w-0">
            <p className="ans-eyebrow">Premium</p>
            <p className="ans-title">
              <T en="No limits, and our full read on your shares" bn="কোনো সীমা নেই, সঙ্গে আপনার শেয়ারের পূর্ণ বিশ্লেষণ" />
            </p>
          </div>
        </div>
        <div className="ans-body">
          <ul className="ans-gets">
            {[c.gets, ...ALSO].map((g) => (
              <li key={g.en}>
                <IconCheck size={16} />
                <T en={g.en} bn={g.bn} />
              </li>
            ))}
          </ul>
        </div>
        <div className="ans-foot">
          <PremiumGo src={`limit-${kind}`} href={href} link className="btn-primary ans-cta" onClick={onTap}>
            <IconCrown size={16} />
            <T en="See Premium" bn="প্রিমিয়াম দেখুন" />
          </PremiumGo>
          <span className="ans-price">
            <FreeWeekFine>
              <T en="bKash, Nagad or bank · no auto-renewal" bn="বিকাশ, নগদ বা ব্যাংক · নিজে থেকে নবায়ন হয় না" />
            </FreeWeekFine>
          </span>
        </div>
      </div>
    </Sheet>
  );
}
