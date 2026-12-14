"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function ForYouError({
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
      where="for-you"
      title={<T en="We couldn't load your list" bn="আপনার তালিকা এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/dsestockranking", label: <T en="Company ranking" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
