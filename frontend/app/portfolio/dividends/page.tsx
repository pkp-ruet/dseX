import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import DividendYearClient from "@/components/portfolio/DividendYearClient";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Your Dividend Year",
  description: "The cash dividends your DSE shares are likely to pay over the next 12 months, month by month.",
  robots: { index: false, follow: false },
};

export default function DividendYearPage() {
  return (
    <div className="page-narrow">
      <PageHeader
        title={<T en="Your dividend year" bn="আপনার ডিভিডেন্ড, মাসভিত্তিক" />}
        lead={
          <T
            en="The cash your shares are likely to pay you over the next 12 months."
            bn="আগামী 12 মাসে আপনার শেয়ার থেকে যে নগদ ডিভিডেন্ড আসতে পারে।"
          />
        }
      />
      <DividendYearClient />
    </div>
  );
}
