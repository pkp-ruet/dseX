import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import type { HomeToday } from "@/lib/api";
import {
  IconArrowRight,
  IconBook,
  IconClipboardCheck,
  IconCompass,
  IconList,
  IconTune,
} from "@/components/ui/icons";

type Bi = { en: string; bn: string };

/**
 * "Find your next share" (2026-12-06, user: the Explore tab "is only
 * accessible from navbar/bottom bar", then "add a introduction section after
 * your shares on homepage", then "make it more informative about the page,
 * more visible and attractive"). It introduces the Explore tab where readers
 * already are: a tinted band with the tab's compass, what the page is for,
 * the four things on it (our picks · lists by what you want · every company ·
 * research and warnings) with today's counts where the home has them, and ONE
 * button to the page.
 *
 * The rows say what is there; they are not doors (the six wants were doors
 * here for a day and left at the user's word: "remove the six wants"). No
 * crowns or price: the home keeps one Premium card. No hooks: the guest home
 * renders it on the server, once per language.
 */
export default function ExploreIntro({ lang, today }: { lang: Lang; today?: HomeToday | null }) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);

  const bl = today?.buy_list;
  const universe = bl?.universe ?? today?.ranking?.total ?? null;

  const rows: { key: string; Icon: typeof IconList; title: Bi; line: Bi }[] = [
    {
      key: "picks",
      Icon: IconClipboardCheck,
      title: { en: "Our picks", bn: "আমাদের বাছাই" },
      line: bl
        ? {
            en: `The Buy List (${bl.count} shares today), the company ranking, and companies like the ones you hold.`,
            bn: `কেনার তালিকা (আজ ${bl.count}টি শেয়ার), কোম্পানির র‍্যাঙ্কিং ও আপনার শেয়ারের মতো কোম্পানি।`,
          }
        : {
            en: "The Buy List, the company ranking, and companies like the ones you hold.",
            bn: "কেনার তালিকা, কোম্পানির র‍্যাঙ্কিং ও আপনার শেয়ারের মতো কোম্পানি।",
          },
    },
    {
      key: "wants",
      Icon: IconTune,
      title: { en: "Lists by what you want", bn: "চাহিদা অনুযায়ী তালিকা" },
      line: {
        en: "Good cash dividends, cheap for what it earns, profit growing, near the 52-week low, and more.",
        bn: "ভালো নগদ ডিভিডেন্ড, আয়ের তুলনায় কম দাম, বাড়ন্ত মুনাফা, 52 সপ্তাহের সর্বনিম্ন দামের কাছাকাছি শেয়ার, এমন আরও অনেক তালিকা।",
      },
    },
    {
      key: "companies",
      Icon: IconList,
      title: { en: "Every company", bn: "সব কোম্পানি" },
      line: universe
        ? {
            en: `All ${universe} DSE companies with their price and plain facts, and every sector side by side.`,
            bn: `দাম ও মূল তথ্যসহ ডিএসইর সব ${universe}টি কোম্পানি, সঙ্গে সব সেক্টরের পাশাপাশি তুলনা।`,
          }
        : {
            en: "Every DSE company with its price and plain facts, and every sector side by side.",
            bn: "দাম ও মূল তথ্যসহ ডিএসইর সব কোম্পানি, সঙ্গে সব সেক্টরের পাশাপাশি তুলনা।",
          },
    },
    {
      key: "research",
      Icon: IconBook,
      title: { en: "Research and warnings", bn: "গবেষণা ও সতর্কতা" },
      line: {
        en: "Six reports on the whole market, and which companies are in trouble before you buy.",
        bn: "পুরো বাজার নিয়ে ছয়টি রিপোর্ট। কেনার আগে জেনে নিন কোন কোম্পানি সমস্যায় আছে।",
      },
    },
  ];

  return (
    <section
      className={`hm-xp ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      data-card="explore"
      aria-labelledby={`hm-xp-h-${lang}`}
    >
      <div className="hm-xp-band">
        <span className="hm-xp-mark" aria-hidden>
          <IconCompass size={24} />
        </span>
        <div className="hm-xp-head">
          <p className="hm-xp-eye">{bn ? "এক্সপ্লোর ট্যাব" : "The Explore tab"}</p>
          <h2 id={`hm-xp-h-${lang}`} className="hm-xp-h">
            {bn ? "পরের শেয়ারটি খুঁজুন" : "Find your next share"}
          </h2>
          <p className="hm-xp-lead">
            {bn
              ? "শেয়ার বাছাইয়ের জন্য যা দরকার, সব এক পেজে। ‘এক্সপ্লোর’ ট্যাব থেকে সবসময় এক ট্যাপেই পাবেন।"
              : "Everything that helps you choose a share, on one page. It is always one tap away in the Explore tab."}
          </p>
        </div>
      </div>

      <ul className="hm-xp-rows">
        {rows.map(({ key, Icon, title, line }) => (
          <li key={key} className="hm-xp-row">
            <span className="hm-xp-ic" aria-hidden>
              <Icon size={20} />
            </span>
            <span className="hm-xp-txt">
              <span className="hm-xp-t">{pick(title)}</span>
              <span className="hm-xp-s">{pick(line)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="hm-xp-foot">
        <Link href="/lists" className="btn-primary btn-lg btn-block hm-xp-btn" data-card="explore-open">
          <IconCompass size={20} />
          <span>{bn ? "এক্সপ্লোর খুলুন" : "Open Explore"}</span>
          <IconArrowRight size={20} />
        </Link>
      </div>
    </section>
  );
}
