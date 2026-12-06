"use client";
import { useState, useEffect, useMemo } from "react";
import { Area, AreaChart, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { getPriceHistory } from "@/lib/api";
import { priceTrendCaption } from "@/lib/plain-language";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/ui/Skeleton";
import { T } from "@/components/i18n/T";
import { useLang } from "@/context/LangContext";
import { bnDate } from "@/lib/bn";
import { CHART } from "@/lib/chart-theme";

/**
 * "How the price has moved" in the Numbers tab: one price line, a plain
 * caption and three ranges. Simplified 2026-12-07 (user: "remove this parts
 * from price history to give it a short and simplified view"): the event dots
 * and shaded spans, the volume bars, the key under the chart and the list of
 * the three latest events are gone, and 5 years became 1 year at most (the
 * stored prices start in May 2025).
 */
interface Props {
  code: string;
}

type Range = "1M" | "6M" | "1Y";
const RANGES: Range[] = ["1M", "6M", "1Y"];
const RANGE_DAYS: Record<Range, number> = { "1M": 31, "6M": 183, "1Y": 366 };
const RANGE_LABEL: Record<Range, { en: string; bn: string }> = {
  "1M": { en: "1M", bn: "1 মাস" },
  "6M": { en: "6M", bn: "6 মাস" },
  "1Y": { en: "1Y", bn: "1 বছর" },
};
const MONTHS_BN = ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে"];

interface DataPoint { date: string; ltp: number; }

function formatDateTick(dateStr: string, bn: boolean): string {
  const d = new Date(dateStr);
  const months = bn ? MONTHS_BN : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`;
}

function formatTooltipDate(dateStr: string, bn: boolean): string {
  if (bn) return bnDate(dateStr) || dateStr;
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function PriceChart({ code }: Props) {
  const [range, setRange] = useState<Range>("1Y");
  const [rawData, setRawData] = useState<DataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { bn } = useLang();

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    setLoading(true);
    setError(false);
    getPriceHistory(code, "1y")
      .then((pts) => {
        if (cancelled) return;
        setRawData(
          (pts ?? [])
            .filter((p) => p && p.ltp != null && p.date != null)
            .map((p) => ({ date: String(p.date).slice(0, 10), ltp: Number(p.ltp) }))
            .filter((p) => p.ltp > 0),
        );
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setRawData([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const data: DataPoint[] = useMemo(() => {
    if (!rawData.length) return rawData;
    const last = new Date(rawData[rawData.length - 1].date).getTime();
    const cutoff = last - RANGE_DAYS[range] * 86_400_000;
    return rawData.filter((p) => new Date(p.date).getTime() >= cutoff);
  }, [rawData, range]);

  const caption = useMemo(() => priceTrendCaption(data, range), [data, range]);

  const trend = data.length >= 2 ? data[data.length - 1].ltp - data[0].ltp : 0;
  const lineColor = trend >= 0 ? "var(--positive)" : "var(--negative)";
  const fillTop = trend >= 0 ? "rgb(var(--positive-rgb) / 0.16)" : "rgb(var(--negative-rgb) / 0.16)";
  const fillBottom = trend >= 0 ? "rgb(var(--positive-rgb) / 0)" : "rgb(var(--negative-rgb) / 0)";

  return (
    <Card as="section" padding="none" className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text-main">
            <T en="How the price has moved" bn="দাম কীভাবে বদলেছে" />
          </h2>
          {caption && (
            <p className="mt-0.5 text-sm" style={{ color: lineColor }}>
              <T en={caption.en} bn={caption.bn} />
            </p>
          )}
        </div>
        <div className="inline-flex rounded-full bg-surface-2 p-1">
          {RANGES.map((r) => (
            <Button key={r} variant="tab" size="sm" active={range === r} onClick={() => setRange(r)} className="tabular-nums nums">
              <T en={RANGE_LABEL[r].en} bn={RANGE_LABEL[r].bn} />
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton height={220} rounded="12px" />
      ) : error ? (
        <div className="flex h-[220px] items-center justify-center px-6 text-center text-sm text-text-muted">
          <T en="We couldn't load the price chart. Please try again in a moment." bn="দামের চার্ট লোড করা যায়নি। একটু পরে আবার চেষ্টা করুন।" />
        </div>
      ) : data.length === 0 ? (
        <div className="flex h-[220px] items-center justify-center text-sm text-text-muted">
          <T en="We have no price history for this share yet." bn="এই শেয়ারের দামের ইতিহাস এখনো আমাদের কাছে নেই।" />
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="priceArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={fillTop} />
                <stop offset="100%" stopColor={fillBottom} />
              </linearGradient>
            </defs>
            <CartesianGrid {...CHART.grid} />
            <XAxis
              dataKey="date"
              tick={CHART.xAxis.tick}
              tickFormatter={(v: string) => formatDateTick(v, bn)}
              interval="preserveStartEnd"
              minTickGap={40}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={CHART.xAxis.tick}
              tickFormatter={(v: number) => `৳${v}`}
              width={52}
              axisLine={false}
              tickLine={false}
              domain={["auto", "auto"]}
            />
            <Tooltip
              formatter={(val: number) => [`৳${val.toFixed(2)}`, bn ? "দাম" : "Price"]}
              labelFormatter={(label: string) => formatTooltipDate(label, bn)}
              contentStyle={CHART.tooltip.contentStyle}
            />
            <Area
              type="monotone"
              dataKey="ltp"
              stroke={lineColor}
              strokeWidth={2.5}
              fill="url(#priceArea)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
