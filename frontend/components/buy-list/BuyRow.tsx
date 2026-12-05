"use client";

import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { PersonalMark } from "@/components/market-analysis/PersonalCodes";
import { IconArrowRight, IconChevronDown } from "@/components/ui/icons";
import Money from "@/components/ui/Money";
import TierPill from "@/components/ui/TierPill";
import { companyShort, money } from "@/lib/formatters";
import type { TierKey } from "@/lib/constants";
import { recordLine, voteCounts, type BuyListItem, type BuyRuler } from "@/lib/buy-list";
import type { BiText } from "@/lib/api";

const TIERS = new Set(["excellent", "good", "average", "weak"]);

const VOTE_WORD: Record<NonNullable<BuyRuler["vote"]>, BiText> = {
  cheap: { en: "cheap", bn: "সস্তা" },
  fair: { en: "fair", bn: "ন্যায্য" },
  dear: { en: "high", bn: "বেশি" },
};

/** The three price checks as three dots: green cheap, grey ring fair,
 *  amber high, dashed when a check can't read this share. */
export function PriceDots({ item }: { item: BuyListItem }) {
  const rulers = item.rulers ?? [];
  if (!rulers.length) return null;
  const { cheap, dear, read } = voteCounts(item);
  const en = `${cheap} of ${read} price checks say cheap${dear ? `, ${dear} high` : ""}`;
  const bn = `${read}টি দাম যাচাইয়ের ${cheap}টিতে সস্তা${dear ? `, ${dear}টিতে বেশি` : ""}`;
  return (
    <span className="blx-dots">
      <span className="blx-dots-row" aria-hidden="true">
        {rulers.map((r) => (
          <span key={r.key} className={`blx-dot blx-dot--${r.vote ?? "none"}`} />
        ))}
      </span>
      <T en={en} bn={bn} />
    </span>
  );
}

/** The row's one line: why now for a "Buy now" share, the price to wait for
 *  on a "Wait" share, else what stands out about the company (the section's
 *  heading already says the price is about fair). */
function rowLine(item: BuyListItem): BiText | null {
  const label = item.label;
  if (label?.key === "wait" && label.wait_for != null) {
    return {
      en: `Wait for ${money(label.wait_for)} or lower. Today ${money(item.price)}.`,
      bn: `${money(label.wait_for)} বা কমে কেনা ভালো। আজ ${money(item.price)}।`,
    };
  }
  if (label?.key === "now") return item.why_now ?? item.why_short ?? item.why;
  return item.why_short ?? item.why;
}

/** An opened share: today's price on the three checks, its record, then
 *  our analysis (and for a "Wait" share an alert at the price that ends the
 *  wait). */
export function BuyRowPanel({ item }: { item: BuyListItem }) {
  const record = recordLine(item);
  const wait = item.label?.key === "wait" ? item.label.wait_for : null;
  return (
    <div className="blx-panel">
      {(item.rulers ?? []).length > 0 && (
        <>
          <p className="blx-panel-k">
            <T en="Why we say this: today's price on our three checks" bn="কেন বলছি: আমাদের তিন যাচাইয়ে আজকের দাম" />
          </p>
          <ul className="blx-checks">
            {(item.rulers ?? []).map((r) => (
              <li key={r.key}>
                <span className={`blx-dot blx-dot--${r.vote ?? "none"}`} aria-hidden="true" />
                <span className="blx-check-name">
                  <T en={r.label.en} bn={r.label.bn} />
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
                <span className="blx-check-val nums">
                  <T en={r.value.en} bn={r.value.bn} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {record && (
        <p className="blx-record">
          <T en={record.en} bn={record.bn} />
        </p>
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
 * One share on the Buy List (2026-12-06): company, code · our group, today's
 * price, the three price checks as dots, and one line on why now. A tap
 * opens the panel in place. `static` = always open, not a button (the free
 * share of the day in the Premium card).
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
            {open ? <T en="Hide" bn="লুকান" /> : <T en="See why" bn="কেন দেখুন" />}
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
