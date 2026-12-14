"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function NotificationsError({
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
      where="notifications"
      title={<T en="We couldn't load your notifications" bn="আপনার নোটিফিকেশন এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/my", label: <T en="Your watchlist" bn="আপনার ওয়াচলিস্ট" /> }]}
    />
  );
}
