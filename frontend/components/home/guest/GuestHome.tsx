import { TBlock } from "@/components/i18n/T";
import MarketLine from "@/components/home/personalized/MarketLine";
import GuestTaps from "@/components/home/guest/GuestTaps";
import GuestBand from "@/components/home/guest/GuestBand";
import GuestShares from "@/components/home/guest/GuestShares";
import Shortcuts from "@/components/home/daily/Shortcuts";
import WeekOnDse from "@/components/home/daily/WeekOnDse";
import BuyListFeature from "@/components/home/daily/BuyListFeature";
import BuilderFeature from "@/components/home/daily/BuilderFeature";
import { shortcutLines } from "@/lib/home-today";
import type { HomeToday, MarketIndexData, MarketStateData } from "@/lib/api";
import type { ExampleShare, GuestAnalysisRow, GuestMoney } from "@/lib/guest-home";

export interface GuestHomeData {
  when: "today" | "last";
  money: GuestMoney | null;
  /** The showcase shares' own analysis words; empty when none loaded. */
  analyses: GuestAnalysisRow[];
  marketIndex: MarketIndexData | null;
  market: MarketStateData | null;
  shares: ExampleShare[];
  /** `/api/home/today`: the week strip, today's lists, the shortcut numbers. */
  today: HomeToday | null;
  todayIso: string;
}

/**
 * The guest home (2026-11-23; four blocks since 2026-11-25, step 2 of the
 * simplify review): a visitor who isn't signed in lands on the signed-in
 * home's own blocks, in the same places and with the same classes (`hm-*`,
 * app/styles/home.css), so signing up only fills the page in.
 *
 *   1 the band: what TopStockBD is, search, a real analysis to read on the
 *     page (GuestAnalysis, 2027-01-01), the ask,
 *     the sample portfolio as an example in the money spot    (GuestBand)
 *   2 the shortcuts, then the market in one line              (MarketLine)
 *   3 the Buy List, the builder's small card
 *   4 Your shares: the sample portfolio at today's prices     (GuestShares)
 *   5 this week on the DSE
 * (order of 2026-12-24, the homepage mockup, "Build all eight")
 *
 * The icon grid, the market stories, the slot and "Today on TopStockBD" left
 * the same day as on the signed-in home. The fuller home (later the same
 * day) brought back, as on the signed-in home: the shortcuts under the
 * band, "This week on the DSE" and "Today's lists" after the market line —
 * real daily content on the page search sees. Recently opened and Explore
 * stay signed-in only (`NewHere` below does Explore's job for a visitor).
 * "New on your shares" (`GuestOurs`, three example rows) left the same
 * evening with the signed-in block. The market line takes a language, so it
 * renders once per language inside `TBlock`; the CSS shows one.
 * Everything here is server-rendered for search; `NewHere`, the sign-up band
 * and the guides follow it on the page.
 */
export default function GuestHome({ d }: { d: GuestHomeData }) {
  const today = d.today && d.today.as_of === d.todayIso ? d.today : null;
  const lines = shortcutLines(today, d.marketIndex);
  return (
    <GuestTaps>
      <div className="hm-top">
        <GuestBand money={d.money} analyses={d.analyses} when={d.when} />
      </div>
      <TBlock
        en={<Shortcuts lang="en" lines={lines} crowns hasShares={false} />}
        bn={<Shortcuts lang="bn" lines={lines} crowns hasShares={false} />}
      />
      <div className="hm-mline">
        <TBlock
          en={<MarketLine index={d.marketIndex} mood={d.market?.mood ?? null} history={d.market?.history ?? null} movers={today?.movers} lang="en" />}
          bn={<MarketLine index={d.marketIndex} mood={d.market?.mood ?? null} history={d.market?.history ?? null} movers={today?.movers} lang="bn" />}
        />
      </div>
      {today?.buy_list && (
        <TBlock
          en={<BuyListFeature lang="en" data={today.buy_list} premium={false} />}
          bn={<BuyListFeature lang="bn" data={today.buy_list} premium={false} />}
        />
      )}
      {/* The portfolio builder after the Buy List (2026-12-20). */}
      <TBlock en={<BuilderFeature lang="en" />} bn={<BuilderFeature lang="bn" />} />
      <GuestShares rows={d.shares} />
      {today?.days && (
        <TBlock
          en={<WeekOnDse lang="en" days={today.days} nextUp={today.next_up} latest={today.latest_results} todayIso={d.todayIso} />}
          bn={<WeekOnDse lang="bn" days={today.days} nextUp={today.next_up} latest={today.latest_results} todayIso={d.todayIso} />}
        />
      )}
    </GuestTaps>
  );
}
