"use client";

import { PremiumGo } from "@/components/premium/FreeWeek";
import { useEffect, useState } from "react";
import Link from "@/components/ui/Link";
import { IconChevronRight, IconLock } from "@/components/ui/icons";
import { T } from "@/components/i18n/T";
import { apiGetReadShares } from "@/lib/api";
import { shortDay, type ReadShare } from "@/lib/last-read";
import { PREMIUM_PATH, usePremium } from "@/lib/premium";
import { trackEvent } from "@/lib/track";

/**
 * "Shares you read" (2026-11-30, the stock analysis plan, step 4): the shares
 * a reader keeps opening and doesn't own or watch (opened on 2+ days in 60,
 * or once in the last 14), each with what changed in our analysis since
 * their last look before today. Our group is free; the changes are counted
 * for a reader without Premium and listed with it (screen-only). A reason to
 * come back that isn't about their own money. `#read` (the read-share note
 * and the Friday letter open here). On Updates since 2026-12-06 (the
 * watchlist became a plain price list); the backend already leaves out the
 * shares they own or watch.
 */
export default function SharesYouRead({ exclude }: { exclude?: Set<string> }) {
  // Our analysis is the judgement layer: the 7-day taste doesn't open it.
  const { isPremium: premium } = usePremium();
  const [items, setItems] = useState<ReadShare[] | null>(null);
  useEffect(() => {
    let gone = false;
    apiGetReadShares()
      .then((r) => {
        if (!gone) setItems(r.items ?? []);
      })
      .catch(() => {
        if (!gone) setItems([]);
      });
    return () => {
      gone = true;
    };
  }, []);

  const rows = (items ?? []).filter((r) => !exclude?.has(r.code));
  const changed = rows.filter((r) => r.changes.length > 0).length;
  useEffect(() => {
    if (!premium && changed > 0) trackEvent("premium_lock_view", { area: "notifications", lock: "shares-you-read", n: changed });
  }, [premium, changed]);
  if (rows.length === 0) return null;

  return (
    <section id="read" className="my-grp stock-anchor" aria-labelledby="my-read-h">
      <div className="my-grp-h">
        <h2 id="my-read-h">
          <T en="Shares you read" bn="আপনার পড়া শেয়ার" />
          <span className="my-grp-n">{rows.length}</span>
        </h2>
        <span className="my-grp-note">
          {changed > 0 ? (
            <T
              en={`Our analysis changed on ${changed} since you last looked`}
              bn={`শেষবার দেখার পর ${changed}টিতে আমাদের বিশ্লেষণ বদলেছে`}
            />
          ) : (
            <T en="Nothing changed since you last looked" bn="শেষবার দেখার পর কিছু বদলায়নি" />
          )}
        </span>
      </div>
      <ul className="soft-card my-list">
        {rows.map((r) => {
          const d = shortDay(r.last);
          const n = r.changes.length;
          return (
            <li key={r.code} className="my-item">
              <Link href={`/stock/${r.code}#ch-analysis`} className="my-row my-read" data-card="my-read">
                <span className="my-who">
                  <span className="my-name">{r.name ?? r.code}</span>
                  <span className="my-sub">
                    <span className="my-code">{r.code}</span>
                    {r.group && (
                      <>
                        {" · "}
                        <T en={r.group.en} bn={r.group.bn} />
                      </>
                    )}
                    {" · "}
                    <T en={`last looked ${d.en}`} bn={`শেষবার দেখেছেন ${d.bn}`} />
                  </span>
                  {n > 0 && premium && (
                    <ul className="my-read-ch">
                      {r.changes.slice(0, 2).map((c, i) => (
                        <li key={i} data-tone={c.tone}>
                          <T en={c.text.en} bn={c.text.bn} />
                        </li>
                      ))}
                      {n > 2 && (
                        <li className="my-read-more">
                          <T en={`and ${n - 2} more`} bn={`আরও ${n - 2}টি`} />
                        </li>
                      )}
                    </ul>
                  )}
                  {n > 0 && !premium && (
                    <span className="my-read-lock">
                      <IconLock size={12} />
                      <T en={`${n} ${n === 1 ? "change" : "changes"} since you looked`} bn={`দেখার পর ${n}টি বদল`} />
                    </span>
                  )}
                </span>
                <span className="my-go" aria-hidden>
                  <IconChevronRight size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {!premium && changed > 0 && (
        <div className="my-read-foot">
          <p>
            <T
              en="Premium shows what changed on each one, and tells you when our view of a share you read changes."
              bn="প্রতিটি শেয়ারে কী বদলেছে, প্রিমিয়াম তা দেখায়। আপনার পড়া শেয়ারে আমাদের মূল্যায়ন বদলালে জানিয়েও দেয়।"
            />
          </p>
          <PremiumGo
            src="shares-you-read"
            href={`${PREMIUM_PATH}?src=shares-you-read#pay`}
            short
            size="sm"
            onClick={() => trackEvent("premium_lock_tap", { area: "notifications", lock: "shares-you-read", n: changed })}
          >
            <T en="See what changed" bn="কী বদলেছে, দেখুন" />
          </PremiumGo>
        </div>
      )}
    </section>
  );
}
