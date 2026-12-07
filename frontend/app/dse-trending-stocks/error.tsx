"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function TrendingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("dse-trending-stocks failed to render:", error);
  }, [error]);

  return (
    <ErrorState
      title={<T en="We couldn't load trending stocks" bn="ট্রেন্ডিং শেয়ার এখন লোড করা যাচ্ছে না" />}
      onRetry={reset}
      links={[{ href: "/dsestockranking", label: <T en="Stock rankings" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
