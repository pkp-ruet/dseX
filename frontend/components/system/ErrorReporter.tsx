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
    // The Content-Security-Policy (next.config.ts) blocked something: a host we
    // forgot to allow shows up on /admin/errors before a reader finds the
    // broken part. Host only, never the full address (it could carry a token).
    // Extensions' own blocks and inline/eval blocks tell us nothing to allow.
    const onCsp = (ev: SecurityPolicyViolationEvent) => {
      if (ev.sourceFile && !ev.sourceFile.startsWith(window.location.origin)) return;
      let host = "";
      try {
        const url = new URL(ev.blockedURI);
        if (url.protocol !== "https:" && url.protocol !== "http:" && url.protocol !== "wss:") return;
        host = url.host;
      } catch {
        return;
      }
      reportError(`CSP blocked ${ev.effectiveDirective} from ${host}`, "csp", "csp");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    document.addEventListener("securitypolicyviolation", onCsp);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      document.removeEventListener("securitypolicyviolation", onCsp);
    };
  }, []);
  return null;
}
