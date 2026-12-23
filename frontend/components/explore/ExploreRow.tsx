import type { ComponentType, ReactNode } from "react";
import { T } from "@/components/i18n/T";
import { IconChevronRight } from "@/components/ui/icons";

/**
 * What an Explore row holds: icon, name, "Premium" in gold words, a chevron.
 * The one row of the page: the doors are links with it, the six wants
 * (`ScreenerClient`) buttons with it; both wear `.xp-row`.
 */
export default function ExploreRow({
  Icon,
  en,
  bn,
  premium = false,
  extra,
}: {
  Icon: ComponentType<{ size?: number }>;
  en: string;
  bn: string;
  premium?: boolean;
  /** A small mark before the chevron (the bell on a watched want). */
  extra?: ReactNode;
}) {
  return (
    <>
      <span className="xp-row-ic" aria-hidden="true"><Icon size={20} /></span>
      <span className="xp-row-t"><T en={en} bn={bn} /></span>
      {extra}
      {premium && <span className="xp-prem"><T en="Premium" bn="প্রিমিয়াম" /></span>}
      <span className="xp-row-go" aria-hidden="true"><IconChevronRight size={16} /></span>
    </>
  );
}
