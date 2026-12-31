import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconChevronRight } from "@/components/ui/icons";
import { GuestAsk, GuestSearch } from "@/components/home/guest/GuestAsk";
import GuestAnalysis from "@/components/home/guest/GuestAnalysis";
import { EXAMPLE_TAG, type GuestAnalysisRow, type GuestMoney } from "@/lib/guest-home";
import { takaGroup } from "@/lib/formatters";
import { SHOWCASE } from "@/lib/premium-line";
import Chip from "@/components/ui/Chip";

function signedTaka(v: number): string {
  return `${v >= 0 ? "+" : "−"}৳${takaGroup(Math.abs(Math.round(v)))}`;
}

/**
 * Block 1 for a guest: the signed-in band (same warm card, same place), with
 * the greeting turned into what TopStockBD is, search with the five shares
 * whose full analysis is free (2026-12-24: looking up a share comes before
 * signing up), the ask, and — where a reader
 * sees their portfolio button — the sample portfolio at today's prices,
 * tagged as an example. The h1 here is the page's h1 for search.
 */
export default function GuestBand({
  money,
  analyses,
  when,
}: {
  money: GuestMoney | null;
  analyses: GuestAnalysisRow[];
  when: "today" | "last";
}) {
  return (
    <div className="hm-band hm-band--guest" data-card="guest-band">
      <div className="hm-g-band">
        <div className="min-w-0">
          <p className="hm-date">
            <T
              en="For anyone who buys shares on the Dhaka Stock Exchange"
              bn="ঢাকা স্টক এক্সচেঞ্জে যাঁরা শেয়ার কেনেন, তাঁদের জন্য"
            />
          </p>
          <h1 className="hm-g-h1">
            <T en="Every DSE company, checked. Your shares, watched." bn="ডিএসইর প্রতিটি কোম্পানির মূল্যায়ন, আপনার শেয়ারে নিয়মিত নজর।" />
          </h1>
          <p className="hm-g-line">
            <T
              en="After every trading day we read the accounts of every DSE company and tell you, in plain Bangla or English, how strong each one is. Add your shares and we tell you when something happens to them."
              bn="প্রতিদিন লেনদেন শেষে আমরা ডিএসইর প্রতিটি কোম্পানির হিসাব বিশ্লেষণ করি এবং সহজ বাংলা বা ইংরেজিতে জানাই কোনটি কতটা শক্তিশালী। আপনার শেয়ার যোগ করুন; সেগুলোতে কিছু ঘটলে আমরা জানিয়ে দেব।"
            />
          </p>
          <div className="hm-g-find">
            <GuestSearch />
            <p className="hm-g-small">
              {analyses.length > 0 ? (
                <T en="Or pick a share and see what we say about it" bn="অথবা একটি শেয়ার বেছে দেখুন, আমরা কী বলি" />
              ) : (
                <T en="Or read our full analysis of one of these, free" bn="অথবা এগুলোর যেকোনোটির পূর্ণ বিশ্লেষণ পড়ুন, বিনা খরচে" />
              )}
            </p>
            {analyses.length > 0 ? (
              <GuestAnalysis rows={analyses} />
            ) : (
              <ul className="hm-g-chips">
                {SHOWCASE.map((code) => (
                  <li key={code} data-card="guest-showcase">
                    <Chip href={`/stock/${code}#analysis`}>{code}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <GuestAsk />
        </div>

        {money && (
          <Link href="/sample-portfolio/diversified" className="hm-g-money sig" data-card="guest-money">
            <span className="hm-g-money-top">
              <span>
                <T en="Your portfolio" bn="আপনার পোর্টফোলিও" />
              </span>
              <span className="hm-g-ex">
                <T en={EXAMPLE_TAG.en} bn={EXAMPLE_TAG.bn} />
              </span>
            </span>
            <span className="hm-pill-l1">
              <span className="hm-pill-val nums">{takaGroup(Math.round(money.value))}</span>
              {money.delta != null && (
                <span className={`hm-pill-day nums ${money.delta >= 0 ? "hm-pill-day--up" : "hm-pill-day--down"}`}>
                  {when === "today" ? <T en="Today" bn="আজ" /> : <T en="Last close" bn="গত কার্যদিবসে" />}{" "}
                  {signedTaka(money.delta)}
                </span>
              )}
            </span>
            <span className="hm-pill-l2 nums">
              <T
                en={`${money.shares} shares`}
                bn={`${money.shares}টি শেয়ার`}
              />
            </span>
            <span className="hm-g-money-go">
              <T en="Add your shares to see yours" bn="নিজের পোর্টফোলিও দেখতে শেয়ার যোগ করুন" />
              <IconChevronRight size={16} />
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
