
import { T } from "@/components/i18n/T";
import Term from "@/components/stock/visuals/Term";
import { CompareBars } from "@/components/stock/visuals/kit";
import { DateT, money, tx } from "@/components/stock/report/fmt";
import type { PriceSection, RedFlagsSection } from "@/lib/stock-report";

// ------------------------------------------------------------------ price

/** What you pay for ৳1 of yearly profit, now vs its usual vs its sector. */
export function PricePicture({ s }: { s: PriceSection }) {
  const pe = s.pe;
  const yrs = (v: number) => <T en={`${Math.round(v)} years`} bn={`${Math.round(v)} বছর`} />;
  const rows = [
    pe.now != null && pe.now > 0 && { key: "now", name: <T en="Today" bn="আজ" />, value: pe.now, text: yrs(pe.now), me: true },
    pe.usual != null && pe.usual > 0 && { key: "usual", name: <T en="Usually" bn="সাধারণত" />, value: pe.usual, text: yrs(pe.usual) },
    pe.sector != null && pe.sector > 0 && { key: "sector", name: <T en="Similar companies" bn="একই ধরনের কোম্পানি" />, value: pe.sector, text: yrs(pe.sector) },
  ].filter(Boolean) as { key: string; name: React.ReactNode; value: number; text: React.ReactNode; me?: boolean }[];
  if (!rows.some((r) => r.me)) {
    return (
      <p className="text-sm text-text-muted">
        <T
          en={`Today ${money(s.today)}. It made no profit in its latest results, so there is no price-for-profit figure.`}
          bn={`আজকের দাম ${money(s.today)}। সর্বশেষ আর্থিক ফলে মুনাফা হয়নি, তাই পিই হিসাব করা যায় না।`}
        />
      </p>
    );
  }
  return (
    <CompareBars
      label={`How many years of its profit the price equals: ${rows.map((r) => `${r.key} ${Math.round(r.value)} years`).join(", ")}`}
      rows={rows}
      caption={
        <>
          <T
            en="How many years of its profit you pay for. A shorter bar means a cheaper share. "
            bn="প্রতিটি দাগ পিই দেখায়। দাগ যত ছোট, শেয়ার তত সস্তা। "
          />
          <Term k="pe" />
        </>
      }
    />
  );
}

// ------------------------------------------------------------------ red flags

export function FlagList({ checks }: { checks: RedFlagsSection["checks"] }) {
  return (
    <ul className="rp-checks mt-3">
      {checks.map((c) => (
        <li key={c.key} className="rp-check" data-level={c.level}>
          <span className="rp-check-dot" aria-hidden="true" />
          <span className="min-w-0 text-sm leading-snug">
            <b className="block text-text-main">{tx(c.label)}</b>
            <span className="text-text-muted">{tx(c.detail)}</span>
            {c.evidence && (
              <span className="mt-0.5 block text-xs text-text-muted">
                <T en="Notice: " bn="নোটিশ: " />
                {c.evidence.title} · <DateT iso={c.evidence.date} />
                {c.evidence.url && (
                  <>
                    {" · "}
                    <a href={c.evidence.url} target="_blank" rel="noopener noreferrer" className="rp-evidence-link">
                      <T en="Read the auditor's report" bn="নিরীক্ষকের প্রতিবেদন পড়ুন" />
                    </a>
                  </>
                )}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
