import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import { T } from "@/components/i18n/T";
import { DateTile } from "@/components/dividend-calendar/DateGroup";
import { dayShort } from "@/components/dividend-calendar/dates";
import { IconAlert, IconArrowRight, IconCheck } from "@/components/ui/icons";
import { money } from "@/lib/formatters";
import { cashWords, tradeWords, type BuyListItem, type BuyListNext } from "@/lib/buy-list";

const TONE: Record<string, string> = { good: "text-positive", neutral: "text-text-main", watch: "text-watch" };

const VOTE_TONE: Record<string, string> = { cheap: "text-positive", fair: "text-text-main", dear: "text-watch" };

/**
 * Today's price, read three ways (2026-11-29): our fair range, its own usual
 * price for its profit and the cash it pays, each with its word. The label
 * and its line on top; a "Wait" share ends with the price that ends the wait.
 * Read top to bottom, no key needed.
 */
function PriceChecks({ item }: { item: BuyListItem }) {
  const { label, rulers, fair } = item;
  if (!label || !rulers?.length) return null;
  return (
    <div className="bl-lad">
      <p className="bl-k">
        <T en="Today's price, read three ways" bn="আজকের দাম, তিনভাবে দেখা" />
      </p>
      <p className={`bl-pc-label bl-pc-label--${label.key}`}>
        <b>
          <T en={label.word.en} bn={label.word.bn} />
        </b>
        <T en={label.line.en} bn={label.line.bn} />
      </p>
      <dl className="bl-facts">
        {rulers.map((r) => (
          <div key={r.key} className="bl-fact">
            <dt>
              <T en={r.label.en} bn={r.label.bn} />
            </dt>
            <dd className={r.vote ? VOTE_TONE[r.vote] : "text-text-muted"}>
              <T en={r.word.en} bn={r.word.bn} />
              <small className="bl-pc-val">
                <T en={r.value.en} bn={r.value.bn} />
              </small>
            </dd>
          </div>
        ))}
      </dl>
      {fair?.sure && (
        <p className="bl-lad-sure">
          <T en={fair.sure.line.en} bn={fair.sure.line.bn} />
        </p>
      )}
    </div>
  );
}

/** Four plain numbers besides the price: the company, profit, cash dividend
 *  and how much trades on a normal day. Numbers only (2026-11-22): the
 *  sentences under each live on the stock page's analysis. */
