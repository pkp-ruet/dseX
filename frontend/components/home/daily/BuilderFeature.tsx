import HomeDoor from "@/components/home/daily/HomeDoor";
import type { Lang } from "@/context/LangContext";
import { IconBlocks } from "@/components/ui/icons";

// Not from `lib/portfolio-builder.ts`: importing that file would pull the
// whole portfolio check into the home.
const BUILDER_PATH = "/portfolio-builder";

/**
 * The portfolio builder on the home (2026-12-20, user: "its hard to find.
 * make a promotion in homepage"), right after the Buy List card on both
 * homes. One small card since 2026-12-24 (the homepage mockup, "Build all
 * eight"): the big card, its plan bar and its three steps left, so the Buy
 * List keeps the home's only big button. A reader who has built a plan
 * (`/me` `builder.count`) gets "Open my plan". No price, no crown, no fetch.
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
  const title = kept
    ? bn
      ? "আমার পরিকল্পনা খুলুন"
      : "Open my plan"
    : bn
      ? "বিনিয়োগের টাকা আছে? পুরো পোর্টফোলিও বানিয়ে নিন"
      : "Have money to invest? Get a whole portfolio";
  const line = kept
    ? bn
      ? "প্রতিদিন বাজার বন্ধের পর পরিকল্পনাটি যাচাই করা হয়।"
      : "We follow it after every close."
    : firstFree
      ? bn
        ? "তিনটি প্রশ্নের উত্তর দিন। প্রথম প্ল্যান ফ্রি।"
        : "Answer three questions. Your first plan is free."
      : bn
        ? "তিনটি প্রশ্নের উত্তর দিন।"
        : "Answer three questions.";

  return (
    <section
      className={`hm-tcard hm-bld ${bn ? "font-bn" : ""}`}
      lang={bn ? "bn" : undefined}
      aria-label={bn ? "পোর্টফোলিও বিল্ডার" : "Portfolio builder"}
    >
      <HomeDoor
        href={`${BUILDER_PATH}?src=home`}
        Icon={IconBlocks}
        title={title}
        line={line}
        card={kept ? "builder-open" : "builder-start"}
        tone="info"
      />
    </section>
  );
}
