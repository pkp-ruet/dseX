"use client";

import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { PersonalMark } from "@/components/market-analysis/PersonalCodes";
import { dayShort } from "@/components/dividend-calendar/dates";
import { DateTile } from "@/components/dividend-calendar/DateGroup";
import { IconArrowRight, IconCheck, IconChevronRight } from "@/components/ui/icons";
import Money from "@/components/ui/Money";
import Tag from "@/components/ui/Tag";
import TierPill from "@/components/ui/TierPill";
import { companyShort, money } from "@/lib/formatters";
import { sectorBn } from "@/lib/bn";
import type { TierKey } from "@/lib/constants";
import { CHECKS, CHECK_WORD } from "@/lib/rank-groups";
import {
  businessOf,
  recordLine,
  type BuyListItem,
  type BuyListNext,
} from "@/lib/buy-list";
import type { BiText, BuyListTie } from "@/lib/api";

const TIERS = new Set(["excellent", "good", "average", "weak"]);

/** The row's one line: the price to wait for on a "Wait" share, else what
 *  stands out about the company (2026-12-06: the business, never the price;
 *  the section title says the price). An older backend: the old reasons. */
function rowLine(item: BuyListItem): BiText | null {
  const label = item.label;
  if (label?.key === "wait" && label.wait_for != null) {
    return {
      en: `Wait for ${money(label.wait_for)} or lower. Today ${money(item.price)}.`,
      bn: `${money(label.wait_for)} বা কমে কেনা ভালো। আজ ${money(item.price)}।`,
    };
  }
  if (item.company_line) return item.company_line;
  if (label?.key === "now") return item.why_now ?? item.why_short ?? item.why;
  return item.why_short ?? item.why;
}

/** One date ahead on the share: its results day, or the last day to buy for
 *  a cash dividend. */
function NextLine({ n }: { n: BuyListNext }) {
  const d = dayShort(n.date);
  if (n.kind === "results") {
    const months = n.months ? `${n.months} months` : null;
    return (
      <li className="blx-next">
        <DateTile iso={n.date} small />
        <span>
          <b>
            <T
              en={`Results on ${d.en}${months ? `, for ${months}` : ""}`}
              bn={`আর্থিক ফল ${d.bn}${n.months ? `, ${n.months} মাসের` : ""}`}
            />
          </b>
          {n.line && <T en={n.line.en} bn={n.line.bn} />}
        </span>
      </li>
    );
  }
  const rd = n.record_date ? dayShort(n.record_date) : null;
  const cash = n.cash_ps != null ? `৳${n.cash_ps.toFixed(2)}` : null;
  return (
    <li className="blx-next">
      <DateTile iso={n.date} small />
      <span>
        <b>
          <T
            en={`Last day to buy${cash ? ` for its ${cash} dividend` : " for its dividend"}: ${d.en}`}
            bn={`${cash ? `${cash} ডিভিডেন্ড পেতে ` : "ডিভিডেন্ড পেতে "}কেনার শেষ দিন: ${d.bn}`}
          />
        </b>
        {rd && <T en={`Record date ${rd.en}.`} bn={`রেকর্ড ডেট ${rd.bn}।`} />}
      </span>
    </li>
  );
}

/** An opened share (2026-12-06, user: the explanation "is mainly about fair
 *  price. need to tell more about the company"): three short blocks in a fixed
 *  order — the company (its four checks in words and its record), today's
 *  price (one sentence and the three checks), what's coming up — then our
 *  analysis. `tie` = the reader's own share in the same business, in words
 *  (2027-01-01), under the company (and for a "Wait" share an alert at the price that ends the wait). */
