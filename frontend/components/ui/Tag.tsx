import type { ReactNode } from "react";

/**
 * THE tag (clean pass 2026-11-30): one shape for every small static label in a
 * row — a neutral fill and a small coloured dot for the meaning. At most one
 * per row; a group name or an answer is a coloured word (`.word`), not a tag.
 * Styles: `.tag` in app/globals.css.
 */
export type TagTone = "neutral" | "good" | "warn" | "bad" | "info";

export default function Tag({
  children,
  tone = "neutral",
  icon,
  dot = true,
  className = "",
  title,
}: {
  children: ReactNode;
  tone?: TagTone;
  /** An icon in place of the dot. */
  icon?: ReactNode;
  dot?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <span className={`tag ${className}`.trim()} data-tone={tone} data-dot={icon || !dot ? "none" : undefined} title={title}>
      {icon && <span className="inline-flex shrink-0" aria-hidden="true">{icon}</span>}
      {children}
    </span>
  );
}
