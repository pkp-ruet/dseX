"use client";

import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import { PremiumGo, useFreeWeek } from "@/components/premium/FreeWeek";

/**
 * /premium's free-week card (2026-11-30): above the plans, for a reader who
 * may still start it (or a guest, who signs up for it). Gone for everyone else.
 * One row from 640px: crown · what it is · the button; then a quiet "or choose
 * a plan" divider. Styles `.pm-fw*` in `app/styles/premium.css`.
 */
export default function FreeWeekOffer() {
  const { offer } = useFreeWeek();
  if (!offer) return null;
  return (
    <>
      <div className="pm-fw" role="region" aria-labelledby="pm-fw-h">
        <span className="pm-fw-ic" aria-hidden="true">
          <IconCrown size={20} />
        </span>
        <div className="pm-fw-txt">
          <h2 id="pm-fw-h" className="pm-fw-h">
            <T en="Try Premium free for 7 days" bn="7 দিন বিনা খরচে প্রিমিয়াম ব্যবহার করুন" />
          </h2>
          <p className="pm-fw-p">
            <T en="No card, and nothing to cancel. It simply ends." bn="কোনো কার্ড লাগে না, বাতিলও করতে হয় না। মেয়াদ শেষে নিজেই বন্ধ হয়ে যায়।" />
          </p>
        </div>
        <div className="pm-fw-go">
          <PremiumGo
            src="premium-page"
            href="#pay"
            short
            block
            startLabel={{ en: "Start free week", bn: "ফ্রি সপ্তাহ শুরু করুন" }}
          >
            <T en="Start free week" bn="ফ্রি সপ্তাহ শুরু করুন" />
          </PremiumGo>
        </div>
      </div>
      <p className="pm-fw-or">
        <span>
          <T en="or choose a plan" bn="অথবা একটি প্ল্যান বেছে নিন" />
        </span>
      </p>
    </>
  );
}
