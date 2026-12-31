import HomeDoor from "@/components/home/daily/HomeDoor";
import type { Lang } from "@/context/LangContext";
import type { HomeToday } from "@/lib/api";
import { BUILDER_HREF, builderWords } from "@/components/home/daily/BuilderFeature";
import { IconBlocks, IconBook, IconList, IconTune } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

/**
 * "Find your next share" (2026-12-06): what the Explore tab holds, on the
 * signed-in home. Since 2026-12-24 (the homepage mockup, "Build all eight")
 * each row opens what it names; before, the rows looked like links and only a
 * big "Open Explore" button worked. The guest home has three choices instead
 * (`NewHere`). The portfolio builder is its first row since 2027-01-01, in
 * the place of "Our picks", which repeated the Buy List card;
 * only for a new account, since other readers have it in the shortcuts. No crowns or price: the home keeps one Premium card.
 */
export default function ExploreIntro({
  lang,
  today,
  builderKept,
  builderFree,
  showBuilder,
}: {
  lang: Lang;
  today?: HomeToday | null;
  /** The reader has built a plan before. */
  builderKept: boolean;
  /** Their first plan is still free. */
  builderFree: boolean;
  /** The shortcuts don't carry the builder (a new account). */
  showBuilder: boolean;
}) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);

  const bl = today?.buy_list;
  const universe = bl?.universe ?? today?.ranking?.total ?? null;

  const rows: { key: string; href: string; Icon: typeof IconList; title: Bi; line: Bi }[] = [
    ...(showBuilder
      ? [{ key: "builder", href: BUILDER_HREF, Icon: IconBlocks, ...builderWords(builderKept, builderFree) }]
      : []),
    {
      key: "wants",
      href: "/lists#wants",
      Icon: IconTune,
      title: { en: "Lists by what you want", bn: "চাহিদা অনুযায়ী তালিকা" },
      line: {
        en: "Good cash dividends, profit growing, near the 52-week low, and more",
        bn: "ভালো নগদ ডিভিডেন্ড, বাড়ন্ত মুনাফা, 52 সপ্তাহের সর্বনিম্ন দামের কাছাকাছি, এমন আরও তালিকা",
      },
    },
    {
      key: "companies",
      href: "/stocks",
      Icon: IconList,
      title: { en: "Every company", bn: "সব কোম্পানি" },
      line: universe
        ? { en: `All ${universe} DSE companies with their price and plain facts`, bn: `দাম ও মূল তথ্যসহ ডিএসইর সব ${universe}টি কোম্পানি` }
        : { en: "Every DSE company with its price and plain facts", bn: "দাম ও মূল তথ্যসহ ডিএসইর সব কোম্পানি" },
    },
    {
      key: "research",
      href: "/lists#research",
      Icon: IconBook,
      title: { en: "Research and warnings", bn: "গবেষণা ও সতর্কতা" },
      line: {
        en: "Which companies are in trouble, and what the auditors found",
        bn: "কোন কোম্পানি সমস্যায় আছে, আর নিরীক্ষক কী পেয়েছেন",
      },
    },
  ];

  return (
    <section
      className={`hm-xp ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      aria-labelledby={`hm-xp-h-${lang}`}
    >
      <div className="hm-head">
        <h2 id={`hm-xp-h-${lang}`} className="hm-head-h">
          {bn ? "পরের শেয়ারটি খুঁজুন" : "Find your next share"}
        </h2>
      </div>
      <ul className={`hm-tcard hm-doors ${rows.length === 3 ? "hm-doors--three" : "hm-doors--two"}`}>
        {rows.map((r) => (
          <li key={r.key}>
            <HomeDoor href={r.href} Icon={r.Icon} title={pick(r.title)} line={pick(r.line)} card={r.key === "builder" ? (builderKept ? "builder-open" : "builder-start") : `explore-${r.key}`} tone={r.key === "builder" ? "info" : "primary"} />
          </li>
        ))}
      </ul>
    </section>
  );
}
