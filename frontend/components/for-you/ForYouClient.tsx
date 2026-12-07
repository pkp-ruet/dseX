"use client";

import { authHref } from "@/lib/next-path";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiGetForYou, apiHideForYou, type ForYou, type ForYouPick } from "@/lib/api";
import { usePremium } from "@/lib/premium";
import { trackEvent } from "@/lib/track";
import { toast } from "@/lib/toast";
import { T } from "@/components/i18n/T";
import Button from "@/components/ui/Button";
import ErrorState from "@/components/ui/ErrorState";
import Skeleton from "@/components/ui/Skeleton";
import ForYouPremium, { FOR_YOU_PREMIUM_ANCHOR } from "@/components/for-you/ForYouPremium";
import HowWePick from "@/components/for-you/HowWePick";
import { ForYouIntro, SectionHead } from "@/components/for-you/ForYouParts";
import ForYouList, { ForYouLockedList } from "@/components/for-you/ForYouList";

/**
 * "Based on your shares" (`/for-you`; Discover until 2026-11-18). One
 * `GET /api/user/for-you` — backend services/for_you.py.
 *
 * Every reader: one intro card ("Worth a look", the count, the note, the
 * shares the picks came from), then the picks in THE list view (2026-11-25,
 * step 4 of the simplify review; For you moved from My shares to Lists): a
 * heading per share of the reader's, each row why it fits, a tap opens what
 * it shares and read · follow · not for me. Free: the same list with each
 * pick's business, the names locked, and one Premium card under it. No
 * shares yet: a free starter list in the same view.
 */
export default function ForYouClient() {
  const { isLoggedIn, isLoading } = useAuth();
  const { isPremium } = usePremium();
  const [data, setData] = useState<ForYou | null>(null);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const tracked = useRef(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    let live = true;
    apiGetForYou()
      .then((d) => live && setData(d))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [isLoggedIn]);

  useEffect(() => {
    if (!data || tracked.current) return;
    tracked.current = true;
    trackEvent("for_you_view", {
      plan: isPremium ? "premium" : "free",
      mode: data.mode,
      n: data.counts?.total ?? data.items.length,
      groups: data.groups?.length ?? 0,
      read: data.based_on.read ?? 0,
    });
  }, [data, isPremium]);

  // A home-row tap can open `#pick-CODE` / `#fu-g-KEY`; the rows arrive
  // after the page, so the browser can't jump there on its own.
  useEffect(() => {
    if (!data || typeof window === "undefined") return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || !(id.startsWith("pick-") || id.startsWith("fu-g-") || id === "how" || id === FOR_YOU_PREMIUM_ANCHOR)) return;
    const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(raf);
  }, [data]);

  const items = useMemo(() => (data?.items ?? []).filter((p) => !hidden.has(p.code)), [data, hidden]);
  const starter = useMemo(() => (data?.starter ?? []).filter((p) => !hidden.has(p.code)), [data, hidden]);

  const onHide = (p: ForYouPick) => {
    setHidden((s) => new Set(s).add(p.code));
    trackEvent("for_you_hide", { code: p.code, kind: p.kind });
    apiHideForYou(p.code).catch(() => {
      setHidden((s) => {
        const next = new Set(s);
        next.delete(p.code);
        return next;
      });
      toast({ message: <T en="That didn't save. Please try again." bn="সেভ হয়নি। আবার চেষ্টা করুন।" />, tone: "error" });
    });
    toast({
      message: <T en={`${p.code} is hidden for 90 days.`} bn={`${p.code} আগামী 90 দিন আর দেখানো হবে না।`} />,
      action: {
        label: <T en="Undo" bn="ফিরিয়ে আনুন" />,
        onClick: () => {
          setHidden((s) => {
            const next = new Set(s);
            next.delete(p.code);
            return next;
          });
          apiHideForYou(p.code, true).catch(() => undefined);
        },
      },
    });
  };

  if (isLoading || (isLoggedIn && !data && !failed)) return <ForYouSkeleton />;

  if (!isLoggedIn) {
    return (
      <>
        <GuestCard />
        <HowWePick funnel={null} />
      </>
    );
  }

  if (failed || !data) {
    return (
      <ErrorState
        title={<T en="Your list didn't load" bn="আপনার তালিকা লোড হয়নি" />}
        message={<T en="Please try again in a moment." bn="একটু পরে আবার চেষ্টা করুন।" />}
        reload
      />
    );
  }

  const addButtons = (
    <div className="fu-start-acts">
      <Button href="/my" size="sm">
        <T en="Watch a share" bn="একটি শেয়ারে নজর রাখুন" />
      </Button>
      <Button href="/portfolio" variant="quiet" size="sm">
        <T en="Add your portfolio" bn="পোর্টফোলিও যোগ করুন" />
      </Button>
    </div>
  );

  // No shares, follows or reads yet: the starter list, free for everyone.
  if (data.mode === "generic") {
    return (
      <>
        <ForYouIntro />
        <section className="fu-sec" aria-labelledby="fu-start-t">
          <SectionHead
            id="fu-start-t"
            title={<T en="Strong companies to start with" bn="শুরু করার মতো শক্তিশালী কোম্পানি" />}
            line={
              <T
                en="Follow a share, add your portfolio or open a few stock pages, and we'll pick companies based on them. Until then, these strong, well-known companies are a good place to start."
                bn="ওয়াচলিস্টে একটি শেয়ার রাখুন, পোর্টফোলিও যোগ করুন বা কয়েকটি শেয়ারের পেজ খুলুন; সেগুলোর ভিত্তিতে কোম্পানি বাছাই করা হবে। ততদিন এই শক্তিশালী ও পরিচিত কোম্পানিগুলো দিয়ে শুরু করতে পারেন।"
              />
            }
          >
            {addButtons}
          </SectionHead>
          <ForYouList id="for-you-start" picks={starter.length > 0 ? starter : items} onHide={onHide} />
        </section>
        <HowWePick funnel={data.funnel} />
      </>
    );
  }

  const groups = (data.groups ?? [])
    .map((g) => ({ g, picks: items.filter((p) => p.group_key === g.key) }))
    .filter(({ g, picks }) => (isPremium ? picks.length > 0 : g.n > 0))
    .map(({ g, picks }) => ({ g: isPremium ? { ...g, n: picks.length } : g, picks }));

  // Personal, but nothing tied to their shares passes today.
  if (groups.length === 0) {
    return (
      <>
        <ForYouIntro />
        {starter.length > 0 && (
          <section className="fu-sec" aria-labelledby="fu-start-t">
            <SectionHead
              id="fu-start-t"
              title={<T en="Nothing tied to your shares today" bn="আজ আপনার শেয়ারের সঙ্গে মেলে এমন কিছু নেই" />}
              line={
                data.note ? (
                  <T en={data.note.en} bn={data.note.bn} />
                ) : (
                  <T
                    en="No strong company tied to your shares passes all our checks today. We don't fill the list with others. Until something does, these strong, well-known companies are worth knowing."
                    bn="আজ আপনার শেয়ারের সঙ্গে যুক্ত কোনো শক্তিশালী কোম্পানি সব মানদণ্ডে উত্তীর্ণ হয়নি। অন্য কিছু দিয়ে তালিকা ভরানো হয় না। ততদিন এই শক্তিশালী ও পরিচিত কোম্পানিগুলো জেনে রাখতে পারেন।"
                  />
                )
              }
            />
            <ForYouList id="for-you-start" picks={starter} onHide={onHide} />
          </section>
        )}
        <HowWePick funnel={data.funnel} />
      </>
    );
  }

  const shown: ForYou = isPremium
    ? { ...data, counts: { ...(data.counts ?? { total: 0, new: 0, own: 0, strong: 0 }), total: items.length } }
    : data;
  return (
    <>
      <ForYouIntro data={{ ...shown, groups: groups.map((x) => x.g) }} linkGroups />
      <div className="fu-groups">
        {isPremium ? (
          <ForYouList id="for-you" picks={groups.flatMap((x) => x.picks)} groups={groups.map((x) => x.g)} onHide={onHide} />
        ) : (
          <>
            <ForYouLockedList id="for-you" groups={groups.map((x) => x.g)} />
            <ForYouPremium data={data} />
          </>
        )}
      </div>
      <HowWePick funnel={data.funnel} />
    </>
  );
}

