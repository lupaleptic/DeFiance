"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { PricePoint } from "@/lib/types";
import { price, shortDate, timeUTC } from "@/lib/format";

const RANGES = {
  "24h": 1,
  "7d": 7,
  "1m": 30,
  "3m": 90,
  "1y": 365,
} as const;
type Range = keyof typeof RANGES;

const W = 1000;
const H = 300;
const PAD_Y = 30;

/** Smooth line through points (Catmull-Rom → cubic Bézier). */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export type ChartTone = "up" | "down" | "flat";

const TONES: Record<ChartTone, { text: string; stops: [string, string] }> = {
  up: { text: "text-up", stops: ["#14b8a6", "#1fe07a"] },
  down: { text: "text-down", stops: ["#ff8a1f", "#ff2d1f"] },
  flat: { text: "text-ink", stops: ["#9a9a9a", "#f2f2f2"] },
};

/**
 * The price chart's look: a control top left, a smooth price line with its
 * dashed moving average, and the change and trend word on the right.
 */
export function PriceChartView({
  pts,
  control,
  figure,
  trend,
  tone,
  label,
  showTime,
  note,
}: {
  pts: PricePoint[];
  control: ReactNode;
  /** The change line above the trend word. */
  figure: ReactNode;
  trend: string;
  tone: ChartTone;
  /** Describes the chart for screen readers. */
  label: string;
  /** Show the time of day in the hover label. */
  showTime: boolean;
  note?: ReactNode;
}) {
  const [hover, setHover] = useState<number | null>(null);

  const geo = useMemo(() => {
    const values = pts.map((p) => p.p);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const x = (i: number) => (i / Math.max(1, pts.length - 1)) * W;
    const y = (v: number) => PAD_Y + (1 - (v - min) / span) * (H - PAD_Y * 2);
    const line = pts.map((p, i) => [x(i), y(p.p)] as [number, number]);

    // Moving average (dashed) — a calmer view of the trend.
    const win = Math.max(3, Math.round(pts.length / 6));
    const avg = pts.map((_, i) => {
      const s = values.slice(Math.max(0, i - win + 1), i + 1);
      return [x(i), y(s.reduce((a, b) => a + b, 0) / s.length)] as [number, number];
    });
    return { line, path: smoothPath(line), avgPath: smoothPath(avg) };
  }, [pts]);

  const { text: color, stops } = TONES[tone];
  const hp = hover !== null ? pts[hover] : null;
  const hxy = hover !== null ? geo.line[hover] : null;
  const long = trend.length > 10;

  return (
    <div className="border border-line bg-panel p-6" data-chart>
      <div className="flex flex-wrap items-center justify-between gap-4">
        {control}
        <div className="flex items-center gap-5 text-[11px] text-muted">
          <span className="flex items-center gap-2">
            <span className="h-[2px] w-5" style={{ background: stops[1] }} /> Price
          </span>
          <span className="flex items-center gap-2">
            <span className="w-5 border-t border-dashed border-muted" /> Moving average
          </span>
        </div>
      </div>

      <div className="mt-4 grid items-end gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-[220px] w-full overflow-visible sm:h-[260px]"
            preserveAspectRatio="none"
            role="img"
            aria-label={label}
            onMouseLeave={() => setHover(null)}
            onMouseMove={(e) => {
              if (!pts.length) return;
              const r = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - r.left) / r.width;
              setHover(Math.max(0, Math.min(pts.length - 1, Math.round(ratio * (pts.length - 1)))));
            }}
          >
            <defs>
              <linearGradient id="price-stroke" x1="0" x2="1" y1="0" y2="0">
                <stop data-stop0 offset="0%" stopColor={stops[0]} />
                <stop data-stop1 offset="100%" stopColor={stops[1]} />
              </linearGradient>
            </defs>
            <path data-avg d={geo.avgPath} fill="none" stroke="#5c5c5c" strokeWidth="1.2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
            <path data-line d={geo.path} fill="none" stroke="url(#price-stroke)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {hxy && (
              <line x1={hxy[0]} x2={hxy[0]} y1={0} y2={H} stroke="#333" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {hp && hxy && (
            <div
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded bg-chip px-3 py-1.5 text-xs whitespace-nowrap shadow-lg"
              style={{ left: `${(hxy[0] / W) * 100}%` }}
            >
              <div className="text-ink">{price(hp.p)}</div>
              <div className="text-muted">
                {shortDate(hp.t)} {showTime ? `· ${timeUTC(hp.t)}` : ""}
              </div>
            </div>
          )}
        </div>
        <div className={`text-right ${color}`} data-trend-box>
          <div className="text-2xl font-light" data-change>
            {figure}
          </div>
          <div
            data-trend
            className={`${long ? "text-[clamp(2rem,4.6vw,4rem)]" : "text-[clamp(2.4rem,7.5vw,6.5rem)]"} font-light leading-none tracking-tight`}
          >
            {trend}
          </div>
          {note}
        </div>
      </div>
    </div>
  );
}

