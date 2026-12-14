"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiGetAdminErrors, type AdminErrorRow } from "@/lib/api";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Skeleton from "@/components/ui/Skeleton";

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** /admin/errors: every page crash and server error of the last 14 days,
 *  one row per kind, the ones hitting most readers first. */
export default function AdminErrorsClient() {
  const router = useRouter();
  const { isLoading, isLoggedIn, isAdmin } = useAuth();
  const [rows, setRows] = useState<AdminErrorRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn) router.replace("/login");
    else if (!isAdmin) router.replace("/");
  }, [isLoading, isLoggedIn, isAdmin, router]);

  const load = useCallback(() => {
    setFailed(false);
    apiGetAdminErrors(14)
      .then((r) => setRows(r.errors))
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (!isAdmin) return null;

  return (
    <div className="page-narrow">
      <PageHeader
        title="Errors"
        lead="Page crashes from readers' browsers and server errors, last 14 days. A new kind sends a push to admins."
        actions={
          <Button variant="quiet" size="sm" onClick={load}>
            Check again
          </Button>
        }
      />
      {failed && <ErrorState size="inline" title="Couldn't load the errors" onRetry={load} />}
      {!rows && !failed && <Skeleton height={160} />}
      {rows && rows.length === 0 && <EmptyState title="No errors in the last 14 days" />}
      {rows && rows.length > 0 && (
        <ul className="soft-card divide-y divide-border overflow-hidden">
          {rows.map((r) => (
            <li key={r.sig} className="p-4">
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => setOpen(open === r.sig ? null : r.sig)}
                aria-expanded={open === r.sig}
              >
                <p className="m-0 text-sm text-text-muted">
                  {r.source === "client" ? "Page crash" : "Server error"} · {r.where || r.route} · {r.readers} readers · {r.count} times
                </p>
                <p className="m-0 mt-1 font-semibold text-text-main break-words">{r.message}</p>
                <p className="m-0 mt-1 text-sm text-text-muted">
                  First {when(r.first_seen)} · last {when(r.last_seen)} · {r.path}
                </p>
              </button>
              {open === r.sig && (
                <div className="mt-3 text-sm">
                  {r.reader_ids.length > 0 && <p className="m-0 text-text-muted">Readers: {r.reader_ids.join(", ")}</p>}
                  {r.ua && <p className="m-0 mt-1 text-text-muted break-words">{r.ua}</p>}
                  {r.build && <p className="m-0 mt-1 text-text-muted">Build {r.build.slice(0, 7)}</p>}
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-xs text-text-main">{r.stack}</pre>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
