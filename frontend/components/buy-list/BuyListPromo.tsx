"use client";

import BuyRow from "@/components/buy-list/BuyRow";
import { IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import PremiumCard, { PremiumTicks } from "@/components/premium/PremiumCard";
import { BUY_LIST_ANCHOR, placeShort, type BuyList } from "@/lib/buy-list";

const GETS = [
  { en: "Every share on the list, and why it's there", bn: "তালিকার প্রতিটি শেয়ার, আর কেন তালিকায় আছে" },
  { en: "How to buy each today: now, in parts, or wait for a price", bn: "আজ প্রতিটি কেনার উপায়: এখনই, ধাপে ধাপে, নাকি দাম কমার অপেক্ষায়" },
  { en: "The strong companies close to joining, and an alert when one comes in", bn: "তালিকার কাছাকাছি শক্তিশালী কোম্পানি, আর কোনোটি তালিকায় এলে অ্যালার্ট" },
];

/** Locked rows shown before "+ N more". */
const LOCKED_SHOWN = 5;

/**
 * The Buy List's one Premium card, for a reader without Premium (redone
 * 2026-11-22): today's free share first, open and complete ("Free today", a
 * different one each day, `free_pick`; no place number since 2026-11-27),
 * then the other shares as locked rows that show our group and where the
 * price sits in our fair range, never the name or the sector (a sector and a gap can give a name away: telecom
 * has three shares). Then what Premium shows, the price and one button.
 */
export default function BuyListPromo({ data }: { data: BuyList }) {
  const n = data.count;
  const example = data.items.find((i) => i.code === data.free_pick) ?? null;
  const locked = data.items.filter((i) => i !== example);
  const shown = locked.slice(0, LOCKED_SHOWN);
  const rest = locked.length - shown.length;
  const close = data.almost.length;

  return (
    <PremiumCard
      anchor={BUY_LIST_ANCHOR}
      area="buy-list"
      lock="buy-list"
      src="buy-list"
      track={{ count: n, variant: "v6" }}
      className="bl-promo"
      tag={{ en: "Buy List", bn: "কেনার তালিকা" }}
      title={
        n > 1 ? (
          <T
            en={`${n} strong companies made today's list, ${data.labels?.now ?? 0} at a good price now`}
            bn={`আজকের তালিকায় ${n}টি শক্তিশালী কোম্পানি, এখন ভালো দামে ${data.labels?.now ?? 0}টি`}
          />
        ) : n === 1 ? (
          <T en="One share made today's list" bn="আজকের তালিকায় একটি শেয়ার জায়গা পেয়েছে" />
        ) : (
          <T en="No share passes all three of our questions today." bn="আজ কোনো শেয়ার তিনটি মানদণ্ডের সবগুলোতে উত্তীর্ণ হয়নি।" />
        )
      }
      lead={
        n > 1 ? (
          <T
            en={`One opens free every day. Premium opens all ${n}: why each is here, and how to buy it today.`}
            bn={`প্রতিদিন একটি শেয়ার বিনা খরচে খোলা থাকে। প্রিমিয়ামে ${n}টিই খোলা: প্রতিটি কেন তালিকায়, আর আজ কীভাবে কিনবেন।`}
          />
        ) : n === 1 ? (
          <T
            en="Premium opens it: why it is here, and how to buy it today."
            bn="প্রিমিয়ামে এটি খোলা: কেন তালিকায়, আর আজ কীভাবে কিনবেন।"
          />
        ) : (
          <T
            en={`We check ${data.universe} companies after every close. When shares pass, Premium shows each one, why it is there and how to buy it.`}
            bn={`প্রতিদিন লেনদেন শেষে ${data.universe}টি কোম্পানির মূল্যায়ন করা হয়। কোনো শেয়ার উত্তীর্ণ হলে প্রিমিয়ামে দেখা যাবে সেটি কোনটি, কেন তালিকায়, আর কীভাবে কিনবেন।`}
          />
        )
      }
      cta={{ en: "See the whole list", bn: "পুরো তালিকা দেখুন" }}
      context={{
        label: { en: "Buy List", bn: "কেনার তালিকা" },
        stakes: [{ en: `${n} shares passed every question today`, bn: `আজ ${n}টি শেয়ার সব মানদণ্ডে উত্তীর্ণ` }],
      }}
    >
      {example && (
        <>
          <p className="bl-ex-tag">
            <T
              en="Free today · a different share opens every day"
              bn="আজ ফ্রি · প্রতিদিন আলাদা একটি শেয়ার খোলা থাকে"
            />
          </p>
          <div className="bl-pr-free">
            <BuyRow item={example} open isStatic />
          </div>
        </>
      )}
      {shown.length > 0 && (
        <>
          <p className="sp-k bl-pr-k">
            {example ? (
              <T en={`The other ${locked.length}`} bn={`বাকি ${locked.length}টি`} />
            ) : (
              <T en="Today's list" bn="আজকের তালিকা" />
            )}
          </p>
          <ol className="bl-pr-list">
            {shown.map((i) => (
              <li key={i.code} className="bl-mk">
                <span className="bl-mk-id">
                  <span className="bl-mk-bar" style={{ width: `${45 + ((i.rank * 13) % 40)}%` }} aria-hidden="true" />
                  <span className="bl-mk-group">
                    <T en={i.group.en} bn={i.group.bn} />
                  </span>
                </span>
                <span className="bl-mk-gap nums">
                  {i.label ? (
                    <T en={i.label.word.en} bn={i.label.word.bn} />
                  ) : i.place ? (
                    <T en={placeShort(i.place).en} bn={placeShort(i.place).bn} />
                  ) : (
                    i.margin_pct != null && i.margin_pct >= 1 && <T en={`${i.margin_pct}% under`} bn={`${i.margin_pct}% কম`} />
                  )}
                  <span className="bl-mk-lock" aria-hidden="true">
                    <IconLock size={16} />
                  </span>
                </span>
                <span className="sr-only">
                  <T en="Company hidden, shown with Premium" bn="কোম্পানির নাম প্রিমিয়ামে দেখা যাবে" />
                </span>
              </li>
            ))}
          </ol>
          {(rest > 0 || close > 0) && (
            <p className="bl-pr-more">
              <T
                en={[rest > 0 ? `+ ${rest} more on the list` : "", close > 0 ? `${close} strong companies close to joining` : ""]
                  .filter(Boolean)
                  .join(" · ")}
                bn={[rest > 0 ? `তালিকায় আরও ${rest}টি` : "", close > 0 ? `আরও ${close}টি শক্তিশালী কোম্পানি তালিকার কাছাকাছি` : ""]
                  .filter(Boolean)
                  .join(" · ")}
              />
            </p>
          )}
        </>
      )}
      <PremiumTicks items={GETS} />
    </PremiumCard>
  );
}
