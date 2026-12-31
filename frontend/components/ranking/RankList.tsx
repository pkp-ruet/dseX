"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/ui/Link";
import WatchButton from "@/components/watch-rules/WatchButton";
import { T } from "@/components/i18n/T";
import { IconArrowRight, IconChevronDown, IconClipboardCheck, IconSearch } from "@/components/ui/icons";
import { useLang } from "@/context/LangContext";
import { usePremium } from "@/lib/premium";
import { useUrlParams, useUrlSync } from "@/lib/use-url-state";
import { trackEvent } from "@/lib/track";
import { saveWalk } from "@/lib/share-walk";
import { sectorBn } from "@/lib/bn";
import { CHECKS, CHECK_WORD, type CheckKey, type CheckWord } from "@/lib/rank-groups";
import type { RankRow } from "./rank-types";
import { safeDecode } from "@/lib/safe";

export type { RankRow } from "./rank-types";

/** Rows on arrival, then this many more a tap. */
const FIRST = 20;
const PAGE = 50;

const SIGN: Record<CheckWord | "none", string> = { strong: "✓", fair: "–", weak: "✕", none: "·" };
const NONE = { en: "not measured", bn: "মাপা হয়নি" };

/** One check as a round mark: green tick strong, ring fair, red cross weak,
 *  a dashed ring when the check had no figures. */
function Mark({ k, w, small }: { k: CheckKey; w: CheckWord | undefined; small?: boolean }) {
  const label = CHECKS.find((c) => c.key === k)!.label;
  const word = (w && CHECK_WORD[w]) || NONE;
  return (
    <span className={`rkm${small ? " rkm--sm" : ""}`} data-w={w ?? "none"} title={`${label.en}: ${word.en}`}>
      <span aria-hidden="true">{SIGN[w ?? "none"]}</span>
      <span className="sr-only">
        <T en={`${label.en}: ${word.en}`} bn={`${label.bn}: ${word.bn}`} />
      </span>
    </span>
  );
}

/** The four marks in the checks' order (the side card reads it too). */
export function Marks({ checks, small }: { checks: RankRow["checks"]; small?: boolean }) {
  return (
    <>
      {CHECKS.map(({ key }) => (
        <Mark key={key} k={key} w={checks[key]} small={small} />
      ))}
    </>
  );
}

