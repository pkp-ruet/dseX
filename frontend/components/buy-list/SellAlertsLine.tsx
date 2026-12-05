"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconChevronRight, IconCrown } from "@/components/ui/icons";
import { useAuth } from "@/context/AuthContext";
import { apiGetNotifications, type NotificationItem } from "@/lib/api";

const WEEK_MS = 7 * 86_400_000;

/**
 * The selling half of Signals (2026-12-05, the four-jobs plan): under the Buy
 * List, the sell alerts on the reader's own shares from the last 7 days.
 * Free readers see how many (THE Premium line: a count, never which share);
 * Premium readers see each one, opening the share on their portfolio. Nothing
 * for a guest or a reader with no alert this week. Styles `bl-sell*` in
 * app/styles/buy-list.css.
 */
export default function SellAlertsLine() {
  const { isLoggedIn } = useAuth();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [premium, setPremium] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    let live = true;
    apiGetNotifications()
      .then((f) => {
        if (!live) return;
        const cut = Date.now() - WEEK_MS;
        setItems(f.items.filter((i) => i.kind === "sell" && new Date(i.at).getTime() >= cut));
        setPremium(Boolean(f.premium));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isLoggedIn]);

  if (!isLoggedIn || !items || items.length === 0) return null;
  const n = items.length;

  if (!premium) {
    return (
      <Link href="/premium?src=buy-list-sell" className="bl-sell bl-sell--lock" data-card="buy-list-sell">
        <IconCrown size={16} />
        <span>
          <b>
            <T
              en={`${n} sell ${n === 1 ? "alert" : "alerts"} on your shares this week`}
              bn={`এ সপ্তাহে আপনার শেয়ারে ${n}টি বিক্রির সতর্কতা`}
            />
          </b>
          <T
            en=" Premium shows which share, what we saw and the ways to handle it."
            bn=" কোন শেয়ার, আমরা কী দেখেছি আর কীভাবে সামলানো যায়, তা প্রিমিয়ামে।"
          />
        </span>
        <IconChevronRight size={16} />
      </Link>
    );
  }

  return (
    <section className="bl-sell" aria-labelledby="bl-sell-t">
      <h2 id="bl-sell-t" className="bl-sell-h">
        <T
          en={`${n} sell ${n === 1 ? "alert" : "alerts"} on your shares this week`}
          bn={`এ সপ্তাহে আপনার শেয়ারে ${n}টি বিক্রির সতর্কতা`}
        />
      </h2>
      <ul className="bl-sell-list">
        {items.slice(0, 3).map((i) => (
          <li key={i.id}>
            <Link href={i.url} className="bl-sell-row" data-tone={i.level}>
              <span className="bl-sell-dot" aria-hidden="true" />
              <span className="bl-sell-t">
                <T en={i.title_en} bn={i.title_bn || i.title_en} />
              </span>
              <IconChevronRight size={16} />
            </Link>
          </li>
        ))}
      </ul>
      {n > 3 && (
        <Link href="/notifications" className="bl-sell-all">
          <T en={`All ${n} in Updates`} bn={`আপডেটে সব ${n}টি`} />
        </Link>
      )}
    </section>
  );
}
