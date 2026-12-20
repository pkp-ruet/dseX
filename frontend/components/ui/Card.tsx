import type { ReactNode, ElementType } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  /** Adds the hover-lift transition (shadow + subtle raise). */
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  /** "signature": the ONE deep-navy card a page leads with (`.sig`). */
  tone?: "default" | "signature";
  as?: ElementType;
  /** Landmark / live-region semantics when the card IS the region (e.g. role="status"). */
  role?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-live"?: "off" | "polite" | "assertive";
  id?: string;
}

const PAD: Record<NonNullable<CardProps["padding"]>, string> = {
  none: "",
  sm: "p-3",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

/** Surface card — white bg, hairline border, radius-lg, soft shadow. */
export default function Card({
  children,
  className = "",
  hover = false,
  padding = "md",
  tone = "default",
  as: Tag = "div",
  ...rest
}: CardProps) {
  return (
    <Tag {...rest} className={`soft-card ${tone === "signature" ? "sig" : ""} ${hover ? "hover-lift" : ""} ${PAD[padding]} ${className}`}>
      {children}
    </Tag>
  );
}
