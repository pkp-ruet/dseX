"use client";

import type { ReactNode } from "react";
import { usePremiumOpen } from "@/components/premium/usePremiumOpen";

/**
 * Our grade on a list of many companies (group word, score, rank) is Premium
 * since 2026-12-06 (the Premium ranking plan). Wrap it in this: it renders for
 * a reader who can see Premium and nothing otherwise (`fallback` if given).
 * Screen-only like every lock: the server render shows nothing, a Premium
 * reader's browser adds it after mount.
 */
export default function PremiumOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const open = usePremiumOpen();
  return <>{open ? children : fallback}</>;
}
