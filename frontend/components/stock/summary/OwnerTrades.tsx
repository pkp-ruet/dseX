import { T } from "@/components/i18n/T";
import { DateT, tx } from "@/components/stock/report/fmt";
import type { Bi, InsiderTrade, OwnersSection } from "@/lib/stock-report";

const MAX_ROWS = 6;

/** "17.5", "2.25": at most two decimals, no trailing zeros. */
const trim = (x: number) => String(Number(x.toFixed(x >= 10 ? 1 : 2)));

/** A count in lakh / crore: "17.5 lakh", "1.2 crore", "45,000". */
function lakhs(n: number): Bi {
  if (n >= 1e7) return { en: `${trim(n / 1e7)} crore`, bn: `${trim(n / 1e7)} কোটি` };
  if (n >= 1e5) return { en: `${trim(n / 1e5)} lakh`, bn: `${trim(n / 1e5)} লাখ` };
  const s = Math.round(n).toLocaleString("en-US");
  return { en: s, bn: s };
}

function Row({ t }: { t: InsiderTrade }) {
  const n = lakhs(t.shares);
  const v = t.value_mn != null && t.value_mn > 0 ? lakhs(t.value_mn * 1e6) : null;
  const role = { en: t.role.en.charAt(0).toLowerCase() + t.role.en.slice(1), bn: t.role.bn };
  return (
    <li>
      <span className="otr-side" data-side={t.side}>
        {t.side === "buy" ? <T en="Bought" bn="কিনেছেন" /> : <T en="Sold" bn="বিক্রি করেছেন" />}
      </span>
      <div>
        <b className="nums">
          <T en={`${n.en} shares`} bn={`${n.bn} শেয়ার`} />
          {v && <T en={` · about ৳${v.en}`} bn={` · প্রায় ৳${v.bn}`} />}
        </b>
        <p>
          {t.name ? <T en={`${t.name}, ${role.en}`} bn={`${t.name}, ${role.bn}`} /> : tx(t.role)}
          {" · "}
          {t.status === "done" && t.done ? (
            <>
              <T en="done " bn="সম্পন্ন " />
              <DateT iso={t.done} />
            </>
          ) : (
            <>
              <T en="announced " bn="ঘোষণা " />
              <DateT iso={t.declared} />
              <T en=", not done yet" bn=", এখনো সম্পন্ন হয়নি" />
            </>
          )}
        </p>
      </div>
    </li>
  );
}

/**
 * Directors buying and selling (2026-12-14, user: "build all but 4" on
 * https://claude.ai/artifact/23ZpNruT42iKWVSAPwRuW2): the trades the people
 * who run the company announced to DSE in the last 12 months, each paired with
 * its "done" notice (`stock_report` owners section), and how the founders'
 * share moved. Free: these are public DSE notices, like the rest of Updates.
 */
export default function OwnerTrades({ owners }: { owners: OwnersSection | undefined }) {
  const trades = owners?.trades ?? [];
  if (!owners || !trades.length) return null;
  const founders = (owners.trend ?? []).find((g) => g.group.en === "Founders and directors");
  const moved = founders && Math.abs(founders.to_pct - founders.from_pct) >= 0.1 ? founders : null;
  return (
    <section className="st-card" aria-labelledby="otr-t" id="owner-trades">
      <h2 id="otr-t" className="st-h">
        <T en="Directors buying and selling" bn="পরিচালকদের শেয়ার কেনাবেচা" />
      </h2>
      {owners.headline && <p className="pv-say">{tx(owners.headline)}</p>}
      <ul className="otr">
        {trades.slice(0, MAX_ROWS).map((t, i) => (
          <Row key={i} t={t} />
        ))}
      </ul>
      {moved && (
        <p className="otr-own">
          <T
            en={`Founders and directors now own ${moved.to_pct.toFixed(1)}% of the company, ${moved.to_pct > moved.from_pct ? "up" : "down"} from ${moved.from_pct.toFixed(1)}% on `}
            bn={`উদ্যোক্তা-পরিচালকদের হাতে এখন কোম্পানির ${moved.to_pct.toFixed(1)}% শেয়ার; `}
          />
          <DateT iso={moved.from_date} />
          <T en="." bn={` তারিখে ছিল ${moved.from_pct.toFixed(1)}%।`} />
        </p>
      )}
      <p className="pv-note">
        <T en="From the company's notices to DSE in the last 12 months." bn="গত 12 মাসে ডিএসইতে কোম্পানির দেওয়া ঘোষণা থেকে।" />
      </p>
    </section>
  );
}
