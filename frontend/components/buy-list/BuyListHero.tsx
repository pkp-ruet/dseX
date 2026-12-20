import PageHeader from "@/components/ui/PageHeader";
import { T } from "@/components/i18n/T";
import { dayShort } from "@/components/dividend-calendar/dates";
import PlaceTrail from "@/components/places/PlaceTrail";
import { IconCrown, IconInfo } from "@/components/ui/icons";
import type { BuyList } from "@/lib/buy-list";

/**
 * The top of the Buy List (2026-12-14, calmer: the three answer tiles and the
 * business strip are gone, the list's own section titles do that job; the
 * question ticks went too, "How we choose" closes the page):
 * Premium and when it was checked, the title, and what the list is (user,
 * 2026-12-14: "we dont say this stocks price will go high soon… fundamentally
 * good companies whose price we think worth buying now for a long term
 * timeline"). The counts sit beside each section title. Same for every reader.
 * 2026-12-15 (user: "give the header little more design"): title and lead sit
 * in a soft blue panel, "not a forecast" set apart as its foot note; the back
 * link stays above the panel.
 */
export default function BuyListHero({ data }: { data: BuyList }) {
  const day = dayShort(data.as_of);
  return (
    <section className="blh" aria-label="Today's Buy List">
      <PlaceTrail />
      <div className="blh-panel sig">
        <PageHeader
          className="blh-header"
          top={false}
          eyebrow={
            <span className="bl-eyebrow">
              <span className="blh-crown">
                <IconCrown size={16} />
                <T en="Premium" bn="প্রিমিয়াম" />
              </span>
              <span className="blh-live">
                {data.live_prices ? (
                  <T en={`List from ${day.en} · prices from today`} bn={`${day.bn}-এর তালিকা · আজকের দাম`} />
                ) : (
                  <T en={`Checked after the close, ${day.en}`} bn={`লেনদেন শেষে হালনাগাদ, ${day.bn}`} />
                )}
              </span>
            </span>
          }
          title={<T en="Best to buy now" bn="এখন কেনার মতো সেরা শেয়ার" />}
          lead={
            data.count > 0 ? (
              <T
                en="Companies with a strong business that we would be glad to own for years, at a price that looks worth paying today."
                bn="শক্তিশালী ব্যবসার কোম্পানি, যেগুলো বছরের পর বছর ধরে রাখার মতো, আর আজকের দাম দীর্ঘমেয়াদে কেনার উপযোগী।"
              />
            ) : (
              <T
                en={`Companies we would own for years. None of the ${data.universe} we check passes all three of our questions today.`}
                bn={`বছরের পর বছর ধরে রাখার মতো কোম্পানির তালিকা। আজ মূল্যায়ন করা ${data.universe}টি কোম্পানির কোনোটিই তিনটি মানদণ্ডে উত্তীর্ণ হয়নি।`}
              />
            )
          }
        />
        {data.count > 0 && (
          <p className="blh-note">
            <IconInfo size={16} />
            <T
              en="This is not a forecast: we don't say the price will rise soon."
              bn="এটি কোনো পূর্বাভাস নয়: দাম শিগগির বাড়বে, এমন কথা আমরা বলি না।"
            />
          </p>
        )}
      </div>
    </section>
  );
}