/** A row opened: why it ranks where it does, what would move it, links. */
function RankOpen({ row, onList }: { row: RankRow; onList: boolean }) {
  const allStrong = CHECKS.every((c) => row.checks[c.key] === "strong");
  return (
    <div className="rko">
      <div className="rko-why">
        <p className="rko-h">
          <T en={`Why it ranks No. ${row.rank}`} bn={`কেন ${row.rank} নম্বরে`} />
        </p>
        <ul className="rko-list">
          {row.why.map((w) => (
            <li key={w.key}>
              <Mark k={w.key} w={w.word ?? undefined} small />
              <span>
                <b>
                  <T en={`${w.label.en}:`} bn={`${w.label.bn}:`} />
                </b>{" "}
                <T en={w.line.en} bn={w.line.bn} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rko-side">
        {row.lift ? (
          <p className="rko-next">
            <b>
              <T en={row.lift.title.en} bn={row.lift.title.bn} />
            </b>
            <T en={row.lift.line.en} bn={row.lift.line.bn} />
          </p>
        ) : allStrong ? (
          <p className="rko-next">
            <b>
              <T en="Near the top" bn="শীর্ষের কাছে" />
            </b>
            <T en="It passes all four checks." bn="চারটি মানদণ্ডেই উত্তীর্ণ।" />
          </p>
        ) : null}
        {onList && (
          <p className="rko-onlist">
            <IconClipboardCheck size={16} />
            <Link href={`/buy-list#bl-${encodeURIComponent(row.code)}`}>
              <T en="On today's Buy List" bn="আজকের কেনার তালিকায় আছে" />
            </Link>
          </p>
        )}
        <div className="rko-acts">
          <Link href={`/stock/${encodeURIComponent(row.code)}#analysis`} className="btn-primary btn-sm">
            <T en="Read our analysis" bn="আমাদের এনালাইসিস পড়ুন" />
            <IconArrowRight size={16} />
          </Link>
          <WatchButton code={row.code} name={row.name} />
        </div>
      </div>
    </div>
  );
}

/**
 * The company ranking as ONE list, rank 1 to the last (2026-12-08, user:
 * "the concept of splitting the ranking in groups … may create confusion. its
 * just a basic ranking to find out good stocks because junks will
 * automatically in bottom"; mockup https://claude.ai/artifact/VWAn2ws6bfMezFVftm6xE2).
 * No groups anywhere: each row is its rank, the company and the four business
 * checks as marks (desktop only; phones show the company alone), so a reader sees why the
 * weak ones sit at the bottom. One toolbar: search and sector (the side card
 * "Your shares on the ranking" covers the reader's own shares). A
 * tap opens why it ranks there and what would move it up. Every row is in
 * the HTML; rows past the first page wait under `hidden`.
 */
export default function RankList({ rows, members = [] }: { rows: RankRow[]; members?: string[] }) {
  const { isPremium } = usePremium();
  const { lang } = useLang();
  const onList = useMemo(() => new Set(members.map((c) => c.toUpperCase())), [members]);

  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [limit, setLimit] = useState(FIRST);
  const [open, setOpen] = useState<string | null>(null);

  const params = useUrlParams();
  useEffect(() => {
    if (!params) return;
    setQ(params.get("q") ?? "");
    setSector(params.get("sector") ?? "");
  }, [params]);
  useUrlSync({ q: q.trim() || null, sector: sector || null }, params !== null);

  // `#rk-CODE` (on arrival, or a tap in a side card) opens that company in
  // the whole list and scrolls to it.
  useEffect(() => {
    const go = () => {
      const m = /^#rk-([A-Za-z0-9&._%-]+)$/.exec(window.location.hash);
      if (!m) return;
      const code = safeDecode(m[1]).toUpperCase();
      const at = rows.findIndex((r) => r.code.toUpperCase() === code);
      if (at < 0) return;
      setQ("");
      setSector("");
      setOpen(rows[at].code);
      setLimit((l) => Math.max(l, at + 1));
      setTimeout(() => document.getElementById(`rk-${rows[at].code}`)?.scrollIntoView({ block: "center" }), 60);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [rows]);

  const sectors = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of rows) if (r.sector) n.set(r.sector, (n.get(r.sector) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!sector || r.sector === sector) &&
        (!needle || r.code.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)),
    );
  }, [rows, q, sector]);

  const filtered = q.trim() !== "" || sector !== "";
  const cap = filtered ? Math.max(limit, PAGE) : limit;
  const left = shown.length - cap;

  const toggle = (code: string) => {
    setOpen((cur) => {
      const next = cur === code ? null : code;
      if (next) {
        trackEvent("ranking_row_open", { code });
        if (isPremium) saveWalk("ranking", shown.map((r) => r.code));
      }
      return next;
    });
  };

  return (
    <section className="rkb" id="lv-ranking" aria-labelledby="rkb-t">
      <h2 id="rkb-t" className="sr-only">
        <T en="The ranking" bn="র‍্যাঙ্কিং" />
      </h2>

      <div className="rkb-bar">
        <label className="rkb-search" htmlFor="lv-ranking-q">
          <IconSearch size={20} />
          <span className="sr-only">
            <T en="Find a company" bn="কোম্পানি খুঁজুন" />
          </span>
          <input
            id="lv-ranking-q"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(null);
            }}
            placeholder={lang === "bn" ? "নাম বা কোড দিয়ে কোম্পানি খুঁজুন" : "Find a company by name or code"}
            autoComplete="off"
          />
        </label>
        <label className="rkb-select" htmlFor="rkb-sector">
          <span className="sr-only">
            <T en="Sector" bn="সেক্টর" />
          </span>
          <select
            id="rkb-sector"
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setOpen(null);
              trackEvent("ranking_sector", { sector: e.target.value || "all" });
            }}
          >
            <option value="">{lang === "bn" ? "সব সেক্টর" : "Sector: All"}</option>
            {sectors.map(([s, n]) => (
              <option key={s} value={s}>
                {`${lang === "bn" ? sectorBn(s) : s} (${n})`}
              </option>
            ))}
          </select>
          <IconChevronDown size={16} />
        </label>
      </div>

      <div className="rkb-head" aria-hidden="true">
        <span>
          <T en="Rank" bn="র‍্যাঙ্ক" />
        </span>
        <span className="rkb-head-co">
          <T en="Company" bn="কোম্পানি" />
          <span className="rkb-key">
            <span>
              <Mark k="p1_biz" w="strong" small />
              <T en="strong" bn="শক্তিশালী" />
            </span>
            <span>
              <Mark k="p1_biz" w="fair" small />
              <T en="fair" bn="মাঝারি" />
            </span>
            <span>
              <Mark k="p1_biz" w="weak" small />
              <T en="weak" bn="দুর্বল" />
            </span>
          </span>
        </span>
        {CHECKS.map(({ key, label }) => (
          <span key={key} className="rkb-head-c">
            <T en={label.en} bn={label.bn} />
          </span>
        ))}
        <span />
      </div>

      {shown.length === 0 ? (
        <p className="rkb-none">
          <T en="No company matches. Try another name or sector." bn="কোনো কোম্পানি মেলেনি। অন্য নাম বা সেক্টর দিয়ে দেখুন।" />
        </p>
      ) : (
        <ol className="rkb-list">
          {shown.map((r, i) => {
            const isOpen = open === r.code;
            return (
              <li key={r.code} id={`rk-${r.code}`} hidden={i >= cap} className={isOpen ? "is-open" : undefined}>
                <button type="button" className="rkr" aria-expanded={isOpen} onClick={() => toggle(r.code)}>
                  <span className="rkr-rank nums" data-top={r.rank <= 3 ? r.rank : undefined}>
                    {r.rank}
                  </span>
                  <span className="rkr-co">
                    <span className="rkr-name">
                      <span className="rkr-name-t">{r.name}</span>
                      {isPremium && onList.has(r.code.toUpperCase()) && (
                        <span className="rkr-onlist" title="On today's Buy List">
                          <IconClipboardCheck size={16} />
                          <span className="sr-only">
                            <T en="On today's Buy List" bn="আজকের কেনার তালিকায় আছে" />
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="rkr-meta">
                      {r.code}
                      {r.sector && (
                        <>
                          {" · "}
                          <T en={r.sector} bn={sectorBn(r.sector)} />
                        </>
                      )}
                    </span>
                    {r.fact && (
                      <span className="rkr-fact">
                        <T en={r.fact.en} bn={r.fact.bn} />
                      </span>
                    )}
                  </span>
                  <Marks checks={r.checks} />
                  <span className="rkr-chev" aria-hidden="true">
                    <IconChevronDown size={20} />
                  </span>
                </button>
                {isOpen && <RankOpen row={r} onList={isPremium && onList.has(r.code.toUpperCase())} />}
              </li>
            );
          })}
        </ol>
      )}

      {shown.length > 0 && (
        <div className="rkb-more">
          {left > 0 && (
            <button
              type="button"
              className="rkb-more-btn"
              onClick={() => {
                setLimit(cap + PAGE);
                trackEvent("ranking_more", { to: Math.min(cap + PAGE, shown.length) });
              }}
            >
              <T
                en={`Show the next ${Math.min(PAGE, left)}`}
                bn={`পরের ${Math.min(PAGE, left)}টি দেখুন`}
              />
            </button>
          )}
          <span className="rkb-count nums">
            <T
              en={`Showing ${Math.min(cap, shown.length)} of ${shown.length}`}
              bn={`${shown.length}টির মধ্যে ${Math.min(cap, shown.length)}টি দেখানো হচ্ছে`}
            />
          </span>
        </div>
      )}
    </section>
  );
}
