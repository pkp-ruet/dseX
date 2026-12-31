import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { HomeToday } from "@/lib/api";
import { IconArrowRight, IconClipboardCheck, IconCrown } from "@/components/ui/icons";

type Bi = { en: string; bn: string };
type LabelKey = "now" | "parts" | "wait";

/** The three groups, in the Buy List page's own words. */
const GROUPS: { key: LabelKey; word: Bi }[] = [
  { key: "now", word: { en: "Good price now", bn: "এখন ভালো দাম" } },
  { key: "parts", word: { en: "Buy slowly", bn: "ধীরে কিনুন" } },
  { key: "wait", word: { en: "Wait for a price", bn: "দামের অপেক্ষা" } },
];

/**
 * The Buy List, featured near the top of the home (2026-12-06, user: "instead
 * of this on bottom homepage, i want to feature our buy list on top"). Right
 * under the shortcuts, before Your shares, on both homes. The same day it was
 * made compact, then counts only (user: "remove company names from card. only
 * counts. make the card looks more attractive and the link more visible").
 *
 * One blue-edged card: the mark, "Best to buy now" (the page's title, a gold
 * crown for readers without Premium), one line ("38 strong companies pass our
 * checks · 27 new this week"), the three groups as count tiles (good price
 * now · buy slowly · wait), and one primary button to the page. No company
 * names for anyone: the page shows them (and sells them).
 *
 * Data: `GET /api/home/today` `buy_list` (the same for every reader). An older
 * backend sends no `labels`; the card then shows the line and the button. No
 * hooks: the guest home renders it on the server.
 */
export default function BuyListFeature({
  lang,
  data,
  premium,
}: {
  lang: Lang;
  data: HomeToday["buy_list"] | null | undefined;
  /** Hides the crown (Premium or admin). */
  premium: boolean;
}) {
  if (!data) return null;
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);
  const { count, labels, week_joined: joined } = data;

  const line: Bi =
    count === 0
      ? { en: "No company passed all our checks at the last close.", bn: "গত কার্যদিবসে কোনো কোম্পানি আমাদের সব মানদণ্ডে টেকেনি।" }
      : joined > 0
        ? {
            en: `${count} strong companies pass our checks · ${joined} new this week`,
            bn: `${count}টি শক্তিশালী কোম্পানি সব মানদণ্ডে উত্তীর্ণ · এ সপ্তাহে নতুন ${joined}টি`,
          }
        : { en: `${count} strong companies pass our checks today`, bn: `আজ ${count}টি শক্তিশালী কোম্পানি সব মানদণ্ডে উত্তীর্ণ` };

  return (
    <section className={`hm-blf ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined} data-card="buylist-feature">
      <div className="hm-blf-head">
        <span className="hm-blf-mark" aria-hidden>
          <IconClipboardCheck size={24} />
        </span>
        <div className="hm-blf-headtxt">
          <h2 className="hm-blf-h">
            {bn ? "এখন কেনার মতো সেরা শেয়ার" : "Best to buy now"}
            {!premium && (
              <span className="hm-blf-crown" aria-label={bn ? "প্রিমিয়াম" : "Premium"}>
                <IconCrown size={12} />
              </span>
            )}
          </h2>
          <p className="hm-blf-sub">{pick(line)}</p>
        </div>
      </div>

      {labels && count > 0 && (
        <ul className="hm-blf-counts">
          {GROUPS.map((g) => (
            <li key={g.key} className={`hm-blf-count hm-blf-count--${g.key}`}>
              <span className="hm-blf-n nums">{labels[g.key]}</span>
              <span className="hm-blf-w">{pick(g.word)}</span>
            </li>
          ))}
        </ul>
      )}

      {/* The day's open share, never its name here (2027-01-01). */}
      {!premium && data.free_pick && (
        <p className="hm-blf-free">
          <strong>{bn ? "আজ ফ্রি:" : "Free today:"}</strong>{" "}
          {bn
            ? "তালিকার একটি শেয়ার পুরোপুরি খোলা। প্রতিদিন আলাদা একটি শেয়ার খোলা থাকে।"
            : "one share from the list, open in full. A different one opens every day."}
        </p>
      )}

      <Link href="/buy-list?src=home-feature" className="btn-primary btn-lg btn-block hm-blf-btn">
        {bn ? "আজকের কেনার তালিকা দেখুন" : "See today's Buy List"}
        <IconArrowRight size={20} />
      </Link>
    </section>
  );
}
