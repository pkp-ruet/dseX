"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/ui/Skeleton";
import MaskedName from "@/components/premium/MaskedName";
import { T } from "@/components/i18n/T";
import { IconBlocks, IconCheck } from "@/components/ui/icons";
import { authHref } from "@/lib/next-path";
import { getBuilderSample } from "@/lib/api";
import { BUILDER_PATH, JOB_WORDS, PURPOSE_WORDS, taka, type SamplePlan } from "@/lib/portfolio-builder";

/**
 * Signed out (2026-11-23, user: "user must sign in to use this builder"):
 * what the builder does and one way in. The free plan belongs to an account,
 * so signing out can't give a second one.
 *
 * 2026-12-20: beside the ask, today's real ৳1 lakh plan ("a bit of
 * everything") with the companies held back (`GET
 * /api/portfolio-builder/sample`): each share's job, business and money, the
 * names a grey bar. Signing in shows the names of the reader's own plan.
 */
export default function BuilderSignIn() {
  const [sample, setSample] = useState<SamplePlan | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    getBuilderSample()
      .then((s) => live && setSample(s.items.length ? s : null))
      .catch(() => live && setSample(null));
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="pb-signin" aria-labelledby="pb-signin-t">
      <div className="pb-signin-ask">
        <span className="pb-signin-ic" aria-hidden="true">
          <IconBlocks size={24} />
        </span>
        <h2 id="pb-signin-t" className="pb-signin-h">
          <T en="Sign in to build your portfolio" bn="পোর্টফোলিও বানাতে সাইন ইন করুন" />
        </h2>
        <ul className="pb-signin-list">
          {[
            { en: "Answer three questions: how much, what it is for, what kind of companies", bn: "তিনটি প্রশ্নের উত্তর দিন: কত টাকা, কী জন্য, কেমন কোম্পানি" },
            { en: "Get a whole portfolio: which shares, how many of each, and why", bn: "পুরো পোর্টফোলিও পাবেন: কোন শেয়ার, কতটি করে, আর কেন" },
            { en: "We follow your plan after every close and tell you when something changes", bn: "প্রতিদিন বাজার বন্ধের পর আপনার পরিকল্পনা যাচাই করা হয়, কিছু বদলালে জানানো হয়" },
            { en: "Your first plan is free, in full", bn: "প্রথম পরিকল্পনা পুরোটাই ফ্রি" },
          ].map((l) => (
            <li key={l.en}>
              <IconCheck size={16} />
              <T en={l.en} bn={l.bn} />
            </li>
          ))}
        </ul>
        <div className="pb-signin-cta">
          <Button href={authHref("/register", BUILDER_PATH)} size="lg">
            <T en="Create a free account" bn="ফ্রি অ্যাকাউন্ট খুলুন" />
          </Button>
          <Button href={authHref("/login", BUILDER_PATH)} variant="quiet" size="lg">
            <T en="Sign in" bn="সাইন ইন" />
          </Button>
        </div>
      </div>

      {sample === undefined ? (
        <Skeleton className="w-full" height={280} />
      ) : sample ? (
        <SampleCard s={sample} />
      ) : null}
    </section>
  );
}

function SampleCard({ s }: { s: SamplePlan }) {
  const p = PURPOSE_WORDS[s.answers.purpose];
  return (
    <section className="pb-sample" aria-labelledby="pb-sample-t">
      <p className="pb-eye">
        <T en="An example, built today" bn="একটি উদাহরণ, আজকের দামে" />
      </p>
      <h3 id="pb-sample-t" className="pb-sample-h">
        <T
          en={`${taka(s.answers.amount)} · ${p?.chip.en ?? ""}`}
          bn={`${taka(s.answers.amount)} · ${p?.chip.bn ?? ""}`}
        />
      </h3>
      <div className="pb-split" aria-hidden="true">
        {s.jobs.map((j) => (
          <i key={j.job} data-job={j.job} style={{ width: `${Math.max(2, j.pct)}%` }} />
        ))}
      </div>
      <ul className="pb-sample-rows">
        {s.items.map((i, n) => (
          <li key={n} data-job={i.job}>
            <span className="pb-job">
              <i aria-hidden="true" />
              <T en={JOB_WORDS[i.job]?.en ?? ""} bn={JOB_WORDS[i.job]?.bn ?? ""} />
            </span>
            <span className="pb-sample-name">
              <MaskedName name={i.sector} />
              <span className="pb-code">{i.sector ? <T en={i.sector} bn={i.sector_bn || i.sector} /> : null}</span>
            </span>
            <span className="num pb-sample-amt">{taka(i.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="pb-sample-foot">
        <T
          en={`${s.totals.shares} companies in ${s.totals.businesses} businesses, from the ${s.pool?.strong ?? s.totals.shares} our analysis rates strong today. Sign in to see the names in your own plan.`}
          bn={`আজ আমাদের বিশ্লেষণে শক্তিশালী ${s.pool?.strong ?? s.totals.shares}টি কোম্পানি থেকে ${s.totals.businesses}টি ব্যবসায় ${s.totals.shares}টি কোম্পানি। নিজের পরিকল্পনায় নামগুলো দেখতে সাইন ইন করুন।`}
        />
      </p>
    </section>
  );
}
