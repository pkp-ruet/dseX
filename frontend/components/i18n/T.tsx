import type { ReactNode } from "react";
import type { Lang } from "@/lib/lang";

/**
 * One piece of copy in both languages. Both halves are in the HTML; CSS shows
 * the one that matches `<html data-lang>` (set before first paint by the boot
 * script in `app/layout.tsx`, flipped by the navbar switch). No hooks, so it
 * works in server and client components alike, and the switch needs no
 * re-render.
 *
 * Write the copy to `docs/voice.md`. Numbers inside Bengali stay Western
 * digits (12%, ৳45.6).
 */
export function T({ en, bn }: { en: ReactNode; bn: ReactNode }) {
  if (typeof en === "string" && en === bn) return <>{en}</>;
  return (
    <>
      <span data-l="en" lang="en">
        {en}
      </span>
      {joinsDigits(en, bn) && <span hidden> / </span>}
      <span data-l="bn" lang="bn">
        {bn}
      </span>
    </>
  );
}

/**
 * Anything that reads the HTML without its CSS (link previews, AI readers,
 * copy from view-source) gets both halves run together, and where the English
 * ends in a digit and the Bengali starts with one, two numbers merge: "of 7" +
 * "7টির মধ্যে" read as "of 77" (2026-12-19 review of five stock pages). A
 * hidden " / " keeps them apart; it never renders.
 */
function joinsDigits(en: ReactNode, bn: ReactNode): boolean {
  const end = typeof en === "string" || typeof en === "number" ? String(en).trimEnd().slice(-1) : "";
  const start = typeof bn === "string" || typeof bn === "number" ? String(bn).trimStart().charAt(0) : "";
  return /[0-9৳%]/.test(end) && /[0-9৳−+-]/.test(start);
}

/** Block-level twin of `T` — for copy that holds paragraphs or lists. */
export function TBlock({
  en,
  bn,
  className = "",
}: {
  en: ReactNode;
  bn: ReactNode;
  className?: string;
}) {
  return (
    <>
      <div data-l="en" lang="en" className={className || undefined}>
        {en}
      </div>
      <div data-l="bn" lang="bn" className={className || undefined}>
        {bn}
      </div>
    </>
  );
}

/**
 * Bridge for builders that already take a language — `both((l) => t(l, "key"))`
 * renders both results as a `T`.
 */
export function both(fn: (lang: Lang) => ReactNode) {
  return <T en={fn("en")} bn={fn("bn")} />;
}

/** Pick one half of a pair — for attributes, toasts and logic (`useLang()`). */
export function pick<V>(lang: Lang, en: V, bn: V): V {
  return lang === "bn" ? bn : en;
}
