"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function DividendCalendarError({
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
      where="dividend-calendar"
      title={<T en="We couldn't load the dividend calendar" bn="ডিভিডেন্ড ক্যালেন্ডার এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/dsestockranking", label: <T en="Stock rankings" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
