"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  apiGetAdminAnalytics,
  type AdminAnalyticsResponse,
  type AdminFunnel,
  type AdminGroupFigures,
  type AdminRenewalRow,
} from "@/lib/api";
import { money } from "@/lib/formatters";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Stat from "@/components/ui/Stat";
import ErrorState from "@/components/ui/ErrorState";
import Skeleton from "@/components/ui/Skeleton";
import Link from "@/components/ui/Link";
import GrowthChart from "./analytics/GrowthChart";
import { NewBadge, feedbackHref, unseenWords, useFeedbackUnseen } from "./FeedbackUnseen";

const ADMIN_LINKS = [
  { href: "/admin/errors", label: "Errors" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/scores", label: "Score Adjustments" },
  { href: "/admin/tips", label: "Edit Tips" },
  { href: "/admin/feedback", label: "Feedback" },
  { href: "/admin/campaigns", label: "Email Campaigns" },
];

const n = (v: number | null | undefined) => (v == null ? "–" : Math.round(v).toLocaleString("en-US"));
const pc = (v: number | null | undefined) => (v == null ? "–" : `${Math.round(v)}%`);

function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** A titled card: one question, its answer under it. */
function Block({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <Card className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold text-text-main">{title}</h2>
        {note && <span className="text-xs text-text-muted">{note}</span>}
      </div>
      {children}
    </Card>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={88} rounded="var(--radius-md)" />)}
      </div>
      <Skeleton height={300} rounded="var(--radius-md)" />
      <Skeleton height={220} rounded="var(--radius-md)" />
    </div>
  );
}

function Tiles({ d }: { d: AdminAnalyticsResponse }) {
  const t = d.tiles;
  const tiles = [
    { value: n(t.accounts), label: "Accounts", sub: `+${n(t.new_7d)} this week · +${n(t.new_today)} today` },
    { value: n(t.active_today), label: "Active today", sub: "Readers with a page view" },
    { value: n(t.active_7d), label: "Active in 7 days", sub: `${pc((t.active_7d / (t.accounts || 1)) * 100)} of accounts` },
    { value: n(t.active_30d), label: "Active in 30 days", sub: `${pc((t.active_30d / (t.accounts || 1)) * 100)} of accounts` },
    { value: n(t.premium), label: "Premium members", sub: `${n(t.paying)} paying · ${n(t.given)} given${t.free_week ? ` · ${n(t.free_week)} free week` : ""}` },
    { value: money(t.money_month), label: "Money this month", sub: `${n(t.payments_month)} payments` },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {tiles.map((s) => (
        <Card key={s.label} padding="sm" className="min-w-0 sm:p-4">
          <Stat value={s.value} label={s.label} sub={s.sub} size="lg" />
        </Card>
      ))}
    </div>
  );
}

