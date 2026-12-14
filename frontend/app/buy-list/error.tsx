"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function BuyListError({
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
      where="buy-list"
      title={<T en="We couldn't load the Buy List" bn="কেনার তালিকা এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/dsestockranking", label: <T en="Company ranking" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