function GoodToKnow({ item }: { item: BuyListItem }) {
  const facts = item.facts.filter((f) => f.key !== "price");
  const trade = item.trading_mn != null ? tradeWords(item.trading_mn) : null;
  if (!facts.length && !trade) return null;
  return (
    <div>
      <p className="bl-k">
        <T en="Good to know" bn="জেনে রাখুন" />
      </p>
      <dl className="bl-facts">
        {facts.map((f) => (
          <div key={f.key} className="bl-fact">
            <dt>
              <T en={f.label.en} bn={f.label.bn} />
            </dt>
            <dd className={TONE[f.tone] ?? ""}>
              <T en={f.value.en} bn={f.value.bn} />
            </dd>
          </div>
        ))}
        {trade && (
          <div className="bl-fact">
            <dt>
              <T en="Trades a day" bn="দিনে লেনদেন" />
            </dt>
            <dd>
              <T en={trade.en} bn={trade.bn} />
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function NextRow({ n }: { n: BuyListNext }) {
  const d = dayShort(n.date);
  if (n.kind === "results") {
    const fallback = n.months
      ? { en: `Results for the last ${n.months} months.`, bn: `শেষ ${n.months} মাসের আর্থিক ফল।` }
      : { en: "Its next results.", bn: "পরের আর্থিক ফল।" };
    const line = n.line ?? fallback;
    return (
      <li className="bl-nx">
        <DateTile iso={n.date} small soon />
        <p>
          <b>
            <T en={`Results due ${d.en}`} bn={`আর্থিক ফল আসবে ${d.bn}`} />
          </b>
          <T en={line.en} bn={line.bn} />
        </p>
      </li>
    );
  }
  const r = dayShort(n.record_date);
  const cash = cashWords(n.cash_ps);
  return (
    <li className="bl-nx">
      <DateTile iso={n.date} small soon />
      <p>
        <b>
          <T en={`Last day to buy for its dividend: ${d.en}`} bn={`ডিভিডেন্ড পেতে কেনার শেষ দিন: ${d.bn}`} />
        </b>
        <T
          en={`Buy by then to get ${cash} a share, before tax. Record date ${r.en}.`}
          bn={`এ দিনের মধ্যে কিনলে শেয়ারপ্রতি ${cash} পাবেন, কর কাটার আগে। রেকর্ড ডেট ${r.bn}।`}
        />
      </p>
    </li>
  );
}

/**
 * One share opened on the Buy List (shortened 2026-11-22; price read three
 * ways since 2026-11-29): a note when it traded too little at the last close,
 * why it is here (its record), today's price read three ways beside four plain
 * numbers, the dates coming up, ONE line on the thing to watch, then the full
 * analysis and, for a "Wait" share, a price alert at the price that ends the
 * wait. No hooks of its own, so the free reader's share
 * of the day and the Premium list share it.
 */
export default function BuyCase({ item }: { item: BuyListItem }) {
  const since = item.since ? dayShort(item.since, false) : null;
  const more = item.watch?.more ?? 0;
  const tone = item.watch?.level === "red" ? " bl-watch--red" : item.watch?.level === "note" ? " bl-watch--note" : "";
  return (
    <div className="bl-case">
      {item.grace && (
        <p className="bl-note-line bl-note-line--watch">
          <T en={item.grace.en} bn={item.grace.bn} />
        </p>
      )}

      <div>
        <p className="bl-k">
          <T en="Why it's here" bn="কেন তালিকায়" />
        </p>
        <p className="bl-why">
          <T en={item.why.en} bn={item.why.bn} />
        </p>
      </div>

      <div className="bl-case-grid">
        <PriceChecks item={item} />
        <GoodToKnow item={item} />
      </div>

      {item.next.length > 0 && (
        <div>
          <p className="bl-k">
            <T en="Coming up" bn="সামনে যা আছে" />
          </p>
          <ul className="bl-next">
            {item.next.map((n) => (
              <NextRow key={`${n.kind}-${n.date}`} n={n} />
            ))}
          </ul>
        </div>
      )}

      {item.watch ? (
        <p className={`bl-watch${tone}`}>
          <span className="bl-watch-ic" aria-hidden="true">
            <IconAlert size={13} />
          </span>
          <span>
            <T en={item.watch.en} bn={item.watch.bn} />
            {more > 0 && (
              <T
                en={` Its stock page lists ${more} more smaller thing${more > 1 ? "s" : ""}.`}
                bn={` এর স্টক পেজে আরও ${more}টি ছোট বিষয় আছে।`}
              />
            )}
          </span>
        </p>
      ) : (
        <p className="bl-watch bl-watch--ok">
          <span className="bl-watch-ic" aria-hidden="true">
            <IconCheck size={13} />
          </span>
          <span>
            <T en="No warnings on its stock page today." bn="আজ এর স্টক পেজে কোনো সতর্কতা নেই।" />
          </span>
        </p>
      )}

      <div className="bl-acts">
        <Link prefetch={false} href={`/stock/${item.code}#ch-analysis`} className="btn-primary bl-read">
          <T en="Read our full analysis" bn="আমাদের পুরো বিশ্লেষণ পড়ুন" />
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
      {since && (
        <p className="bl-since">
          <T en={`On the list since ${since.en}`} bn={`তালিকায় আছে ${since.bn} থেকে`} />
        </p>
      )}
    </div>
  );
}