/** The collected price history (CoinGecko / GeckoTerminal snapshot). */
export function PriceChart({ prices, asOf }: { prices: PricePoint[]; asOf: string }) {
  // Only offer ranges the history actually covers (young tokens have weeks, not years).
  const firstT = prices.length ? Date.parse(prices[0].t) : Date.parse(asOf);
  const historyDays = (Date.parse(asOf) - firstT) / 86_400_000;
  const available = (Object.keys(RANGES) as Range[]).filter((r) => RANGES[r] <= 1 || historyDays >= RANGES[r] * 0.8);
  const [range, setRange] = useState<Range>(available.includes("1m") ? "1m" : available[available.length - 1]);

  const data = useMemo(() => {
    const from = Date.parse(asOf) - RANGES[range] * 86_400_000;
    // Average into ~90 equal time buckets so every range reads as a smooth trend
    // (daily and hourly samples mix near the end of the series).
    const bucketMs = (RANGES[range] * 86_400_000) / 90;
    const buckets = new Map<number, PricePoint[]>();
    for (const p of prices) {
      const t = Date.parse(p.t);
      if (t < from) continue;
      const k = Math.floor((t - from) / bucketMs);
      buckets.set(k, [...(buckets.get(k) ?? []), p]);
    }
    const pts: PricePoint[] = [...buckets.values()].map((b) => ({
      t: b[b.length - 1].t,
      p: b.reduce((a, x) => a + x.p, 0) / b.length,
    }));
    const first = pts[0]?.p ?? 0;
    const last = pts[pts.length - 1]?.p ?? 0;
    const change = first ? ((last - first) / first) * 100 : 0;
    const trend = change > 3 ? "UPTREND" : change < -3 ? "DOWNTREND" : "SIDEWAYS";
    return { pts, change, trend };
  }, [prices, asOf, range]);

  return (
    <PriceChartView
      pts={data.pts}
      trend={data.trend}
      tone={data.trend === "UPTREND" ? "up" : data.trend === "DOWNTREND" ? "down" : "flat"}
      label={`Price ${data.trend.toLowerCase()} over ${range}, ${data.change.toFixed(1)}%`}
      showTime={range === "24h" || range === "7d"}
      figure={
        <>
          {data.change >= 0 ? "+" : ""}
          {data.change.toFixed(1)}% <span className="text-base text-muted">/ {range}</span>
        </>
      }
      control={
        <label className="relative">
          <span className="sr-only">Time range</span>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as Range)}
            className="w-40 appearance-none rounded bg-chip px-4 py-2 pr-10 text-sm text-ink outline-none hover:bg-line focus-visible:ring-1 focus-visible:ring-ink/40"
          >
            {available.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute right-3 top-1/2 h-3 w-3 -translate-y-1/2" viewBox="0 0 12 12" aria-hidden>
            <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
        </label>
      }
    />
  );
}
