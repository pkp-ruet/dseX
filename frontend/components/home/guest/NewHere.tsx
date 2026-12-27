import Link from "@/components/ui/Link";
import { T, TBlock } from "@/components/i18n/T";
import HomeDoor from "@/components/home/daily/HomeDoor";
import type { Lang } from "@/lib/lang";
import { IconBriefcase, IconCap, IconCheck, IconChevronDown, IconChevronRight, IconCompass, IconCrown } from "@/components/ui/icons";
import { PAGE_ICON } from "@/components/places/pageIcons";
import { PLACES, type Bi } from "@/lib/places";
import { freeN } from "@/lib/premium-line";
import { FREE_WEEK_OFFERED } from "@/lib/free-week";

const n = (v: number | null, fallback: number) => v ?? fallback;
const WEEK = n(freeN("dividend_calendar"), 7);
const RULES = n(freeN("watch_rules"), 3);
const ANALYSES = n(freeN("analysis"), 10);
const COMPARE = n(freeN("compare"), 10);

/** The icon for each place: the page that best stands for it. */
const PLACE_ICON: Record<string, string> = { buylist: "buylist", find: "lists", portfolio: "portfolio", watchlist: "watchlist", market: "today", learn: "guides" };

/** What a page shows for free when most of it is Premium (THE Premium line,
 *  `lib/premium-line.ts`). Pages not listed here are free. */
const FREE_PART: Record<string, Bi> = {
  calendar: { en: `Next ${WEEK} days free`, bn: `সামনের ${WEEK} দিন ফ্রি` },
  buylist: { en: "1 share a day free", bn: "দিনে 1টি শেয়ার ফ্রি" },
  lists: { en: "How many each list has, free", bn: "প্রতিটি তালিকার সংখ্যা ফ্রি" },
  research: { en: "Key numbers free", bn: "মূল সংখ্যাগুলো ফ্রি" },
  foryou: { en: "How many, free", bn: "সংখ্যা ফ্রি" },
};
const FREE_WORD: Record<string, Bi> = {
  rules: { en: `${RULES} free`, bn: `${RULES}টি ফ্রি` },
  builder: { en: "First plan free", bn: "প্রথম প্ল্যান ফ্রি" },
};

const FREE_LIST: Bi[] = [
  { en: "Market today, results, sectors and every DSE company with its price", bn: "আজকের বাজার, আর্থিক ফল, সেক্টর ও দামসহ ডিএসইর সব কোম্পানি" },
  { en: "Every company's price, chart, group and key figures", bn: "প্রতিটি কোম্পানির দাম, চার্ট, গ্রুপ ও মূল সংখ্যা" },
  {
    en: `${ANALYSES} full analyses a month, and five big companies always open`,
    bn: `মাসে ${ANALYSES}টি পূর্ণ বিশ্লেষণ; পাঁচটি বড় কোম্পানির বিশ্লেষণ সবসময় খোলা`,
  },
  { en: `Compare up to ${COMPARE} shares, and filter shares by your own rules`, bn: `${COMPARE}টি পর্যন্ত শেয়ারের তুলনা ও নিজের শর্তে শেয়ার ফিল্টার` },
  { en: "Your portfolio and watchlist, with no limit on shares", bn: "আপনার পোর্টফোলিও ও ওয়াচলিস্ট, শেয়ারের সংখ্যায় কোনো সীমা নেই" },
  {
    en: `The next ${WEEK} days of dividends, and ${RULES} watch rules or price alerts`,
    bn: `সামনের ${WEEK} দিনের ডিভিডেন্ড এবং ${RULES}টি নজরের নিয়ম বা প্রাইস অ্যালার্ট`,
  },
];

