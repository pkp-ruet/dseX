"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/Link";
import { openGlobalSearch } from "@/components/layout/GlobalSearch";
import { T } from "@/components/i18n/T";
import { IconSearch } from "@/components/ui/icons";
import { readRecentStocks, RECENT_EVENT } from "@/lib/recent-stocks";

/** Chips shown; the device keeps ten. */
const SHOW = 6;

/**
 * The search field on top of the Explore tab's page (/lists): it opens the site
 * search (shares and pages). Since the menu plan (2026-12-06) Explore (then Find) is the
 * tab search lives in, so under the field sit the shares opened lately on
 * this device (`lib/recent-stocks.ts`, written by every stock page), one tap
 * back to each. Nothing shows until a share has been opened here.
 */
export default function PlaceSearch({ hero = false }: { hero?: boolean }) {
  const [codes, setCodes] = useState<string[]>([]);

  useEffect(() => {
    const read = () => setCodes(readRecentStocks().slice(0, SHOW));
    read();
    window.addEventListener(RECENT_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(RECENT_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);

  return (
    <div className="pl-find">
      {hero ? (
        // The Explore page's top panel (2026-12-06): a bigger field that says what it is for.
        <button type="button" className="pl-search xp-search" onClick={openGlobalSearch} data-card="lists-search">
          <span className="xp-search-ic" aria-hidden="true"><IconSearch size={20} /></span>
          <span className="xp-search-txt">
            <span className="xp-search-t"><T en="Have a share in mind?" bn="কোনো শেয়ার মাথায় আছে?" /></span>
            <span className="xp-search-d"><T en="Search a company name or code, like GP" bn="কোম্পানির নাম বা কোড লিখুন, যেমন GP" /></span>
          </span>
        </button>
      ) : (
        <button type="button" className="pl-search" onClick={openGlobalSearch}>
          <IconSearch size={20} />
          <T en="Company name or code" bn="কোম্পানির নাম বা কোড" />
        </button>
      )}
      {codes.length > 0 && (
        <div className="pl-recent">
          <p className="pl-recent-h">
            <T en="Recently opened" bn="সম্প্রতি দেখেছেন" />
          </p>
          <ul className="pl-recent-list">
            {codes.map((code) => (
              <li key={code}>
                <Link href={`/stock/${encodeURIComponent(code)}`} className="pl-rchip" data-card={`find-recent-${code}`}>
                  {code}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
