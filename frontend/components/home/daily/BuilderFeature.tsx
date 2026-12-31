import HomeDoor from "@/components/home/daily/HomeDoor";
import type { Lang } from "@/context/LangContext";
import { IconBlocks } from "@/components/ui/icons";

type Bi = { en: string; bn: string };

// Not from `lib/portfolio-builder.ts`: importing that file would pull the
// whole portfolio check into the home.
export const BUILDER_HREF = "/portfolio-builder?src=home";

/** The builder's name and line on the home: "Open my plan" once a reader has
 *  built one (`/me` `builder.count`), else what it does. */
export function builderWords(kept: boolean, firstFree: boolean): { title: Bi; line: Bi } {
  if (kept) {
    return {
      title: { en: "Open my plan", bn: "আমার পরিকল্পনা খুলুন" },
      line: { en: "We follow it after every close.", bn: "প্রতিদিন বাজার বন্ধের পর পরিকল্পনাটি যাচাই করা হয়।" },
    };
  }
  return {
    title: { en: "Have money to invest? Get a whole portfolio", bn: "বিনিয়োগের টাকা আছে? পুরো পোর্টফোলিও বানিয়ে নিন" },
    line: firstFree
      ? { en: "Answer three questions. Your first plan is free.", bn: "তিনটি প্রশ্নের উত্তর দিন। প্রথম প্ল্যান ফ্রি।" }
      : { en: "Answer three questions.", bn: "তিনটি প্রশ্নের উত্তর দিন।" },
  };
}

/**
 * The portfolio builder's small card on the guest home (2026-12-20, user: "its
 * hard to find. make a promotion in homepage"; small since 2026-12-24). On the
 * signed-in home it is a shortcut, or a new account's first `ExploreIntro` row (2027-01-01). No
 * price, no crown, no fetch.
 */
export default function BuilderFeature({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const w = builderWords(false, true);
  return (
    <section
      className={`hm-tcard hm-bld ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      aria-label={bn ? "পোর্টফোলিও বিল্ডার" : "Portfolio builder"}
    >
      <HomeDoor
        href={BUILDER_HREF}
        Icon={IconBlocks}
        title={bn ? w.title.bn : w.title.en}
        line={bn ? w.line.bn : w.line.en}
        card="builder-start"
        tone="info"
      />
    </section>
  );
}
