/**
 * The free week (2026-11-30, user: "lets add a free 7 day trial option").
 * Once per account, a reader who has never had Premium opens all of it for 7
 * days with one tap on any Premium button. The backend decides who may
 * (`backend/services/free_week.py`, `user.free_week.available` on /me) and
 * stores it as ordinary Premium days, so every lock opens by itself. It simply
 * ends: no card, nothing to cancel.
 *
 * This file is pure: the words every button and note share, the device id,
 * and the sign-up link that brings a guest back to start it.
 */
import { authHref } from "@/lib/next-path";
import { dayWords, dhakaDay } from "@/lib/renewal";

export const FREE_WEEK_DAYS = 7;

/**
 * Offered to new readers? On again since 2026-12-23 (user: "start the 7 day
 * trial again"). When off, no button, card, menu line or FAQ offers it and
 * weeks already started run to their end. Mirrors `OFFERED` in
 * backend/services/free_week.py: change both.
 */
export const FREE_WEEK_OFFERED: boolean = true;

type Bi = { en: string; bn: string };

/** The button's words. `short` for small line buttons. */
export const FREE_WEEK_CTA: Record<"start" | "signup", { full: Bi; short: Bi }> = {
  start: {
    full: { en: "Try Premium free for 7 days", bn: "7 দিন ফ্রিতে প্রিমিয়াম দেখুন" },
    short: { en: "Try 7 days free", bn: "7 দিন ফ্রি দেখুন" },
  },
  signup: {
    full: { en: "Sign up and try Premium free for 7 days", bn: "ফ্রি অ্যাকাউন্ট খুলে 7 দিন প্রিমিয়াম দেখুন" },
    short: { en: "Try 7 days free", bn: "7 দিন ফ্রি দেখুন" },
  },
};

/** The fine print under a free-week button. */
export const FREE_WEEK_FINE: Bi = {
  en: "Free for 7 days, once. No card, and nothing to cancel: it simply ends.",
  bn: "একবারই, 7 দিন বিনা খরচে। কোনো কার্ড লাগে না, বাতিলও করতে হয় না: মেয়াদ শেষে নিজেই বন্ধ হয়ে যায়।",
};

/** "7 Dec" / "7 ডিসেম্বর": the free week's last day. */
export function endWords(untilIso: string): Bi {
  const w = dayWords(dhakaDay(untilIso));
  return { en: w.en.replace(/\s\d{4}$/, ""), bn: w.bn.replace(/\s\d{4}$/, "") };
}

/** The toast once it started. */
export function startedWords(untilIso: string): Bi {
  const d = endWords(untilIso);
  return {
    en: `Premium is open until ${d.en}. Everything on this page is open now.`,
    bn: `${d.bn} পর্যন্ত প্রিমিয়াম চালু। এই পেজের সবকিছু এখন আপনার জন্য খোলা।`,
  };
}

/** Why it could not start. */
export function errorWords(detail: string): Bi {
  if (detail === "free_week_used")
    return {
      en: "The free week was already used on this account.",
      bn: "এই অ্যাকাউন্টে ফ্রি সপ্তাহ আগেই নেওয়া হয়েছে।",
    };
  if (detail === "free_week_device")
    return {
      en: "A free week was already used on this phone or computer.",
      bn: "এই ফোন বা কম্পিউটারে আগেই একটি ফ্রি সপ্তাহ নেওয়া হয়েছে।",
    };
  return { en: "Couldn't start it. Please try again.", bn: "চালু করা গেল না। আবার চেষ্টা করুন।" };
}

/** The query mark a guest carries through sign-up; `FreeWeekHost` starts it on return. */
export const FREE_WEEK_PARAM = "trial";

/** The page the reader is on, with `?trial=1` added. */
export function withFreeWeekMark(path: string): string {
  const [beforeHash, hash = ""] = path.split("#");
  const [p, q = ""] = beforeHash.split("?");
  const params = new URLSearchParams(q);
  params.set(FREE_WEEK_PARAM, "1");
  return `${p}?${params.toString()}${hash ? `#${hash}` : ""}`;
}

/** Sign up, then come back to this page and start the free week. */
export function signupHref(path: string): string {
  return authHref("/register", withFreeWeekMark(path));
}

const DEVICE_KEY = "dsex.device";

/** The browser's own id, kept in localStorage (one free week per device, a soft check). */
export function deviceId(): string {
  try {
    const have = localStorage.getItem(DEVICE_KEY);
    if (have && /^[A-Za-z0-9-]{8,64}$/.test(have)) return have;
    const made =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(DEVICE_KEY, made);
    return made;
  } catch {
    return "";
  }
}
