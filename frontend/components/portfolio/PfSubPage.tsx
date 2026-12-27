"use client";

import { useEffect, useState, type ReactNode } from "react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Link from "@/components/ui/Link";
import Skeleton from "@/components/ui/Skeleton";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";
import { authHref } from "@/lib/next-path";
import { useAuth } from "@/context/AuthContext";

/** The portfolio a `/portfolio/…` page is about (`?pid=`); undefined until read. */
export function usePidParam(): string | null | undefined {
  const [pid, setPid] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    setPid(new URLSearchParams(window.location.search).get("pid"));
  }, []);
  return pid;
}

/**
 * The frame of a page under /portfolio (dividend year, your month): sign-in
 * card, skeleton, error card, else the page; the way back under all of them.
 */
export default function PfSubPage({
  path,
  signIn,
  failed,
  error,
  ready,
  children,
}: {
  path: string;
  /** "Sign in to see …". */
  signIn: ReactNode;
  /** The error card's title. */
  failed: ReactNode;
  error: boolean;
  ready: boolean;
  children: ReactNode;
}) {
  const { isLoggedIn, isLoading } = useAuth();
  let body: ReactNode;
  if (!isLoading && !isLoggedIn) {
    body = (
      <Card padding="md" className="text-center">
        <p className="font-semibold text-text-main">{signIn}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button href={authHref("/login", path)}>
            <T en="Sign in" bn="সাইন ইন" />
          </Button>
          <Button href={authHref("/register", path)} variant="quiet">
            <T en="Create an account" bn="অ্যাকাউন্ট খুলুন" />
          </Button>
        </div>
      </Card>
    );
  } else if (error) {
    body = <ErrorState size="inline" title={failed} reload />;
  } else if (isLoading || !ready) {
    body = (
      <Card padding="md">
        <Skeleton width="40%" height={20} className="mb-3" />
        <Skeleton width="100%" height={160} />
      </Card>
    );
  } else {
    body = children;
  }
  return (
    <div className="flex flex-col gap-4">
      {body}
      <Link href="/portfolio" className="pf-link print-hide">
        <T en="← Back to your portfolio" bn="← আপনার পোর্টফোলিওতে ফিরুন" />
      </Link>
    </div>
  );
}
