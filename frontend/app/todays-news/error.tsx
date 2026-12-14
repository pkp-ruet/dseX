"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function TodaysNewsError({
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
      where="todays-news"
      title={<T en="We couldn't load today's news" bn="আজকের খবর এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/dse-today", label: <T en="Market today" bn="আজকের শেয়ার বাজার" /> }]}
    />
  );
}
