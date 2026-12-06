"use client";

import WatchButton from "@/components/watch-rules/WatchButton";
import CompareButton, { type ComparePeer } from "@/components/stock/CompareButton";
import ShareButton from "@/components/stock/ShareButton";

/**
 * The stock page's buttons, under the cover card (2026-11-23, the post-ready
 * cover: a screenshot of the card stops at its edge and carries no buttons).
 * Since 2026-12-07 (user: "all things together looking noisy. also +portfolio
 * button is unnecessary here") there are three in one quiet row: Watch (the
 * one outlined button: follow, the rules and the price alert, in one sheet)
 * on the left, Compare and Share as plain text buttons on the right, so the
 * tab bar under them is the only strong control. Adding to a portfolio is on
 * the portfolio page.
 */
export default function CoverActions({
  code,
  name,
  ltp,
  score,
  peers = [],
}: {
  code: string;
  name: string;
  ltp: number | null;
  score: number | null;
  /** Similar companies for Compare's sheet (the page's peers). */
  peers?: ComparePeer[];
}) {
  return (
    <div className="cv-acts">
      <WatchButton code={code} name={name} ltp={ltp} />
      <CompareButton code={code} name={name} peers={peers} />
      <ShareButton code={code} companyName={name} score={score} ltp={ltp} />
    </div>
  );
}
