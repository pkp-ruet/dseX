import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import MonthClient from "@/components/portfolio/MonthClient";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Your Month, on One Page",
  description: "What your DSE portfolio did in a month: what it was worth, what moved your money, and what happened on your shares.",
  robots: { index: false, follow: false },
};

export default function PortfolioMonthPage() {
  return (
    <div className="page-narrow">
      <div className="print-hide">
        <PageHeader
          title={<T en="Your month, on one page" bn="আপনার মাসের হিসাব" />}
          lead={
            <T
              en="What your shares were worth, what moved your money, and what happened."
              bn="শেয়ারগুলোর মূল্য কত ছিল, কোন শেয়ারে টাকা বেড়েছে বা কমেছে, আর মাসজুড়ে কী ঘটেছে।"
            />
          }
        />
      </div>
      <MonthClient />
    </div>
  );
}
