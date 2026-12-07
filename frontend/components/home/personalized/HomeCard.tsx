"use client";

import { useEffect, useState, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import type { Lang } from "@/context/LangContext";
import type { PortfolioHolding } from "@/lib/api";
import {
  canShowPushPromptByHistory,
  dismissPushPromptForever,
  getPermission,
  isIOS,
  isPushSupported,
  isStandalone,
  snoozePushPrompt,
  subscribeToPush,
} from "@/lib/push";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";
import { IconBell, IconCrown, IconStar } from "@/components/ui/icons";
import { useAuth } from "@/context/AuthContext";

type Tone = "plain" | "gold" | "clay";

/** The free week's "Try these first" card, hidden per free week once dismissed. */
const TIPS_KEY = "dsex.home.freeWeekTips";

/**
 * The home's ONE card (2026-11-25, step 2 of the simplify review; replaced
 * the swipe slot of up to ~20 kinds of slide). At most one, and only when
 * there is something to do, first match wins:
 *   1 a brand-new account: add the shares you own, or watch a few;
 *   2 the first two days of the free week (free_week.py): "Try these first",
 *     the four parts of Premium readers use most;
 *   3 notifications off on this phone (a reader with shares): turn them on
 *     (same gate and keys as the floating `PushOptInPrompt`).
 * The 7-day taste note ("Premium is open on your shares for 4 more days")
 * left 2026-11-26 (user decision); the taste itself still runs.
 * The free reader's portfolio-check card left 2026-11-26 (user decision): the
 * home page's one Premium card is `PremiumPromoCard`, after the market line.
 * Install and renewal have their own prompts (`InstallPrompt`, `RenewAlert`
 * under the greeting).
 */
export default function HomeCard({
  lang,
  brandNew,
  hasShares,
  holdings,
}: {
  lang: Lang;
  brandNew: boolean;
  /** Owns or watches at least one share. */
  hasShares: boolean;
  /** The main portfolio: null while unknown, [] once we know there is none. */
  holdings: PortfolioHolding[] | null;
}) {
  const bn = lang === "bn";
  const { user } = useAuth();
  const fw = user?.premium_source === "free_week" ? user.free_week : null;
  const fwStarted = fw?.active && fw.started ? fw.started : null;

  // Storage and the browser's push state are read after mount.
  const [ready, setReady] = useState(false);
  const [pushMode, setPushMode] = useState<"prompt" | "ios" | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFailed, setPushFailed] = useState(false);
  const [tipsHidden, setTipsHidden] = useState(true);

  useEffect(() => {
    if (canShowPushPromptByHistory()) {
      if (isPushSupported() && getPermission() === "default") setPushMode("prompt");
      else if (isIOS() && !isStandalone()) setPushMode("ios");
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!fwStarted) return;
    let hidden = false;
    try {
      hidden = localStorage.getItem(TIPS_KEY) === fwStarted;
    } catch {}
    const fresh = Date.now() - Date.parse(fwStarted) < 2 * 86_400_000;
    setTipsHidden(hidden || !fresh);
  }, [fwStarted]);

  // Which card, worked out before any return so its view is counted once.
  const showTips = !!fwStarted && !tipsHidden;
  const kind: "start" | "tips" | "push" | null =
    !ready || holdings === null
      ? null
      : brandNew
        ? "start"
        : showTips
          ? "tips"
          : pushMode && hasShares
            ? "push"
            : null;
  useEffect(() => {
    if (kind === "push") trackEvent("push_slide_view", { mode: pushMode ?? "" });
    if (kind === "tips") trackEvent("free_week_tips_view", {});
    // Once per card shown.
  }, [kind]);

  if (!ready || holdings === null) return null;

  const frame = (id: string, tone: Tone, node: ReactNode) => (
    <section className={`hm-slot hm-one ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined} data-card="card">
      <div className="hm-track">
        <article data-slide={id} data-card={`slide-${id}`} className={`hm-slide hm-slide--${tone}`}>
          {node}
        </article>
      </div>
    </section>
  );
  const eyebrow = (icon: ReactNode, text: string) => (
    <p className="hm-sl-eye">
      {icon}
      {text}
    </p>
  );

  // 1 · Brand-new: the first step.
  if (brandNew) {
    return frame(
      "start",
      "clay",
      <>
        {eyebrow(<IconStar size={16} />, bn ? "প্রথম ধাপ" : "Your first step")}
        <h3 className="hm-sl-title">{bn ? "আপনার শেয়ার যোগ করুন, অথবা কয়েকটি নজরে রাখুন" : "Add your shares, or watch a few"}</h3>
        <p className="hm-sl-body">
          {bn
            ? "প্রতিদিন লেনদেন শেষে সেগুলো পর্যালোচনা করা হয়। আর্থিক ফল, ডিভিডেন্ড বা সতর্কতা এলে এখানেই জানানো হবে।"
            : "We check them after every close and tell you here when results, a dividend or a warning comes."}
        </p>
        <div className="hm-sl-acts">
          <Button href="/portfolio">{bn ? "কেনা শেয়ার যোগ করুন" : "Add the shares I own"}</Button>
          <Button href="/my" variant="quiet">
            {bn ? "শেয়ারে নজর রাখুন" : "Watch a share"}
          </Button>
          <Button href={bn ? "/blog" : "/learn"} variant="link">
            {bn ? "শেয়ারে নতুন? ছোট গাইড পড়ুন" : "New to shares? Read a short guide"}
          </Button>
        </div>
      </>,
    );
  }

  // 2 · The first two days of the free week: where to start.
  if (showTips && fwStarted) {
    const hideTips = () => {
      try {
        localStorage.setItem(TIPS_KEY, fwStarted);
      } catch {}
      setTipsHidden(true);
    };
    const tips: { href: string; en: string; bn: string; key: string }[] = [
      { key: "portfolio", href: "/portfolio#ch-answer", en: "Your portfolio check", bn: "আপনার পোর্টফোলিও যাচাই" },
      { key: "buy-list", href: "/buy-list", en: "Today's Buy List", bn: "আজকের কেনার তালিকা" },
      { key: "analysis", href: "/dsestockranking", en: "Our full analysis of any share", bn: "যেকোনো শেয়ারের পূর্ণ বিশ্লেষণ" },
      { key: "calendar", href: "/dividend-calendar", en: "Every dividend coming up", bn: "সামনের সব ডিভিডেন্ড" },
    ];
    return frame(
      "free-week",
      "gold",
      <>
        {eyebrow(<IconCrown size={16} />, bn ? "আপনার ফ্রি প্রিমিয়াম সপ্তাহ" : "Your free Premium week")}
        <h3 className="hm-sl-title">{bn ? "এগুলো দিয়ে শুরু করুন" : "Try these first"}</h3>
        <p className="hm-sl-body">
          {bn
            ? `আরও ${fw?.days_left ?? 7} দিন প্রিমিয়াম খোলা থাকবে। পাঠকেরা এই চারটি অংশ সবচেয়ে বেশি ব্যবহার করেন।`
            : `Premium is open for ${fw?.days_left ?? 7} more days. These are the four parts readers use most.`}
        </p>
        <div className="hm-sl-acts">
          {tips.map((t, i) => (
            <Button
              key={t.key}
              href={t.href}
              variant={i === 0 ? "primary" : "quiet"}
              onClick={() => trackEvent("free_week_tip_tap", { tip: t.key })}
            >
              {bn ? t.bn : t.en}
            </Button>
          ))}
          <button type="button" className="hm-sl-link" onClick={hideTips}>
            {bn ? "বুঝেছি" : "Got it"}
          </button>
        </div>
      </>,
    );
  }

  // 3 · Notifications off on this phone.
  if (pushMode && hasShares) {
    const hidePush = () => {
      snoozePushPrompt();
      setPushMode(null);
    };
    const enablePush = async () => {
      setPushBusy(true);
      setPushFailed(false);
      const ok = await subscribeToPush();
      setPushBusy(false);
      trackEvent("push_slide_tap", { ok: ok ? 1 : 0 });
      if (ok) {
        dismissPushPromptForever();
        setPushMode(null);
        toast({ message: bn ? "নোটিফিকেশন চালু হয়েছে।" : "Notifications are on." });
      } else {
        setPushFailed(true);
      }
    };
    return frame(
      "push",
      "plain",
      pushMode === "ios" ? (
        <>
          {eyebrow(<IconBell size={16} />, bn ? "নোটিফিকেশন" : "Notifications")}
          <h3 className="hm-sl-title">{bn ? "আইফোনে নোটিফিকেশন পান" : "Get notifications on your iPhone"}</h3>
          <p className="hm-sl-body">
            {bn
              ? "Share-এ ট্যাপ করুন, তারপর Add to Home Screen। এরপর হোম স্ক্রিন থেকে TopStockBD খুলে নোটিফিকেশন চালু করুন।"
              : "Tap Share, then Add to Home Screen, and open TopStockBD from there. Then you can turn them on."}
          </p>
          <div className="hm-sl-acts">
            <button type="button" className="hm-sl-link" onClick={hidePush}>
              {bn ? "বুঝেছি" : "Got it"}
            </button>
          </div>
        </>
      ) : (
        <>
          {eyebrow(<IconBell size={16} />, bn ? "এই ফোনে নোটিফিকেশন বন্ধ" : "Notifications are off on this phone")}
          <h3 className="hm-sl-title">{bn ? "আপনার শেয়ারের নোটিফিকেশন চালু করুন" : "Turn on notifications for your shares"}</h3>
          <p className="hm-sl-body">
            {bn
              ? "প্রাইস অ্যালার্ট, ডিভিডেন্ড ও আপনার শেয়ারের পরিবর্তনের খবর এই ফোনেই পাবেন। চাইলে যেকোনো সময় বন্ধ করা যাবে।"
              : "Your price alerts, dividends and what changed on your shares, on this phone. You can turn them off any time."}
          </p>
          {pushFailed && (
            <p className="hm-sl-small text-negative">
              {bn
                ? "চালু করা যায়নি। ব্রাউজার আটকে দিয়ে থাকলে এই সাইটের নোটিফিকেশনের অনুমতি দিয়ে আবার চেষ্টা করুন।"
                : "We couldn't turn them on. If your browser blocked them, allow notifications for this site and try again."}
            </p>
          )}
          <div className="hm-sl-acts">
            <Button onClick={enablePush} disabled={pushBusy}>
              {pushBusy ? (bn ? "চালু হচ্ছে…" : "Turning on…") : pushFailed ? (bn ? "আবার চেষ্টা করুন" : "Try again") : bn ? "চালু করুন" : "Turn on"}
            </Button>
            <button type="button" className="hm-sl-link" onClick={hidePush} disabled={pushBusy}>
              {bn ? "এখন না" : "Not now"}
            </button>
          </div>
        </>
      ),
    );
  }

  return null;
}
