"use client";

import Button from "@/components/ui/Button";
import { IconBell } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { openWatchRules } from "@/components/watch-rules/store";
import { trackEvent } from "@/lib/track";

/**
 * "Tell me when our view of the price changes" (2026-11-30, the stock
 * analysis plan, step 3): opens the Watch sheet with the `price_view` rule
 * ticked. Shown under our price levels in the open analysis.
 */
export default function PriceViewAlert({ code, name, ltp }: { code: string; name: string; ltp: number | null }) {
  return (
    <Button
      variant="quiet"
      size="sm"
      onClick={() => {
        trackEvent("price_view_alert_tap", { code });
        openWatchRules(code, name, { ltp, tick: ["price_view"] });
      }}
    >
      <IconBell size={16} />
      <T en="Tell me when our view of the price changes" bn="দামের মূল্যায়ন বদলালে আমাকে জানান" />
    </Button>
  );
}
