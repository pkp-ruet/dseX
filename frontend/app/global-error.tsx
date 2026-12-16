"use client";

import "./globals.css";
import "./styles/states.css";
import { useEffect } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { T } from "@/components/i18n/T";
import { LANG_BOOT_SCRIPT, DEFAULT_LANG } from "@/lib/lang";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { clearPageCaches, reportPageCrash } from "@/lib/report-error";

/**
 * The last boundary: a crash in the root layout itself (navbar, providers),
 * which `app/error.tsx` can't catch. Replaces the whole document, so it sets
 * the language and theme itself. Reports the crash and clears page caches.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportPageCrash(error, "route:global", "global");
    clearPageCaches();
  }, [error]);

  return (
    <html lang={DEFAULT_LANG} data-lang={DEFAULT_LANG} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen">
        <main className="max-w-5xl mx-auto w-full px-4 py-10">
          <ErrorState
            message={
              <T
                en="Something went wrong on our side. We have been told about it. Please reload the page."
                bn="আমাদের দিকে একটি সমস্যা হয়েছে। আমরা খবর পেয়েছি। পেজটি আবার লোড করুন।"
              />
            }
            reload
          />
        </main>
      </body>
    </html>
  );
}
