"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "@/components/ui/Link";
import BuyBelowAlert from "@/components/stock/report/BuyBelowAlert";
import BuyRow from "@/components/buy-list/BuyRow";
import { T } from "@/components/i18n/T";
import { IconChevronDown, IconInfo } from "@/components/ui/icons";
import { companyShort, money } from "@/lib/formatters";
import { sectorBn } from "@/lib/bn";
import { trackEvent } from "@/lib/track";
import {
  SHOW_PER_BUSINESS,
  byBusiness,
  type BuyBusiness,
  type BuyLabelKey,
  type BuyList,
  type BuyListItem,
} from "@/lib/buy-list";

const SECTION_ID: Record<BuyLabelKey, string> = { now: "bl-now", parts: "bl-parts", wait: "bl-wait" };

/** One business: its heading, its first shares, the rest one tap away. */
function BusinessGroup({
  g,
  shown,
  expanded,
  onExpand,
  open,
  onOpen,
}: {
  g: BuyBusiness;
  shown: number;
  expanded: boolean;
  onExpand: () => void;
  open: string | null;
  onOpen: (code: string) => void;
}) {
  const rows = expanded ? g.items : g.items.slice(0, shown);
  const extra = g.items.length - shown;
  const insurer = g.key === "Insurance";
  return (
    <div className="blx-biz">
      <div className="blx-biz-head">
        <h3 className="blx-biz-name">
          <T en={g.name.en} bn={g.name.bn} />
        </h3>
        <span className="blx-biz-n nums">
          <T
            en={g.items.length === 1 ? "1 company" : `${g.items.length} companies`}
            bn={`${g.items.length}টি কোম্পানি`}
          />
        </span>
      </div>
      {insurer && (
        <p className="blx-biz-note">
          <T
            en="Insurers are graded on 3 of our 4 company checks, so we know less about them."
            bn="বিমা কোম্পানির গ্রেড হয় 4টির মধ্যে 3টি মানদণ্ডে, তাই এগুলো সম্পর্কে তথ্য তুলনামূলক কম।"
          />
        </p>
      )}
      <div className="blx-card">
        {rows.map((it) => (
          <BuyRow key={it.code} item={it} open={open === it.code} onToggle={() => onOpen(it.code)} />
        ))}
        {extra > 0 && (
          <button type="button" className="blx-more" aria-expanded={expanded} onClick={onExpand}>
            <span>
              {expanded ? (
                <T en="Show fewer" bn="কম দেখান" />
              ) : (
                <T
                  en={`Show ${extra} more: ${g.items.slice(shown).map((i) => i.code).join(", ")}`}
                  bn={`আরও ${extra}টি দেখুন: ${g.items.slice(shown).map((i) => i.code).join(", ")}`}
                />
              )}
            </span>
            <span className="blx-why-ic" data-up={expanded ? "" : undefined} aria-hidden="true">
              <IconChevronDown size={16} />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

/** A section that folds: its title, count and line are the button. */
function Fold({
  id,
  open,
  onToggle,
  title,
  count,
  line,
  tone,
  children,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  title: ReactNode;
  count: number;
  line: ReactNode;
  tone?: "wait" | "fair" | "close";
  children: ReactNode;
}) {
  return (
    <section id={id} className="blx-sec blx-sec--fold" data-open={open ? "" : undefined} aria-labelledby={`${id}-t`}>
      <button type="button" className="blx-fold" aria-expanded={open} onClick={onToggle}>
        <span className="blx-fold-txt">
          <span id={`${id}-t`} className="blx-h2">
            <span className={`blx-h2-mark blx-h2-mark--${tone ?? "fair"}`} aria-hidden="true" />
            {title} <span className={`blx-h2-n nums${tone === "wait" ? " blx-h2-n--wait" : ""}`}>{count}</span>
          </span>
          <span className="blx-lead">{line}</span>
        </span>
        <span className="blx-why blx-why--fold">
          {open ? <T en="Hide" bn="লুকান" /> : <T en={`Show ${count}`} bn={`${count}টি দেখুন`} />}
          <span className="blx-why-ic" data-up={open ? "" : undefined}>
            <IconChevronDown size={16} />
          </span>
        </span>
      </button>
      {open && children}
    </section>
  );
}

/** A "Wait" share in one line: what it is, today's price, the price that
 *  ends the wait, and an alert there. */
function WaitRow({ item }: { item: BuyListItem }) {
  const w = item.label?.wait_for ?? null;
  const above = w != null && item.price != null && w > 0 ? Math.round((item.price / w - 1) * 100) : null;
  return (
    <li id={`bl-${item.code}`} className="blx-wait">
      <span className="blx-wait-id">
        <Link prefetch={false} href={`/stock/${item.code}#ch-analysis`} className="blx-name blx-link">
          {companyShort(item.name) || item.code}
        </Link>
        <span className="blx-sub nums">
          {item.code}
          <span aria-hidden="true"> · </span>
          <T en={`today ${money(item.price)}`} bn={`আজ ${money(item.price)}`} />
          {above != null && above > 0 && (
            <T en={`, ${above}% above`} bn={`, ${above}% বেশি`} />
          )}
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
 * The Buy List's sections (2026-12-06, user: "it should tell what is best to
 * buy now in a clear and analytical way"; mockup
 * https://claude.ai/artifact/SANDTxEFxn6xR9CySGKmND): every company that
 * passed our three questions, under its price label. "Good price now" is
 * open and grouped by business, the best `SHOW_PER_BUSINESS` of each first;
 * "Fair price, buy slowly", "Worth owning, wait for the price" and "Close,
 * not yet" fold. The first share opens; `#bl-CODE` opens that share (and its
 * fold and business), `#bl-now` / `#bl-parts` / `#bl-wait` open a section.
 */
export default function BuyListSections({ data, close }: { data: BuyList; close: ReactNode }) {
  const items = data.items;
  const shown = data.rules.show_per_business ?? SHOW_PER_BUSINESS;
  const { now, parts, waits } = useMemo(() => {
    const of = (k: BuyLabelKey) => items.filter((i) => (i.label?.key ?? "parts") === k);
    return { now: byBusiness(of("now"), sectorBn), parts: byBusiness(of("parts"), sectorBn), waits: of("wait") };
  }, [items]);
  const nowN = now.reduce((n, g) => n + g.items.length, 0);
  const partsN = parts.reduce((n, g) => n + g.items.length, 0);
  const nowFin = now.reduce((n, g) => n + g.items.filter((i) => i.financial).length, 0);

  const [open, setOpen] = useState<string | null>(now[0]?.items[0]?.code ?? parts[0]?.items[0]?.code ?? null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [folds, setFolds] = useState<Record<string, boolean>>({ parts: nowN === 0, wait: false, close: false });

  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!hash) return;
    if (hash === "bl-parts" || hash === "bl-wait" || hash === "bl-close") {
      setFolds((f) => ({ ...f, [hash.slice(3)]: true }));
      requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: "start" }));
      return;
    }
    const code = hash.replace(/^bl-/, "").toUpperCase();
    const item = items.find((i) => i.code === code);
    if (!item) return;
    const key = item.label?.key ?? "parts";
    if (key !== "now") setFolds((f) => ({ ...f, [key]: true }));
    setExpanded((e) => ({ ...e, [`${key}:${item.sector || ""}`]: true }));
    setOpen(code);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.getElementById(`bl-${code}`)?.scrollIntoView({ block: "start" })),
    );
  }, [items]);

  // Only one share is open at a time, so opening a share closes the one
  // above it and everything under that one moves up by its panel's height:
  // the reader landed on the bottom of the share they had just opened
  // (2026-12-06). Remember where the tapped row sat on screen and put it back
  // there once the panels have changed. `.blx` has `overflow-anchor: none`,
  // so the browser's own scroll anchoring doesn't correct it a second time.
  const pin = useRef<{ code: string; top: number } | null>(null);
  useLayoutEffect(() => {
    const p = pin.current;
    pin.current = null;
    if (!p) return;
    const el = document.getElementById(`bl-${p.code}`);
    if (!el) return;
    const moved = el.getBoundingClientRect().top - p.top;
    if (Math.abs(moved) > 1) window.scrollBy(0, moved);
  }, [open]);

  const toggleRow = (code: string) => {
    const el = document.getElementById(`bl-${code}`);
    if (el) pin.current = { code, top: el.getBoundingClientRect().top };
    setOpen((cur) => {
      const next = cur === code ? null : code;
      if (next) trackEvent("buy_list_open", { code });
      return next;
    });
  };
  const toggleFold = (k: string) =>
    setFolds((f) => {
      if (!f[k]) trackEvent("buy_list_fold", { section: k });
      return { ...f, [k]: !f[k] };
    });
  const groups = (label: BuyLabelKey, list: BuyBusiness[]) =>
    list.map((g) => {
      const k = `${label}:${g.key}`;
      return (
        <BusinessGroup
          key={k}
          g={g}
          shown={shown}
          expanded={!!expanded[k]}
          onExpand={() => setExpanded((e) => ({ ...e, [k]: !e[k] }))}
          open={open}
          onOpen={toggleRow}
        />
      );
    });

  return (
    <div className="blx">
      {nowN > 0 && (
        <section id={SECTION_ID.now} className="blx-sec" aria-labelledby="bl-now-t">
          <div className="blx-sec-head">
            <h2 id="bl-now-t" className="blx-h2">
              <span className="blx-h2-mark blx-h2-mark--now" aria-hidden="true" />
              <T en="Good price now" bn="এখন ভালো দাম" /> <span className="blx-h2-n blx-h2-n--now nums">{nowN}</span>
            </h2>
            <p className="blx-lead">
              <T
                en="Each dot is one of our three price checks. In each business, the most green first, then the steadiest company. Not a forecast."
                bn="প্রতিটি বিন্দু দামের তিনটি মানদণ্ডের একটি। প্রতিটি ব্যবসায় যার সবুজ বিন্দু বেশি, সেটি আগে; তারপর সবচেয়ে স্থিতিশীল কোম্পানি। এটি কোনো পূর্বাভাস নয়।"
              />
            </p>
            <p className="blx-legend" aria-hidden="true">
              <span><span className="blx-dot blx-dot--cheap" /><T en="Cheap" bn="সস্তা" /></span>
              <span><span className="blx-dot blx-dot--fair" /><T en="Fair" bn="ন্যায্য" /></span>
              <span><span className="blx-dot blx-dot--dear" /><T en="High" bn="বেশি" /></span>
              <span><span className="blx-dot blx-dot--none" /><T en="Can't read" bn="পড়া যায়নি" /></span>
            </p>
          </div>
          {groups("now", now)}
          {nowFin > 0 && (
            <p className="blx-spread">
              <IconInfo size={20} />
              <span>
                <T
                  en={`${nowFin} of these ${nowN} are banks, finance companies or insurers. A spread portfolio keeps them under half of the money. `}
                  bn={`এই ${nowN}টির মধ্যে ${nowFin}টি ব্যাংক, আর্থিক প্রতিষ্ঠান বা বিমা কোম্পানি। বৈচিত্র্যময় পোর্টফোলিওতে এ ধরনের শেয়ার মোট বিনিয়োগের অর্ধেকের কম রাখা হয়। `}
                />
                <Link href="/portfolio#ch-answer" className="font-semibold text-primary">
                  <T en="Check your portfolio" bn="আপনার পোর্টফোলিও দেখুন" />
                </Link>
              </span>
            </p>
          )}
        </section>
      )}

      {partsN > 0 && (
        <Fold
          id={SECTION_ID.parts}
          open={!!folds.parts}
          onToggle={() => toggleFold("parts")}
          title={<T en="Fair price, buy slowly" bn="ন্যায্য দাম, ধীরে কিনুন" />}
          count={partsN}
          line={
            <T
              en="About fair on our price checks. Buying a part now and the rest over a few months is safer than all at once."
              bn="দামের মূল্যায়নে মোটামুটি ন্যায্য। একবারে সব না কিনে এখন কিছুটা, বাকিটা কয়েক মাসে কেনাই বেশি নিরাপদ।"
            />
          }
        >
          <div className="blx-fold-body">{groups("parts", parts)}</div>
        </Fold>
      )}

      {waits.length > 0 && (
        <Fold
          id={SECTION_ID.wait}
          open={!!folds.wait}
          onToggle={() => toggleFold("wait")}
          tone="wait"
          title={<T en="Worth owning, wait for the price" bn="রাখার মতো, দাম কমার অপেক্ষা করুন" />}
          count={waits.length}
          line={
            <T
              en="Strong companies, but the price is high today. Each shows the price that ends the wait."
              bn="শক্তিশালী কোম্পানি, তবে আজ দাম বেশি। প্রতিটির পাশে কেনার উপযোগী দাম দেওয়া আছে।"
            />
          }
        >
          <ul className="blx-card blx-waits">
            {waits.map((it) => (
              <WaitRow key={it.code} item={it} />
            ))}
          </ul>
        </Fold>
      )}

      {data.almost.length > 0 && (
        <Fold
          id="bl-close"
          tone="close"
          open={!!folds.close}
          onToggle={() => toggleFold("close")}
          title={<T en="Close, not yet" bn="কাছাকাছি, এখনো নয়" />}
          count={data.almost.length}
          line={
            <T
              en="Strong companies one step away, and what would bring them in."
              bn="তালিকা থেকে এক ধাপ দূরে থাকা শক্তিশালী কোম্পানি, আর কী হলে তালিকায় আসবে।"
            />
          }
        >
          {close}
        </Fold>
      )}
    </div>
  );
}
