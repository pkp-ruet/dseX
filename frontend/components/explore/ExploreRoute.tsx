"use client";

import { useEffect, useState } from "react";
import { T } from "@/components/i18n/T";
import { trackEvent } from "@/lib/track";
import { STOPS } from "./stops";

/**
 * The four stops of the Explore page (2026-12-06, the guided Explore page):
 * a row of numbered chips that sticks under the navbar on phones, a route
 * down the left of the page from 1024px. The stop on screen lights up as the
 * reader scrolls; a tap jumps to it (plain anchors, so it works before the
 * script runs).
 */
export default function ExploreRoute() {
  const [on, setOn] = useState<string>(STOPS[0].id);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const els = STOPS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setOn(e.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <nav className="xp-route" aria-label="Steps on this page">
      <p className="xp-route-h"><T en="Your route" bn="আপনার পথ" /></p>
      <ol className="xp-route-list">
        {STOPS.map((s, i) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className="xp-route-a"
              data-tone={s.tone}
              aria-current={on === s.id ? "step" : undefined}
              onClick={() => {
                setOn(s.id);
                trackEvent("explore_route", { stop: s.id });
              }}
            >
              <span className="xp-route-n nums" aria-hidden="true">{i + 1}</span>
              <span className="xp-route-t">
                <T en={s.short.en} bn={s.short.bn} />
                <span className="xp-route-d"><T en={s.line.en} bn={s.line.bn} /></span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className="xp-route-tip">
        <T
          en="Found one? Open its page and read our analysis before you decide."
          bn="পছন্দের শেয়ার পেয়েছেন? সিদ্ধান্তের আগে শেয়ারটির পেজে আমাদের বিশ্লেষণ পড়ে নিন।"
        />
      </p>
    </nav>
  );
}
