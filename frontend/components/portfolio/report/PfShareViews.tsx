"use client";

import { useState } from "react";
import { tx } from "@/components/report/chip";
import { T } from "@/components/i18n/T";
import { money, takaGroup } from "@/lib/formatters";
import type { NotificationItem } from "@/lib/api";
import type { PfStatus, PfWayItem } from "@/lib/portfolio-report";
import type { GuideShare } from "@/lib/portfolio-guide";
import FeedRow, { itemRowProps } from "@/components/feed/FeedRow";
import { dayHead, dhakaDay } from "@/lib/feed";
import Link from "@/components/ui/Link";
import Button from "@/components/ui/Button";
import { IconChevronRight } from "@/components/ui/icons";

export interface ShareView {
  code: string;
  name: string;
  ltp: number | null;
  status: PfStatus | null;
  think: GuideShare | null;
  way: PfWayItem | null;
  /** The newest sell alert on it (Premium readers' feed only). */
  sell: NotificationItem | null;
}

/**
 * "Each of your shares" in the Check tab (2026-12-06, user: the share sheet
 * "tells too much"; "our view of the company, updates this things should go
 * to check"). What the share sheet held under "Our view", one card a share,
 * shares that need a look first and open in full; the ones with nothing new
 * share one closing card. Premium (the page puts it under `Locked`).
 */
