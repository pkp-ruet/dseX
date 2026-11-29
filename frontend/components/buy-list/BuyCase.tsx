import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { IconArrowRight } from "@/components/ui/icons";
import { money } from "@/lib/formatters";
import type { BuyListItem } from "@/lib/buy-list";

/**
 * One share opened on the Buy List. Short on purpose (2026-11-30, user: "too
 * much explanation in buy list … user need own analysis in stock page to
 * decide"): why it is on the list in one or two sentences, then the stock
 * page's analysis, and for a "Wait" share a price alert at the price that ends
 * the wait. The price checks, numbers, dates and warnings live on the stock
 * page. No hooks of its own, so the free reader's share of the day and the
 * Premium list share it.
 */
export default function BuyCase({ item }: { item: BuyListItem }) {
  return (
    <div className="bl-case">
      <p className="bl-why">
        <T en={item.why.en} bn={item.why.bn} />
      </p>
      <div className="bl-acts">
        <Link prefetch={false} href={`/stock/${item.code}#ch-analysis`} className="btn-primary bl-read">
          <T en="Read our analysis before you decide" bn="সিদ্ধান্তের আগে আমাদের বিশ্লেষণ পড়ুন" />
          <IconArrowRight size={16} />
        </Link>
        {item.buy_below != null && (
          <BuyBelowAlert
            code={item.code}
            target={item.buy_below}
            ltp={item.price}
            label={<T en={`Alert at ${money(item.buy_below)}`} bn={`${money(item.buy_below)}-এ এলে জানান`} />}
          />
        )}
      </div>
    </div>
  );
}
