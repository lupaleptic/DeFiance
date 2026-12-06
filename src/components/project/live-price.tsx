"use client";

/**
 * Live price and 24-hour change for Sentinel markets, from the same polled
 * 5M candles the price performance section uses. Until the feed answers, or
 * if it can't, the collected snapshot figure shows.
 */
import { useMarket } from "@/lib/sentinel/market-store";
import { dayChange } from "@/lib/sentinel/use-sentinel";
import { price } from "@/lib/format";
import { Arrow } from "../ui";

export function LivePrice({ symbol, fallback }: { symbol: string; fallback: number }) {
  const feed = useMarket(symbol, "5m", 30000);
  const live = feed.data?.candles.at(-1)?.close;
  return (
    <span data-live-price={live ? "live" : "collected"} title={live ? "Live perpetual futures price, via Sentinel" : "Collected price"}>
      {price(live ?? fallback)}
    </span>
  );
}

export function LiveTag({ symbol }: { symbol: string }) {
  const feed = useMarket(symbol, "5m", 30000);
  if (!feed.data) return null;
  return (
    <span className="ml-2 inline-flex items-center gap-1.5 align-middle text-[10px] font-normal uppercase tracking-wider text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-up" /> Live
    </span>
  );
}

export function LiveDayChange({ symbol, fallback }: { symbol: string | null; fallback: number }) {
  const feed = useMarket(symbol, "5m", 30000);
  const change = (symbol ? dayChange(feed.data) : null) ?? fallback;
  const up = change >= 0;
  return (
    <div className={`whitespace-nowrap text-[clamp(2.25rem,3vw,4.5rem)] font-light tracking-tight ${up ? "text-up" : "text-down"}`}>
      <span>{Math.abs(change).toFixed(1)}%</span>
      <Arrow up={up} />
      <span className="ml-2 text-lg tracking-normal text-ink">/ Day</span>
    </div>
  );
}
