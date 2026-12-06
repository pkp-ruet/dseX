import type { ReactNode } from "react";
import { T } from "@/components/i18n/T";
import { STOPS } from "./stops";

/**
 * A stop's heading on the Explore page: its number in the stop's colour,
 * "Stop 2 · …", the h2 and one line. `extra` sits after the kicker (a "Free"
 * tag). `headingId` names the h2 for the section's aria-labelledby.
 */
export default function StopHead({
  id,
  kicker,
  title,
  line,
  extra,
  headingId,
}: {
  id: string;
  kicker: { en: string; bn: string };
  title: { en: string; bn: string };
  line: { en: string; bn: string };
  extra?: ReactNode;
  headingId: string;
}) {
  const i = STOPS.findIndex((s) => s.id === id);
  const n = i + 1;
  return (
    <div className="xp-head">
      <span className="xp-head-n nums" aria-hidden="true">{n}</span>
      <div className="xp-head-main">
        <p className="xp-head-k">
          <T en={`Stop ${n} · ${kicker.en}`} bn={`ধাপ ${n} · ${kicker.bn}`} />
          {extra}
        </p>
        <h2 id={headingId} className="xp-head-h"><T en={title.en} bn={title.bn} /></h2>
        <p className="xp-head-l"><T en={line.en} bn={line.bn} /></p>
      </div>
    </div>
  );
}
