import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import { IconArrowRight, IconBlocks } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

// A light copy of the builder's path, job words and the "a bit of everything"
// split (`lib/portfolio-builder.ts` BUILDER_PATH, JOB_WORDS, PURPOSE_MIX.mix):
// importing that file would pull the whole portfolio check into the home.
const BUILDER_PATH = "/portfolio-builder";
const SHAPE: { job: "hold" | "cash" | "grow" | "low"; pct: number; word: Bi }[] = [
  { job: "hold", pct: 35, word: { en: "Hold steady", bn: "স্থির ভিত্তি" } },
  { job: "cash", pct: 25, word: { en: "Pays cash", bn: "নগদ দেয়" } },
  { job: "grow", pct: 20, word: { en: "Grows", bn: "বাড়ছে" } },
  { job: "low", pct: 20, word: { en: "Low price", bn: "কম দামে" } },
];

const STEPS: Bi[] = [
  { en: "How much", bn: "কত টাকা" },
  { en: "What it is for", bn: "কী জন্য" },
  { en: "What kind of companies", bn: "কেমন কোম্পানি" },
];

/**
 * The portfolio builder on the home (2026-12-20, user: "its hard to find.
 * make a promotion in homepage so user find it easily"). Right after the Buy
 * List card on both homes: the Buy List says which strong shares are worth
 * buying, this says how to split your money across them.
 *
 * One teal-edged card: the builder's mark, a title, one line, the shape of a
 * plan (the "a bit of everything" split in the plan's job colours), the
 * three questions, one button. A reader who has built a
 * plan (`/me` `builder.count`) gets "Your portfolio plan" and Open my plan.
 * "First plan free" while the free plan is unused. No price, no crown.
 *
 * No hooks and no fetch (the home keeps one personal request): the guest
 * home renders it on the server, once per language.
 */
export default function BuilderFeature({
  lang,
  kept = false,
  firstFree = true,
}: {
  lang: Lang;
  /** The reader has built a plan before. */
  kept?: boolean;
  /** Their first plan is still free (guests: always). */
  firstFree?: boolean;
}) {
  const bn = lang === "bn";
  const pick = (b: Bi) => (bn ? b.bn : b.en);

  return (
    <section
      className={`hm-bld ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      data-card="builder"
      aria-labelledby={`hm-bld-h-${lang}`}
    >
      <div className="hm-bld-band">
        <span className="hm-bld-mark" aria-hidden>
          <IconBlocks size={24} />
        </span>
        <div className="hm-bld-head">
          <p className="hm-bld-eye">
            {bn ? "পোর্টফোলিও বিল্ডার" : "Portfolio builder"}
            {firstFree && !kept && <span className="hm-bld-free">{bn ? "প্রথম প্ল্যান ফ্রি" : "First plan free"}</span>}
          </p>
          <h2 id={`hm-bld-h-${lang}`} className="hm-bld-h">
            {kept
              ? bn
                ? "আপনার পোর্টফোলিও পরিকল্পনা"
                : "Your portfolio plan"
              : bn
                ? "বিনিয়োগের টাকা আছে? পুরো পোর্টফোলিও বানিয়ে নিন"
                : "Have money to invest? Get a whole portfolio"}
          </h2>
          <p className="hm-bld-lead">
            {kept
              ? bn
                ? "প্রতিদিন বাজার বন্ধের পর পরিকল্পনাটি যাচাই করা হয়। কোন শেয়ারে কী বদলেছে, খুলে দেখুন।"
                : "We follow it after every close. Open it to see what changed on its shares."
              : bn
                ? "তিনটি প্রশ্নের উত্তর দিন। আপনার টাকা শক্তিশালী কোম্পানিগুলোতে ভাগ করে দেওয়া হবে: কোন শেয়ার, কতটি করে, আর কেন।"
                : "Answer three questions. We split your money across strong companies: which shares, how many of each, and why."}
          </p>
        </div>
      </div>

      <div className="hm-bld-body">
        <div className="hm-bld-shape">
          <span className="hm-bld-bar" aria-hidden>
            {SHAPE.map((j) => (
              <i key={j.job} data-job={j.job} style={{ width: `${j.pct}%` }} />
            ))}
          </span>
          <ul className="hm-bld-jobs">
            {SHAPE.map((j) => (
              <li key={j.job} data-job={j.job}>
                <i aria-hidden />
                {pick(j.word)}
              </li>
            ))}
          </ul>
        </div>
        {!kept && (
          <ol className="hm-bld-steps">
            {STEPS.map((s, i) => (
              <li key={s.en}>
                <span className="hm-bld-n" aria-hidden>
                  {i + 1}
                </span>
                {pick(s)}
              </li>
            ))}
          </ol>
        )}
        <Link
          href={`${BUILDER_PATH}?src=home`}
          className="btn-primary btn-lg btn-block hm-bld-btn"
          data-card={kept ? "builder-open" : "builder-start"}
        >
          <IconBlocks size={20} />
          <span>{kept ? (bn ? "আমার পরিকল্পনা খুলুন" : "Open my plan") : bn ? "আমার পোর্টফোলিও বানান" : "Build my portfolio"}</span>
          <IconArrowRight size={20} />
        </Link>
      </div>
    </section>
  );
}
