"use client";

import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { PersonalMark } from "@/components/market-analysis/PersonalCodes";
import { dayShort } from "@/components/dividend-calendar/dates";
import { DateTile } from "@/components/dividend-calendar/DateGroup";
import { IconArrowRight, IconCheck, IconChevronDown } from "@/components/ui/icons";
import Money from "@/components/ui/Money";
import TierPill from "@/components/ui/TierPill";
import { companyShort, money } from "@/lib/formatters";
import type { TierKey } from "@/lib/constants";
import { CHECKS, CHECK_WORD } from "@/lib/rank-groups";
import { recordLine, voteCounts, type BuyListItem, type BuyListNext, type BuyRuler } from "@/lib/buy-list";
import type { BiText } from "@/lib/api";

const TIERS = new Set(["excellent", "good", "average", "weak"]);

const VOTE_WORD: Record<NonNullable<BuyRuler["vote"]>, BiText> = {
  cheap: { en: "cheap", bn: "সস্তা" },
  fair: { en: "fair", bn: "ন্যায্য" },
  dear: { en: "high", bn: "বেশি" },
};

/** The three price checks as three dots: green cheap, grey ring fair,
 *  amber high, dashed when a check can't read this share. `bare` = the dots
 *  alone (the opened share's price block says the rest). */
export function PriceDots({ item, bare = false }: { item: BuyListItem; bare?: boolean }) {
  const rulers = item.rulers ?? [];
  if (!rulers.length) return null;
  const { cheap, dear, read } = voteCounts(item);
  const en = `Price: ${cheap} of ${read} checks say cheap${dear ? `, ${dear} high` : ""}`;
  const bn = `দাম: ${read}টি মানদণ্ডের ${cheap}টিতে সস্তা${dear ? `, ${dear}টিতে বেশি` : ""}`;
  return (
    <span className="blx-dots">
      <span className="blx-dots-row" aria-hidden="true">
        {rulers.map((r) => (
          <span key={r.key} className={`blx-dot blx-dot--${r.vote ?? "none"}`} />
        ))}
      </span>
      {bare ? (
        <span className="sr-only">
          <T en={en} bn={bn} />
        </span>
      ) : (
        <T en={en} bn={bn} />
      )}
    </span>
  );
}

/** The four business checks as four small dots beside the group word: the
 *  ranking's colours (green strong, open ring fair, red weak, dashed not
 *  measured). The words are for screen readers and the tooltip. */
function CheckMarks({ item }: { item: BuyListItem }) {
  const checks = item.checks;
  if (!checks || !Object.keys(checks).length) return null;
  const words = CHECKS.map(({ key, label }) => {
    const w = checks[key];
    const word = w ? CHECK_WORD[w] : { en: "not measured", bn: "মাপা হয়নি" };
    return { key, w, en: `${label.en} ${word.en}`, bn: `${label.bn} ${word.bn}` };
  });
  const title = words.map((x) => x.en).join(" · ");
  return (
    <span className="blx-chk" title={title}>
      {words.map((x) => (
        <i key={x.key} data-w={x.w ?? "none"} aria-hidden="true" />
      ))}
      <span className="sr-only">
        <T en={words.map((x) => x.en).join(", ")} bn={words.map((x) => x.bn).join(", ")} />
      </span>
    </span>
  );
}

/** The row's one line: the price to wait for on a "Wait" share, else what
 *  stands out about the company (2026-12-06: the business, never the price;
 *  the price is the dots under it). An older backend: the old reasons. */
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
 *  analysis (and for a "Wait" share an alert at the price that ends the wait). */
export function BuyRowPanel({ item }: { item: BuyListItem }) {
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
              const word = w ? CHECK_WORD[w] : { en: "Not measured", bn: "মাপা হয়নি" };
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

      {rulers.length > 0 && (
        <section className="blx-blk" aria-label="Today's price">
          <div className="blx-blk-h">
            <h4>
              <T en="Today's price" bn="আজকের দাম" />
            </h4>
            <PriceDots item={item} bare />
          </div>
          {priceLine && (
            <p className="blx-blk-line">
              <T en={priceLine.en} bn={priceLine.bn} />
            </p>
          )}
          <ul className="blx-checks">
            {rulers.map((r) => (
              <li key={r.key}>
                <span className={`blx-dot blx-dot--${r.vote ?? "none"}`} aria-hidden="true" />
                <span className="blx-check-name">
                  <T en={r.label.en} bn={r.label.bn} />
                  <span className="blx-check-val nums">
                    {" · "}
                    <T en={r.value.en} bn={r.value.bn} />
                  </span>
                </span>
                <span className={`blx-check-word blx-check-word--${r.vote ?? "none"}`}>
                  <T en={r.word.en} bn={r.word.bn} />
                  {r.vote && (
                    <span className="sr-only">
                      {" "}
                      (<T en={VOTE_WORD[r.vote].en} bn={VOTE_WORD[r.vote].bn} />)
                    </span>
                  )}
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

/**
 * One share on the Buy List (2026-12-06): company and today's price; code,
 * our group and its four business checks as dots; one line about the
 * business; the three price checks as dots. A tap opens the panel in place.
 * `static` = always open, not a button (the free share of the day in the
 * Premium card).
 */
export default function BuyRow({
  item,
  open,
  onToggle,
  isStatic = false,
}: {
  item: BuyListItem;
  open: boolean;
  onToggle?: () => void;
  isStatic?: boolean;
}) {
  const line = rowLine(item);
  const tier = item.tier && TIERS.has(item.tier) ? (item.tier as TierKey) : null;
  const wait = item.label?.key === "wait";
  const head = (
    <>
      <span className="blx-top">
        <span className="blx-id">
          <span className="blx-name">{companyShort(item.name) || item.code}</span>
          <span className="blx-sub">
            <span className="blx-code">{item.code}</span>
            {tier && <TierPill tier={tier} />}
            <CheckMarks item={item} />
            <PersonalMark code={item.code} />
          </span>
        </span>
        <span className="blx-price">
          <Money text={money(item.price)} />
        </span>
      </span>
      {line && (
        <span className={`blx-line${wait ? " blx-line--wait" : ""}`}>
          <T en={line.en} bn={line.bn} />
        </span>
      )}
      <span className="blx-foot">
        <PriceDots item={item} />
        {!isStatic && (
          <span className="blx-why">
            {open ? <T en="Hide" bn="লুকান" /> : <T en="See why" bn="কারণ দেখুন" />}
            <span className="blx-why-ic">
              <IconChevronDown size={16} />
            </span>
          </span>
        )}
      </span>
    </>
  );
  return (
    <div id={`bl-${item.code}`} className="blx-row" data-open={open || isStatic ? "" : undefined}>
      {isStatic ? (
        <div className="blx-head">{head}</div>
      ) : (
        <button
          type="button"
          className="blx-head"
          aria-expanded={open}
          onClick={onToggle}
        >
          {head}
        </button>
      )}
      {(open || isStatic) && <BuyRowPanel item={item} />}
    </div>
  );
}
