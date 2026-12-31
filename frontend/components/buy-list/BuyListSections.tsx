"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/ui/Link";
import Sheet from "@/components/ui/Sheet";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import BuyRow, { BuyRowPanel } from "@/components/buy-list/BuyRow";
import { T } from "@/components/i18n/T";
import { IconInfo } from "@/components/ui/icons";
import { companyShort, money } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import { type BuyLabelKey, type BuyList, type BuyListItem } from "@/lib/buy-list";
import { apiGetBuyListTies, type BiText, type BuyListTie } from "@/lib/api";
import { hashId } from "@/lib/safe";
import { usePremium } from "@/lib/premium";
import { saveWalk } from "@/lib/share-walk";

const SECTIONS: { key: BuyLabelKey; id: string; title: BiText; line: BiText }[] = [
  {
    key: "now",
    id: "bl-now",
    title: { en: "Good price now", bn: "এখন ভালো দাম" },
    line: {
      en: "The price looks good on our checks today.",
      bn: "আজ আমাদের মূল্যায়নে দাম ভালো।",
    },
  },
  {
    key: "parts",
    id: "bl-parts",
    title: { en: "Buy slowly", bn: "ধীরে কিনুন" },
    line: {
      en: "About fair on our price checks. Buying a part now and the rest over a few months is safer than all at once.",
      bn: "দামের মূল্যায়নে মোটামুটি ন্যায্য। একবারে সব না কিনে এখন কিছুটা, বাকিটা কয়েক মাসে কেনাই বেশি নিরাপদ।",
    },
  },
  {
    key: "wait",
    id: "bl-wait",
    title: { en: "Wait for the price", bn: "দাম কমার অপেক্ষা" },
    line: {
      en: "Strong companies, but the price is high today. Each shows the price that ends the wait.",
      bn: "শক্তিশালী কোম্পানি, তবে আজ দাম বেশি। প্রতিটির পাশে কেনার উপযোগী দাম দেওয়া আছে।",
    },
  },
];

/** The list's order: by label, the backend's order inside each. */
function ordered(items: BuyListItem[]): BuyListItem[] {
  const at = (i: BuyListItem) => SECTIONS.findIndex((s) => s.key === (i.label?.key ?? "parts"));
  return [...items].sort((a, b) => at(a) - at(b));
}

/** A "Wait" share as a short card: its place, the company, today's price,
 *  the price that ends the wait and an alert there. The name opens the sheet. */
function WaitRow({ item, n, onOpen }: { item: BuyListItem; n: number; onOpen: () => void }) {
  const w = item.label?.wait_for ?? null;
  return (
    <li id={`bl-${item.code}`} className="blx-row blx-wait" data-label="wait">
      <span className="blx-n nums" aria-hidden="true">
        {n}
      </span>
      <span className="blx-id">
        <button type="button" className="blx-name blx-name-btn" aria-haspopup="dialog" onClick={onOpen}>
          <span className="sr-only">{`${n}. `}</span>
          {companyShort(item.name) || item.code}
        </button>
        <span className="blx-sub nums">
          {item.code}
          <span aria-hidden="true"> · </span>
          <T en={`today ${money(item.price)}`} bn={`আজ ${money(item.price)}`} />
        </span>
      </span>
      {w != null && (
        <>
          <span className="blx-wait-at nums">
            <small>
              <T en="Buy under" bn="এর নিচে কিনুন" />
            </small>
            <b>{money(w)}</b>
          </span>
          <BuyBelowAlert code={item.code} target={w} ltp={item.price} compact />
        </>
      )}
    </li>
  );
}

/**
 * The Buy List (2026-12-14, user: "it's hard to grasp this page as a list";
 * mockup https://claude.ai/artifact/M8gSdk6dKWwEiWtryWSGqN): one numbered list
 * read top to bottom, no tabs or folds (user: a switch "makes list complicated
 * and confusing"). The three labels are plain section titles and the numbers
 * run on through them; each share is its own card and opens in a sheet. No
 * filter (user removed the business chips): every card names its business.
 * "Wait" shares are short cards and end the list ("Close, not yet" removed,
 * user 2026-12-15).
 * `#bl-CODE` opens that share, `#bl-now` / `#bl-parts` / `#bl-wait` are the
 * section anchors.
 */
