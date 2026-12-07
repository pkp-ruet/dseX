"use client";

import { authHref } from "@/lib/next-path";
import Link from "@/components/ui/Link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { openGlobalSearch } from "@/components/layout/GlobalSearch";
import { UpdatesBadge, useUnreadUpdates } from "@/components/notifications/NotificationBell";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import {
  IconBriefcase,
  IconChevron,
  IconClipboardCheck,
  IconClose,
  IconCompass,
  IconCrown,
  IconDownload,
  IconGrid,
  IconPen,
  IconSearch,
  IconStar,
  IconTrendUp,
} from "@/components/ui/icons";
import Button from "@/components/ui/Button";
import { userIsPremium } from "@/lib/premium";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import LangSwitch from "@/components/layout/LangSwitch";
import ThemeSwitch from "@/components/layout/ThemeSwitch";
import { MENU_GROUPS, TAB_PLACES, pageByKey, placeOf, type PlaceKey, type PlacePage } from "@/lib/places";
import { dhakaDay, shortDayWords } from "@/lib/renewal";

const OPEN_DRAWER_EVENT = "dsex:open-drawer";

/** Open the menu from anywhere. */
export function openMobileDrawer() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_DRAWER_EVENT));
}

/**
 * The ONE menu (mobile drawer = desktop panel), since the menu plan
 * (2026-12-06, https://claude.ai/artifact/2j1gCBwsqsSC6qu8vTMZ3u): the
 * account first (with the plan in one line), then search, then only what the
 * tabs don't hold — `MENU_GROUPS` in `lib/places.ts`: Companies · Market ·
 * Tools · Learn — then App (Premium, Install app, feedback) and the screen
 * setting. The tabs (Buy List on phones only · Explore · Portfolio · Watchlist) are on
 * screen, so the menu doesn't repeat them. The footer, the bottom bar and
 * search read the same file, so a page has one name everywhere. A new page
 * goes into `lib/places.ts`, never here.
 */
/**
 * Page icons for the menu rows — drawn on the ui/icons grid (24 units,
 * `currentColor`, 2px stroke); kept here because only the menu uses them.
 */
