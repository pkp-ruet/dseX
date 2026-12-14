"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function ProfileError({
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
      where="profile"
      title={<T en="We couldn't load your profile" bn="আপনার প্রোফাইল এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/portfolio", label: <T en="Your portfolio" bn="আপনার পোর্টফোলিও" /> }]}
    />
  );
}
