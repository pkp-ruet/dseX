import type { ComponentType } from "react";
import { IconActivity, IconBlocks, IconCoin, IconList, IconPie, IconTag, IconTrendUp } from "@/components/ui/icons";
import type { WantIcon } from "@/lib/wants";

/** One icon per want (lib/wants.ts), so the cards can be told apart at a
 *  glance: the Explore page's want cards and the home's Explore intro. */
export const WANT_ICON: Record<WantIcon, ComponentType<{ size?: number }>> = {
  cash: IconCoin,
  cheap: IconTag,
  growing: IconTrendUp,
  big: IconBlocks,
  owners: IconPie,
  range: IconActivity,
  more: IconList,
};
