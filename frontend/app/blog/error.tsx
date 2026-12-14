"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/** Route error boundary — same surface as app/error.tsx, route-specific copy. */
export default function BlogError({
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
      where="blog"
      title={<T en="We couldn't load this post" bn="এই লেখাটি এখন লোড করা যাচ্ছে না" />}
      links={[{ href: "/blog", label: <T en="All posts" bn="সব লেখা" /> }]}
    />
  );
}
