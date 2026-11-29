"use client";

import { useEffect, useMemo, useState } from "react";
import ListView from "@/components/lists/ListView";
import { T } from "@/components/i18n/T";
import BuyCase from "@/components/buy-list/BuyCase";
import { Status, Tag } from "@/components/buy-list/BuyListRows";
import { companyShort } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import { SORT_NAME, SORT_PRICE, type ListRow, type ListSort } from "@/lib/lists";
import { placeShort, rangePos, type BuyListItem } from "@/lib/buy-list";
import type { TierKey } from "@/lib/constants";

const SORTS: ListSort[] = [
  // Our order is the strongest company first, not a forecast (2026-11-27:
  // in our internal tests the top places did no better than the rest).
  { id: "rank", label: { en: "Strongest company first", bn: "শক্তিশালী কোম্পানি আগে" }, dir: "asc" },
  { id: "gap", label: { en: "Lowest in our fair range", bn: "ন্যায্য দামের সবচেয়ে নিচে" }, dir: "asc" },
  SORT_PRICE,
  SORT_NAME,
];

const TIERS = new Set(["excellent", "good", "average", "weak"]);

/**
 * Today's Buy List in THE list view (2026-11-25, step 4 of the simplify
 * review): the same bar and rows as every list. Each row: company · the one
 * short reason · buy now or wait · one named tag · what we can't be sure of ·
 * price today · where the price sits in our fair range (the key figure; a
 * percentage only when it is under the whole range, 2026-11-27). No place
 * numbers: our order is the strongest company first, not a forecast. A tap opens
 * the share's case in place (`BuyCase`), the first one open; `#bl-CODE` in the
 * address opens that share (a notification can link to it).
 */
export default function BuyListView({ items }: { items: BuyListItem[] }) {
  const rows = useMemo<ListRow<BuyListItem>[]>(
    () =>
      items.map((item) => {
        const place = item.place ? placeShort(item.place) : null;
        const gap = item.margin_pct != null && item.margin_pct >= 1 ? item.margin_pct : null;
        const reason = item.why_short ?? (item.why_short === undefined ? item.why : null);
        return {
          code: item.code,
          name: companyShort(item.name) || item.code,
          sector: item.sector,
          tier: TIERS.has(item.tier) ? (item.tier as TierKey) : null,
          price: item.price,
          change: item.change_pct,
          // An older backend sends no `place`: the old gap from the middle.
          fig: place
            ? { ...place, tone: item.place!.key === "under" || item.place!.key === "bottom" ? "positive" : "", words: true }
            : gap != null
              ? { en: `${gap}%`, bn: `${gap}%`, tone: "positive" }
              : { en: "About", bn: "প্রায় সমান", tone: "", words: true },
          sort: { gap: rangePos(item) ?? (item.margin_pct != null ? -item.margin_pct : null) },
          why: reason ?? null,
          rank: item.rank,
          isNew: item.new,
          data: item,
        };
      }),
    [items],
  );

  const [open, setOpen] = useState<string | null>(items[0]?.code ?? null);
  useEffect(() => {
    const code = decodeURIComponent(window.location.hash.replace(/^#bl-/, "")).toUpperCase();
    if (!code || !items.some((i) => i.code === code)) return;
    setOpen(code);
    requestAnimationFrame(() => document.getElementById(`bl-${code}`)?.scrollIntoView({ block: "start" }));
  }, [items]);

  return (
    <ListView
      id="buy-list"
      track="buy-list"
      rows={rows}
      figHead={{ en: "In our fair range", bn: "ন্যায্য দামের তুলনায়" }}
      unranked
      sorts={SORTS}
      defaultSort="rank"
      sync
      rowId={(r) => `bl-${r.code}`}
      defaultOpen={open}
      onToggle={(code, isOpen) => isOpen && trackEvent("buy_list_open", { code })}
      renderLines={(r) => (
        <span className="lv-lines bl-lv-lines">
          <Status item={r.data!} />
          <Tag item={r.data!} />
          {r.data!.caveat && (
            <span className="bl-caveat">
              <T en={r.data!.caveat.en} bn={r.data!.caveat.bn} />
            </span>
          )}
        </span>
      )}
      renderOpen={(r) => <BuyCase item={r.data!} />}
      empty={{
        title: { en: "No share on the list fits", bn: "তালিকার কোনো শেয়ার মেলেনি" },
        message: { en: "Try another sector or price.", bn: "অন্য সেক্টর বা দাম বাছুন।" },
      }}
    />
  );
}