function MenuIcon({ name }: { name?: string }) {
  const p = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "today":
      return <svg {...p}><path d="M6 20v-5M12 20V8M18 20v-9" /><path d="M4 20h16" /></svg>;
    case "analysis":
      return <svg {...p}><path d="M3 12h4l2 6 4-14 2 8h6" /></svg>;
    case "buylist":
      return <svg {...p}><path d="M10 6h10M10 12h10M10 18h10" /><path d="m3.5 6 1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5" /></svg>;
    case "builder":
      return <svg {...p}><rect x="3" y="12" width="5" height="9" rx="1" /><rect x="10" y="7" width="5" height="14" rx="1" /><rect x="17" y="3" width="4" height="18" rx="1" /></svg>;
    case "signals":
      return <svg {...p}><path d="M7 3v18M7 3l-3 4M7 3l3 4" /><path d="M17 21V3M17 21l-3-4M17 21l3-4" /></svg>;
    case "picks":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><path d="M12 12l6-6M15 6h3v3" /></svg>;
    case "rankings":
      return <svg {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.1" /><circle cx="4.5" cy="12" r="1.1" /><circle cx="4.5" cy="18" r="1.1" /></svg>;
    case "sectors":
      return <svg {...p}><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /></svg>;
    case "results":
      return <svg {...p}><path d="M6 3h9l4 4v14H6Z" /><path d="M15 3v4h4" /><path d="m9 16 2.5-3 2 2 2.5-3.5" /></svg>;
    case "dividend":
      return <svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M12 13.5v4M10.6 14.2h2.2a1.1 1.1 0 0 1 0 2.2h-1.5a1.1 1.1 0 0 0 0 2.2h2.3" /></svg>;
    case "find":
      return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="M11 8v6M8 11h6" /><path d="m20 20-3-3" /></svg>;
    case "compare":
      return <svg {...p}><path d="M7 7h12l-3.5-3.5" /><path d="M17 17H5l3.5 3.5" /></svg>;
    case "lists":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2 5.6-5.6 2 2-5.6z" /></svg>;
    case "browse":
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11M3 14h18" /></svg>;
    case "blog":
      return <svg {...p}><path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2V5Z" /><path d="M20 5a2 2 0 0 0-2-2h-5v18h5a2 2 0 0 0 2-2V5Z" /></svg>;
    case "bangla":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" /></svg>;
    case "about":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></svg>;
    case "portfolio":
      return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
    case "watchlist":
      return <svg {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></svg>;
    case "rules":
      return <svg {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
    case "updates":
      return <svg {...p}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="9" /></svg>;
  }
}

/** The account card's one line: what plan the reader is on. */
function planLine(user: ReturnType<typeof useAuth>["user"], premium: boolean): { en: string; bn: string } {
  if (premium && user?.premium_until && !user.is_admin) {
    const d = shortDayWords(dhakaDay(user.premium_until));
    return { en: `Premium till ${d.en}`, bn: `প্রিমিয়াম ${d.bn} পর্যন্ত` };
  }
  if (premium) return { en: "Premium · profile and settings", bn: "প্রিমিয়াম · প্রোফাইল ও সেটিংস" };
  if (user?.free_week?.available) return { en: "Free plan · Try Premium free for 7 days", bn: "ফ্রি প্ল্যান · 7 দিন বিনা খরচে প্রিমিয়াম ব্যবহার করুন" };
  return { en: "Free plan · profile and settings", bn: "ফ্রি প্ল্যান · প্রোফাইল ও সেটিংস" };
}

/** The profile picture: a head and shoulders on a light blue disc, clipped
 *  round (2026-12-06; it was the name's first letter). The navbar button and
 *  the menu's account card both use it; the crown sits outside the clip. */
function ProfileFace() {
  return (
    <span className="navbar-profile-face" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="100%" height="100%" fill="currentColor">
        <circle cx="16" cy="12.5" r="5.5" />
        <path d="M5 31c0-6.1 4.9-10 11-10s11 3.9 11 10z" />
      </svg>
    </span>
  );
}

/** The desktop row's tabs: Explore · Portfolio · Watchlist. The Buy List left
 *  the desktop row (user, 2026-12-06); it opens from the home's feature card and
 *  the top of Explore. The phone's bottom bar keeps all four. */
const DESKTOP_TABS = TAB_PLACES.filter((p) => p.key !== "buylist");

/** The desktop row's tab icons: the same pictures as the phone's bottom bar. */
const TAB_ICONS: Partial<Record<PlaceKey, ReactNode>> = {
  buylist: <IconClipboardCheck size={16} />,
  find: <IconCompass size={16} />,
  portfolio: <IconBriefcase size={16} />,
  watchlist: <IconStar size={16} />,
};

export default function Navbar() {
  const pathname = usePathname();
  const { user, isLoggedIn } = useAuth();
  const premium = isLoggedIn && userIsPremium(user);
  const { bn } = useLang();

  const [menuOpen, setMenuOpen] = useState(false);
  const searchRef = useRef<HTMLButtonElement>(null);

  const here = placeOf(pathname);
  // A tab's own page (the Buy List, the ranking …) is its place page, so
  // `placeOf` gives no page there: match its address too.
  const isItemActive = (page: PlacePage) => here?.page?.key === page.key || (!here?.page && page.href === pathname);
  const closeMenu = () => setMenuOpen(false);
  const unread = useUnreadUpdates();

  /** One door, or two when the Bengali reader's door differs (Learn → the blog). */
  const pageLink = (page: PlacePage, className: string, children: ReactNode) => {
    const current = isItemActive(page) ? ("page" as const) : undefined;
    return page.hrefBn ? (
      <>
        <Link href={page.href} data-l="en" lang="en" className={className} aria-current={current} onClick={closeMenu}>
          {children}
        </Link>
        <Link href={page.hrefBn} data-l="bn" lang="bn" className={className} aria-current={current} onClick={closeMenu}>
          {children}
        </Link>
      </>
    ) : (
      <Link href={page.href} className={className} aria-current={current} onClick={closeMenu}>
        {children}
      </Link>
    );
  };

  // Close the menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Keyboard users land inside the menu, on its first control (search).
  useEffect(() => {
    if (menuOpen) searchRef.current?.focus({ preventScroll: true });
  }, [menuOpen]);

  // Close the menu on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Open the menu from an external trigger (bottom-bar Explore tab)
  useEffect(() => {
    const onOpen = () => setMenuOpen(true);
    window.addEventListener(OPEN_DRAWER_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_DRAWER_EVENT, onOpen);
  }, []);

  // Lock body scroll when drawer open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  return (
    <>
      <header className="navbar-header fixed top-0 left-0 right-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="navbar-brand"
            onClick={() => setMenuOpen(false)}
            aria-label={bn ? "TopStockBD — হোম" : "TopStockBD — Home"}
            title={bn ? "হোম" : "Home"}
          >
            <span className="navbar-brand-mark" aria-hidden="true">
              <IconTrendUp size={16} />
            </span>
            <span className="navbar-brand-dse">TopStock</span>
            <span className="navbar-brand-score">BD</span>
          </Link>

          {/* Desktop nav — hidden on mobile via CSS. Every control is one quiet
              40px ghost button (`.navbar-link`, app/styles/nav.css): same
              radius, 16px icons from ui/icons, a fill only on hover / the page
              you are on. Sign up is the one clay button. */}
          <nav className={`navbar-nav${isLoggedIn ? "" : " navbar-nav--guest"}`}>
            {/* The desktop tabs (lib/places.ts): Explore · Portfolio ·
                Watchlist, each named for the page it opens. Watchlist carries
                Updates' unread count (Updates is a view inside it); Market
                opens from Home, Learn from the menu. */}
            {/* The tabs sit in one soft track, each in its own colour (the
                bottom bar's); the page you are on is a filled pill in that
                colour (`.navbar-tabs`, nav.css). */}
            <span className="navbar-tabs">
              {DESKTOP_TABS.map((place) => (
                <Link
                  key={place.key}
                  href={place.href}
                  className="navbar-link navbar-tab"
                  data-tab={place.key}
                  aria-current={here?.place.key === place.key ? "page" : undefined}
                >
                  {TAB_ICONS[place.key]}
                  <span className="navbar-link-icon">
                    <T en={place.name.en} bn={place.name.bn} />
                    {place.key === "watchlist" && <UpdatesBadge n={unread} />}
                  </span>
                </Link>
              ))}
            </span>

            <span className="navbar-nav-divider" aria-hidden="true" />

            {/* Search as a field you can see (2026-12-06, the menu plan): the
                widest control in the row. It opens the site search. */}
            <button
              type="button"
              onClick={openGlobalSearch}
              className="navbar-search-field"
              aria-label={bn ? "কোম্পানির নাম বা কোড দিয়ে খুঁজুন" : "Search by company name or code"}
            >
              <IconSearch size={16} />
              <span className="navbar-search-label">
                <T en="Company name or code" bn="কোম্পানির নাম বা কোড" />
              </span>
              <kbd className="kbd-hint" aria-hidden="true">/</kbd>
            </button>
            <button
              type="button"
              className="navbar-link"
              data-current={menuOpen || undefined}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={bn ? "মেনু খুলুন" : "Open the menu"}
              onClick={() => setMenuOpen(true)}
            >
              <IconGrid size={16} />
              <span className="navbar-menu-label">
                <T en="Menu" bn="মেনু" />
              </span>
            </button>
            {isLoggedIn ? (
              <Link
                href="/profile"
                className="navbar-link navbar-profile-btn"
                aria-current={pathname === "/profile" ? "page" : undefined}
                aria-label={
                  bn
                    ? premium
                      ? "আমার প্রোফাইল (প্রিমিয়াম)"
                      : "আমার প্রোফাইল"
                    : premium
                      ? "My profile (Premium)"
                      : "My profile"
                }
              >
                <span className="navbar-profile-avatar">
                  {/* A person's head and shoulders, the usual profile picture
                      (2026-12-06, user: "make it more look like a profile
                      icon"; it was the name's first letter). */}
                  <ProfileFace />
                  {/* Members see their membership on every page. */}
                  {premium && (
                    <span className="navbar-premium-badge" aria-hidden="true">
                      <IconCrown size={12} />
                    </span>
                  )}
                </span>
              </Link>
            ) : (
              <>
                <Link
                  href={authHref("/login", pathname)}
                  className="navbar-link navbar-signin"
                  aria-current={pathname === "/login" ? "page" : undefined}
                >
                  <T en="Sign in" bn="সাইন ইন" />
                </Link>
                <Link href={authHref("/register", pathname)} className="navbar-signup-btn">
                  <T en="Sign up" bn="অ্যাকাউন্ট খুলুন" />
                </Link>
              </>
            )}
            {/* The moon / sun button left the row (2026-12-06): the screen
                setting is in the menu. */}
            <LangSwitch className="ml-2" />
          </nav>

          {/* Mobile right controls — hidden on desktop via CSS */}
          <div className="navbar-mobile-controls">
            <LangSwitch />
            {/* Search sits here and on top of the Explore tab's page. */}
            <button
              type="button"
              onClick={openGlobalSearch}
              className="navbar-search-mobile-btn"
              aria-label={bn ? "শেয়ার খুঁজুন" : "Search stocks"}
            >
              <IconSearch size={20} />
            </button>
            <button
              className="navbar-hamburger"
              aria-controls="mobile-menu"
              aria-label={bn ? (menuOpen ? "মেনু বন্ধ করুন" : "মেনু খুলুন") : menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <span className={`navbar-hamburger-icon${menuOpen ? " open" : ""}`}>
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* The menu — phones: a full-screen sheet · desktop: a panel that drops
          under the navbar. Account first, then search, then the four groups
          as plain rows (icon · name · one line on what it is), then App and
          the screen setting. The page you are on wears the navbar's
          current-page fill. On desktop the groups sit in four columns.
          Styles: app/styles/nav.css → "Menu". */}
      <div
        id="mobile-menu"
        className={`mobile-menu${menuOpen ? " open" : ""}`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        role="dialog"
        aria-modal="true"
        aria-label={bn ? "মেনু" : "Menu"}
        onClick={(e) => {
          // Backdrop click (desktop panel) closes; panel clicks don't.
          if (e.target === e.currentTarget) closeMenu();
        }}
      >
        <div className="mobile-menu-panel">
          <div className="mobile-menu-header">
            <Link
              href="/"
              className="mobile-menu-brand"
              onClick={closeMenu}
              aria-label={bn ? "TopStockBD — হোম" : "TopStockBD — Home"}
            >
              TopStock<span>BD</span>
            </Link>
            {/* Desktop shows "Menu" instead of the brand (the navbar's brand is right above it). */}
            <span className="mobile-menu-title" aria-hidden="true">
              <T en="Menu" bn="মেনু" />
            </span>
            <button
              type="button"
              className="mobile-menu-close"
              onClick={closeMenu}
              aria-label={bn ? "মেনু বন্ধ করুন" : "Close menu"}
            >
              <IconClose size={20} />
            </button>
          </div>

          <div className="mobile-menu-body">
            {/* Account first, with the plan in one line. */}
            {isLoggedIn ? (
              <Link
                href="/profile"
                className="mobile-menu-account"
                aria-current={pathname === "/profile" ? "page" : undefined}
                onClick={closeMenu}
              >
                <span className="mobile-menu-account-avatar" aria-hidden="true">
                  <ProfileFace />
                  {premium && (
                    <span className="navbar-premium-badge">
                      <IconCrown size={12} />
                    </span>
                  )}
                </span>
                <span className="mobile-menu-account-text">
                  <span className="mobile-menu-account-name">
                    {user?.display_name?.trim() || <T en="My profile" bn="আমার প্রোফাইল" />}
                  </span>
                  <span className="mobile-menu-account-sub" data-premium={premium || undefined}>
                    {(() => {
                      const l = planLine(user, premium);
                      return <T en={l.en} bn={l.bn} />;
                    })()}
                  </span>
                </span>
                <IconChevron size={16} />
              </Link>
            ) : (
              <div className="mobile-menu-auth">
                <Button href={authHref("/login", pathname)} variant="quiet" size="lg" block onClick={closeMenu}>
                  <T en="Sign in" bn="সাইন ইন" />
                </Button>
                <Button href={authHref("/register", pathname)} variant="primary" size="lg" block onClick={closeMenu}>
                  <T en="Sign up" bn="অ্যাকাউন্ট খুলুন" />
                </Button>
              </div>
            )}

            {/* Search — it finds shares, companies and pages. */}
            <button
              ref={searchRef}
              type="button"
              className="mobile-menu-search"
              onClick={() => {
                closeMenu();
                openGlobalSearch();
              }}
            >
              <IconSearch size={20} />
              <span className="mobile-menu-search-text">
                <T en="Search a share or a page" bn="শেয়ার বা পেজের নাম লিখুন" />
              </span>
              <kbd className="kbd-hint" aria-hidden="true">/</kbd>
            </button>

            {/* What the tabs don't hold (lib/places.ts MENU_GROUPS). Market's
                heading still opens its place page. */}
            {MENU_GROUPS.map((group) => (
              <section
                className="mobile-menu-section"
                data-group={group.key}
                key={group.key}
                aria-labelledby={`mm-${group.key}`}
              >
                <h2 id={`mm-${group.key}`} className="mobile-menu-section-label">
                  {group.key === "market" ? (
                    <Link href="/market" className="mobile-menu-place" onClick={closeMenu}>
                      <T en={group.name.en} bn={group.name.bn} />
                      <IconChevron size={16} />
                    </Link>
                  ) : (
                    <T en={group.name.en} bn={group.name.bn} />
                  )}
                </h2>
                <ul className="mobile-menu-list">
                  {group.pages.map((key) => {
                    const it = pageByKey(key);
                    return (
                      <li key={it.key}>
                        {pageLink(
                          it,
                          "mobile-menu-item",
                          <>
                            <span className="mobile-menu-item-icon">
                              <MenuIcon name={it.icon} />
                            </span>
                            <span className="mobile-menu-item-text">
                              <span className="mobile-menu-item-label">
                                <T en={it.name.en} bn={it.name.bn} />
                                {it.premium && (
                                  <span className="menu-premium" title="Premium">
                                    <IconCrown size={12} />
                                    <span className="sr-only">Premium</span>
                                  </span>
                                )}
                              </span>
                              <span className="mobile-menu-item-sub">
                                <T en={it.line.en} bn={it.line.bn} />
                              </span>
                            </span>
                          </>,
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}

            {/* Premium, the app and feedback, after the groups. */}
            <section className="mobile-menu-section" data-group="quick" aria-labelledby="mm-quick">
              <h2 id="mm-quick" className="mobile-menu-section-label">
                <T en="App" bn="অ্যাপ" />
              </h2>
              <div className="mobile-menu-quick">
                <Link
                  href="/premium"
                  className="mobile-menu-shortcut"
                  data-premium
                  aria-current={pathname === "/premium" ? "page" : undefined}
                  onClick={closeMenu}
                >
                  <span className="mobile-menu-shortcut-icon">
                    <IconCrown size={20} />
                  </span>
                  <span className="mobile-menu-shortcut-text">
                    <span className="mobile-menu-shortcut-label">
                      <T en="Premium" bn="প্রিমিয়াম" />
                    </span>
                    <span className="mobile-menu-shortcut-sub">
                      <T en="Everything you get with Premium" bn="প্রিমিয়ামে যা যা পাবেন" />
                    </span>
                  </span>
                </Link>
                <InstallAppButton
                  className="mobile-menu-shortcut mobile-menu-install"
                  label={bn ? "অ্যাপ ইনস্টল করুন" : "Install app"}
                  onClick={closeMenu}
                >
                  <span className="mobile-menu-shortcut-icon">
                    <IconDownload size={20} />
                  </span>
                  <span className="mobile-menu-shortcut-text">
                    <span className="mobile-menu-shortcut-label">
                      <T en="Install app" bn="অ্যাপ ইনস্টল করুন" />
                    </span>
                    <span className="mobile-menu-shortcut-sub">
                      <T en="Open TopStockBD from your home screen" bn="হোম স্ক্রিন থেকেই TopStockBD খুলুন" />
                    </span>
                  </span>
                </InstallAppButton>
                {/* The reader survey (2026-11-24), always open here. */}
                {isLoggedIn && (
                  <Link
                    href="/feedback?src=menu"
                    className="mobile-menu-shortcut"
                    aria-current={pathname === "/feedback" ? "page" : undefined}
                    onClick={closeMenu}
                  >
                    <span className="mobile-menu-shortcut-icon">
                      <IconPen size={20} />
                    </span>
                    <span className="mobile-menu-shortcut-text">
                      <span className="mobile-menu-shortcut-label">
                        <T en="Share your feedback" bn="আপনার মতামত দিন" />
                      </span>
                      <span className="mobile-menu-shortcut-sub">
                        <T en="9 short questions, about 2 minutes" bn="9টি ছোট প্রশ্ন, সময় লাগবে প্রায় 2 মিনিট" />
                      </span>
                    </span>
                  </Link>
                )}
              </div>
            </section>

            {/* Light / dark / like my phone (2026-11-06). */}
            <ThemeSwitch />
          </div>
        </div>
      </div>
    </>
  );
}
