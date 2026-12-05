import Link from "@/components/ui/Link";
import { T } from "@/components/i18n/T";
import { IconCrown } from "@/components/ui/icons";
import { PAGE_ICON } from "@/components/places/pageIcons";
import { pageByKey } from "@/lib/places";

/** The other companies pages, under the ranking. */
const DOORS = ["companies", "sectors", "results", "foryou", "compare"] as const;

/**
 * Menu A (2026-12-05): the Companies tab opens on the ranking, the page most
 * readers come for. One wrapped row of doors under its header leads to the
 * rest of the tab — the lists by what you want, sectors, results, For you,
 * Compare — names and icons from `lib/places.ts`. Styles `pl-chips` in
 * app/styles/places.css. Since the menu plan (2026-12-06) the tab is Explore
 * (/lists, the lists by what you want), so the first door is All companies.
 */
export default function CompaniesDoors() {
  return (
    <nav className="pl-chips" aria-label="Companies">
      {DOORS.map((k) => {
        const p = pageByKey(k);
        const Icon = PAGE_ICON[k] ?? PAGE_ICON.companies;
        return (
          <Link key={k} href={p.href} className="pl-chip" data-card={`companies-${k}`}>
            <Icon size={16} />
            <T en={p.name.en} bn={p.name.bn} />
            {p.premium && (
              <span className="pl-chip-crown" title="Premium">
                <IconCrown size={12} />
                <span className="sr-only">Premium</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
