"use client";

import { PremiumGo } from "@/components/premium/FreeWeek";
import type { ReactNode } from "react";
import Button from "@/components/ui/Button";
import { IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { Locked } from "@/components/premium/AnswerLock";
import { OpenScope, useLockScope } from "@/components/premium/LockScope";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";
import { PREMIUM_PATH } from "@/lib/premium";
import { trackEvent } from "@/lib/track";
import type { Bi } from "@/lib/stock-report";

/**
 * One tab of "The numbers", split in two (2026-11-30, user: "we are giving
 * too much information for free here … keep it simple and short"; chosen:
 * "basics free, history Premium"). A free reader sees `free` (the basics:
 * the last three years, today's figures, who owns it now) and under it one
 * locked card: a gold lock tile, "Premium", what it opens (`what`), three
 * grey bars where the hidden rows are, and one button (same day, user: a
 * single gold text line was "not looking good … more visible"). A reader
 * with the analysis open (Premium, a free analysis, a showcase share) sees
 * the full tab instead. The full tab is always in the HTML under `Locked`
 * (the paywall JSON-LD's `.premium-locked`), like the rest of the analysis.
 */
export default function NumbersLock({
  free,
  what,
  tab,
  href = "#ch-premium",
  line = false,
  swap = false,
  children,
}: {
  free?: ReactNode;
  what: Bi;
  /** One slim gold line instead of the locked card (the single Numbers view,
   *  2026-12-07: one lock a section, so it stays small). */
  line?: boolean;
  /** With `line`: show `free` only while locked (a short chart), the full
   *  children once open, and a small lock under the short one. */
  swap?: boolean;
  /** For GA: which tab. */
  tab: string;
  /** Where the button goes: the page's Premium card, else /premium. */
  href?: string;
  children: ReactNode;
}) {
  const open = usePremiumOpen();
  const opening = !!useLockScope()?.opening;
  const locked = !open && !opening;
  const to = href.startsWith("#") ? href : `${PREMIUM_PATH}?src=stock-numbers`;
  const tap = () => trackEvent("premium_lock_tap", { area: "stock", lock: `numbers-${tab}` });
  if (line) {
    const inner = (
      <>
        <span className="snum-lock-ic" aria-hidden="true">
          <IconLock size={16} />
        </span>
        <span className="snum-lock-t">
          <b>
            <T en="Premium: " bn="প্রিমিয়াম: " />
          </b>
          <T en={what.en} bn={what.bn} />
        </span>
        <span className="snum-lock-go">
          <T en="Unlock" bn="খুলুন" />
        </span>
      </>
    );
    if (swap) {
      return (
        <>
          {locked && (
            <div className="pl-free">
              {free}
              {to.startsWith("#") ? (
                <a href={to} className="snum-lock snum-lock--sm" onClick={tap}>
                  {inner}
                </a>
              ) : (
                <PremiumGo src="stock-numbers" href={to} short link className="snum-lock snum-lock--sm" onClick={tap}>
                  {inner}
                </PremiumGo>
              )}
            </div>
          )}
          <Locked>
            <OpenScope>{children}</OpenScope>
          </Locked>
        </>
      );
    }
    return (
      <>
        {free}
        {locked &&
          (to.startsWith("#") ? (
            <a href={to} className="snum-lock pl-free" onClick={tap}>
              {inner}
            </a>
          ) : (
            <PremiumGo src="stock-numbers" href={to} short link className="snum-lock pl-free" onClick={tap}>
              {inner}
            </PremiumGo>
          ))}
        <Locked>
          <OpenScope>{children}</OpenScope>
        </Locked>
      </>
    );
  }
  return (
    <>
      {locked && (
        <div className="pl-free">
          {free}
          <div className="room-lock">
            <div className="room-lock-ghost" aria-hidden="true">
              <span style={{ width: "92%" }} />
              <span style={{ width: "78%" }} />
              <span style={{ width: "86%" }} />
            </div>
            <div className="room-lock-card">
              <span className="room-lock-ic" aria-hidden="true">
                <IconLock size={20} />
              </span>
              <div className="room-lock-txt">
                <p className="room-lock-k">
                  <T en="Premium" bn="প্রিমিয়াম" />
                </p>
                <p className="room-lock-t">
                  <T en={what.en} bn={what.bn} />
                </p>
              </div>
              {to.startsWith("#") ? (
                <Button
                  href={to}
                  size="sm"
                  className="room-lock-btn"
                  onClick={() => trackEvent("premium_lock_tap", { area: "stock", lock: `numbers-${tab}` })}
                >
                  <T en="Unlock" bn="খুলুন" />
                </Button>
              ) : (
                <PremiumGo
                  src="stock-numbers"
                  href={to}
                  short
                  size="sm"
                  className="room-lock-btn"
                  onClick={() => trackEvent("premium_lock_tap", { area: "stock", lock: `numbers-${tab}` })}
                >
                  <T en="Unlock" bn="খুলুন" />
                </PremiumGo>
              )}
            </div>
          </div>
        </div>
      )}
      <Locked>
        <OpenScope>{children}</OpenScope>
      </Locked>
    </>
  );
}
