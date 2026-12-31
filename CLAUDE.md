# CLAUDE.md

Guidance for Claude Code in this repository. This file holds **the current rules and the current state only**.

**History**: every decision before 2026-12-11, with the user's words, the data behind it and what each design replaced, is in `notes/claude-md-history-2026-12-11.md` (700 KB — grep it, never read it whole). Look there before re-litigating a choice, or when a page's design history matters ("why is X like this?"). When you make a new decision, add one short line here under the right area (what is true now + the user's reason in a few words), not a story. Superseded text gets deleted, not marked "supersedes".

## TESTING — HARD RULE

**NEVER use preview tools.** No `preview_start`, `preview_screenshot`, `preview_snapshot`, `preview_eval`, `preview_console_logs`, or any `preview_*` tool. No browser/Chrome MCP tools for testing. User tests manually in their own browser. After edits: report what changed, stop.

Mockups for the user = a simple HTML page artifact, never a design canvas.

## Stack

- **Backend**: Python 3.11 · FastAPI · MongoDB Atlas · pymongo. JWT (HS256, `PyJWT`, replaced the unmaintained python-jose 2026-12-18) + `bcrypt`; Google Sign-In verified with `google-auth` (needs `requests` in `backend/requirements.txt`).
- **Frontend**: Next.js 15 App Router · React 19 · TypeScript · Tailwind · Recharts. `@react-oauth/google`.
- **Scrapers**: Python (requests + BeautifulSoup + lxml). No Streamlit.
- **Deployment**: frontend on **Cloudflare Workers** (OpenNext `@opennextjs/cloudflare`, Workers Paid; `frontend/wrangler.jsonc`, `frontend/open-next.config.ts`, R2 page cache, D1 tags, Durable Object queue; setup in `frontend/CLOUDFLARE.md`). Backend on Render, DB on Atlas.
  - **Both deploys are manual** (user decision): backend = Render's Manual Deploy; frontend = run `.github/workflows/deploy-frontend.yml` by hand. Never add a push trigger or auto-deploy.
  - **Backend first** when the frontend needs a new endpoint: wait until Render says Live, then run the frontend workflow (the build reads the backend and fails on a missing endpoint). `GET /health` returns `commit`.
  - After deploying a **scoring change**: `POST /api/scores/refresh?recompute=true` with an admin Bearer token (the stored snapshot is served until then).
  - **Worker entry is `frontend/worker.ts`** (wraps `.open-next/worker.js`, re-exports `DOQueueHandler`): pages and RSC data go to browsers as `Cache-Control: private, no-cache`. Next's `s-maxage…, stale-while-revalidate=30 days` with no validators let Chrome reuse old-deploy pages whose old chunks crashed beside new code (2026-12-18, "undefined reading EXCELLENT"). `lib/report-error.ts` reloads once on such old-code errors.
  - No `export const runtime = "edge"` (OpenNext has none). OpenNext doesn't support Windows builds — use WSL for `npm run deploy` locally. A local `next build` reads `.env.local` (`API_URL=http://localhost:8000`).
  - Share images (`next/og`): every element with more than one child needs `display: "flex"`; write mixed text as one template string.

## Commands

```bash
pip install -r requirements.txt && cd backend && pip install -r requirements.txt
cd frontend && npm install
cd backend && uvicorn main:app --reload          # API on :8000
cd frontend && npm run dev                        # :3001 (dev reads the backend with no-store)
make dev                                          # both
cd frontend && npm run lint                       # design lint (scripts/design-lint.mjs) + tsc --noEmit. No ESLint installed — don't add it.
py -m pytest backend/tests -q                     # backend tests (pure, no DB; fixtures are real DSE posts)

python main.py scrape-all          # all scrapers, then backend cache clear + frontend `market-data` purge
python main.py scrape-quick        # prices + index, then cache clear (--scope all|prices)
python main.py scrape-companies | scrape-prices | scrape-market-summary
python main.py scrape-details [--code GP] | scrape-cashflow [--code GP] | scrape-news [--code GP]
python main.py scrape-auditor-opinions [--code X] [--force] [--dry-run]
python main.py snapshot-stock-reports
python main.py portfolio-daily      # after the official close: corporate actions, snapshots, watcher, sell alerts, pushes (--force)
python main.py morning-brief        # ~9 AM Dhaka Sun–Thu, Premium readers (--no-scrape, --force)
python main.py weekly-letter        # Friday letter (--force, --no-send, --user EMAIL)
python main.py survey-email         # dry run unless --write
py scripts/backfill_dividend_declarations.py [--write]

# Read-only checks before deploying (never published, internal only)
py scripts/score_regression.py              # scoring change: tier matrix, movers
py scripts/recommend_preview.py             # recommendation engine / For you
py scripts/fair_value_calibration.py        # fair price lines
py scripts/buy_list_week.py                 # Buy List day by day
py scripts/portfolio_builder_preview.py     # builder rules
py scripts/account_sweep.py [--email X]   # every account through every signed-in GET (no writes, no sends); exit 1 on a failure
```

## Writing for readers (applies to every page, push, email)

- **Voice = calm advisor** (`docs/voice.md`): plain full sentences, fact first then what it means. No idioms, Title Case, dash chains, the word "jargon", or "DSEF".
- **Plain reading**: no ratio-speak ("7.5 times", "out of 10", "per ৳100", "years of profit" in analysis lines), no bare market words (P/E, EPS, NAV, ROE, yield, margin, payout, TTM, YoY) in our sentences — market words live small beside their plain name (`components/stock/visuals/Term.tsx`, `lib/glossary.ts`) or in the Numbers tab. At most 3 numbers a sentence. Backend tests enforce this per area (`test_plain_view.py`, `test_stock_report.py`, `test_report_sweep.py`).
- **Never a performance or track-record claim** — no past-signal returns, win rates, "since we picked it", backtest numbers. Backtests and calibrations are internal only.
- **Not advice**: we describe and ask; we never tell a reader to buy or sell a specific share outside the Buy List's labels. The portfolio guide never gives a trade command (lint enforces it).
- No emoji in the UI. Money is `৳` (never Tk/BDT, OG routes excepted) via `formatters.money()`; dates `6 Sep 2026` via `formatDate`. Limits say "as many as you want", never "unlimited".

## Language

- **One language per page**, chosen by the navbar switch (`components/layout/LangSwitch.tsx`). **First visit = Bengali.** Both languages are in the HTML: `<T en="…" bn="…" />`, `TBlock`, `both((lang) => …)` (`components/i18n/T.tsx`); CSS hides the other half by `<html data-lang>`. `lib/lang.ts` `LANG_BOOT_SCRIPT` sets it before paint (localStorage `dsex.analysis.lang`). `useLang()` only for what CSS can't switch (placeholders, aria-labels, toasts, logic). Never `bn ? "…" : "…"` for visible text in server markup.
- `<T>` puts a hidden " / " between the halves when the English ends and the Bengali starts with a number (text readers saw "of 7" + "7টির" as "of 77").
- **Bengali voice** (`docs/voice-bn.md`, read before writing Bengali): standard চলিত business-desk Bengali written for Bengali readers, never sentence-by-sentence translation. Investor words: ডিভিডেন্ড, রেকর্ড ডেট, ইপিএস, ক্যাটাগরি, এজিএম, পেজ (not পাতা), সেক্টর (not খাত), প্রান্তিক. Site words: পর্ষদ সভা, অভিহিত মূল্য, সমাপনী দাম. **Western digits only** (Bengali numerals render broken; lint fails them). Lint + `backend/tests/test_bengali_voice.py` fail wrong spellings (সাথে, বেশির ভাগ, bKash/Nagad) and retired phrases.
- **Never blind find-and-replace Bengali words** (খাত is inside দেখাতে).
- Metadata, OG and JSON-LD stay English. DSE news text stays English. Article pairs `/learn/x` ↔ `/blog/y` live in `lib/i18n-pairs.ts` (hreflang + the switch).

## Design system

Enforced by `npm run lint` → `scripts/design-lint.mjs`.

- **Theme**: light + dark, phone-first. Every value is a CSS variable in `app/globals.css :root` with dark values in `:root[data-theme="dark"]` — **every token and its `--x-rgb` triplet exists in both blocks; change both.** `lib/theme.ts` `THEME_BOOT_SCRIPT` sets `data-theme` (pref light/dark/auto, default auto). Switch: `components/layout/ThemeSwitch.tsx` (menu only).
- **Palette "Bay blue"** (user pick 2026-11-24): `--bg` #F1F4F8, `--surface` #FCFDFF, `--surface-2` #E9EEF5, `--border` #D5DDE8, `--text` #16202D, `--text-muted` #435064 (labels/captions only, ≥7:1, never opacity-faded), `--primary` #1E5BB0, `--navy`, `--info` teal #0E6A80, `--gold` #D3A23C / `--gold-ink`, `--warm` bronze, locked market colours `--positive` #047857 / `--negative` #B91C1C, `--watch` #A64B05, tier tokens `--tier-excellent|good|average|weak`. Dark canvas deep navy. Fixed copies of the palette (no CSS vars) must be changed with the tokens: `lib/theme.ts` `THEME_CHROME`, `app/manifest.ts`, share images (`app/api/og/*`, `app/stock/[code]/opengraph-image.tsx`), `lib/constants.ts` `TIER_COLORS`, the brief/letter emails.
- **Text on a coloured fill** uses `--on-fill` / `text-on-fill`, never `--surface` / `text-white`. Never a `dark:` class, never a fixed rgba (`rgb(var(--positive-rgb) / 0.1)`).
- **Tokens only**: Tailwind token utilities (`text-text-main`, `bg-surface`, `text-primary` …); never `[var(--x)]`, raw hex (OG routes excepted), palette colours (`red-500`), `text-[…]`, `shadow-[…]`, `rounded-[…]`.
- **Type**: Inter variable (opsz axis), weights 400/500/600/700 only; Bengali falls back to Noto Sans Bengali via `--font-ui` (replaced Hind Siliguri 2026-12-21, which looked thin beside Inter); `.font-bn` for Bengali article bodies. Tailwind `text-xs/sm/base` = 13/15/16px (`--fs-2xs/--fs-sm/--fs-base`); Bengali pages one step larger. **13px floor** (12 only for chart ticks). **Two inks**: `--text` for names, numbers, sentences; `--text-muted` for labels, dates, notes. **Weights by role**: bold only for page/section titles ≥20px and big numbers; semibold for card titles, answer words, chips, buttons; medium (500, `font-medium`) for names in list rows; regular for sentences and labels, never semibold muted labels. Lint fails bold at small sizes. `.nums`/`Money` use tabular + open digits (`ss01`). Headings `text-wrap: balance`, paragraphs `pretty`.
- **Clean rules**: radii 8 (controls) / 14 (cards, sheets) / 999 (pills, buttons). `--shadow-soft` is none — a resting card is its border; `--shadow-lift` only for what floats. No grey panel inside a card. **Gold fill/border only where you buy** (`.pm-*`, `.pay-*`, `.hm-promo*`; lint enforces) — elsewhere gold is the crown/"Premium" text. Answers are coloured words (`TierPill` renders `.word`), not filled pills; one `ui/Tag` per row at most; numbers via `ui/Money.tsx`; icon sizes 12/16/20/24 only. No uppercase tracked labels except table headers, tickers. No gradients (OG medals excepted), no count-up animations, no auto-advancing carousels. `html { overflow-x: clip }` stays.
- **Design upgrade 2026-12-21** (user: "All twelve" of the mockup https://claude.ai/artifact/SaXYmBmGUtAei7JM58a986, to look more professional and premium):
  - **Brand**: `ui/BrandMark` (rising-T mark + `BrandWord`, "BD" regular muted) in navbar, menu, footer, cover; OG via `app/api/og/brand.tsx`; emails via `email_templates.brand_img`; app icons drawn by `frontend/scripts/make-brand-icons.py` (re-run after changing the mark).
  - **Spacing**: every padding/gap in CSS is `--space-1…16` (4 8 12 16 20 24 32 40 48 64); 0–4px nudges allowed; lint fails raw values. Cards 16 inside on phones, 24 from 640px.
  - **Motion**: transitions use `--dur-1` 150ms / `--dur-2` 250ms on `--ease`. Tabs (`ui/Tabs`, `StockTabs`) have a sliding highlight (`lib/use-glider.ts`, `.glider`).
  - **Signature card**: ONE deep-navy card a page leads with, `.sig` / `ui/Card tone="signature"` (re-declares the colour tokens inside): home money card (+ guest example), stock cover, portfolio total, Buy List header, a member's plan card on /profile. Don't add more per page.
  - **Members**: gold ring on a Premium reader's avatar (`html[data-plan="premium"]`, a ring, not a fill); `PremiumPlanCta` shows a member view with "since" (first accepted payment) and, for 14 days, the accepted payment's confirmation (plan + method, never the amount).
- **Shared parts** (use these, don't hand-roll): `ui/PageHeader` (THE h1 + lead; `top` prop; widths only `.page-narrow` / `.page-form`), `ui/SectionHeader`, `ui/Stat`, `ui/Card`, `ui/Sheet` (every dialog; bottom sheet on phones), `ui/Chip`, `ui/Tag`, `ui/Tabs`, `ui/Button` (primary/quiet/link/danger/tab, ≥40px), `ui/StockRow`, `ui/Table` (+ `.data-table` card-dissolve under 640px, `app/styles/tables.css`), `ui/ScoreBadge`, `ui/TierPill`, `ui/Money`, `ui/EmptyState`, `ui/ErrorState`, `ui/Skeleton`, `ui/icons.tsx` (THE icon set), `lib/chart-theme.ts` `CHART`.
- **Links**: always `components/ui/Link.tsx` (lint fails `next/link`) — prefetch off, prefetch on touch/hover.
- **CSS placement**: `globals.css` = tokens + shared primitives; page CSS in `app/styles/<area>.css` (imported after globals). Plain CSS beats Tailwind utilities on the same element — put combinable component classes in `@layer components`.
- **Fixed chrome**: bottom bar 60px + safe area, z-40; bottom prompt cards use `.above-bottom-bar` + `z-[45]` + `data-bottom-card` (one at a time); toasts at 130px. Stock-page anchors use `.stock-anchor`; never hardcode `scroll-mt-[…]`.
- **States**: every data route has `error.tsx` → `ErrorState`; empty lists → `EmptyState`; client-fetched noindex regions show `Skeleton`, never "Loading…". Silent successes fire `toast()` (undo via `toast({ action })`). Every `<label>` has `htmlFor`. Touch targets ≥40px. Client table filters live in the URL via `lib/use-url-state.ts` (not `useSearchParams`). `/` or Ctrl/Cmd+K opens `GlobalSearch`.
- **Before React knows the reader**: `lib/plan-boot.ts` `PLAN_BOOT_SCRIPT` sets `data-signed-in` / `data-plan="premium"` before paint. Anything shown only to readers without Premium carries `pl-free`; `.premium-locked` bodies open for Premium from first paint.

## SEO rules (mandatory for every new page / route / section)

1. **`metadata`**: `title`, `description`, `keywords` (Bangladesh/DSE terms), `alternates.canonical`, `openGraph` (title, description, url, type). The root template appends `| TopStockBD` — never put the brand in a child title (only `app/page.tsx` carries it).
2. **JSON-LD** via `<script type="application/ld+json">`: content pages `Article` + `BreadcrumbList`; hub/listing pages `WebPage` (+ `BreadcrumbList` if nested). OG type `article` for content, `website` for hubs.
3. **`sitemap.ts` entry**: `data()` for market-driven pages (lastModified = latest trading date), `content()` for hand-written ones (no fake `new Date()`). Expand dynamic routes from their data source. Only indexable URLs; stock pages only for codes with a score.
4. **No streaming on indexable routes**: no `loading.tsx`, no `<Suspense>` around primary content (this emptied the index in Aug–Sep 2026). Fetch in parallel and `await` in the page. **A page's primary fetch throws** (ISR keeps the last good page); only secondary data uses `.catch(() => null)`. `generateMetadata` returns noindex only on `ApiNotFoundError`. A backend outage fails `next build` on purpose. Streaming is fine on noindex routes.
5. **Paywalled parts** keep paywall JSON-LD: `isAccessibleForFree: false` + `hasPart` `WebPageElement` `cssSelector: ".premium-locked"`. Keep the class name.
6. Bengali article bodies keep `lang="bn"` on their wrapper; add learn/blog pairs to `lib/i18n-pairs.ts`.

## Architecture

1. **Scrapers** (`scrapers/` + `main.py`): inherit `scrapers/base_scraper.py:BaseScraper`; **upsert only**. `company_list` → `companies`; `stock_price` → `stock_prices` (stores `ltp` + `close_price`, change is close-based); `company_details` → `financials`, `shareholdings`, `companies` loan/reserve/shares (no loan row = unknown, keep the stored figure; skips bonds, debentures, funds, ETFs); `cash_flow_scraper` → `company_financials_ext` (Amarstock); `news` → `company_news` + `dividend_declarations` (real declarations vs follow-up notices, interim + final summed, "(cont.N)" parts merged, subsidiary dividends skipped); `market_summary` → `dse_market_summary`; `auditor_opinion` → `auditor_opinions` (PDF reasons, serious/minor).
2. **Backend** (`backend/`): routers in `backend/routers/`, services in `backend/services/` (pure rules in `x.py` with tests, DB + cache in `x_service.py`), response models in `backend/models/responses.py`, `backend/config.py`.
3. **Frontend** (`frontend/`): ISR server components for public pages, client components for signed-in views. API client `lib/api.ts` (server calls send `REVALIDATE_SECRET` as `x-internal-key`; a 401 from `apiAuthFetch` logs out).
4. **Scoring** (`backend/services/scoring_service.py` and friends) — below.

### Data rules (read before touching prices, dates or dividends)

- **Official close**: the app prices everything off DSE's CLOSEP (`close_price`), exposed under the legacy key `ltp`. Every read of `stock_prices` goes through `db_service.use_official_close(doc)`, or `db_service.CLOSE_EXPR` inside aggregations. Never read `ltp` raw. Intraday CLOSEP is 0.00 → stored as `None` (never store a 0 close). After-close jobs wait for `main.py:_close_is_final`.
- **`stock_prices.date`, `dse_market_summary.date`, `market_snapshots.date` are ISO strings** — range filters compare against a string bound (`.strftime("%Y-%m-%d")`); a `datetime` bound silently matches nothing.
- **Shareholdings** have legacy text dates — read through `db_service.load_shareholdings` / `order_shareholdings`, never a Mongo sort on `as_of_date`.
- **Corporate actions**: past prices go on today's footing `(P − cash) ÷ (1 + bonus%)` (`adjust_price_rows`). Checks read `load_settled_actions` (a record date counts once the share traded after it). Exception: the stock page's year bar shows the traded range (`w52_high_traded`/`w52_low_traded`). The 365-day hi/lo map is `db_service.load_52w_ranges` — don't add another copy.
- **Dividend ledger**: one rule in `utils/dividend_years.py` (fiscal year from the year-end month, a year complete only with its final, subsidiary dividends excluded via `db_service.OWN_DIVIDENDS`). `load_dividend_declarations` = latest per company; `load_dividend_history` = all.
- **Yearly results from the dividend notice** (`services/notices.py`): a notice year newer than DSE's audited table becomes a `provisional` financials row (EPS, NAV, NOCFPS). Quarterly posts parsed by `services/interim_service.py` (P/E on TTM EPS, P/B on interim NAV). Other notices (insider trades, ratings, board meetings, inspections, DSE queries, category changes) are parsed in `notices.py`.
- **Yearly profit on the stock page comes from DSE's table** (`stock_report.dse_profit_years`); Amarstock `net_profit` only as a fallback (never for lenders, never mixed in one series).
- **Loans** (user, 2026-12-11): the score row's `loan_mn` (`scoring_service.effective_loan_mn`) = the larger of DSE's company-page figure and the accounts' `total_debt`, accounts at most 2 years older than the reference year; ordinary companies only. Every page that shows or judges loans reads `loan_mn` (falls back to DSE's figure for older rows). DSE shows ৳0 for some companies with borrowings or leases.
- **Peer groups** (2026-12-19 review): `services/sub_industry.py` `SUB_INDUSTRY` narrows the stock report's sector ranks, closest rivals and peer list when the group has ≥3 listed companies (Consumer goods = MARICO, KOHINOOR, RECKITTBEN, KEYACOSMET, filed by DSE under pharma). The fair price's similar-companies pool still uses the DSE sector.
- **Mutual funds have no score** (kept in `companies` with `is_mutual_fund`): the portfolio takes names and closes from `GET /api/companies/quotes` (every listed code) and scores only for judgement (2026-12-17: a reader couldn't find their fund by name and it showed no value).
- **Memory (Render 512 MB)**: never `list()` a year of `stock_prices`; aggregate in Mongo or stream with `.batch_size(1000)`. Thread pool capped (`THREADPOOL_SIZE` 20).

### Caches and freshness

- `db_service._ttl_cache(seconds, prices=…, keep=…)`: locked, single-flight, keyed on exact args. Caches holding today's prices get `prices=True` (cleared by `?scope=prices`). Entries are **kept past their timer while no clear has happened** (same Dhaka day, < 6 h; `keep=False` for reader-written data).
- **Every job that writes data the backend reads must end with `POST /api/scores/refresh`** (`main.py _clear_backend_caches`, which also bumps the `app_settings` `data_version` mark the web process checks each minute). A failed refresh prints a GitHub `::warning::`.
- Bandwidth: `services/etag.py` gives GET replies weak ETags (304s). Browser fetches that want fresh data use `cache: "no-cache"`, never `no-store`. Atlas wire compression doesn't work on this tier.
- **Request limits** (`services/rate_limit.py`, registered before CORS): 64 KB body cap, per-account/per-address buckets, tighter `RULES` per route (add one for any new write or expensive read), login lockout after 10 wrong passwords. Hard caps for every account in `entitlements.HARD_LIMITS` (watchlist 200, alerts 50, holdings 100 per portfolio, 10 compared).

### Auth

- `routers/auth.py` `get_current_user` / `get_current_admin_user`. **Admin = `entitlements.is_admin`** (email in `ADMIN_EMAILS` **and** Google-verified; no exemption for old accounts). **Admin powers = `admin_session`**: also needs a session started with Google sign-in (token claim `via: "google"`, carried on renewal; set on the request's user as `_session_via`) — a password session on an admin account opens nothing (lockdown 2026-12-18, after a probe used an unverified password admin to grant Premium). Admin writes and refused admin-list attempts are stored in `admin_actions` (`services/admin_audit.py`, 180 days).
- Tokens last 30 days and renew on `POST /api/auth/ping` after a day. Only login tokens decode (`decode_access_claims`); `tokens_valid_after` revokes. Email unsubscribe/open tokens never work as logins.
- Google sign-in (`POST /api/auth/google`) matches by `google_id`, then email (an unverified password is dropped when linking), else creates. Adding a password to a Google account needs a fresh Google confirm (`POST /api/auth/password`, refusals are 403s, never 401).

### Scoring (`backend/services/`)

- **Score** 0–100 from the business only: profit 0.30 · finances 0.20 · business strength 0.20 · dividend record 0.15, rescaled (`GRADE_WEIGHTS`). Price (`p4_val`) and yield don't move the grade; they drive the price word and the Buy rule. Multipliers: staleness (calendar-driven reference year) and DSE category (Z ×0.65, B ×0.90). Missing inputs → `None`, weight renormalised with a 0.60 floor; EPS and dividend absence stay 0. Sector classes via `utils/sector.py:normalize_sector` (BANK / NBFI / INSURANCE / GENERAL): lenders scored on capital cushion, size by assets, top line by gross interest income, margin by operating profit per assets, and the profit check's margin trend on net profit per assets (`_margin_pairs`, never on net interest income, which collapsed for banks holding bonds); insurers skip what doesn't apply.
- **Groups decided by rules, not score lines** (`grade_rules.py`): each of the four checks gets strong (≥7) / fair / weak (<4); `checks_group` → Strong all round / Mostly strong / Mixed / Mostly weak (keys excellent/good/average/weak, labels in `tiers.TIER_WORDS` mirrored by `lib/constants.ts`). Serious problems (going concern, serious audit, factory closed, loans over market value, a loss, accounts 2+ years old, Z, thin data): one → Mixed at best, two → Mostly weak. Settling against yesterday (`CHECK_SETTLE`). The published score is held inside its group's band (75/60/45 lines), so `tier_key(score)` still reads the group. `next_step` says what would lift a company.
- **Fair price** (`fair_context.py`, `fair_value_service.py`): steadied profit, own usual P/E and P/B re-priced to today's market, clean peers (`PEER_PE_MAX` 40), weekly stored market context. `p4_val` = where the close sits in the fair range (5.5 centre, 7 low edge, 4 high edge); confidence high/medium/low widens the range. Price words Low / Fair / High from the same range; **the shown word changes only after two closes** (`stock_report.held_verdict`, user 2026-12-11; snapshots store `price_word` = shown and `price_raw` = the close's own reading, and the price push / "what changed" read `price_raw`). A loss acts at once.
- **Buy/Sell signal** (`signal_service.py`): only `buy`, `sell` or `none` — never Hold. Weak → sell; average → none; strong groups blocked by Z, stale accounts, thin trading, a serious red flag, profit drop ≥25% (`EARNINGS_DROP_PCT`), near the 52-week top, `profit_slipping`, far under the range with profit not rising; else buy at or under the fair centre (`BUY_P4` 5.5, stays to 5.0). Every signal has `reason_en`/`reason_bn`. `holding_signal` / `holding_signals_for` add the owner's picture (weight, business concentration, trim). **Buy/Sell is shown only inside the Buy List's labels and the portfolio's Premium parts — nowhere else** (not the stock page).
- **Buy List** (`buy_list.py`, `buy_list_service.py`): three questions about the company (mostly strong or better today and on every stored day of ~8 weeks · a long record of profit and cash dividends · nothing seriously wrong, category A, ৳30 lakh a day). **No caps** — every passer is on the list. The price is only a label read three ways (fair range, own usual P/E, cash yield after tax): **Buy now / Buy in parts / Wait for ৳X**. Snapshots in `buy_list_snapshots`. The portfolio's Buy more follows these labels.
- **Recommendation engine** (`recommend.py`, `recommend_service.py`): buy mode (Buy signal gate; portfolio buy ideas) and explore mode (`EXPLORE_GATE`, any price; feeds For you `for_you.py` and the starter list). Deterministic, never a performance claim.
- **Stock report** (`stock_report.py` → `stock_analysis.py` → `plain_view.py`): the backend builds the report on `/api/company/:code`; the page shows `analysis.plain` (9 plain questions, cover verdict words). Added 2026-12-14 (user: "build all but 4" of six stock-page ideas; the 4th, a written "what the company does", is not built): the 9th question "Can you sell it when you want to?" from the liquidity section (its title is the one place "sell" may stand, `test_plain_view._ASKS_ABOUT_SELLING`); the dividend answer's `note` + dashed bar = next year's `next_range`, never when the dividend is at risk; `plain.history` = our company word (score snapshots) and price word (report snapshots, ~4 months) for the last six months, our words only, never prices or returns. The grade reads 5 years and is not moved by one result; instead the words say it (user, 2026-12-11): a strong profit answer adds "but its latest results show profit down N%" at a 25%+ fall, and the growth answer names a likely one-off gain (`core.one_off`: profit jumped while its own business earned about the same). Snapshots per day in `stock_report_snapshots` (red/amber keys, price word). `number_series.py` gives the Numbers tab's quarters and owners.
- **Regression**: run `py scripts/score_regression.py` before deploying any scoring change; recompute after deploy.
- Other scoring services: `dividend_safety.py`, `sector_service.py`, `corporate_actions_service.py` (calendar; buy-by = 3 trading days before record), `results_explainer.py`, `market_state_service.py`, `research_reports*.py`, `compare.py`, `portfolio_builder.py`, `screener.py`.

### MongoDB

Connection singleton `db/connection.py`; indexes in `db/models.py:ensure_indexes()` (users indexes in `auth_service.ensure_users_indexes()`). Unique keys: `companies(trading_code)`, `stock_prices(trading_code,date)`, `financials(trading_code,year)`, `shareholdings(trading_code,as_of_date)`, `company_financials_ext(trading_code,year)`, `company_news(trading_code,post_date,title)`, `dividend_declarations(trading_code,declaration_date)`, `dse_market_summary(date)`, `users(user_id|email|phone)`. Snapshots (no TTL, no backfill — they only grow forward): `signal_snapshots`, `stock_report_snapshots`, `buy_list_snapshots`, `screener_list_snapshots`, `market_snapshots`, `portfolio_snapshots`, `portfolio_checks` (what the five checks said, per reader, portfolio and day the page was opened), `fair_market_context`. TTL: `push_sends` / `email_sends` 180 days (campaign ids must be day-scoped), `user_events` 90, `portfolio_watch_events` 180, `morning_briefs` 30, `weekly_letters` 120.

### Failures (user, 2026-12-15: "we can not tolerate this kind of failure", a reader must never be the one who tells us)

- **Every crash reaches us**: browser errors → `POST /api/client-errors` (`lib/report-error.ts`, `components/system/ErrorReporter.tsx`); server errors → `services/error_capture.py` `ErrorCaptureMiddleware` (innermost middleware, plain 500 that keeps CORS); caught fallbacks → `error_report_service.swallowed(exc, where)`. Grouped by signature in `app_errors` (60-day TTL), a new kind pushes the admins, list at `/admin/errors`. Builds carry `NEXT_PUBLIC_COMMIT`.
- **Not ours, not stored**: bots (`error_report.is_bot`), stacks with no `/_next/` frame (browser-injected or eval'd scripts), and tabs on an old deploy — the browser compares `NEXT_PUBLIC_BUILD_ID` (workflow run id) with `/version.json`; a stale tab or a failed chunk reloads the page once (`reportPageCrash`) instead of reporting (2026-12-15: 8 of the first 13 reports were redeploy skew, 5 were a crawler).
- **One broken part never takes the page**: signed-in page sections sit in `ui/SectionBoundary` (layout chrome with `fallback="hide"`); derived data built in a parent goes through `lib/safe.ts` `safely`/`safelyThen`; hashes via `hashId()`/`safeDecode` (lint fails raw `decodeURIComponent`). Every `error.tsx` is `ui/RouteError` (lint) and `app/global-error.tsx` exists; both clear the reader's saved page data so a bad cache can't make a crash stick.
- **A failed read is said, never shown as empty**: the home bundle sends `holdings_failed`, the portfolio page keeps the last known shares with a toast, else the error card.
- **Stored per-reader data is read defensively** (`portfolio_store.normalize_holding`/`clean_log`, `get_user_watchlist`), and per-reader job loops have their own try. Every `portfolio_watch_events` write goes through `portfolio_watch.stamp` (day, level, text); a new kind goes in `STORED_KINDS`, `KIND_WORDS` and `PortfolioWatchEvent.kind` (`test_watch_events.py`).
- Run `py scripts/account_sweep.py` after changing what is stored per reader or a signed-in endpoint.

## Frontend

### The map: `lib/places.ts`

THE app map — every page belongs to one place; the menu, footer, bottom bar, back link (`PlaceTrail`), search shortcuts and admin analytics areas read it. **A new page goes into a place here, never straight into a menu.**
- **Bottom bar** (`MobileBottomBar.tsx`, five tabs, each its own colour): Home · Buy List · Explore (`/lists`, compass, key `find`) · Portfolio · Watchlist (`/my`; carries the Updates unread count). **Desktop row**: Explore · Portfolio · Watchlist | search field · Menu · profile · language.
- **Menu**: account card + plan line, search, `MENU_GROUPS` (Companies: Company ranking ♛ · All companies · Sectors · Results · For you ♛ · Research ♛ · Market: Market today · Calendar ♛ · Tools: Compare · Portfolio builder · Learn), then App, then the screen setting. The tabs are not repeated in the menu.
- Compare is in every place (`everyPlace`). The stock page belongs to no place.

### Pages (current)

| Route | What it is |
|---|---|
| `/` | Order and parts since 2026-12-24 (user: "Build all eight" on https://claude.ai/artifact/NUYQRAEjtGUHQSkYSTsy69, to make the home more useful and the site easier to explore). Guests: band (headline → search + the five free analyses as chips → sign-up; example money) → shortcuts → market line → Buy List card → builder → sample's shares → This week → `NewHere` (three choices, every page in a closed fold, Free and Premium) → sign-up → guides; no Explore card. Signed-in (`PersonalizedHome`): hero panel (greeting, money card, search) → 5 shortcuts (Market today with how many shares rose · Results · Calendar · Ranking ♛ · For you ♛, or All companies while the reader has no shares) → market line → Your shares (**shares with a date or news first**, then most money) → Buy List card (counts only, free readers also read that one share is open today) → This week on the DSE → one `HomeCard` → Explore links (`ExploreIntro`: the builder first, "Open my plan" once `builder.count` > 0) → Premium card. A new account starts with `WatchAFew` (five shares, one-tap Watch; stays for the visit) with its shares right under it. **The Buy List keeps the only big button among the cards**; other links are `home/daily/HomeDoor.tsx` rows. Data: `GET /api/user/home` (one personal request, `lib/home-bundle.ts`) + `GET /api/home/today`. Since 2027-01-01 (user picked 7 of the 8 ideas on https://claude.ai/artifact/J2roE8vT9jv2mKR8kGW1P7, no weekend page): the money card says which share moved it most, shows the day's % while the money is hidden, and names cash dividends coming (Premium); the market line carries the biggest risers and fallers (`Movers`) with the free company list's public warnings only; share rows have a month line (bundle `lines`); This week falls back to the next buyable record date and the latest results; guests read the showcase shares' analysis on the page (`GuestAnalysis`). Don't add per-card fetches, story rings, swipe slots or For you picks to the home. |
| `/stock/[code]` | One column at every width, cover on top, never a side cover (user 2026-12-22: it left the numbers 612px, "noisy and crowded"); from 768px the analysis link and the buttons share one row (`.cv-under`); from 1100px the key numbers are one card without icons or the Price tile. Cover (`HeroSection`: price, year bar, plain verdict rows — Company free, Dividend · Price · Danger Premium; key facts from 768px), "Read our full analysis" (`ReadAnalysis.tsx`, under the card) + open verdict rows that tap into their question, `CoverActions` Watch · Compare · Share, then `StockTabs`: **Numbers** (opens first; tiles incl. the credit rating + server-drawn charts, free = last 3 points, ends with "What do these numbers mean?" → Analysis). Pointers into Analysis are plain `<a href="#analysis">` with `data-from` (user, 2026-12-14: a new reader must not miss the analysis under a tab); `ui/Button`'s Link would swallow the tab switch · **Analysis** (9 plain Yes/Okay/No questions from `analysis.plain` + "How our view has changed"; Premium, 3 free analyses a month opened automatically, 5 showcase shares free) · **Updates** (coming up · directors buying and selling (`OwnerTrades`, free) · every DSE notice in plain words). **No Buy/Sell, buy price or split on this page.** |
| `/buy-list` | Best to buy now (Premium; free = counts + one share a day). Since 2026-12-14 (user: "hard to grasp this page as a list"; a tab switch "makes list complicated"): calm header, then ONE numbered list, no tabs or folds — section titles Good price now / Buy slowly / Wait, numbers run through all three, each share its own card (number in a round badge of its section's colour, name, code · business, price; a hairline foot with the one line and "See why"; no price dots or reading — user 2026-12-15: "very complicated", the section title says it) — "See why ›" is a pill (user 2026-12-15, words over an icon); the card opens in a `Sheet`, where the three price checks are written out in words; Wait shares are short cards and end the list (no "Close, not yet" section, user 2026-12-15; the API still sends `almost`); no filter, no group headings, no "since the last close" line (user removed chips and that line 2026-12-14; each card names its business). The lead under the title says what the list is (user 2026-12-14): strong companies worth owning for years at a price worth paying today, never a forecast of a rise — no "it can fall after you buy" line; "How we choose" opens with What it is / What it is not / How to use it. |
| `/lists` | Explore, one narrow column (2026-12-23, user: the four-stop version was "chaotic and hard to understand"): search → Buy List card (count + button) → six wants (`lib/wants.ts`) → See the whole market → Check before you buy (`#research`, where the menu's Research lands). One card and one row style (`explore/ExploreRow.tsx`), one blue, no counts on rows; don't add stops, tiles or per-item colours back. Ready lists open in a pop-up (`ScreenerClient`). `/find`, `/screener`, `/stock-insights` 301 here. |
| `/dsestockranking` | Company ranking (Premium): one plain list, rank + four check marks, no group words. |
| `/stocks` | All DSE companies, free: public facts + at most one warning, never a score or rank (`/api/companies/directory`). |
| `/portfolio` | Three tabs, rebuilt 2026-12-28 (user: "Build all eight" on https://claude.ai/artifact/X2BZtifwgNbJCQkT3n26ra, for a page easier to use and understand): **Holdings** (navy money card with the value line inside; "I bought" / "I sold" beside "Your shares"; the table; one line into Check; "Your money in numbers" = one card of folded rows with a labelled "Details" pill, `MoneyRows`; free) · **Check** (count + "What changed" since about a week ago; ≤3 attention cards; the five checks as ONE static card, nothing expands (user); "Your shares, one by one" = Company · Price · Dividend · In short, `guide.views`; next step; Premium. Free = one card, `PfCheckLocked`: the count, each check as fine or needs a look, the spread check open in full, never which share has a problem; no locked share table, which read as company analysis only (user 2026-12-31)) · **Activity** (entries to confirm, history, updates on your shares, news). No letter grade. Guide rules: describe and ask, never command (lint). |
| `/portfolio/dividends`, `/portfolio/month`, `/portfolio/statement` | Noindex pages under the portfolio (`PfSubPage` frame). Dividend year: last year's own cash one year on, replaced by what is announced (`portfolio_year.py`, never a profit forecast); yearly total free, months and shares Premium. Your month: one finished month to read or print (`portfolio_month.py`). |
| `/my` | Watchlist: a plain price list ("Include shares I own" toggle). All updates live on `/notifications`. |
| `/notifications` | Updates: 30-day feed of what happened on the reader's shares + coming up dates (dates Premium). Rows via `components/feed/FeedRow.tsx`, rules `lib/feed.ts`. |
| `/for-you` | Based on your shares (Premium names; free count + reasons). |
| `/results`, `/dividend-calendar`, `/dse-today`, `/sectors`, `/sector/[slug]`, `/market` | Market pages. Calendar: next 7 days free, the rest behind gold locks + one `PremiumSheet`. `/dse-today` fully free. |
| `/compare-stocks` | Shares as rows, never columns; free = every figure, 10 shares; our analysis Premium. |
| `/portfolio-builder` | Signed in only; first plan free, then Premium. Guests see today's ৳1 lakh plan with names held back (`GET /api/portfolio-builder/sample`, `portfolio_builder.masked`). Rules since 2026-12-20 (user: "improve our suggestion"): category A only, "grows" needs 5-year growth (a 3-month read counts less), a warning ranks lower, a grows/low-price share ≤15%, the cash line in the reader's own taka. Plan layout (user 2026-12-20: "simple and clean, easy to get the main picture, and premium looking"): ONE column (760px), no side card — top card (title, answers in one line, two figures: money in shares · cash a year, the money split) → ONE list of the shares, no groups and no "Buy today" / "Wait for a better price" words (a dear share's row says "Buy at ৳X or less"); no "Not for me" (user, same day) → actions (incl. "Copy the list for your broker") → one card of folded rows (numbers in full, how we built it, your plans). |
| `/stock-insights/*` | Six Premium research reports (URLs kept). |
| `/learn`, `/blog` | Three sections (Getting started free, Investing basics, Advanced Premium after the first section); lessons are data in `lib/learn/`. Never rename a live slug. |
| `/premium` | Plans first (3 months ৳299 · 1 year ৳999), one tick list, pay in a 3-step sheet (`PaySheet`). |
| `/admin/analytics`, `/admin/payments`, `/admin/feedback`, `/admin/errors` | Admin only. Analytics counted in Mongo (`usage_analytics_service`); never stream raw `user_events` to Python. The **money funnel** (2026-12-11, `money_funnel.py` pure + `money_funnel_service.py`): free readers active → saw a lock → tapped → opened /premium → opened the pay sheet → sent → paid, where readers tap, and where payers came from (payment `src`, else free week, else the page before /premium). Lock steps come from `funnel_events` (180-day TTL), which `lib/track.ts` `trackEvent` fills for signed-in readers from the Premium GA events (`FUNNEL_EVENTS`); a new Premium event name goes in both lists. |

### Premium

- **Who**: `entitlements.py` (`premium_until` in the future, or admin). Plans in `payments.PAID_PLANS` mirrored by `lib/premium-plans.ts`. Payments: bKash/Nagad Send Money or bank NPSB/BEFTN, days added at once, admin accepts/revokes/changes plan or grants by hand. No auto-renewal, no free month, no ৳99 offer, no struck "regular price".
- **The line** (`backend/services/premium_line.py` `AREAS`, mirrored by `lib/premium-line.ts`, checked by `test_agreement.py`): the market is free to look at; your shares and our judgement are Premium. **Change a free amount there, never as a new constant.** Free limits: watchlist open, alerts + watch rules 3 in all, compare 10, 3 analyses a month, 1 portfolio, first builder plan.
- **Free week**: once per account, 7 days of full Premium by a tap (`free_week.py`). **Offered again since 2026-12-23** (user: "start the 7 day trial again"; it was off from 2026-12-12): `free_week.OFFERED` and `lib/free-week.ts` `FREE_WEEK_OFFERED` are both true and change together. **Reset for everyone 2026-12-23** (user: "leave only current paid premium members"): `free_week.RESET_AT` — free weeks, the old free month and paid plans that ended before it don't count; a paid plan running then or bought since never gets one; when off, weeks already started run out normally. Every Premium button is `PremiumGo` (`components/premium/FreeWeek.tsx`), which offers it only when on and available.
- **Locks are screen-only** (user decision): content stays in the HTML under `.premium-locked` and the API still sends it. One Premium card per page (`components/premium/PremiumCard.tsx`; stock and portfolio keep their own cards); the dividend calendar uses gold locks + one `PremiumSheet`. **No price on any card, lock or sheet** — prices only on `/premium` and the home Premium card. Masked company names use `MaskedName`; explanations use `AnswerLock`.
- **Delivery**: after-close watcher + sell alerts on owned shares (`portfolio_daily.py`, `portfolio_watch.py`, `sell_alerts.py`), watch rules (`watch_rules.py`, one Watch button/sheet; watching = on the watchlist), 9 AM morning brief, Friday letter, price alerts. Push prefs in `push_service.DEFAULT_PREFS`.

### Frontend env

`API_URL` (server) / `NEXT_PUBLIC_API_URL` (browser), default `https://dsex.onrender.com`. `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

## Configuration (`.env`, read by `config.py` and `backend/config.py`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI`, `MONGODB_DB_NAME` | Database |
| `REQUEST_DELAY`, `REQUEST_TIMEOUT`, `MAX_RETRIES`, `NEWS_LOOKBACK_DAYS`, `AMARSTOCK_BASE_URL` | Scrapers |
| `ALLOWED_ORIGINS` | CORS allowlist |
| `JWT_SECRET` | **Set explicitly on Render** (else tokens die on redeploy); also signs email tokens |
| `JWT_ALGORITHM`, `JWT_EXPIRE_MINUTES` | Leave defaults (HS256, 30 days) |
| `ADMIN_EMAILS` | CSV of admin emails |
| `GOOGLE_CLIENT_ID` | Backend audience for Google ID tokens |
| `FRONTEND_REVALIDATE_URL`, `REVALIDATE_SECRET` | Frontend tag purge + backend refresh + server key past rate limits; same secret on frontend, backend and the job runner |
| `BACKEND_URL` | Where scrape jobs send the cache clear |
| `PAY_BKASH_NUMBER`, `PAY_NAGAD_NUMBER`, `PAY_BANK_NAME`, `PAY_BANK_ACCOUNT`, `PAY_BANK_BRANCH` (+ `PAY_BANK_ACCOUNT_NAME`, `PAY_BANK_ROUTING`) | Payment methods; unset = hidden |
| VAPID keys, `RESEND_API_KEY` / `BREVO_API_KEY` | Push and email |

## Working in this repo

- Work on `main` (no feature branches). Commit or push only when asked.
- Mirrors that must stay in step (tests or lint check most): `premium_line` ↔ `lib/premium-line.ts`, tier words ↔ `lib/constants.ts`, `sector_slug` ↔ `lib/sector.ts`, portfolio lines ↔ `lib/portfolio-limits.ts`, watch rules ↔ `lib/watch-rules.ts`, response shapes ↔ `lib/api.ts` / `lib/stock-report.ts` / `lib/buy-list.ts`. `backend/tests/test_agreement.py` pins most of these.
- When removing a feature, delete its files and CSS in the same change.
