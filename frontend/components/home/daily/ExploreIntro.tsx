import HomeDoor from "@/components/home/daily/HomeDoor";
import type { Lang } from "@/context/LangContext";
import type { HomeToday } from "@/lib/api";
import { IconBook, IconClipboardCheck, IconList, IconTune } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

/**
 * "Find your next share" (2026-12-06): what the Explore tab holds, on the
 * signed-in home. Since 2026-12-24 (the homepage mockup, "Build all eight")
 * each row opens what it names; before, the rows looked like links and only a
 * big "Open Explore" button worked. The guest home has three choices instead
 * (`NewHere`). No crowns or price: the home keeps one Premium card.
 */
export default function ExploreIntro({ lang, today }: { lang: Lang; today?: HomeToday | null }) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);

  const bl = today?.buy_list;
  const universe = bl?.universe ?? today?.ranking?.total ?? null;

  const rows: { key: string; href: string; Icon: typeof IconList; title: Bi; line: Bi }[] = [
    {
      key: "picks",
      href: "/buy-list?src=home-explore",
      Icon: IconClipboardCheck,
      title: { en: "Our picks", bn: "আমাদের বাছাই" },
      line: bl
        ? { en: `The Buy List, ${bl.count} shares today`, bn: `কেনার তালিকা, আজ ${bl.count}টি শেয়ার` }
        : { en: "The Buy List", bn: "কেনার তালিকা" },
    },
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
      <ul className="hm-tcard hm-doors hm-doors--two">
        {rows.map((r) => (
          <li key={r.key}>
            <HomeDoor href={r.href} Icon={r.Icon} title={pick(r.title)} line={pick(r.line)} card={`explore-${r.key}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
