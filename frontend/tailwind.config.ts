import type { Config } from "tailwindcss";

/**
 * Every colour utility resolves to a CSS token from `app/globals.css :root`.
 * Tokens with an `--x-rgb` triplet support Tailwind opacity modifiers
 * (`bg-primary/10`, `border-border/60`); the rest are plain `var()` colours.
 * Components use these names — `text-text-muted`, `bg-surface-2`,
 * `border-border` — never `[var(--…)]` arbitrary values and never raw hex
 * (the two OG-image routes are the only exception; Satori has no CSS vars).
 */
const rgb = (name: string) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // canvas + ink
        bg: rgb("bg"),
        surface: rgb("surface"),
        "surface-2": rgb("surface-2"),
        border: rgb("border"),
        "cell-rule": "var(--cell-rule)",
        "text-main": rgb("text"),
        "text-muted": rgb("text-muted"),
        // text / icons on a coloured fill (clay button, green tick): white in
        // light mode, near-black in dark mode where the fills are lighter
        "on-fill": "var(--on-fill)",
        // roles
        primary: rgb("primary"),
        "primary-ink": "var(--primary-ink)",
        "primary-soft": "var(--primary-soft)",
        navy: rgb("navy"),
        "navy-ink": "var(--navy-ink)",
        "navy-soft": "var(--navy-soft)",
        info: rgb("info"),
        "info-ink": "var(--info-ink)",
        "info-soft": "var(--info-soft)",
        gold: rgb("gold"),
        "gold-ink": "var(--gold-ink)",
        "gold-soft": "var(--gold-soft)",
        "gold-light": "var(--gold-light)",
        warm: rgb("warm"),
        "warm-ink": "var(--warm-ink)",
        "warm-soft": "var(--warm-soft)",
        // market semantics — locked, never decorative
        positive: rgb("positive"),
        negative: rgb("negative"),
        watch: rgb("watch"),
        // fundamental-strength tiers
        "tier-excellent": "var(--tier-excellent)",
        "tier-good": "var(--tier-good)",
        "tier-average": "var(--tier-average)",
        "tier-weak": "var(--tier-weak)",
      },
      fontFamily: {
        // Inter first; Bengali characters fall through to Noto Sans Bengali.
        sans: ["var(--font-inter)", "var(--font-bengali)", "Inter", "system-ui", "sans-serif"],
        // One Latin family (2026-10 redesign, decision 3): `font-display` is Inter too,
        // kept as an alias so existing headings don't need touching.
        display: ["var(--font-inter)", "var(--font-bengali)", "Inter", "system-ui", "sans-serif"],
      },
      // Three weights by role (clean pass 2026-11-30): Inter is a variable font now,
      // so the in-between steps are pinned to the three the design uses.
      fontWeight: {
        medium: "500", // names in rows (2026-12-21 design upgrade)
        extrabold: "700",
        black: "700",
      },
      // Type scale mirrors the `--fs-*` tokens. The audience reads on budget
      // Android phones; nothing is smaller than `text-xs`. Since 2026-11-23 (calm
      // plan step 1) the three small steps read the tokens too, so they follow the
      // 1px rise and the Bengali step: xs 13px, sm 15px (16 in Bengali), base 16px
      // (17 in Bengali). lg and up keep Tailwind's own sizes (18, 20, 24 …).
      fontSize: {
        xs: ["var(--fs-2xs)", { lineHeight: "1.35" }],
        sm: ["var(--fs-sm)", { lineHeight: "1.45" }],
        base: ["var(--fs-base)", { lineHeight: "1.5" }],
        "2xs": ["var(--fs-2xs)", { lineHeight: "1.25" }],
        display: ["var(--fs-display)", { lineHeight: "1.05" }],
      },
      // Three corners (clean pass 2026-11-30): 8 controls, 14 cards, full pills.
      // Mirrors `--radius-sm/--radius/--radius-md/
      // --radius-lg/--radius-xl` in globals.css.
      borderRadius: {
        sm: "8px",
        md: "8px",
        DEFAULT: "8px",
        lg: "14px",
        xl: "14px",
        "2xl": "14px",
        "3xl": "14px",
      },
      // Every shadow utility resolves to one of the two tokens; nothing glows.
      boxShadow: {
        sm: "var(--shadow-soft)",
        DEFAULT: "var(--shadow-soft)",
        md: "var(--shadow-soft)",
        lg: "var(--shadow-lift)",
        xl: "var(--shadow-lift)",
        "2xl": "var(--shadow-lift)",
        soft: "var(--shadow-soft)",
        lift: "var(--shadow-lift)",
      },
    },
  },
  plugins: [],
};

export default config;
