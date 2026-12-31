import type { Metadata } from "next";
import ResetPassword from "./ResetPassword";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.topstockbd.com";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Get a link by email to choose a new password for your TopStockBD account.",
  alternates: { canonical: `${BASE_URL}/reset-password` },
  robots: { index: false, follow: false },
  // The link's token sits in the address until the page reads it.
  referrer: "no-referrer",
  openGraph: {
    title: "Reset your password",
    description: "Get a link by email to choose a new password for your TopStockBD account.",
    url: `${BASE_URL}/reset-password`,
    type: "website",
  },
};

export default function ResetPasswordPage() {
  return <ResetPassword />;
}
