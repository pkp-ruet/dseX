import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { HomeToday } from "@/lib/api";
import { PAGE_ICON } from "@/components/places/pageIcons";
import { IconChevronRight, IconCrown } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

interface Row {
  key: string;
  href: string;
  title: Bi;
  line: Bi;
  big: number;
  unit: Bi;
  crown: boolean;
}

/** "ROBI, SQURPHARMA, EBL and 8 more". */
function namesLine(codes: string[], total: number): Bi {
  const rest = total - codes.length;
  const list = codes.join(", ");
  if (rest <= 0) return { en: list, bn: list };
  return { en: `${list} and ${rest} more`, bn: `${list} এবং আরও ${rest}টি` };
}

/**
 * "Today's lists" (2026-11-25, the fuller home, addition D): three rows, each
 * one big number that changes daily and one line, each opening its page — so
 * a reader sees that something moved before they tap. The Buy List (the third
 * place readers go from the home), the strongest companies (the ranking's top
 * three and who climbed most this week) and results posted in the last 7
 * days (how many better or weaker, how many are the reader's own).
 *
 * Free / Premium: the Buy List's names are Premium, so a reader without it
 * sees the count, who joined this week and today's free share by name; the
 * page sells the rest. Since 2026-12-06 the ranking's names are Premium too. No lock line here (the home keeps one Premium card).
 * No hooks: the guest home renders it on the server.
 *
 * 2026-12-06 (five shortcuts with today's number, user: "Yes, build it"): the
 * strongest companies and results rows left — the Ranking and Results
 * shortcuts carry their numbers, and a door shows once on the home. Only the
 * Buy List row is left, under the heading "Today's Buy List".
 */
export default function TodaysLists({
  lang,
  data,
  premium,
}: {
  lang: Lang;
  data: HomeToday | null | undefined;
  /** Sees the Buy List's names (Premium or admin). */
  premium: boolean;
}) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);
  const rows: Row[] = [];

  const bl = data?.buy_list;
  if (bl) {
    const joined: Bi | null = bl.week_joined > 0
      ? { en: `${bl.week_joined} joined this week`, bn: `এ সপ্তাহে ${bl.week_joined}টি যোগ হয়েছে` }
      : null;
    let line: Bi;
    if (bl.count === 0) {
      line = { en: "No share passed all three questions at the last close.", bn: "গত কার্যদিবসে কোনো শেয়ার তিনটি প্রশ্নের সবগুলোতে উতরায়নি।" };
    } else if (premium && bl.top.length) {
      const names = namesLine(bl.top.map((t) => t.code), bl.count);
      line = joined ? { en: `${names.en} · ${joined.en}`, bn: `${names.bn} · ${joined.bn}` } : names;
    } else {
      const free: Bi | null = bl.free_pick
        ? { en: `Free today: ${bl.free_pick.code}`, bn: `আজ ফ্রি: ${bl.free_pick.code}` }
        : null;
      const parts = [joined, free].filter(Boolean) as Bi[];
      line = parts.length
        ? { en: parts.map((p) => p.en).join(" · "), bn: parts.map((p) => p.bn).join(" · ") }
        : { en: "The shares we would buy today", bn: "আজ আমরা যে শেয়ারগুলো কিনতাম" };
    }
    rows.push({
      key: "buylist",
      href: "/buy-list",
      title: { en: "On the list today", bn: "আজ তালিকায় আছে" },
      line,
      big: bl.count,
      unit: { en: bl.count === 1 ? "share" : "shares", bn: "শেয়ার" },
      crown: !premium,
    });
  }

  if (rows.length === 0) return null;

  return (
    <section className={`hm-lists ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined} data-card="lists">
      <div className="hm-head">
        <h2 className="hm-head-h">{bn ? "আজকের কেনার তালিকা" : "Today's Buy List"}</h2>
      </div>
      <ul className="hm-tcard hm-tl">
        {rows.map((r) => {
          const Icon = PAGE_ICON[r.key];
          return (
            <li key={r.key}>
              <Link href={r.href} className="hm-tl-row" data-card={`lists-${r.key}`}>
                <span className="hm-tl-ic" aria-hidden>
                  {Icon && <Icon size={20} />}
                  {r.crown && (
                    <span className="hm-sc-crown">
                      <IconCrown size={12} />
                    </span>
                  )}
                </span>
                <span className="hm-tl-txt">
                  <span className="hm-tl-t">{pick(r.title)}</span>
                  <span className="hm-tl-s">{pick(r.line)}</span>
                </span>
                <span className="hm-tl-num">
                  <span className="hm-tl-big nums">{r.big}</span>
                  <span className="hm-tl-u">{pick(r.unit)}</span>
                </span>
                <span className="hm-chev" aria-hidden>
                  <IconChevronRight size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