function GuestCard() {
  return (
    <div className="fu-intro soft-card">
      <h2 className="fu-intro-h">
        <T en="Companies to look at next, picked from your shares" bn="আপনার শেয়ারের ভিত্তিতে বাছাই করা, পরবর্তী বিবেচনার কোম্পানি" />
      </h2>
      <p className="fu-intro-note">
        <T
          en="After every close we look at the shares you own, follow and read about, and find strong companies tied to each one: a stronger company beside a weak share of yours, one like a share you like, or a business you don't have yet. Open a free account to start."
          bn="প্রতিদিন লেনদেন শেষে আপনার কেনা, ওয়াচলিস্টের ও পড়ে দেখা শেয়ারগুলো বিশ্লেষণ করে প্রতিটির সঙ্গে যুক্ত শক্তিশালী কোম্পানি খোঁজা হয়: আপনার দুর্বল শেয়ারের পাশে আরও শক্তিশালী একটি, পছন্দের শেয়ারের মতো একটি, অথবা এমন ব্যবসা যা আপনার পোর্টফোলিওতে এখনো নেই। শুরু করতে একটি ফ্রি অ্যাকাউন্ট খুলুন।"
        />
      </p>
      <div className="fu-start-acts">
        <Button href={authHref("/register", "/for-you")}>
          <T en="Create a free account" bn="ফ্রি অ্যাকাউন্ট খুলুন" />
        </Button>
        <Button href={authHref("/login", "/for-you")} variant="quiet">
          <T en="Sign in" bn="সাইন ইন" />
        </Button>
      </div>
    </div>
  );
}

function ForYouSkeleton() {
  return (
    <div aria-busy="true" className="fu-groups">
      <div className="soft-card grid gap-3 p-5">
        <Skeleton width="40%" height={14} />
        <Skeleton width="60%" height={30} />
        <Skeleton width="90%" />
      </div>
      {[0, 1].map((k) => (
        <div key={k} className="soft-card grid gap-3 p-5">
          <Skeleton width="45%" height={18} />
          <Skeleton width="85%" />
          <Skeleton width="100%" height={72} />
        </div>
      ))}
    </div>
  );
}
