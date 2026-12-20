#!/usr/bin/env node
/**
 * design-lint — fails `npm run lint` when a component steps outside the design
 * system (see CLAUDE.md → Theme → Design-system rules).
 *
 * Checks app/, components/, lib/ (.ts/.tsx) for:
 *   - `[var(--x)]` arbitrary colour classes      → use the token utilities (text-text-muted …)
 *   - raw hex colours                             → tokens (OG-image routes exempt)
 *   - Tailwind palette colours (red-500, slate-…) → tokens
 *   - `dark:` variants                            → dark mode is token-based (globals.css `:root[data-theme="dark"]`), never a per-class variant
 *   - `text-[…]` font sizes                       → text-xs … text-5xl (13px floor since 2026-11-23)
 *   - bold on text-xs / text-sm (and on CSS rules at --fs-2xs/xs/sm) → semibold, or a regular muted label
 *   - `shadow-[…]` / `rounded-[…]`                → shadow-soft|lift, rounded-sm|md|lg|xl|3xl
 * and app/**\/*.css for raw font-size / border-radius / box-shadow values.
 *
 * Run: node scripts/design-lint.mjs   (exit 1 on findings)
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath decodes %20 etc. — the old `.pathname` slice broke on any
// checkout path with a space in it ("D:/Cursor Projects/…").
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC_DIRS = ["app", "components", "lib"];
const EXEMPT = [/app[\\/]api[\\/]og[\\/]/, /opengraph-image\.tsx$/, /twitter-image\.tsx$/, /manifest\./];

const PALETTE =
  "(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)";

const TSX_RULES = [
  { name: "arbitrary var() class", re: /\b[a-z-]+-\[var\(--[a-z0-9-]+\)\]/g },
  // themeColor / manifest colours are browser chrome, not UI — they must be literal.
  { name: "raw hex colour", re: /#(?:[0-9a-fA-F]{3}){1,2}\b(?![\w-]*\.(?:svg|png))/g, skipLine: /\/\/|\/\*|https?:|#main|#[a-z][\w-]*"|themeColor|theme_color|background_color/ },
  { name: "Tailwind palette colour", re: new RegExp(`\\b(?:text|bg|border|ring|from|to|via|fill|stroke|divide|outline|shadow|decoration)-${PALETTE}-\\d{2,3}\\b`, "g") },
  { name: "dark: variant", re: /\bdark:[a-z]/g },
  { name: "arbitrary font size", re: /\btext-\[\d*\.?\d+(?:px|rem|em)\]/g },
  { name: "arbitrary shadow", re: /\bshadow-\[[^\]]+\]/g },
  { name: "arbitrary radius", re: /\brounded(?:-[tblrse]{1,2})?-\[[^\]]+\]/g },
  // One language per page (2026-10-28): both languages go through `<T en bn />`.
  { name: "legacy Bengali sub-line (use <T en bn />)", re: /components\/i18n\/Bn["']/g },
  { name: "subLang prop (one language per page)", re: /\bsubLang=/g },
  { name: "Bengali numeral (write Western digits)", re: /[০-৯]/g },
  // Link preloading (2026-11-10): `next/link` preloads every page that scrolls
  // into view (tens of MB of readers' data on the ranking). Use the wrapper,
  // which preloads on touch / hover only.
  { name: "next/link import (use @/components/ui/Link)", re: /from\s+["']next\/link["']/g, skipFile: /components[\\/]ui[\\/]Link\.tsx$/ },
  // Clean pass (2026-11-30): icons come in 12 (inside small marks), 16, 20 and 24.
  // A bad "%" in a link's #hash threw and took the whole page down (2026-12-15).
  { name: "raw decodeURIComponent (use safeDecode / hashId from lib/safe)", re: /\bdecodeURIComponent\(/g, skipFile: /lib[\\/](?:safe|screener)\.ts$/ },
  { name: "icon size (use 12, 16, 20 or 24)", re: /<(?:Icon\w*|PlaceIcon|SectorIcon)\b[^>]*\bsize=\{(?!(?:12|16|20|24)\})\d+\}/g },
];

// `(?=\S)` pins the lookahead to the first non-space character so `\s*` cannot
// backtrack past it and let a token value through as "raw".
const CSS_RULES = [
  { name: "raw font-size (use var(--fs-*))", re: /font-size:\s*(?=\S)\d*\.?\d+(?:px|rem)\b/g },
  { name: "raw border-radius (use var(--radius*))", re: /border-radius:\s*(?=\S)(?!(?:var\(|999|50%|[0-4]px\b|0\b|inherit))[^;]+;/g },
  { name: "raw box-shadow (use var(--shadow-*))", re: /box-shadow:\s*(?=\S)(?!(?:none|var\(|inset|0 0 0 \d|inherit))[^;]+;/g },
  // Four weights by role (Inter is a variable font): 400 sentences and labels,
  // 500 names in rows (2026-12-21 design upgrade), 600 titles and buttons, 700 big.
  // One spacing rhythm (2026-12-21 design upgrade): paddings and gaps over 4px
  // come from --space-* (4 8 12 16 20 24 32 40 48 64), never a raw px/rem.
  { name: "raw padding or gap (use var(--space-*))", re: /(?<![\w-])(?:padding|gap|row-gap|column-gap)(?:-[a-z-]+)?:[^;{}]*?(?<![\w.(+-])(?:(?:[5-9]|[1-9]\d+)(?:\.\d+)?px|\d*\.?\d+rem)\b/g },
  { name: "font weight (use 400, 500, 600 or 700)", re: /font-weight:\s*(?:[12389]00|bolder|lighter)\b/g },
];

// Clean pass (2026-11-30): gold is for where you can buy. No gold-tinted panel
// or gold border outside the Premium page (pm-*), the pay sheet (pay-*) and the
// home Premium card (hm-promo*). Checked per rule block, so the selector decides.
const GOLD_DECL = /(?:background|border(?:-[a-z]+)?):[^;]*(?:var\(--gold-light\)|--gold-rgb|var\(--gold-soft\))/;
const GOLD_OK = /\.(?:pm-|pay-|hm-promo)/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}

const findings = [];
for (const d of SRC_DIRS) {
  for (const file of walk(join(ROOT, d))) {
    if (EXEMPT.some((r) => r.test(file))) continue;
    const src = readFileSync(file, "utf8");
    const rules = file.endsWith(".css") ? CSS_RULES : TSX_RULES;
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      for (const rule of rules) {
        if (rule.skipFile && rule.skipFile.test(file)) continue;
        if (rule.skipLine && rule.skipLine.test(line)) continue;
        const m = line.match(rule.re);
        if (m) findings.push(`${relative(ROOT, file)}:${i + 1}  ${rule.name}: ${m[0]}`);
      }
    });
  }
}

// Plain words in the portfolio report (2026-10-30): the stock report's reading
// rules, no market jargon and no scores out of 10 or ratios in any sentence the
// report writes (backend twin: test_no_bare_market_words_on_screen).
const PLAIN_FILES = ["lib/portfolio-report.ts", "lib/portfolio-guide.ts"];
const PLAIN_RE = /\b(EPS|NOCFPS|NAV|P\/E|ROE|TTM|YoY|CAGR|ratio)\b|out of 10|\/ ?10\b|\d+(\.\d+)?x\b|times (its|their) (yearly )?profit|ইপিএস|পিই|এনএভি/;
for (const rel of PLAIN_FILES) {
  readFileSync(join(ROOT, rel), "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const lit of line.match(/(["'`])(?:\\.|(?!\1).)*\1/g) ?? []) {
        const m = lit.match(PLAIN_RE);
        if (m) findings.push(`${rel}:${i + 1}  plain words (no market jargon or ratios on screen): ${m[0]}`);
      }
    });
}

// The portfolio guide (2026-11-30): it describes and asks, never orders a
// trade on a share and never names one to buy. A command verb followed by a
// share (a code, a name in ${…}) or "buy more" fails; "Sell a part" as one of
// the ways investors handle a thing is allowed.
const GUIDE_FILES = ["lib/portfolio-guide.ts", "components/portfolio/guide/PfGuide.tsx"];
const GUIDE_RE = /\b(?:Sell|Buy|Swap|Trim|Add)\s+(?:\$\{|[A-Z]{2,}\b|all\b|some\b)|\b[Bb]uy more\b|\bSwap\b|\bThink about selling\b|\bYour plan says\b|বিক্রি করুন|কিনুন|বদলে নিন/;
for (const rel of GUIDE_FILES) {
  readFileSync(join(ROOT, rel), "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const lit of line.match(/(["'`])(?:\\.|(?!\1).)*\1/g) ?? []) {
        const m = lit.match(GUIDE_RE);
        if (m) findings.push(`${rel}:${i + 1}  guide, not orders (no trade command, no share named to buy): ${m[0]}`);
      }
    });
}

// Bengali voice (2026-12-07, docs/voice-bn.md; the whole site was rewritten
// in the business-desk voice the same day). Every Bengali string: one spelling
// per word (সঙ্গে, বেশিরভাগ), Bengali brand names, and none of the retired
// home-made phrases. BN_KEYWORDS holds the search keywords, which are the
// words readers type, so only the spelling rule applies there
// (backend twin: backend/tests/test_bengali_voice.py).
const BN_CHAR = /[অ-হ]/; // Bengali letters, not the ৳ sign
const BN_SPELLING = /সাথে|বেশির ভাগ|\bbKash\b|\bNagad\b/;
const BN_KEYWORDS = ["components/layout/GlobalSearch.tsx"];
const BN_RETIRED =
  /আমাদের যাচাইয়ে|জমানো টাকা|আসল টাকা|আসল নগদ|কাগুজে|নিজের টাকার ভরসা|বছরের মুনাফার সমান|অনুসরণ করা শেয়ার|ফলো করা|ভিজিট|চাপ দিন|খেয়ে ফেল|কী কিনব(?![া-ৌ])|কী করব(?![া-ৌ])|দেখব\?|কিনতাম|রাখতাম|যাচাই ঠিক/;
for (const d of SRC_DIRS) {
  for (const file of walk(join(ROOT, d))) {
    if (file.endsWith(".css") || EXEMPT.some((r) => r.test(file))) continue;
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const done = !BN_KEYWORDS.includes(rel);
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line) || !BN_CHAR.test(line)) return;
        for (const lit of line.match(/(["'`])(?:\\.|(?!\1).)*\1/g) ?? [line]) {
          if (!BN_CHAR.test(lit)) continue;
          const s = lit.match(BN_SPELLING);
          if (s) findings.push(`${rel}:${i + 1}  Bengali spelling (docs/voice-bn.md word list): ${s[0]}`);
          const r = done && lit.match(BN_RETIRED);
          if (r) findings.push(`${rel}:${i + 1}  retired Bengali phrase (docs/voice-bn.md): ${r[0]}`);
        }
      });
  }
}

// Calm text (2026-11-23, calm plan step 1): bold is for page titles and big
// numbers; text at 15px and under is at most semibold. Labels and notes use the
// secondary ink at regular weight instead of being made heavy.
const SMALL_TW = /(?<![\w:/-])text-(?:2xs|xs|sm)(?![\w-])/;
const HEAVY_TW = /(?<![\w:/-])font-(?:bold|extrabold|black)(?![\w-])/;
const GROWS_BIG = /(?<![\w/-])(?:[a-z]+:)?text-(?:xl|[2-5]xl|display)(?![\w-])/;
const SMALL_CSS = /font-size:\s*var\(--fs-(?:2xs|xs|sm)\)/;
const HEAVY_CSS = /font-weight:\s*(?:[7-9]00|bold|bolder)\b/;
// The wordmark and the skip link are the two deliberate exceptions.
const HEAVY_OK = /\.(?:cv-mark|skip-link)\b/;
for (const d of SRC_DIRS) {
  for (const file of walk(join(ROOT, d))) {
    if (EXEMPT.some((r) => r.test(file))) continue;
    const src = readFileSync(file, "utf8");
    const rel = relative(ROOT, file);
    if (file.endsWith(".css")) {
      // Comments blanked (same length, so line numbers hold), then every innermost rule block.
      const clean = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
      for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const [, sel, body] = m;
        if (GOLD_DECL.test(body) && !GOLD_OK.test(sel)) {
          const at = clean.slice(0, m.index + sel.length).split("\n").length;
          findings.push(`${rel}:${at}  gold fill or border (gold is for where you can buy): ${sel.trim().split("\n").pop().trim()}`);
        }
        if (!SMALL_CSS.test(body) || !HEAVY_CSS.test(body) || HEAVY_OK.test(sel)) continue;
        const line = clean.slice(0, m.index + sel.length).split("\n").length;
        findings.push(`${rel}:${line}  bold small text (15px and under is at most 600): ${sel.trim().split("\n").pop().trim()}`);
      }
    } else {
      src.split("\n").forEach((line, i) => {
        for (const lit of line.match(/(["'`])(?:\\.|(?!\1).)*\1/g) ?? []) {
          if (SMALL_TW.test(lit) && HEAVY_TW.test(lit) && !GROWS_BIG.test(lit)) {
            findings.push(`${rel}:${i + 1}  bold small text (use font-semibold, or regular + text-text-muted for a label): ${lit.slice(0, 80)}`);
          }
        }
      });
    }
  }
}

// Crashes are reported (2026-12-15): every route error page goes through
// RouteError, which tells us, clears the reader's saved page data and retries.
for (const file of walk(join(ROOT, "app"))) {
  if (!/[\\/]error\.tsx$/.test(file)) continue;
  if (!/<RouteError\b/.test(readFileSync(file, "utf8"))) {
    findings.push(`${relative(ROOT, file)}:1  route error page without <RouteError> (it reports the crash and clears cached page data)`);
  }
}

if (findings.length) {
  console.error(`design-lint: ${findings.length} finding(s)\n`);
  for (const f of findings) console.error("  " + f);
  console.error("\nSee CLAUDE.md → Theme → Design-system rules.");
  process.exit(1);
}
console.log("design-lint: clean");