export function PfShareViews({ shares }: { shares: ShareView[] }) {
  if (!shares.length) return null;
  const look = shares.filter((s) => s.sell || (s.status && s.status.kind !== "ok"));
  const calm = shares.filter((s) => !look.includes(s));
  return (
    <section id="pf-each" className="pft dash-section" aria-labelledby="pf-each-t">
      <h2 id="pf-each-t" className="pft-why-t">
        <T en="Each of your shares" bn="আপনার প্রতিটি শেয়ার" />
      </h2>
      <p className="pft-why-sub">
        {look.length ? (
          <T
            en={`${look.length} of your ${shares.length} shares need a look. Each one: what we see, and the questions worth asking.`}
            bn={`আপনার ${shares.length}টি শেয়ারের ${look.length}টি দেখা দরকার। প্রতিটিতে: আমরা যা দেখছি, আর যে প্রশ্নগুলো করা উচিত।`}
          />
        ) : (
          <T en="Nothing new on any of your shares." bn="আপনার কোনো শেয়ারে নতুন কিছু নেই।" />
        )}
      </p>
      {look.map((s) => (
        <ShareCard key={s.code} s={s} />
      ))}
      {calm.length > 0 && (
        <div className="soft-card pfv-calm">
          <p className="pfv-calm-t">
            <T en="Nothing new on these" bn="এগুলোতে নতুন কিছু নেই" />
          </p>
          <ul className="pfv-calm-list">
            {calm.map((s) => (
              <li key={s.code} id={`pf-s-${s.code}`} className="dash-section">
                <CalmRow s={s} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Head({ s }: { s: ShareView }) {
  return (
    <div className="pfv-head">
      <span className="min-w-0">
        <Link href={`/stock/${s.code}`} className="pfv-name">
          {s.name}
        </Link>
        <span className="pfv-code">
          {s.code}
          {s.ltp != null ? ` · ${money(s.ltp)}` : ""}
        </span>
      </span>
      {s.status && (
        <span className="pf-st" data-tone={s.status.tone}>
          <i aria-hidden="true" />
          {tx(s.status.word)}
        </span>
      )}
    </div>
  );
}

function Thinking({ think }: { think: GuideShare }) {
  return (
    <div className="pfs-think">
      <p className="pfs-think-q">{tx(think.ask)}</p>
      <p className="pfs-p">{tx(think.askLine)}</p>
      <div className="pfs-two">
        <div data-side="keep">
          <b><T en="Reasons to keep it" bn="রাখার কারণ" /></b>
          {think.keep.length ? (
            <ul>{think.keep.map((k, i) => <li key={i}>{tx(k)}</li>)}</ul>
          ) : (
            <p><T en="Nothing stands out for it on our checks." bn="আমাদের যাচাইয়ে পক্ষে আলাদা করে কিছু নেই।" /></p>
          )}
        </div>
        <div data-side="again">
          <b><T en="Reasons to think again" bn="আবার ভাবার কারণ" /></b>
          {think.again.length ? (
            <ul>{think.again.map((k, i) => <li key={i}>{tx(k)}</li>)}</ul>
          ) : (
            <p><T en="Nothing stands out against it on our checks." bn="আমাদের যাচাইয়ে বিপক্ষে আলাদা করে কিছু নেই।" /></p>
          )}
        </div>
      </div>
      {think.change.length > 0 && (
        <>
          <p className="pfs-k">
            <T en="What would change the picture" bn="যা ছবিটা বদলাতে পারে" />
          </p>
          <ul className="pfs-change">{think.change.map((c, i) => <li key={i}>{tx(c)}</li>)}</ul>
        </>
      )}
    </div>
  );
}

function ShareCard({ s }: { s: ShareView }) {
  return (
    <article id={`pf-s-${s.code}`} className="soft-card pfv dash-section">
      <Head s={s} />
      {s.sell && (
        <div className="pfs-take pfs-sell" data-tone={s.sell.level === "bad" ? "bad" : "fair"}>
          <p className="pfs-k">
            <T en="Sell alert" bn="বিক্রির সতর্কতা" /> ·{" "}
            <T en={dayHead(dhakaDay(s.sell.at)).en} bn={dayHead(dhakaDay(s.sell.at)).bn} />
          </p>
          <p className="pfs-take-w">
            <T en={s.sell.title_en} bn={s.sell.title_bn || s.sell.title_en} />
          </p>
          {s.sell.body_en && (
            <p className="pfs-take-why">
              <T en={s.sell.body_en} bn={s.sell.body_bn || s.sell.body_en} />
            </p>
          )}
        </div>
      )}
      {s.status?.why && <p className="pfv-why">{tx(s.status.why)}</p>}
      {s.think && <Thinking think={s.think} />}
      {s.way && (
        <div className="pfs-box">
          <p className="pfs-k">
            <T en="Getting back what you paid" bn="কেনা দামে ফেরা" />
          </p>
          <p className="pfs-p">{tx(s.way.why)}</p>
          <dl className="pfs-kv pv">
            <div>
              <dt><T en="Price that gets your money back" bn="যে দামে টাকা ফিরবে" /></dt>
              <dd>
                {money(s.way.even)} <span>(+{Math.max(0, Math.round(s.way.rise))}%)</span>
              </dd>
            </div>
            {s.way.reached != null && (
              <div>
                <dt><T en="Did it trade there this past year?" bn="গত এক বছরে কি ওই দামে লেনদেন হয়েছে?" /></dt>
                <dd>{s.way.reached ? <T en="Yes" bn="হ্যাঁ" /> : <T en="No" bn="না" />}</dd>
              </div>
            )}
            <div>
              <dt><T en="Cash it pays you a year, after tax" bn="বছরে নগদ ডিভিডেন্ড, করের পর" /></dt>
              <dd>{s.way.cash >= 1 ? takaGroup(s.way.cash) : <T en="Nothing" bn="কিছুই না" />}</dd>
            </div>
          </dl>
        </div>
      )}
      <Link href={`/stock/${s.code}#ch-analysis`} className="pfv-more">
        <T en={`Read our analysis of ${s.code}`} bn={`${s.code}-এর বিশ্লেষণ পড়ুন`} />
        <IconChevronRight size={16} />
      </Link>
    </article>
  );
}

/** A share with nothing new: its name and the question worth asking. */
function CalmRow({ s }: { s: ShareView }) {
  return (
    <div className="pfv-calm-row">
      <Link href={`/stock/${s.code}`} className="pfv-name">
        {s.name}
      </Link>
      <span className="pfv-code">{s.code}</span>
      {s.think && <span className="pfv-calm-q">{tx(s.think.ask)}</span>}
    </div>
  );
}

/** How many updates show before "Show all". */
const SHOWN = 8;

/**
 * "Updates on your shares" in the Check tab (2026-12-06): the Updates feed's
 * own rows on the shares in this portfolio, newest first (a free reader's
 * counted ones never name a share, so they aren't here). Was each share's
 * sheet's "Lately on this share".
 */
export function PfShareUpdates({ items }: { items: NotificationItem[] }) {
  const [all, setAll] = useState(false);
  return (
    <section id="pf-updates" className="pft dash-section" aria-labelledby="pf-updates-t">
      <h2 id="pf-updates-t" className="pft-why-t">
        <T en="Updates on your shares" bn="আপনার শেয়ারের আপডেট" />
      </h2>
      {items.length === 0 ? (
        <p className="pft-why-sub">
          <T en="Nothing in the last 30 days." bn="গত 30 দিনে কিছু নেই।" />
        </p>
      ) : (
        <div className="soft-card pfv-upd">
          <ul className="nt-list">
            {(all ? items : items.slice(0, SHOWN)).map((i) => (
              <FeedRow key={i.id} href={i.url} {...itemRowProps(i, "day")} />
            ))}
          </ul>
          <div className="pfv-upd-foot">
            {items.length > SHOWN && (
              <Button type="button" variant="link" size="sm" onClick={() => setAll((v) => !v)}>
                {all ? <T en="Show fewer" bn="কম দেখান" /> : <T en={`Show all ${items.length}`} bn={`সব ${items.length}টি দেখুন`} />}
              </Button>
            )}
            <Link href="/notifications" className="pfs-feed-all">
              <T en="All updates" bn="সব আপডেট" />
              <IconChevronRight size={16} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
