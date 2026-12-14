"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function SectorError({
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
      where="sector/slug"
      title={<T en="We couldn't load this sector" bn="এই সেক্টরের তথ্য এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/sectors", label: <T en="All sectors" bn="সব সেক্টর" /> }]}
    />
  );
}