const PREMIUM_LIST: Bi[] = [
  { en: "The whole Buy List, and how to buy each share today", bn: "পুরো কেনার তালিকা এবং আজকের দামে প্রতিটি শেয়ার কেনার উপায়" },
  { en: "Sell alerts on the shares you own, the same evening", bn: "আপনার কেনা শেয়ারে বিক্রির সতর্কতা, সেদিন সন্ধ্যায়ই" },
  { en: "Our analysis of every share, kept up to date", bn: "প্রতিটি শেয়ারের নিয়মিত হালনাগাদ করা বিশ্লেষণ" },
  { en: "The full check of your portfolio", bn: "আপনার পোর্টফোলিওর পূর্ণ মূল্যায়ন" },
  { en: "Every update on your shares the same evening, and a 9 AM brief", bn: "আপনার শেয়ারের সব আপডেট সেদিন সন্ধ্যাতেই, সঙ্গে সকাল 9টার ব্রিফ" },
  { en: "The whole dividend calendar, with reminders", bn: "পুরো ডিভিডেন্ড ক্যালেন্ডার, রিমাইন্ডারসহ" },
  { en: "Our research reports, our lists of shares, and companies picked from your shares", bn: "আমাদের গবেষণা রিপোর্ট, শেয়ারের তালিকা ও আপনার শেয়ার দেখে বাছাই করা কোম্পানি" },
];

/** Why a visitor came, and the one page that answers it. */
const CHOICES: { key: string; href: string; hrefBn?: string; Icon: typeof IconCap; title: Bi; line: Bi }[] = [
  {
    key: "buy",
    href: "/lists",
    Icon: IconCompass,
    title: { en: "I want to buy a share", bn: "শেয়ার কিনতে চাই" },
    line: { en: "Find strong companies, and what to check before you buy", bn: "শক্তিশালী কোম্পানি খুঁজুন, কেনার আগে কী দেখবেন জেনে নিন" },
  },
  {
    key: "own",
    href: "/portfolio",
    Icon: IconBriefcase,
    title: { en: "I already own shares", bn: "আমার শেয়ার আছে" },
    line: { en: "Add them, and we tell you when something happens", bn: "শেয়ারগুলো যোগ করুন, কিছু ঘটলে আমরা জানাব" },
  },
  {
    key: "new",
    href: "/learn#getting-started",
    hrefBn: "/blog#getting-started",
    Icon: IconCap,
    title: { en: "I am new to shares", bn: "শেয়ার বাজারে আমি নতুন" },
    line: { en: "Open an account and buy your first share, step by step", bn: "অ্যাকাউন্ট খোলা থেকে প্রথম শেয়ার কেনা, ধাপে ধাপে" },
  },
];

