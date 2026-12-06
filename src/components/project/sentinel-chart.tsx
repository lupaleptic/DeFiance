"use client";

/**
 * Price and its movement from Sentinel's 1H reading, in the price chart's
 * usual look: the last 120 hourly candles, Sentinel's confirmed 1H direction
 * as the trend word, and the move since that trend was confirmed. Worked out
 * in the visitor's browser exactly as Sentinel's web edition does (see
 * src/lib/sentinel).
 */
import type { ReactNode } from "react";
import { SENTINEL_URL } from "@/lib/sentinel/config";
import { useTimeframe } from "@/lib/sentinel/use-sentinel";
import { longDate, price, timeUTC } from "@/lib/format";
import { PriceChartView } from "./price-chart";

/** Five days of hourly candles. */
const SHOWN = 120;

export function SentinelHourChart({ symbol, name, fallback }: { symbol: string; name: string; fallback: ReactNode }) {
  const r = useTimeframe(symbol, "1h");

  if (!r.data && r.feed.error) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border border-line bg-panel px-6 py-4 text-sm" data-sentinel-offline>
          <p className="text-muted">Sentinel&apos;s live reading for {name} is unavailable right now. Showing the last collected price instead.</p>
          <button type="button" onClick={r.retry} className="rounded-md bg-chip px-4 py-2 text-ink/90 hover:bg-line">
            Retry
          </button>
        </div>
        {fallback}
      </div>
    );
  }

  const pts = (r.data?.candles ?? []).slice(-SHOWN).map((c) => ({ t: new Date(c.openTime).toISOString(), p: c.close }));
  const trend = r.state !== "UNAVAILABLE" ? r.state : r.stale ? "DELAYED" : "…";
  const ref = r.reference;
  const moved = ref && r.current && !r.stale ? ((r.current.close - ref.price) / ref.price) * 100 : null;
  const confirmedAt = ref ? new Date(ref.confirmedAt).toISOString() : null;

  return (
    <div data-sentinel={symbol}>
      <PriceChartView
        pts={pts}
        trend={trend}
        tone={r.state === "UPTREND" ? "up" : r.state === "DOWNTREND" ? "down" : "flat"}
        label={`${name} hourly price, last ${pts.length} hours. Sentinel 1H: ${trend.toLowerCase()}`}
        showTime
        control={<span className="inline-block w-40 rounded bg-chip px-4 py-2 text-sm text-ink">1H</span>}
        figure={
          moved !== null && confirmedAt ? (
            <span title={`Confirmed ${longDate(confirmedAt)}, ${timeUTC(confirmedAt)} at ${price(ref!.price)}`}>
              {moved >= 0 ? "+" : ""}
              {moved.toFixed(1)}% <span className="text-base text-muted">since confirmed</span>
            </span>
          ) : r.state === "NO CONFIRMED TREND" ? (
            <span className="text-muted">Unmeasured</span>
          ) : null
        }
        note={
          <div className="mt-4 text-xs text-muted">
            {r.confirmError && !r.confirmedCurrent && !r.stale ? (
              <button type="button" onClick={r.retry} className="underline-offset-4 hover:text-ink hover:underline">
                {r.confirmError}. Retry
              </button>
            ) : (
              <a href={SENTINEL_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
                1H reading by Sentinel ↗
              </a>
            )}
          </div>
        }
      />
    </div>
  );
}
