"use client";

import { startTransition, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";
import { clearPageCaches, reportPageCrash } from "@/lib/report-error";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
  /** The route, for the report (`portfolio`, `stock`). */
  where: string;
  title?: ReactNode;
  links?: { href: string; label: ReactNode }[];
}

/**
 * THE body of every route `error.tsx`. Reports the crash (`/admin/errors`),
 * drops the page caches so "Try again" paints from fresh data instead of the
 * cached reply that may have caused it, and retries with a server refresh.
 *
 * A server-side failure (has a `digest`) is usually the backend timing out;
 * a crash in the browser is a fault on our side — the words say which.
 */
export default function RouteError({ error, reset, where, title, links }: Props) {
  const router = useRouter();
  const serverSide = Boolean(error.digest);

  useEffect(() => {
    // A tab running an old build reloads instead (lib/report-error.ts).
    reportPageCrash(error, `route:${where}`, serverSide ? "server-render" : "route");
    clearPageCaches();
  }, [error, where, serverSide]);

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <ErrorState
      title={title}
      message={
        serverSide ? undefined : (
          <T
            en="Something went wrong on our side while showing this page. We have been told about it. Please try again."
            bn="পেজটি দেখাতে গিয়ে আমাদের দিকে একটি সমস্যা হয়েছে। আমরা খবর পেয়েছি। আবার চেষ্টা করুন।"
          />
        )
      }
      onRetry={retry}
      links={links}
    />
  );
}
