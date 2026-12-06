"use client";
// One market and timeframe, read the way Sentinel's overview reads it
// (hooks/use-market-feed.ts, hooks/use-confirmed-trend.ts).
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Timeframe } from "./config";
import type { Candle, IndicatorState, MarketData } from "./candles";
import { getCachedTrend, getTrendError, requestTrend, retryTrend, subscribeTrend, trendIsCurrent, trendKey } from "./client";
import { NEUTRAL, type TrendEvent, type TrendResult } from "./engine";
import { retryMarket, useMarket, type MarketFeed } from "./market-store";

// --- One clock for the page, ticking each second ---
let clockNow = 0;
let clockTimer: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();
function subscribeClock(fn: () => void) {
  clockListeners.add(fn);
  if (!clockTimer) {
    clockNow = Date.now();
    clockTimer = setInterval(() => {
      clockNow = Date.now();
      clockListeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    clockListeners.delete(fn);
    if (!clockListeners.size && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}
export const useNow = () => useSyncExternalStore(subscribeClock, () => clockNow, () => 0);

/** The confirmed reading, refreshed as candles close (Sentinel checks every 5 seconds). */
function useConfirmed(symbol: string, interval: Timeframe) {
  const key = trendKey(symbol, interval);
  const [, update] = useState(0);
  useEffect(() => {
    let stopped = false;
    const bump = () => {
      if (!stopped) update((n) => n + 1);
    };
    const off = subscribeTrend(key, bump);
    const refresh = () => void requestTrend(symbol, interval).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 5000);
    const wake = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      off();
      clearInterval(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [key, symbol, interval]);
  return { result: getCachedTrend(key), error: getTrendError(key) };
}

/** Change over the last 24 hours, from 1H candles. */
export function dayChange(data: MarketData | null) {
  const c = data?.candles;
  if (!c || c.length <= 24) return null;
  return ((c[c.length - 1].close - c[c.length - 25].open) / c[c.length - 25].open) * 100;
}

export type TimeframeReading = {
  feed: MarketFeed;
  data: MarketData | null;
  /** The newest candle, usually still open. */
  current: Candle | undefined;
  stale: boolean;
  /** Confirmed direction, or UNAVAILABLE while loading, delayed or failed. */
  state: IndicatorState;
  confirmed: TrendResult | null;
  confirmedCurrent: boolean;
  confirmError: string;
  /** The confirmation the current trend's performance counts from. */
  reference: TrendEvent | null;
  retry: () => void;
};

export function useTimeframe(symbol: string, interval: Timeframe): TimeframeReading {
  const now = useNow();
  const feed = useMarket(symbol, interval, 10000);
  const { result: confirmed, error: confirmError } = useConfirmed(symbol, interval);
  const data = feed.data;
  // Delayed when the last answer failed or is older than 25 seconds, as on Sentinel.
  const stale = !!data && (!!feed.error || now - feed.receivedAt > 25000 || now - data.fetchedAt > 25000);
  const confirmedCurrent = trendIsCurrent(confirmed, interval, now);
  const event = confirmedCurrent ? confirmed?.memory.activeEvent ?? null : null;
  return {
    feed, data, stale, confirmed, confirmedCurrent, confirmError,
    current: data?.candles.at(-1),
    state: !stale && confirmedCurrent ? confirmed!.memory.state : "UNAVAILABLE",
    reference: event && event.state !== NEUTRAL ? event : null,
    retry: () => {
      retryMarket(symbol, interval);
      void retryTrend(symbol, interval).catch(() => {});
    },
  };
}
