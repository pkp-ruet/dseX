import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconArrowUp, IconArrowDown } from "@/components/ui/icons";
import { TIER_LABELS, TIER_LABELS_BN, type TierKey } from "@/lib/constants";
import type { GroupMove } from "@/lib/api";

const SHOWN = 6;

function groupName(t: string): { en: string; bn: string } {
  return t in TIER_LABELS ? { en: TIER_LABELS[t as TierKey], bn: TIER_LABELS_BN[t as TierKey] } : { en: t, bn: t };
}

function Move({ m, up }: { m: GroupMove; up: boolean }) {
  const to = groupName(m.to);
  return (
    <li className="rkm-item">
      <span className={`rkm-sign ${up ? "is-up" : "is-down"}`} aria-hidden="true">
        {up ? <IconArrowUp size={16} /> : <IconArrowDown size={16} />}
      </span>
      <span className="rkm-text">
        <span className="rkm-line">
          <Link href={`/stock/${encodeURIComponent(m.code)}`} className="rkm-code">{m.code}</Link>{" "}
          <T en={`moved ${up ? "up" : "down"} to “${to.en}”`} bn={`“${to.bn}”-এ ${up ? "উঠেছে" : "নেমেছে"}`} />
        </span>
        <span className="rkm-why">
          <T en={`${m.reason.en}.`} bn={`${m.reason.bn}।`} />
        </span>
      </span>
    </li>
  );
}

/**
 * "Changed group this week" (2026-12-07, the Premium ranking page): companies
 * whose settled group moved over the week's window, with the reason. Group
 * moves only, never places (the weekly ▲▼ places left the page on 2026-12-06).
 * Nothing on a quiet week or a week our rules changed.
 */
export default function GroupMoves({
  groups,
}: {
  groups: { from: string; to: string; up: GroupMove[]; down: GroupMove[] } | null | undefined;
}) {
  if (!groups || (groups.up.length === 0 && groups.down.length === 0)) return null;
  const { up, down } = groups;
  return (
    <section className="rkm" aria-labelledby="rkm-t">
      <div className="rk-sh">
        <h2 id="rkm-t" className="rk-sh-t">
          <T en="Changed group this week" bn="এই সপ্তাহে গ্রুপ বদলেছে" />
        </h2>
        <p className="rk-sh-l">
          <T
            en={`${up.length} moved up, ${down.length} moved down. Group moves happen when a company's checks change, not its price.`}
            bn={`${up.length}টি উঠেছে, ${down.length}টি নেমেছে। দাম নয়, মানদণ্ড বদলালেই গ্রুপ বদলায়।`}
          />
        </p>
      </div>
      <div className="rkm-cols">
        {up.length > 0 && (
          <ul className="rkm-list">
            {up.slice(0, SHOWN).map((m) => <Move key={m.code} m={m} up />)}
          </ul>
        )}
        {down.length > 0 && (
          <ul className="rkm-list">
            {down.slice(0, SHOWN).map((m) => <Move key={m.code} m={m} up={false} />)}
          </ul>
        )}
      </div>
    </section>
  );
}
