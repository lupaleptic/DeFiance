"use client";
// Readings for every timeframe of one market, worked out the way Sentinel's
// overview does (hooks/use-market-feed.ts, hooks/use-confirmed-trend.ts).
import { useEffect, useState, useSyncExternalStore } from "react";
import { TIMEFRAMES, type Timeframe } from "./config";
import type { Candle, IndicatorState, MarketData } from "./candles";
import { getCachedTrend, getTrendError, requestTrend, retryTrend, subscribeTrend, trendIsCurrent, trendKey } from "./client";
import { NEUTRAL, type TrendEvent, type TrendResult, type TrendState } from "./engine";
import { liveReading } from "./momentum";
import { retryMarket, useAllMarkets, type MarketFeed } from "./market-store";
import { DEFAULT_PARAMETERS } from "./strategy";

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

/** Confirmed readings for every timeframe, refreshed as candles close. */
function useAllConfirmed(symbol: string | null) {
  const [, update] = useState(0);
  useEffect(() => {
    if (!symbol) return;
    let stopped = false;
    const bump = () => {
      if (!stopped) update((n) => n + 1);
    };
    const offs = TIMEFRAMES.map((tf) => subscribeTrend(trendKey(symbol, tf), bump));
    const refresh = () => TIMEFRAMES.forEach((tf) => void requestTrend(symbol, tf).catch(() => {}));
    refresh();
    const timer = setInterval(refresh, 5000);
    const wake = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      offs.forEach((off) => off());
      clearInterval(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [symbol]);
  return (tf: Timeframe) =>
    symbol ? { result: getCachedTrend(trendKey(symbol, tf)), error: getTrendError(trendKey(symbol, tf)) } : { result: null, error: "" };
}

/** Change over the last 24 hours, from 5M candles (1H if those are missing). */
export function dayChange(fine: MarketData | null, coarse: MarketData | null = null) {
  for (const [data, back] of [[fine, 288], [coarse, 24]] as const) {
    const c = data?.candles;
    if (c && c.length > back) return ((c[c.length - 1].close - c[c.length - 1 - back].open) / c[c.length - 1 - back].open) * 100;
  }
  return null;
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
  /** Live reading, open candle included (score −1..+1). */
  live: { score: number; state: TrendState } | null;
  /** When the open candle closes. */
  closedAt: number | null;
  /** Whether the newest candle is still open. */
  forming: boolean;
};

export function useSentinel(symbol: string | null, selected: Timeframe) {
  const now = useNow();
  const markets = useAllMarkets(symbol, selected);
  const confirmedFor = useAllConfirmed(symbol);
  const readings = {} as Record<Timeframe, TimeframeReading>;
  for (const tf of TIMEFRAMES) {
    const feed = markets[tf], data = feed.data;
    const { result: confirmed, error: confirmError } = confirmedFor(tf);
    // Delayed when the last answer failed or is older than 2.5 polls (25 s at
    // Sentinel's 10-second pace).
    const late = Math.max(feed.every, tf === selected ? 10000 : 30000) * 2.5;
    const stale = !!data && (!!feed.error || now - feed.receivedAt > late || now - data.fetchedAt > late);
    const confirmedCurrent = trendIsCurrent(confirmed, tf, now);
    const current = data?.candles.at(-1);
    const event = confirmedCurrent ? confirmed?.memory.activeEvent ?? null : null;
    readings[tf] = {
      feed, data, current, stale, confirmed, confirmedCurrent, confirmError,
      state: !stale && confirmedCurrent ? confirmed!.memory.state : "UNAVAILABLE",
      reference: event && event.state !== NEUTRAL ? event : null,
      live: data ? liveReading(data.candles, DEFAULT_PARAMETERS) : null,
      closedAt: current ? current.closeTime + 1 : null,
      forming: !!current && !current.closed,
    };
  }
  const retry = (tf: Timeframe) => {
    if (!symbol) return;
    retryMarket(symbol, tf);
    void retryTrend(symbol, tf).catch(() => {});
  };
  return { now, readings, retry };
}
