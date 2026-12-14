"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

export default function StockError({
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
      where="stock/code"
      title={<T en="We couldn't load this stock" bn="এই শেয়ারের তথ্য এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/stocks", label: <T en="Browse all stocks" bn="সব শেয়ার দেখুন" /> }]}
    />
  );
}
