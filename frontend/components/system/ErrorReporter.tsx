"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/**
 * Reports errors React's boundaries never see: thrown in event handlers,
 * timers and promises. Mounted once in the root layout; renders nothing.
 */
export default function ErrorReporter() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => {
      // Only our bundle's scripts: another site's (ads, extensions) or one the
      // browser injects into the page (Chrome on iPhone's are reported as
      // lines of the page itself) tell us nothing we can fix.
      if (ev.filename && !ev.filename.startsWith(`${window.location.origin}/_next/`)) return;
      reportError(ev.error ?? ev.message, "window", "error");
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      reportError(ev.reason, "promise", "rejection");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