/** What happened when each bought plan ran out, by the plan bought. */
function Renewals({ r }: { r: NonNullable<AdminAnalyticsResponse["premium"]["renewals"]> }) {
  const cols: { key: keyof AdminRenewalRow; label: string; tone?: string }[] = [
    { key: "renewed", label: "Renewed" },
    { key: "up", label: "Moved up", tone: "text-positive" },
    { key: "down", label: "Moved down" },
    { key: "lapsed", label: "Lapsed", tone: "text-watch" },
    { key: "waiting", label: "Ended, waiting" },
    { key: "running", label: "Still running" },
  ];
  const row = (x: AdminRenewalRow, total = false) => (
    <tr key={x.key} className={total ? "font-semibold" : "border-b border-border"}>
      <td className="py-2 pr-3">
        <span className="block text-text-main">{x.label}</span>
        {x.to.length > 0 && (
          <span className="block text-xs text-text-muted">
            Paid next for: {x.to.map((t) => `${t.label} ${t.n}`).join(" · ")}
            {x.early ? ` · ${n(x.early)} before it ran out` : ""}
          </span>
        )}
      </td>
      {cols.map((c) => (
        <td key={c.key} className={`nums py-2 pr-3 text-right ${x[c.key] ? c.tone ?? "" : "text-text-muted"}`}>
          {n(x[c.key] as number)}
        </td>
      ))}
      <td className="nums py-2 text-right">
        {pc(x.rate)}
        {x.decided > 0 && <span className="block text-xs text-text-muted">of {n(x.decided)}</span>}
      </td>
    </tr>
  );
  return (
    <>
      <h3 className="mb-1 mt-6 text-sm font-semibold text-text-main">Renewals by plan</h3>
      <p className="mb-3 text-sm text-text-muted">
        Each payment, by what the reader did when it ran out. Lapsed = ended over {r.wait_days} days ago
        with no payment since. Renewal rate = renewed, moved up or moved down, out of those plus lapsed.
      </p>
      {r.plans.length === 0 ? (
        <p className="text-sm text-text-muted">No plan has run out yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-0 text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-text-muted">
                <th className="py-2 pr-3 text-left font-semibold">Plan bought</th>
                {cols.map((c) => (
                  <th key={c.key} className="py-2 pr-3 text-right font-semibold">{c.label}</th>
                ))}
                <th className="py-2 text-right font-semibold">Renewal rate</th>
              </tr>
            </thead>
            <tbody>
              {r.plans.map((x) => row(x))}
              {r.plans.length > 1 && row(r.total, true)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** From a Premium lock to paying (backend money_funnel.py). */
function FunnelBlock({ f }: { f: AdminFunnel }) {
  const from = shortDate(f.from.slice(0, 10));
  const max = Math.max(1, f.steps[0]?.n ?? 1);
  const short = Date.parse(f.to) - Date.parse(f.from) < 29 * 86_400_000;
  return (
    <Block
      title="From a Premium lock to paying"
      note={`${from} to today · free readers only (paying members and admins left out)`}
    >
      {!f.recording && (
        <p className="mb-3 text-sm text-text-muted">
          Locks seen, locks tapped and the pay sheet are counted from the first visit after this version is live.
        </p>
      )}
      {f.recording && short && (
        <p className="mb-3 text-sm text-text-muted">
          We started counting locks on {from}, so every step here starts that day too.
        </p>
      )}
      <ol className="flex flex-col gap-2.5">
        {f.steps.map((s) => (
          <li key={s.key} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-sm">
            <span className="text-text-main">{s.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-surface-2">
              {s.n != null && (
                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(1, (s.n / max) * 100)}%` }} />
              )}
            </span>
            <span className="nums w-28 text-right">
              <span className="font-semibold text-text-main">{s.n == null ? "–" : n(s.n)}</span>
              {s.of_prev != null && <span className="block text-xs text-text-muted">{pc(s.of_prev)} of the step before</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-text-muted">
        Each step counts readers who did it at least once. A reader can open the plans page from the menu without tapping a lock.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-semibold text-text-main">Where readers tap</h3>
          {f.areas.length === 0 ? (
            <p className="text-sm text-text-muted">No locks recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-0 text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-text-muted">
                    <th className="py-2 pr-3 text-left font-semibold" scope="col">Where</th>
                    <th className="py-2 pr-3 text-right font-semibold" scope="col">Saw</th>
                    <th className="py-2 pr-3 text-right font-semibold" scope="col">Tapped</th>
                    <th className="py-2 text-right font-semibold" scope="col">Paid after</th>
                  </tr>
                </thead>
                <tbody>
                  {f.areas.map((a) => (
                    <tr key={a.key} className="border-b border-border">
                      <td className="py-2 pr-3 text-text-main">{a.label}</td>
                      <td className="nums py-2 pr-3 text-right">{n(a.saw)}</td>
                      <td className="nums py-2 pr-3 text-right">
                        {n(a.tapped)}
                        {a.tap_pct != null && <span className="block text-xs text-text-muted">{pc(a.tap_pct)}</span>}
                      </td>
                      <td className="nums py-2 text-right">
                        {n(a.paid)}
                        {a.paid_pct != null && <span className="block text-xs text-text-muted">{pc(a.paid_pct)} of taps</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-semibold text-text-main">Where payers came from · {n(f.payers_total)}</h3>
          {f.payers.length === 0 ? (
            <p className="text-sm text-text-muted">No payments in this window.</p>
          ) : (
            <ul className="flex flex-col">
              {f.payers.map((r) => (
                <li key={r.key} className="flex items-baseline justify-between gap-3 border-b border-border py-2 text-sm">
                  <span className="text-text-main">{r.label}</span>
                  <span className="nums">
                    {n(r.n)} <span className="text-xs text-text-muted">· {pc((r.n / Math.max(1, f.payers_total)) * 100)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-text-muted">
            From the button that opened the plans page, else the free week, else the page just before it.
          </p>
        </div>
      </div>
    </Block>
  );
}

function PremiumBlock({ d }: { d: AdminAnalyticsResponse }) {
  const p = d.premium;
  const facts = [
    { value: n(p.paying), label: "Paying" },
    { value: n(p.given), label: "Given by admin" },
    { value: money(p.money_total), label: "Money in total", sub: `${n(p.payments)} payments` },
    { value: n(p.new_buyers_30d), label: "New buyers in 30 days" },
    { value: n(p.repeat_buyers), label: "Paid twice or more" },
    { value: n(p.lapsed_30d), label: "Ended in 30 days, not renewed", tone: p.lapsed_30d ? ("watch" as const) : undefined },
  ];
  return (
    <Block
      title="Premium"
      note={
        p.pending ? (
          <Link href="/admin/payments" className="text-primary underline">
            {n(p.pending)} payment{p.pending > 1 ? "s" : ""} to check
          </Link>
        ) : "No payments waiting"
      }
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {facts.map((f) => <Stat key={f.label} value={f.value} label={f.label} sub={f.sub} tone={f.tone} />)}
      </div>

      {p.plans && p.plans.length > 0 && (
        <>
          <h3 className="mb-3 mt-6 text-sm font-semibold text-text-main">Paying members by plan</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {p.plans.map((r) => (
              <Stat
                key={r.key}
                value={n(r.members)}
                label={r.label}
                sub={p.paying ? `${pc((r.members / p.paying) * 100)} of paying` : undefined}
              />
            ))}
          </div>
        </>
      )}

      {p.free_week && p.free_week.started > 0 && (
        <>
          <h3 className="mb-3 mt-6 text-sm font-semibold text-text-main">Free week (7 days of Premium, once)</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat value={n(p.free_week.on_now)} label="On it now" />
            <Stat value={n(p.free_week.started_7d)} label="Started in 7 days" sub={`${n(p.free_week.started)} in total`} />
            <Stat value={n(p.free_week.bought)} label="Bought a plan" sub={`${pc(p.free_week.bought_pct)} of finished`} />
            <Stat value={n(p.free_week.ended)} label="Ended, didn't buy" />
          </div>
          {p.free_week.sources.length > 0 && (
            <p className="mt-3 text-sm text-text-muted">
              Started from: {p.free_week.sources.map((s) => `${s.src} ${n(s.n)}`).join(" · ")}
            </p>
          )}
        </>
      )}

      {p.renewals && <Renewals r={p.renewals} />}

      <h3 className="mb-2 mt-6 text-sm font-semibold text-text-main">
        Premium ends in the next 14 days · {n(p.ending.length)}
      </h3>
      {p.ending.length === 0 ? (
        <p className="text-sm text-text-muted">Nobody&apos;s Premium ends in the next 14 days.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-0 text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-text-muted">
                <th className="py-2 pr-3 font-semibold">Reader</th>
                <th className="py-2 pr-3 font-semibold">Ends</th>
                <th className="py-2 pr-3 font-semibold">Seen this week</th>
                <th className="py-2 font-semibold">Push on</th>
              </tr>
            </thead>
            <tbody>
              {p.ending.map((r, i) => (
                <tr key={`${r.contact}-${i}`} className="border-b border-border last:border-0">
                  <td className="py-2 pr-3">
                    <span className="block font-semibold text-text-main">{r.name || r.contact || "Unnamed"}</span>
                    <span className="block text-xs text-text-muted">
                      {r.name && r.contact ? `${r.contact} · ` : ""}{r.plan === "paid" ? "Paying" : r.plan === "free_week" ? "Free week" : "Given"}
                    </span>
                  </td>
                  <td className="nums py-2 pr-3 whitespace-nowrap">
                    {shortDate(r.until)}
                    <span className="block text-xs text-text-muted">
                      {r.days_left === 0 ? "today" : `in ${r.days_left} day${r.days_left > 1 ? "s" : ""}`}
                    </span>
                  </td>
                  <td className={`py-2 pr-3 font-semibold ${r.seen_7d ? "text-positive" : "text-watch"}`}>
                    {r.seen_7d ? "Yes" : "No"}
                  </td>
                  <td className={`py-2 font-semibold ${r.push ? "text-positive" : "text-watch"}`}>
                    {r.push ? "Yes" : "No"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Block>
  );
}

function GroupTable({ free, premium }: { free: AdminGroupFigures; premium: AdminGroupFigures }) {
  const rows: { label: string; f: string; p: string }[] = [
    { label: "Accounts", f: n(free.accounts), p: n(premium.accounts) },
    { label: "Active in 7 days", f: `${n(free.active_7d)} · ${pc(free.active_7d_pct)}`, p: `${n(premium.active_7d)} · ${pc(premium.active_7d_pct)}` },
    { label: "Days active in 30 (middle reader)", f: n(free.median_days), p: n(premium.median_days) },
    { label: "Follow a share", f: pc(free.follow_pct), p: pc(premium.follow_pct) },
    { label: "Have a portfolio", f: pc(free.portfolio_pct), p: pc(premium.portfolio_pct) },
    { label: "Push on a device", f: pc(free.push_pct), p: pc(premium.push_pct) },
    { label: "At the free watchlist cap", f: n(free.at_cap), p: "–" },
  ];
  return (
    <Block title="Free and Premium, side by side">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-text-muted">
            <th className="py-2 pr-3 text-left font-semibold" scope="col"><span className="sr-only">Figure</span></th>
            <th className="py-2 pr-3 text-right font-semibold" scope="col">Free</th>
            <th className="py-2 text-right font-semibold" scope="col">Premium</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-border last:border-0">
              <th scope="row" className="py-2 pr-3 text-left font-semibold text-text-main">{r.label}</th>
              <td className="nums py-2 pr-3 text-right">{r.f}</td>
              <td className="nums py-2 text-right">{r.p}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Block>
  );
}

function AreasBlock({ d }: { d: AdminAnalyticsResponse }) {
  const rows = d.areas.slice(0, 14);
  const max = Math.max(1, ...rows.map((r) => Math.max(r.free_pct, r.premium_pct)));
  return (
    <Block title="What readers opened" note={`Last 7 days · share of each group's active readers`}>
      <div className="mb-3 flex gap-4 text-xs text-text-muted">
        <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-3 rounded-sm bg-info" />Free</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-3 rounded-sm bg-primary" />Premium</span>
      </div>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-1 gap-1 sm:grid-cols-5 sm:items-center sm:gap-3">
            <span className="text-sm font-semibold text-text-main sm:col-span-2">{r.label}</span>
            <div className="flex flex-col gap-1 sm:col-span-3">
              {([["free", "bg-info", r.free_pct, r.free], ["premium", "bg-primary", r.premium_pct, r.premium]] as const).map(
                ([k, cls, p, users]) => (
                  <div key={k} className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-sm bg-surface-2">
                      <div className={`h-2 rounded-sm ${cls}`} style={{ width: `${(p / max) * 100}%` }} />
                    </div>
                    <span className="nums w-24 shrink-0 text-right text-xs font-semibold text-text-main">
                      {pc(p)} · {n(users)}
                    </span>
                  </div>
                ),
              )}
            </div>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function StocksBlock({ d }: { d: AdminAnalyticsResponse }) {
  return (
    <Block title="Most-opened stocks" note="Last 7 days">
      {d.stocks.length === 0 ? (
        <p className="text-sm text-text-muted">No stock pages opened yet.</p>
      ) : (
        <ol className="flex flex-col">
          {d.stocks.map((s, i) => (
            <li key={s.code} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
              <span className="nums w-5 text-xs text-text-muted">{i + 1}</span>
              <Link href={`/stock/${s.code}`} className="flex-1 font-semibold text-text-main hover:text-primary">
                {s.code}
              </Link>
              <span className="nums text-sm text-text-main">{n(s.users)} readers</span>
              <span className="nums w-20 text-right text-xs text-text-muted">{n(s.views)} views</span>
            </li>
          ))}
        </ol>
      )}
    </Block>
  );
}

export default function AdminAnalyticsClient() {
  const router = useRouter();
  const { isLoading, isLoggedIn, isAdmin } = useAuth();
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // New reviews / survey answers since this admin last looked: a badge on Feedback.
  const unseen = useFeedbackUnseen(isAdmin);

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn) { router.replace("/login"); return; }
    if (!isAdmin) { router.replace("/"); return; }
  }, [isLoading, isLoggedIn, isAdmin, router]);

  const load = useCallback((fresh = false) => {
    setBusy(true);
    setFailed(false);
    apiGetAdminAnalytics(fresh)
      .then(setData)
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (isLoading || !isAdmin) return <Loading />;

  const updated = data
    ? new Date(data.generated_at).toLocaleTimeString("en-GB", {
        timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hour12: false,
      })
    : null;

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="User analytics"
        lead={
          updated
            ? `Counted at ${updated} Dhaka time, refreshed every 15 minutes. Signed-in readers only; ${
                data?.admins_left_out ? `${data.admins_left_out} admin account${data.admins_left_out > 1 ? "s" : ""}` : "admins"
              } left out.`
            : undefined
        }
        actions={
          <Button variant="quiet" size="sm" onClick={() => load(true)} disabled={busy}>
            {busy ? "Counting…" : "Count again now"}
          </Button>
        }
      />

      <nav aria-label="Admin pages" className="mb-6 flex flex-wrap gap-2">
        {ADMIN_LINKS.map((l) =>
          l.href === "/admin/feedback" ? (
            <Button
              key={l.href}
              href={feedbackHref(unseen)}
              variant="quiet"
              size="sm"
              title={unseen && unseen.total > 0 ? unseenWords(unseen) : undefined}
              aria-label={unseen && unseen.total > 0 ? `Feedback, ${unseenWords(unseen)}` : undefined}
            >
              {l.label}
              <NewBadge n={unseen?.total ?? 0} />
            </Button>
          ) : (
            <Button key={l.href} href={l.href} variant="quiet" size="sm">{l.label}</Button>
          ),
        )}
      </nav>

      {failed && !data && <ErrorState title="Couldn't load analytics" size="inline" onRetry={() => load()} />}
      {!data && !failed && <Loading />}

      {data && (
        <div aria-busy={busy} className="flex flex-col gap-4">
          <Tiles d={data} />

          <Block
            title="Sign-ups and active readers"
            note={`${pc(data.came_back.pct)} of readers who signed up 7+ days ago came back a week later`}
          >
            <GrowthChart growth={data.growth} />
          </Block>

          <PremiumBlock d={data} />

          {data.funnel && <FunnelBlock f={data.funnel} />}


          <div className="grid gap-4 lg:grid-cols-2">
            <GroupTable free={data.groups.free} premium={data.groups.premium} />
            <StocksBlock d={data} />
          </div>

          <AreasBlock d={data} />
        </div>
      )}
    </>
  );
}
