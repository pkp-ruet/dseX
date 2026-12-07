"use client";

import Sheet from "@/components/ui/Sheet";
import Button from "@/components/ui/Button";
import TierPill from "@/components/ui/TierPill";
import { tx } from "@/components/report/chip";
import { IconChevronRight, IconCrown } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { money, taka, takaGroup } from "@/lib/formatters";
import type { NotificationItem } from "@/lib/api";
import type { TierKey } from "@/lib/constants";
import type { PfStatus, PfWayItem } from "@/lib/portfolio-report";
import type { GuideShare } from "@/lib/portfolio-guide";
import WatchButton from "@/components/watch-rules/WatchButton";
import FeedRow, { itemRowProps } from "@/components/feed/FeedRow";
import { dayHead, dhakaDay } from "@/lib/feed";
import Link from "@/components/ui/Link";

export interface ShareSheetRow {
  code: string;
  name: string;
  qty: number;
  buyPrice: number;
  ltp: number | null;
  costBasis: number;
  value: number | null;
  pnl: number | null;
  pnlPct: number | null;
  w52High: number | null;
  w52Low: number | null;
  tier: TierKey | null;
  /** Today's move, %. */
  todayPct?: number | null;
  /** Cash dividends logged on it since it was added, taka. */
  divReceived?: number;
}

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${takaGroup(Math.abs(v))}`;

/**
 * One share's whole story (2026-12-06: the numbers first — money, price and
 * today's move, what you paid, dividends, the year's range — then "Our view"
 * under its own heading; 2026-11-23, the simple portfolio page — plan
 * https://claude.ai/artifact/Gmoy9sYiEcvK4wZL5eqTXN): a tap on a share opens
 * this sheet instead of a drawer in the list. In order: the money, what we
 * see and "Thinking about this share" (Premium since 2026-11-30, the guide:
 * reasons to keep it, reasons to think again, what would change the picture,
 * never a verdict), getting back what you paid
 * (Premium, a share more than 5% below it — the old "Your way back" item),
 * what happened on it lately, the facts, then Bought more / Sold and "More"
 * (alert, watch rules, edit, remove). Everything that used to sit in five
 * places on the page for one share now sits here.
 *
 * Since 2026-11-25 ("one feed, told once") "Lately on this share" is the
 * Updates feed's own rows for this share (`FeedRow`, the reader's visible
 * ones), with a link to all of them; it opens on My shares (/my) and, for an
 * extra portfolio, on the portfolio page.
 */
export default function PfShareSheet({
  row,
  status,
  think,
  way,
  updates,
  open,
  premium,
  readOnly,
  onClose,
  onBuy,
  onSell,
  onEdit,
  onRemove,
  premiumHref = "#pf-premium",
}: {
  row: ShareSheetRow | null;
  status: PfStatus | null;
  /** "Thinking about this share" (the portfolio guide): reasons both ways, never a verdict. */
  think: GuideShare | null;
  way: PfWayItem | null;
  /** The feed rows on this share the reader may see, newest first. */
  updates: NotificationItem[];
  open: boolean;
  /** The reader sees our analysis (Premium, or the sample's open scope). */
  premium: boolean;
  readOnly: boolean;
  onClose: () => void;
  onBuy: () => void;
  onSell: () => void;
  onEdit: () => void;
  onRemove: () => void;
  /** Where the "Our take is in Premium" line points (the portfolio's one Premium card). */
  premiumHref?: string;
}) {
  if (!row) return null;
  const todayPct = row.todayPct ?? null;
  const divReceived = row.divReceived ?? 0;
  // The newest sell alert on this share (Premium; a free reader's feed has
  // none of them open). It leads the sheet and leaves the "Lately" list.
  const sell = updates.find((i) => i.kind === "sell") ?? null;
  const lately = sell ? updates.filter((i) => i.id !== sell.id) : updates;
  const pos =
    row.ltp != null && row.w52High != null && row.w52Low != null && row.w52High > row.w52Low
      ? Math.max(0, Math.min(1, (row.ltp - row.w52Low) / (row.w52High - row.w52Low)))
      : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      title={row.name}
      footer={
        !readOnly && (
          <div className="pfs-acts">
            <Button type="button" variant="primary" onClick={onBuy}>
              <T en="Bought more" bn="আরও কিনেছি" />
            </Button>
            <Button type="button" variant="quiet" onClick={onSell}>
              <T en="Sold" bn="বিক্রি করেছি" />
            </Button>
          </div>
        )
      }
    >
      <div className="pfs">
        {/* The money */}
        <div className="pfs-money">
          <div className="min-w-0">
            <p className="pfs-sub">
              <b>{row.code}</b> · <T en={`${row.qty.toLocaleString("en-IN")} share${row.qty === 1 ? "" : "s"}`} bn={`${row.qty.toLocaleString("en-IN")}টি শেয়ার`} />
            </p>
            {row.tier && <TierPill tier={row.tier} />}
          </div>
          <div className="pfs-val">
            <b className="pv">{row.value != null ? takaGroup(row.value) : "—"}</b>
            {row.pnl != null && (
              <span className={`pv ${row.pnl > 0 ? "pf-up" : row.pnl < 0 ? "pf-down" : "pf-flat"}`}>
                {signed(row.pnl)}
                {row.pnlPct != null ? ` (${row.pnlPct > 0 ? "+" : row.pnlPct < 0 ? "−" : ""}${Math.abs(row.pnlPct).toFixed(1)}%)` : ""}{" "}
                <T en="since you bought" bn="কেনার পর থেকে" />
              </span>
            )}
          </div>
        </div>

        {/* The facts */}
        <dl className="pfs-kv pv">
          <div>
            <dt><T en="You paid, a share" bn="কেনার দাম, প্রতি শেয়ার" /></dt>
            <dd>{taka(row.buyPrice, 2)}</dd>
          </div>
          <div>
            <dt><T en="Price now" bn="এখনকার দাম" /></dt>
            <dd>
              {row.ltp != null ? taka(row.ltp, 2) : "—"}
              {todayPct != null && (
                <span className={todayPct > 0 ? "pf-up" : todayPct < 0 ? "pf-down" : "pf-flat"}>
                  {" "}
                  {todayPct > 0 ? "+" : todayPct < 0 ? "−" : ""}
                  {Math.abs(todayPct).toFixed(1)}% <T en="today" bn="আজ" />
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt><T en="Money you put in" bn="আপনার বিনিয়োগ" /></dt>
            <dd>{takaGroup(row.costBasis)}</dd>
          </div>
          {divReceived > 0 && (
            <div>
              <dt><T en="Cash dividends you got from it" bn="এ থেকে পাওয়া নগদ ডিভিডেন্ড" /></dt>
              <dd>{takaGroup(divReceived)}</dd>
            </div>
          )}
        </dl>
        {pos != null && (
          <div className="pfs-range">
            <p className="pfs-k">
              <T en="Where the price sits this year" bn="এ বছরের সীমায় দামের অবস্থান" />
            </p>
            <div className="pf-range" aria-hidden>
              <i style={{ left: `${(pos * 100).toFixed(1)}%` }} />
            </div>
            <div className="pf-range-ends">
              <span><T en="Low" bn="সর্বনিম্ন" /> {row.w52Low!.toFixed(1)}</span>
              <span><T en="High" bn="সর্বোচ্চ" /> {row.w52High!.toFixed(1)}</span>
            </div>
          </div>
        )}

        {/* Our view (2026-12-06, the three tabs): after the numbers, under its own heading. */}
        <div className="pfs-view">
          <p className="pfs-view-t">
            <T en="Our view" bn="আমাদের মূল্যায়ন" />
          </p>
          {/* A sell alert (2026-12-05): what we saw, why it matters and the
              ways investors handle it — never an order. */}
          {sell && (
            <div className="pfs-take pfs-sell" data-tone={sell.level === "bad" ? "bad" : "fair"}>
              <p className="pfs-k">
                <T en="Sell alert" bn="বিক্রির সতর্কতা" /> · <T en={dayHead(dhakaDay(sell.at)).en} bn={dayHead(dhakaDay(sell.at)).bn} />
              </p>
              <p className="pfs-take-w">
                <T en={sell.title_en} bn={sell.title_bn || sell.title_en} />
              </p>
              {sell.body_en && (
                <p className="pfs-take-why">
                  <T en={sell.body_en} bn={sell.body_bn || sell.body_en} />
                </p>
              )}
            </div>
          )}

          {/* What we see, and thinking about it (the guide, 2026-11-30): reasons
              both ways and the question, never a verdict. */}
          {premium && status && status.kind !== "ok" && (
            <div className="pfs-take" data-tone={status.tone}>
              <p className="pfs-k">
                <T en="What we see" bn="পর্যবেক্ষণ" />
              </p>
              <p className="pfs-take-w">{tx(status.word)}</p>
              {status.why && <p className="pfs-take-why">{tx(status.why)}</p>}
            </div>
          )}
          {premium && think ? (
            <div className="pfs-think">
              <p className="pfs-k">
                <T en="Thinking about this share" bn="এই শেয়ার নিয়ে ভাবনা" />
              </p>
              <p className="pfs-think-q">{tx(think.ask)}</p>
              <p className="pfs-p">{tx(think.askLine)}</p>
              <div className="pfs-two">
                <div data-side="keep">
                  <b><T en="Reasons to keep it" bn="রাখার কারণ" /></b>
                  {think.keep.length ? (
                    <ul>{think.keep.map((k, i) => <li key={i}>{tx(k)}</li>)}</ul>
                  ) : (
                    <p><T en="Nothing stands out for it on our checks." bn="পক্ষে আলাদা করে বলার মতো কিছু নেই।" /></p>
                  )}
                </div>
                <div data-side="again">
                  <b><T en="Reasons to think again" bn="আবার ভাবার কারণ" /></b>
                  {think.again.length ? (
                    <ul>{think.again.map((k, i) => <li key={i}>{tx(k)}</li>)}</ul>
                  ) : (
                    <p><T en="Nothing stands out against it on our checks." bn="বিপক্ষে আলাদা করে বলার মতো কিছু নেই।" /></p>
                  )}
                </div>
              </div>
              <p className="pfs-k">
                <T en="What would change the picture" bn="যা পরিস্থিতি বদলাতে পারে" />
              </p>
              <ul className="pfs-change">{think.change.map((c, i) => <li key={i}>{tx(c)}</li>)}</ul>
            </div>
          ) : !premium ? (
            <a href={premiumHref} className="pfs-lock" onClick={onClose}>
              <IconCrown size={16} />
              <span>
                <T
                  en="What we see on this share, and the questions worth asking about it, are in Premium."
                  bn="শেয়ারটি নিয়ে আমাদের পর্যবেক্ষণ আর যে প্রশ্নগুলো ভাবা উচিত, তা প্রিমিয়ামে দেখুন।"
                />
              </span>
              <IconChevronRight size={16} />
            </a>
          ) : null}

          {/* Getting back what you paid */}
          {premium && way && (
            <div className="pfs-box">
              <p className="pfs-k">
                <T en="Getting back what you paid" bn="কেনা দামে ফেরা" />
              </p>
              <p className="pfs-p">{tx(way.why)}</p>
              <dl className="pfs-kv pv">
                <div>
                  <dt><T en="Price that gets your money back" bn="যে দামে টাকা ফিরবে" /></dt>
                  <dd>
                    {money(way.even)} <span>(+{Math.max(0, Math.round(way.rise))}%)</span>
                  </dd>
                </div>
                {way.reached != null && (
                  <div>
                    <dt><T en="Did it trade there this past year?" bn="গত এক বছরে কি ওই দামে লেনদেন হয়েছে?" /></dt>
                    <dd>{way.reached ? <T en="Yes" bn="হ্যাঁ" /> : <T en="No" bn="না" />}</dd>
                  </div>
                )}
                <div>
                  <dt><T en="Cash it pays you a year, after tax" bn="বছরে নগদ ডিভিডেন্ড, কর কাটার পর" /></dt>
                  <dd>{way.cash >= 1 ? takaGroup(way.cash) : <T en="Nothing" bn="কিছুই না" />}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {/* What happened lately: the feed's own rows */}
        {lately.length > 0 && (
          <div>
            <p className="pfs-k">
              <T en="Lately on this share" bn="সম্প্রতি এই শেয়ারে" />
            </p>
            <ul className="nt-list pfs-feed">
              {lately.slice(0, 4).map((i) => (
                <FeedRow key={i.id} href={i.url} {...itemRowProps(i, "day")} />
              ))}
            </ul>
            {lately.length > 4 && (
              <Link href="/notifications" className="pfs-feed-all">
                <T en={`All ${updates.length} in Updates`} bn={`আপডেটে সব ${updates.length}টি`} />
                <IconChevronRight size={16} />
              </Link>
            )}
          </div>
        )}

        <div className="pfs-links">
          <Button href={`/stock/${row.code}`} variant="quiet" size="sm">
            <T en={`Open the ${row.code} page`} bn={`${row.code}-এর পেজ খুলুন`} />
            <IconChevronRight size={16} />
          </Button>
        </div>
        {/* Watch, fix a mistake, remove: plain buttons, open (2026-11-30, the
            open page; they hid behind a "Watch, edit" toggle). */}
        {!readOnly && (
          <div className="pfs-more">
            <WatchButton code={row.code} name={row.name} ltp={row.ltp} />
            <Button type="button" variant="quiet" size="sm" onClick={onEdit}>
              <T en="Fix a mistake" bn="ভুল ঠিক করুন" />
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={onRemove}>
              <T en="Remove" bn="সরান" />
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
