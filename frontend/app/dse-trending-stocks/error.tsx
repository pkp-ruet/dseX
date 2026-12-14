"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function TrendingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      error={error}
      reset={reset}
      where="dse-trending-stocks"
      title={<T en="We couldn't load trending stocks" bn="ট্রেন্ডিং শেয়ার এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/dsestockranking", label: <T en="Stock rankings" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
