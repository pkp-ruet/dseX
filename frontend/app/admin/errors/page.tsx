import type { Metadata } from "next";
import AdminErrorsClient from "@/components/admin/AdminErrorsClient";

export const metadata: Metadata = {
  title: "Errors — Admin",
  robots: { index: false, follow: false },
};

export default function AdminErrorsPage() {
  return <AdminErrorsClient />;
}
