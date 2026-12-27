import type { ComponentType } from "react";
import Link from "@/components/ui/Link";
import { IconChevronRight } from "@/components/ui/icons";

/**
 * THE home door (2026-12-24): one tappable row, an icon, a name, one line and
 * a chevron. The Explore links, the small builder card and the guest's three
 * choices all use it, so only the Buy List keeps a big button. No hooks: the
 * guest home renders it on the server.
 */
export default function HomeDoor({
  href,
  Icon,
  title,
  line,
  card,
  tone = "primary",
}: {
  href: string;
  Icon: ComponentType<{ size?: number }>;
  title: string;
  line: string;
  /** Tap name (GA `home_card_tap`). */
  card: string;
  /** Teal is the portfolio builder's colour. */
  tone?: "primary" | "info";
}) {
  return (
    <Link href={href} className={`hm-door hm-door--${tone}`} data-card={card}>
      <span className="hm-door-ic" aria-hidden>
        <Icon size={20} />
      </span>
      <span className="hm-door-txt">
        <span className="hm-door-t">{title}</span>
        <span className="hm-door-s">{line}</span>
      </span>
      <span className="hm-chev" aria-hidden>
        <IconChevronRight size={16} />
      </span>
    </Link>
  );
}
