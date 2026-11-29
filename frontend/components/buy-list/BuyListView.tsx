"use client";

import { useEffect, useMemo, useState } from "react";
import ListView from "@/components/lists/ListView";
import { T } from "@/components/i18n/T";
import BuyCase from "@/components/buy-list/BuyCase";
import { Status, Tag } from "@/components/buy-list/BuyListRows";
import { companyShort } from "@/lib/formatters";
import { trackEvent } from "@/lib/track";
import { SORT_NAME, SORT_PRICE, type ListRow, type ListSort } from "@/lib/lists";
import { LABEL_RULES, LABEL_TONE, type BuyLabelKey, type BuyList, type BuyListItem } from "@/lib/buy-list";
import type { TierKey } from "@/lib/constants";

const SORTS: ListSort[] = [
  // Our order: Buy now, Buy in parts, Wait, the steadiest company first in
  // each (2026-11-29). Not a forecast of which will do best.
  { id: "rank", label: { en: "Our order", bn: "আমাদের ক্রম" }, dir: "asc" },
  { id: "steady", label: { en: "Steadiest company first", bn: "সবচেয়ে স্থির কোম্পানি আগে" }, dir: "desc" },
  SORT_PRICE,
  SORT_NAME,
];

const TIERS = new Set(["excellent", "good", "average", "weak"]);

/**
 * Today's Buy List in THE list view (2026-11-25), quality first since
 * 2026-11-29: every share is a company worth owning for years; its key figure
 * is how to buy it today — Buy now · Buy in parts · Wait — and the rows sit
 * under those three headings in our own order. Each row: company · the one
 * short reason · the label's line (or the price that ends the wait) · one
 * named tag. A tap opens the share's case in place (`BuyCase`), the first
 * one open; `#bl-CODE` in the address opens that share.
 */
export default function BuyListView({ data }: { data: BuyList }) {
  const items = data.items;
  const rows = useMemo<ListRow<BuyListItem>[]>(
    () =>
      items.map((item) => {
        const reason = item.why_short ?? (item.why_short === undefined ? item.why : null);
        const label = item.label;
        return {
          code: item.code,
          name: companyShort(item.name) || item.code,
          sector: item.sector,
          tier: TIERS.has(item.tier) ? (item.tier as TierKey) : null,
          price: item.price,
          change: item.change_pct,
          fig: label
            ? { ...label.word, tone: LABEL_TONE[label.key], words: true }
            : { en: "On the list", bn: "তালিকায়", tone: "", words: true },
          sort: { steady: item.durability ?? null },
          why: reason ?? null,
          rank: item.rank,
          isNew: item.new,
          data: item,
        };
      }),
    [items],
  );

  const groupTitle = (key: BuyLabelKey) =>
    data.groups?.[key] ?? { title: LABEL_RULES.find((l) => l.key === key)!.word, line: undefined };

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
      figHead={{ en: "Today's price", bn: "আজকের দাম নিয়ে" }}
      unranked
      sorts={SORTS}
      defaultSort="rank"
      sync
      rowId={(r) => `bl-${r.code}`}
      defaultOpen={open}
      onToggle={(code, isOpen) => isOpen && trackEvent("buy_list_open", { code })}
      groupOf={(r) => {
        const key = r.data!.label?.key;
        if (!key) return null;
        const g = groupTitle(key);
        return { id: key, title: g.title, line: g.line, anchor: `bl-g-${key}` };
      }}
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
