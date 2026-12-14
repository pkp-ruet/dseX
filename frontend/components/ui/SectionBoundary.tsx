"use client";

import { Component, type ReactNode } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";
import { clearPageCaches, reportError } from "@/lib/report-error";

interface Props {
  /** Where this is, for the report (`portfolio:hero`, `home:your-shares`). */
  where: string;
  /** `card` (default) shows a small "couldn't show this part" card;
   *  `hide` renders nothing (floating chrome, optional extras). */
  fallback?: "card" | "hide";
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * Keeps one broken section from taking the whole page down (2026-12-15: one
 * bad watch event blanked the portfolio for six readers). A crash inside is
 * reported (`reportError`), the page caches are dropped so the next visit
 * paints from fresh data, and only this part shows the fallback.
 *
 * It catches render errors of its children only: work done in the parent
 * (a `useMemo` above it) must be inside, or guarded with `lib/safe.ts`.
 */
export default class SectionBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error, this.props.where, "section");
    clearPageCaches();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback === "hide") return null;
    return (
      <ErrorState
        size="inline"
        title={<T en="We couldn't show this part" bn="এই অংশটি দেখানো যাচ্ছে না" />}
        message={
          <T
            en="Something went wrong here. We have been told about it. The rest of the page works as usual."
            bn="এখানে একটি সমস্যা হয়েছে। আমরা খবর পেয়েছি। পেজের বাকি অংশ আগের মতোই কাজ করছে।"
          />
        }
        className="my-3"
      />
    );
  }
}
