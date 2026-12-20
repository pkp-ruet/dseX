import { ImageResponse } from "next/og";
import { getCompanyDetail } from "@/lib/api";
import { getTier, TIER_LABELS, TIER_COLORS } from "@/lib/constants";
import { OgBrand } from "@/app/api/og/brand";

// Node runtime: the Cloudflare (OpenNext) build has no edge runtime.
export const alt = "TopStockBD stock analysis";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const detail = await getCompanyDetail(code).catch(() => null);

  const name = detail?.profile.company_name ?? code;
  const sector = detail?.profile.sector ?? null;
  const score = detail?.score_row?.score as number | null ?? null;
  const ltp = detail?.latest_price.ltp ?? null;
  const changePct = detail?.latest_price.change_pct as number | null ?? null;
  const epsYoy = detail?.score_row?.eps_yoy_pct as number | null ?? null;
  const divYield = detail?.score_row?.div_yield_pct as number | null ?? null;
  const tier = getTier(score);
  const tierLabel = TIER_LABELS[tier];
  const tierColor = TIER_COLORS[tier];

  const positive = "#047857";
  const negative = "#B91C1C";
  const changeColor = changePct != null ? (changePct >= 0 ? positive : negative) : "#435064";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#F1F4F8",
          padding: "60px",
          fontFamily: "sans-serif",
          borderTop: "12px solid #1B529F",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", marginBottom: 12 }}>
              <OgBrand size={22} />
            </div>
            <div style={{ fontSize: 56, fontWeight: 800, color: "#16202D", lineHeight: 1.1 }}>
              {code}
            </div>
            <div style={{ fontSize: 24, color: "#435064", marginTop: 8 }}>
              {name}
            </div>
            {sector && (
              <div style={{
                fontSize: 14,
                color: "#435064",
                marginTop: 8,
                background: "#E9EEF5",
                padding: "4px 12px",
                borderRadius: 999,
                alignSelf: "flex-start",
              }}>
                {sector}
              </div>
            )}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              background: `${tierColor}18`,
              border: `2px solid ${tierColor}`,
              borderRadius: 16,
              padding: "20px 32px",
            }}
          >
            {/* The group word only: the score number is Premium since 2026-12-06. */}
            <div style={{ fontSize: 16, fontWeight: 600, color: "#435064" }}>Our grade</div>
            <div style={{ fontSize: 34, fontWeight: 800, color: tierColor }}>
              {score != null ? tierLabel : "Not graded"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 32, marginTop: 48, flexWrap: "wrap" }}>
          {ltp != null && (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 14, color: "#435064" }}>Last Price</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontSize: 28, fontWeight: 700 }}>{`Tk ${ltp.toFixed(2)}`}</span>
                {changePct != null && (
                  <span style={{ fontSize: 18, fontWeight: 600, color: changeColor }}>
                    {`${changePct >= 0 ? "+" : "−"}${Math.abs(changePct).toFixed(1)}%`}
                  </span>
                )}
              </div>
            </div>
          )}
          {epsYoy != null && (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 14, color: "#435064" }}>EPS YoY</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: epsYoy >= 0 ? positive : negative }}>
                {`${epsYoy >= 0 ? "+" : ""}${epsYoy.toFixed(1)}%`}
              </div>
            </div>
          )}
          {divYield != null && (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 14, color: "#435064" }}>Div Yield</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{`${divYield.toFixed(1)}%`}</div>
            </div>
          )}
        </div>

        <div style={{ marginTop: "auto", fontSize: 14, color: "#435064" }}>
          topstockbd.com · Driven by fundamentals · Dhaka Stock Exchange
        </div>
      </div>
    ),
    {
      ...size,
      // Deterministic per code, refreshes ~daily — let CDNs cache so social/
      // crawler unfurls don't re-invoke the edge function on every hit.
      headers: {
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