export default function BuyListSections({ data }: { data: BuyList }) {
  const list = useMemo(() => ordered(data.items), [data.items]);
  const place = useMemo(() => new Map(list.map((i, k) => [i.code, k + 1])), [list]);

  const { isPremium } = usePremium();
  const [open, setOpen] = useState<string | null>(null);
  // Which of these are in the same business as a share of the reader's
  // (2027-01-01, from the retired For you page). A failed read shows no line.
  const [ties, setTies] = useState<Record<string, BuyListTie>>({});
  useEffect(() => {
    if (!isPremium) return;
    let live = true;
    apiGetBuyListTies()
      .then((t) => live && setTies(t))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isPremium]);
  const openShare = useCallback((code: string) => {
    setOpen(code);
    // The sheet's "Read our full analysis" can then walk on to the next share.
    if (isPremium) saveWalk("buylist", list.map((i) => i.code));
    trackEvent("buy_list_open", { code });
  }, [isPremium, list]);

  useEffect(() => {
    const fromHash = () => {
      const hash = hashId();
      const code = hash.replace(/^bl-/, "").toUpperCase();
      if (!hash.startsWith("bl-") || !place.has(code)) return;
      requestAnimationFrame(() => document.getElementById(`bl-${code}`)?.scrollIntoView({ block: "center" }));
      setOpen(code);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [place]);

  const current = open ? (list.find((i) => i.code === open) ?? null) : null;

  return (
    <div className="blx">
      {SECTIONS.map((s) => {
        const rows = list.filter((i) => (i.label?.key ?? "parts") === s.key);
        if (!rows.length) return null;
        const fin = s.key === "now" ? rows.filter((i) => i.financial).length : 0;
        return (
          <section key={s.key} id={s.id} className="blx-sec" aria-labelledby={`${s.id}-t`}>
            <h2 id={`${s.id}-t`} className="blx-h2">
              <T en={s.title.en} bn={s.title.bn} />
              <span className="blx-h2-n nums">{rows.length}</span>
            </h2>
            <p className="blx-lead">
              <T en={s.line.en} bn={s.line.bn} />
            </p>
            <ol className="blx-list">
              {rows.map((it) =>
                s.key === "wait" ? (
                  <WaitRow key={it.code} item={it} n={place.get(it.code) ?? 0} onOpen={() => openShare(it.code)} />
                ) : (
                  <BuyRow key={it.code} item={it} n={place.get(it.code)} onOpen={() => openShare(it.code)} />
                ),
              )}
            </ol>
            {fin > 0 && (
              <p className="blx-spread">
                <IconInfo size={16} />
                <span>
                  <T
                    en={`${fin} of these ${rows.length} are banks, finance companies or insurers. A spread portfolio keeps them under half of the money. `}
                    bn={`এই ${rows.length}টির মধ্যে ${fin}টি ব্যাংক, আর্থিক প্রতিষ্ঠান বা বিমা কোম্পানি। বৈচিত্র্যময় পোর্টফোলিওতে এ ধরনের শেয়ার মোট বিনিয়োগের অর্ধেকের কম রাখা হয়। `}
                  />
                  <Link href="/portfolio#ch-answer" className="font-semibold text-primary">
                    <T en="Check your portfolio" bn="আপনার পোর্টফোলিও দেখুন" />
                  </Link>
                </span>
              </p>
            )}
          </section>
        );
      })}

      <Sheet
        open={current != null}
        onClose={() => setOpen(null)}
        size="lg"
        title={current ? companyShort(current.name) || current.code : ""}
        subtitle={
          current ? (
            <T
              en={`Number ${place.get(current.code)} on today's list · ${current.code} · ${money(current.price)}`}
              bn={`আজকের তালিকায় ${place.get(current.code)} নম্বর · ${current.code} · ${money(current.price)}`}
            />
          ) : null
        }
      >
        {current && <BuyRowPanel item={current} tie={ties[current.code]} />}
      </Sheet>
    </div>
  );
}
