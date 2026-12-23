"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Button from "@/components/ui/Button";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { useAuth } from "@/context/AuthContext";
import { apiStartFreeWeek } from "@/lib/api";
import { getToken } from "@/lib/auth";
import {
  deviceId,
  errorWords,
  FREE_WEEK_CTA,
  FREE_WEEK_FINE,
  FREE_WEEK_OFFERED,
  FREE_WEEK_PARAM,
  signupHref,
  startedWords,
} from "@/lib/free-week";
import { toast } from "@/lib/toast";
import { trackEvent } from "@/lib/track";

/**
 * The free week on the client (lib/free-week.ts). `useFreeWeek` says what a
 * Premium button should offer this reader — start it here (signed in and
 * no Premium), sign up for it (a guest), or nothing (Premium, used it since the reset,
 * a recent paid plan) — and starts it. `PremiumGo` is THE Premium button: every
 * card, lock and sheet renders it in place of its own link to /premium, so an
 * eligible reader's tap opens Premium right where they are (the page unlocks
 * as the user updates) and everyone else goes to the plans as before.
 */

export type FreeWeekOffer = "start" | "signup" | null;

let starting = false;

export function useFreeWeek() {
  const { user, isLoggedIn, isLoading, login } = useAuth();
  const [busy, setBusy] = useState(false);
  const offer: FreeWeekOffer = !FREE_WEEK_OFFERED || isLoading
    ? null
    : !isLoggedIn
      ? "signup"
      : user && !user.is_admin && user.free_week?.available
        ? "start"
        : null;

  const start = useCallback(
    async (src: string): Promise<boolean> => {
      if (starting) return false;
      starting = true;
      setBusy(true);
      try {
        const res = await apiStartFreeWeek({ src, device: deviceId() });
        const token = getToken();
        if (token && res.user) login(token, res.user);
        const w = startedWords(res.premium_until);
        toast({ message: <T en={w.en} bn={w.bn} />, tone: "success", duration: 7000 });
        trackEvent("free_week_start", { src });
        return true;
      } catch (e) {
        const detail = (e as Error)?.message ?? "";
        const w = errorWords(detail);
        toast({ message: <T en={w.en} bn={w.bn} />, tone: "error" });
        trackEvent("free_week_fail", { src, reason: detail.slice(0, 40) });
        return false;
      } finally {
        starting = false;
        setBusy(false);
      }
    },
    [login],
  );

  return { offer, start, busy, state: user?.free_week ?? null };
}

/** The page the reader is on, for the sign-up link (client only). */
function useHere(): string {
  const pathname = usePathname() || "/";
  const [here, setHere] = useState(pathname);
  useEffect(() => {
    setHere(`${window.location.pathname}${window.location.search}${window.location.hash}`);
  }, [pathname]);
  return here;
}

/**
 * THE Premium button. With a free week to offer it starts it (or signs a guest
 * up for it); otherwise it is the page's own link to the plans, unchanged.
 * `link` renders a plain text link / small button with `className` instead of
 * a `Button`.
 */
export function PremiumGo({
  src,
  href,
  children,
  onClick,
  onStarted,
  startLabel,
  short = false,
  link = false,
  className,
  size,
  block,
  variant,
}: {
  /** Where the tap came from (GA, and stored on the free week). */
  src: string;
  /** The page's own link to the plans. */
  href: string;
  /** The page's own words, shown when there's no free week to offer. */
  children: ReactNode;
  onClick?: () => void;
  /** After the free week started (e.g. close the sheet the button sits in). */
  onStarted?: () => void;
  /** The words for an eligible reader, when the card already says "7 days free". */
  startLabel?: { en: string; bn: string };
  short?: boolean;
  link?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
  block?: boolean;
  variant?: "primary" | "quiet" | "link";
}) {
  const { offer, start, busy } = useFreeWeek();
  const here = useHere();

  if (offer === "start") {
    const w = startLabel ?? FREE_WEEK_CTA.start[short ? "short" : "full"];
    const tap = () => {
      onClick?.();
      void start(src).then((ok) => {
        if (ok) onStarted?.();
      });
    };
    return link ? (
      <button type="button" className={className} onClick={tap} disabled={busy} aria-busy={busy}>
        <T en={w.en} bn={w.bn} />
      </button>
    ) : (
      <Button type="button" onClick={tap} disabled={busy} size={size} block={block} variant={variant} className={className}>
        <T en={w.en} bn={w.bn} />
      </Button>
    );
  }

  if (offer === "signup") {
    const w = FREE_WEEK_CTA.signup[short ? "short" : "full"];
    const to = signupHref(here);
    const tap = () => {
      onClick?.();
      trackEvent("free_week_signup_tap", { src });
    };
    return link ? (
      <Link href={to} className={className} onClick={tap}>
        <T en={w.en} bn={w.bn} />
      </Link>
    ) : (
      <Button href={to} onClick={tap} size={size} block={block} variant={variant} className={className}>
        <T en={w.en} bn={w.bn} />
      </Button>
    );
  }

  return link ? (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  ) : (
    <Button href={href} onClick={onClick} size={size} block={block} variant={variant} className={className}>
      {children}
    </Button>
  );
}

/** The fine print under a Premium button: the free week's line when it is on offer. */
export function FreeWeekFine({ children }: { children: ReactNode }) {
  const { offer } = useFreeWeek();
  if (!offer) return <>{children}</>;
  return <T en={FREE_WEEK_FINE.en} bn={FREE_WEEK_FINE.bn} />;
}

/**
 * Mounted once in the root layout: a guest who tapped "Sign up and try
 * Premium free for 7 days" comes back with `?trial=1`; once signed in, the
 * free week starts (if the account may) and the mark leaves the URL.
 */
export function FreeWeekHost() {
  const { user, isLoading } = useAuth();
  const { start } = useFreeWeek();
  const pathname = usePathname();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || isLoading || !user) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(FREE_WEEK_PARAM) !== "1") return;
    done.current = true;
    url.searchParams.delete(FREE_WEEK_PARAM);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    if (!user.is_admin && user.free_week?.available) void start("signup-return");
  }, [user, isLoading, start, pathname]);

  return null;
}
