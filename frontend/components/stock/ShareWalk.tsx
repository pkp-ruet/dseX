"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";
import { readWalk, WALKS, type WalkSpot } from "@/lib/share-walk";
import { trackEvent } from "@/lib/track";

/**
 * Previous and next share (2027-01-01: going from one share to the next is the
 * most common step on this page). Walks the list the reader came from, in its
 * order (`lib/share-walk.ts`). It replaces the page instead of adding to the
 * history, so Back still returns to that list.
 */
export default function ShareWalk({ code }: { code: string }) {
  const pathname = usePathname();
  const [spot, setSpot] = useState<WalkSpot | null>(null);
  useEffect(() => setSpot(readWalk(code)), [code, pathname]);
  if (!spot) return null;
  const list = WALKS[spot.from];

  const step = (to: string | null, dir: "prev" | "next") => {
    const icon = dir === "prev" ? <IconChevronLeft size={20} /> : <IconChevronRight size={20} />;
    if (!to) return <span className="sw-go" aria-hidden="true" data-off="1">{icon}</span>;
    return (
      <Link
        href={`/stock/${encodeURIComponent(to)}`}
        replace
        className="sw-go"
        rel="nofollow"
        onClick={() => trackEvent("share_walk", { dir, from: spot.from })}
      >
        {dir === "prev" && icon}
        <span className="sr-only">
          {dir === "prev" ? <T en="Previous share:" bn="আগের শেয়ার:" /> : <T en="Next share:" bn="পরের শেয়ার:" />}
        </span>
        <span className={dir === "prev" ? "sw-code sw-code--prev" : "sw-code"}>{to}</span>
        {dir === "next" && icon}
      </Link>
    );
  };

  return (
    <nav className="sw" aria-label={list.en}>
      {step(spot.prev, "prev")}
      <span className="sw-at nums">
        <span className="sw-from">
          <T en={list.en} bn={list.bn} />{" "}
        </span>
        <T en={`${spot.at} of ${spot.of}`} bn={`${spot.at}/${spot.of}`} />
      </span>
      {step(spot.next, "next")}
    </nav>
  );
}
