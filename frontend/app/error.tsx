"use client";

import RouteError from "@/components/ui/RouteError";
import { T } from "@/components/i18n/T";

/**
 * Root error boundary — catches any server-component throw under `app/` that a
 * route doesn't handle itself. Shares copy and layout with every other failure
 * surface via RouteError (reports the crash, clears page caches).
 */
export default function RootError({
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
      where="root"
      links={[{ href: "/dsestockranking", label: <T en="Stock rankings" bn="কোম্পানির র‍্যাঙ্কিং" /> }]}
    />
  );
}
