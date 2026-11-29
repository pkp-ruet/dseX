import BuyCase from "@/components/buy-list/BuyCase";
import { T } from "@/components/i18n/T";
import { PersonalMark } from "@/components/market-analysis/PersonalCodes";
import { companyShort, money } from "@/lib/formatters";
import { sectorBn } from "@/lib/bn";
import type { BuyListItem } from "@/lib/buy-list";

/** The price that ends the wait, for a "Wait" share only; else null. */
function waitFor(item: BuyListItem): number | null {
  const { price, label } = item;
  if (price == null) return null;
  if (label) return label.key === "wait" ? label.wait_for ?? null : null;
  // An older backend: no label, only the buy price.
  return item.buy_below != null && price > item.buy_below ? item.buy_below : null;
}

/**
 * A row's one line under the company (2026-11-30): a "Wait" share says the
 * price to wait for; every other share says in a few words why it is here.
 * No warning tags or caveats on the list: the stock page's analysis says them.
 */
export function RowLine({ item }: { item: BuyListItem }) {
  const wait = waitFor(item);
  if (wait != null) {
    return (
      <span className="bl-st bl-st--wait nums">
        <T en={`Wait for ${money(wait)} or lower`} bn={`${money(wait)} বা কমে কেনা ভালো`} />
      </span>
    );
  }
  const reason = item.why_short ?? (item.why_short === undefined ? item.why : null);
  return reason ? (
    <span className="bl-reason">
      <T en={reason.en} bn={reason.bn} />
    </span>
  ) : null;
}

/** The free share of the day in the Premium card: company, how to buy it
 *  today, one line, then the short case. */
export function BuyRowOpen({ item }: { item: BuyListItem }) {
  return (
    <>
      <div className="bl-head bl-head--static">
        <span className="bl-id">
          <span className="bl-name">{companyShort(item.name) || item.code}</span>
          <span className="bl-sub">
            {item.code}
            {item.sector && (
              <>
                <span aria-hidden="true"> · </span>
                <T en={item.sector} bn={item.sector_bn || sectorBn(item.sector)} />
              </>
            )}
            <PersonalMark code={item.code} />
          </span>
        </span>
        <span className="bl-gap nums">
          {item.label && (
            <b className={`bl-gap-w${item.label.key === "now" ? "" : " is-plain"}`}>
              <T en={item.label.word.en} bn={item.label.word.bn} />
            </b>
          )}
          <T en={`Today ${money(item.price)}`} bn={`আজ ${money(item.price)}`} />
        </span>
        <span className="bl-status">
          <RowLine item={item} />
        </span>
      </div>
      <BuyCase item={item} />
    </>
  );
}