function Choices({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  return (
    <ul className="hm-tcard hm-doors hm-doors--three">
      {CHOICES.map((c) => (
        <li key={c.key}>
          <HomeDoor
            href={bn && c.hrefBn ? c.hrefBn : c.href}
            Icon={c.Icon}
            title={bn ? c.title.bn : c.title.en}
            line={bn ? c.line.bn : c.line.en}
            card={`guest-choice-${c.key}`}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * The guest home's second half (2026-11-23): only for a visitor who isn't
 * signed in, and in the HTML for search. Three choices by what they came to do
 * (2026-12-24, the homepage mockup, "Build all eight"), then, in a closed fold
 * that search still reads, the four tabs with every page, its one line and what is free (read from `lib/places.ts`, so a new page shows up
 * here by itself), then what is free and what Premium adds — no price, no
 * link to the plans (the 31 Oct rule on pricing for guests still holds).
 */
export default function NewHere() {
  return (
    <section className="hm-g-new" aria-labelledby="guest-new-h">
      <h2 className="hm-g-h2" id="guest-new-h">
        <T en="What brings you here?" bn="আপনি কী করতে চান?" />
      </h2>
      <TBlock en={<Choices lang="en" />} bn={<Choices lang="bn" />} />

      <details className="hm-tcard hm-g-all">
        <summary>
          <T en="See every page on TopStockBD" bn="TopStockBD-এর সব পেজ দেখুন" />
          <IconChevronDown size={20} />
        </summary>
      <div className="hm-g-places">
        {PLACES.map((pl) => {
          const PlaceIcon = PAGE_ICON[PLACE_ICON[pl.key]] ?? PAGE_ICON.today;
          return (
            <div key={pl.key} className="hm-tcard hm-g-place">
              <Link href={pl.href} className="hm-g-place-h" data-card={`guest-place-${pl.key}`}>
                <span className="hm-g-place-ic" aria-hidden>
                  <PlaceIcon size={20} />
                </span>
                <span className="min-w-0">
                  <span className="hm-g-place-name">
                    <T en={pl.name.en} bn={pl.name.bn} />
                  </span>
                  <span className="hm-g-place-q">
                    <T en={pl.question.en} bn={pl.question.bn} />
                  </span>
                </span>
                <IconChevronRight size={16} />
              </Link>
              <ul className="hm-g-pages">
                {pl.pages.map((p) => {
                  const part = FREE_PART[p.key];
                  const word = FREE_WORD[p.key] ?? { en: "Free", bn: "ফ্রি" };
                  return (
                    <li key={p.key}>
                      <T
                        en={<Link href={p.href} className="hm-g-page" data-card={`guest-page-${p.key}`}>{pageInner(p.name.en, p.line.en, p.premium ? part?.en ?? "Premium" : word.en, !!p.premium)}</Link>}
                        bn={<Link href={p.hrefBn ?? p.href} className="hm-g-page" data-card={`guest-page-${p.key}`}>{pageInner(p.name.bn, p.line.bn, p.premium ? part?.bn ?? "প্রিমিয়াম" : word.bn, !!p.premium)}</Link>}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      </details>

      <h2 className="hm-g-h2 hm-g-gap" id="guest-plans-h">
        <T en="Free and Premium" bn="ফ্রি ও প্রিমিয়াম" />
      </h2>
      <p className="hm-g-rule">
        <T
          en="Look for free. Premium tells you what to do: what to buy, when to think about selling, and what changed on your shares."
          bn="দেখা ফ্রি। করণীয় জানায় প্রিমিয়াম: কোন শেয়ার কেনা যায়, কখন বিক্রির কথা ভাবা দরকার এবং আপনার শেয়ারে কী বদলেছে।"
        />
      </p>
      <div className="hm-g-fp">
        <div className="hm-tcard hm-g-fp-card">
          <h3 className="hm-g-fp-h">
            <T en="Free, with an account" bn="ফ্রি অ্যাকাউন্টে" />
          </h3>
          <ul className="hm-g-fp-list hm-g-fp-list--free">
            {FREE_LIST.map((x) => (
              <li key={x.en}>
                <IconCheck size={16} />
                <span>
                  <T en={x.en} bn={x.bn} />
                </span>
              </li>
            ))}
          </ul>
          {FREE_WEEK_OFFERED && (
            <p className="hm-g-taste">
              <T
                en="Every new account can try all of Premium free for 7 days, once. No card, nothing to cancel."
                bn="প্রতিটি নতুন অ্যাকাউন্টে একবার 7 দিন বিনা খরচে প্রিমিয়ামের সবকিছু ব্যবহার করা যায়। কোনো কার্ড লাগবে না, বাতিলও করতে হবে না।"
              />
            </p>
          )}
        </div>
        <div className="hm-tcard hm-g-fp-card hm-g-fp-card--prem">
          <h3 className="hm-g-fp-h">
            <IconCrown size={16} />
            <T en="Premium adds" bn="প্রিমিয়ামে আরও পাবেন" />
          </h3>
          <ul className="hm-g-fp-list hm-g-fp-list--prem">
            {PREMIUM_LIST.map((x) => (
              <li key={x.en}>
                <IconCrown size={16} />
                <span>
                  <T en={x.en} bn={x.bn} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function pageInner(name: string, line: string, tag: string, premium: boolean) {
  return (
    <>
      <span className="min-w-0">
        <span className="hm-g-page-name">{name}</span>
        <span className="hm-g-page-line">{line}</span>
      </span>
      <span className={`hm-g-tag ${premium ? "hm-g-tag--prem" : ""}`}>
        {premium && <IconCrown size={12} />}
        {tag}
      </span>
    </>
  );
}
