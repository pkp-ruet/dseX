import Link from "@/components/ui/Link";
import type { Lang } from "@/context/LangContext";
import { pageByKey } from "@/lib/places";
import { NO_CROWN, SHORTCUTS, SHORTCUTS_NO_SHARES, type ShortcutKey, type ShortcutLine } from "@/lib/home-today";
import { PAGE_ICON } from "@/components/places/pageIcons";
import { IconCrown } from "@/components/ui/icons";

/**
 * The home's shortcuts (2026-11-25, the fuller home, addition B; five since
 * 2026-12-06): pages that are not tabs, in fixed places, so the
 * thumb learns where each one is. The fifth is the Portfolio builder, or All
 * companies for a guest or a new account (2027-01-01). One row on a phone.
 *
 * Under each name, one short line that changes daily (`shortcutLines`):
 * "212 rose", "11 new" results, "7 this week" record
 * dates, "3 moved up" in the ranking; the builder and All companies say what they are. A line that
 * isn't known today is left out. A gold crown marks a Premium page for a
 * reader without Premium (not the calendar: its first week is free).
 *
 * Names and icons come from `lib/places.ts`, so each page keeps its one name.
 * No hooks: the guest home renders it on the server.
 */
export default function Shortcuts({
  lang,
  lines = {},
  crowns,
  hasShares = false,
}: {
  lang: Lang;
  lines?: Partial<Record<ShortcutKey, ShortcutLine>>;
  /** Show the gold crown on Premium pages (readers without Premium, guests). */
  crowns: boolean;
  /** Has shares: the builder, else All companies. */
  hasShares?: boolean;
}) {
  const bn = lang === "bn";
  return (
    <nav className={`hm-sc ${bn ? "font-bn" : ""}`} lang={bn ? "bn" : undefined} aria-label={bn ? "শর্টকাট" : "Shortcuts"}>
      <ul className="hm-sc-grid">
        {(hasShares ? SHORTCUTS : SHORTCUTS_NO_SHARES).map((key) => {
          const p = pageByKey(key);
          const Icon = PAGE_ICON[key];
          const l = lines[key];
          const name = bn ? p.name.bn : p.name.en;
          const href = bn && p.hrefBn ? p.hrefBn : p.href;
          return (
            <li key={key}>
              <Link
                href={href}
                className="hm-sc-a"
                data-card={`shortcut-${key}`}
                aria-label={l ? `${name}, ${bn ? l.say.bn : l.say.en}` : undefined}
              >
                <span className="hm-sc-ic" aria-hidden>
                  {Icon && <Icon size={24} />}
                  {crowns && p.premium && !NO_CROWN.has(key) && (
                    <span className="hm-sc-crown">
                      <IconCrown size={12} />
                    </span>
                  )}
                </span>
                <span className="hm-sc-name">{name}</span>
                {l && (
                  <span className={`hm-sc-sub hm-sc-sub--${l.tone} nums`} aria-hidden>
                    {bn ? l.text.bn : l.text.en}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