export function BuyRowPanel({ item, tie }: { item: BuyListItem; tie?: BuyListTie }) {
  const wait = item.label?.key === "wait" ? item.label.wait_for : null;
  const checks = item.checks ?? {};
  const hasChecks = Object.keys(checks).length > 0;
  const facts = item.company_facts?.length ? item.company_facts : null;
  const record = facts ? null : recordLine(item);
  const tier = item.tier && TIERS.has(item.tier) ? (item.tier as TierKey) : null;
  const priceLine = item.label?.key === "now" ? (item.why_now ?? item.label?.line) : item.label?.line;
  const rulers = item.rulers ?? [];
  return (
    <div className="blx-panel">
      <section className="blx-blk" aria-label="The company">
        <div className="blx-blk-h">
          <h4>
            <T en="The company" bn="কোম্পানি" />
          </h4>
          {tier && <TierPill tier={tier} />}
        </div>
        {hasChecks && (
          <ul className="blx-chk-grid">
            {CHECKS.map(({ key, label }) => {
              const w = checks[key];
              const word = (w && CHECK_WORD[w]) || { en: "Not measured", bn: "মাপা হয়নি" };
              return (
                <li key={key} data-w={w ?? "none"}>
                  <i aria-hidden="true" />
                  <T en={label.en} bn={label.bn} />
                  <em>
                    <T en={word.en} bn={word.bn} />
                  </em>
                </li>
              );
            })}
          </ul>
        )}
        {facts && (
          <ul className="blx-facts">
            {facts.map((f) => (
              <li key={f.en}>
                <IconCheck size={12} />
                <T en={f.en} bn={f.bn} />
              </li>
            ))}
          </ul>
        )}
        {record && (
          <p className="blx-record">
            <T en={record.en} bn={record.bn} />
          </p>
        )}
      </section>

      {tie && (
        <section className="blx-blk" aria-label="You and this company">
          <div className="blx-blk-h">
            <h4>
              {tie.rel === "own" ? (
                <T en="Beside a share you own" bn="আপনার শেয়ারের পাশে" />
              ) : (
                <T en="Beside a share you watch" bn="ওয়াচলিস্টের শেয়ারের পাশে" />
              )}
            </h4>
          </div>
          <p className="blx-blk-line">
            <T en={tie.en} bn={tie.bn} />
          </p>
        </section>
      )}

      {rulers.length > 0 && (
        <section className="blx-blk" aria-label="Today's price">
          <div className="blx-blk-h">
            <h4>
              <T en="Today's price" bn="আজকের দাম" />
            </h4>
          </div>
          {priceLine && (
            <p className="blx-blk-line">
              <T en={priceLine.en} bn={priceLine.bn} />
            </p>
          )}
          <ul className="blx-checks">
            {rulers.map((r) => (
              <li key={r.key}>
                <span className="blx-check-name">
                  <T en={r.label.en} bn={r.label.bn} />
                  <span className="blx-check-val nums">
                    <T en={r.value.en} bn={r.value.bn} />
                  </span>
                </span>
                <span className={`blx-check-word blx-check-word--${r.vote ?? "none"}`}>
                  <T en={r.word.en} bn={r.word.bn} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.next && item.next.length > 0 && (
        <section className="blx-blk" aria-label="Coming up">
          <div className="blx-blk-h">
            <h4>
              <T en="Coming up" bn="সামনে যা আছে" />
            </h4>
          </div>
          <ul className="blx-nexts">
            {item.next.map((n) => (
              <NextLine key={`${n.kind}-${n.date}`} n={n} />
            ))}
          </ul>
        </section>
      )}

      {item.grace && (
        <p className="blx-record">
          <T en={item.grace.en} bn={item.grace.bn} />
        </p>
      )}
      <div className="blx-acts">
        <Link prefetch={false} href={`/stock/${item.code}#ch-analysis`} className="btn-primary blx-read">
          <T en="Read our full analysis" bn="আমাদের পুরো বিশ্লেষণ পড়ুন" />
          <IconArrowRight size={16} />
        </Link>
        {wait != null && (
          <BuyBelowAlert
            code={item.code}
            target={wait}
            ltp={item.price}
            label={<T en={`Alert at ${money(wait)}`} bn={`${money(wait)}-এ এলে জানান`} />}
          />
        )}
      </div>
    </div>
  );
}

/** Today's move, small beside the price. */
function DayMove({ pct }: { pct: number | null }) {
  if (pct == null) return null;
  const tone = pct > 0 ? "blx-move--up" : pct < 0 ? "blx-move--down" : "";
  return <span className={`blx-move nums ${tone}`.trim()}>{`${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct).toFixed(1)}%`}</span>;
}

/**
 * One share on the Buy List, as its own card (2026-12-14, user: the page "looks
 * little noisy… need more separation border between the stocks… hard to grasp
 * this page as a list"; mockup https://claude.ai/artifact/M8gSdk6dKWwEiWtryWSGqN):
 * its place on today's list, the company with its code and business, today's
 * price and one line about the company. No price reading on the card (user,
 * 2026-12-15: the dots were "very complicated to understand"): the section
 * title says it, the sheet spells out the three checks in words. A labelled
 * "See why" (user, 2026-12-15: readers may miss that a card opens). A tap opens the share in a sheet (`onOpen`). `isStatic` = the
 * free share of the day in the Premium card: no number, the details open
 * under it instead of in a sheet.
 */
export default function BuyRow({
  item,
  n,
  onOpen,
  isStatic = false,
}: {
  item: BuyListItem;
  /** The share's place on today's list. */
  n?: number;
  onOpen?: () => void;
  isStatic?: boolean;
}) {
  const line = rowLine(item);
  const wait = item.label?.key === "wait";
  const biz = businessOf(item, sectorBn);
  const head = (
    <>
      {n != null && (
        <span className="blx-n nums" aria-hidden="true">
          {n}
        </span>
      )}
      <span className="blx-id">
        <span className="blx-name">
          {n != null && <span className="sr-only">{`${n}. `}</span>}
          {companyShort(item.name) || item.code}
        </span>
        <span className="blx-sub">
          <span>
            {item.code}
            <span aria-hidden="true"> · </span>
            <T en={biz.name.en} bn={biz.name.bn} />
          </span>
          {item.new && (
            <Tag tone="good">
              <T en="New" bn="নতুন" />
            </Tag>
          )}
          <PersonalMark code={item.code} />
        </span>
      </span>
      <span className="blx-price">
        <Money text={money(item.price)} />
        <DayMove pct={item.change_pct} />
      </span>
      {(line || !isStatic) && (
        <span className="blx-foot">
          {line ? (
            <span className={`blx-line${wait ? " blx-line--wait" : ""}`}>
              {!wait && <IconCheck size={12} />}
              <T en={line.en} bn={line.bn} />
            </span>
          ) : (
            <span />
          )}
          {!isStatic && (
            <span className="blx-why" aria-hidden="true">
              <T en="See why" bn="কারণ দেখুন" />
              <IconChevronRight size={16} />
            </span>
          )}
        </span>
      )}
    </>
  );
  if (isStatic) {
    return (
      <div id={`bl-${item.code}`} className="blx-row blx-row--static" data-label={item.label?.key}>
        <div className="blx-head" data-n={n != null ? "" : undefined}>
          {head}
        </div>
        <BuyRowPanel item={item} />
      </div>
    );
  }
  return (
    <li id={`bl-${item.code}`} className="blx-row" data-label={item.label?.key}>
      <button type="button" className="blx-head" data-n={n != null ? "" : undefined} aria-haspopup="dialog" onClick={onOpen}>
        {head}
      </button>
    </li>
  );
}
