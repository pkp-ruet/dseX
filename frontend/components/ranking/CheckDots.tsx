import { T } from "@/components/i18n/T";
import { CHECKS, CHECK_WORD, type CheckKey, type CheckWord } from "@/lib/rank-groups";

/** The four checks as labelled dots: green strong, an open ring fair, red
 *  weak, a dashed ring when the check had no figures (2026-12-06). Shared by
 *  the ranking's rows and its top 10 cards. */
export default function CheckDots({ checks }: { checks: Partial<Record<CheckKey, CheckWord>> }) {
  return (
    <span className="rk-dots">
      {CHECKS.map(({ key, label }) => {
        const w = checks[key];
        const word = w ? CHECK_WORD[w] : { en: "not measured", bn: "মাপা হয়নি" };
        return (
          <span key={key} className="rk-dot" data-w={w ?? "none"}>
            <i aria-hidden="true" />
            <T en={label.en} bn={label.bn} />
            <span className="sr-only">
              <T en={`: ${word.en}`} bn={`: ${word.bn}`} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** The dots' key, once. */
export function DotsKey() {
  return (
    <span className="rk-key">
      <span className="rk-dot" data-w="strong"><i aria-hidden="true" /><T en="strong" bn="শক্তিশালী" /></span>
      <span className="rk-dot" data-w="fair"><i aria-hidden="true" /><T en="fair" bn="মাঝারি" /></span>
      <span className="rk-dot" data-w="weak"><i aria-hidden="true" /><T en="weak" bn="দুর্বল" /></span>
    </span>
  );
}
