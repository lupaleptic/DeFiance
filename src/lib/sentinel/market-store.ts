"use client";
// The latest 400 candles per market and timeframe, open candle included,
// polled while something on the page shows them (Sentinel's
// hooks/use-market-feed.ts polls every 10 seconds). One poll per market and
// timeframe, however many components read it.
import { useCallback, useSyncExternalStore } from "react";
import { TIMEFRAMES, type Timeframe } from "./config";
import { fetchBrowserMarket } from "./feed";
import type { MarketData } from "./candles";

export type MarketFeed = { data: MarketData | null; error: string; receivedAt: number; every: number };

const EMPTY: MarketFeed = { data: null, error: "", receivedAt: 0, every: 10000 };
type Entry = {
  symbol: string;
  interval: Timeframe;
  feed: MarketFeed;
  listeners: Map<() => void, number>;
  timer: ReturnType<typeof setTimeout> | null;
  busy: boolean;
  retryAt: number;
};
const entries = new Map<string, Entry>();

function entry(symbol: string, interval: Timeframe) {
  const key = `${symbol}:${interval}`;
  let e = entries.get(key);
  if (!e) entries.set(key, (e = { symbol, interval, feed: EMPTY, listeners: new Map(), timer: null, busy: false, retryAt: 0 }));
  return e;
}

/** Next poll: one pace after the last answer (or the retry time), soonest pace wins. */
function schedule(e: Entry, delay?: number) {
  if (e.timer) clearTimeout(e.timer);
  e.timer = null;
  if (!e.listeners.size) return;
  const every = Math.min(...e.listeners.values());
  const wait = delay ?? Math.max(e.retryAt, e.feed.receivedAt + every) - Date.now();
  e.timer = setTimeout(() => void refresh(e), Math.max(0, wait));
}

async function refresh(e: Entry) {
  if (!e.listeners.size || e.busy) return;
  // A hidden tab waits; coming back wakes it straight away.
  if (document.visibilityState === "hidden") return schedule(e, 5000);
  if (Date.now() < e.retryAt) return schedule(e);
  e.busy = true;
  const every = Math.min(...e.listeners.values());
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const data = await fetchBrowserMarket(e.symbol, e.interval, controller.signal);
    e.feed = { data, error: "", receivedAt: Date.now(), every };
  } catch (error) {
    e.retryAt = Date.now() + 15000;
    e.feed = {
      ...e.feed,
      every,
      error: error instanceof Error && error.name !== "AbortError" ? error.message : "The feed is delayed. Retrying…",
    };
  } finally {
    clearTimeout(timeout);
    e.busy = false;
  }
  e.listeners.forEach((_, fn) => fn());
  schedule(e);
}

function subscribe(symbol: string, interval: Timeframe, every: number, listener: () => void) {
  const e = entry(symbol, interval);
  e.listeners.set(listener, every);
  const wake = () => {
    if (document.visibilityState === "visible") schedule(e);
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  schedule(e);
  return () => {
    e.listeners.delete(listener);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    schedule(e);
  };
}

export function retryMarket(symbol: string, interval: Timeframe) {
  const e = entry(symbol, interval);
  e.retryAt = 0;
  void refresh(e);
}

/** The latest candles of one market and timeframe, polled every `every` ms. */
export function useMarket(symbol: string | null, interval: Timeframe, every = 10000): MarketFeed {
  // Stable per market, timeframe and pace, so a re-render doesn't restart polling.
  const sub = useCallback((fn: () => void) => (symbol ? subscribe(symbol, interval, every, fn) : () => {}), [symbol, interval, every]);
  const get = useCallback(() => (symbol ? entry(symbol, interval).feed : EMPTY), [symbol, interval]);
  return useSyncExternalStore(sub, get, () => EMPTY);
}

export type MarketFeeds = Record<Timeframe, MarketFeed>;
const EMPTY_ALL = Object.fromEntries(TIMEFRAMES.map((tf) => [tf, EMPTY])) as MarketFeeds;
const combined = new Map<string, { feeds: MarketFeed[]; value: MarketFeeds }>();

/**
 * Every timeframe of one market: the selected one every 10 seconds, as
 * Sentinel does, the others every 30.
 */
export function useAllMarkets(symbol: string | null, selected: Timeframe): MarketFeeds {
  const sub = useCallback(
    (fn: () => void) => {
      if (!symbol) return () => {};
      const offs = TIMEFRAMES.map((tf) => subscribe(symbol, tf, tf === selected ? 10000 : 30000, fn));
      return () => offs.forEach((off) => off());
    },
    [symbol, selected],
  );
  const get = useCallback(() => {
    if (!symbol) return EMPTY_ALL;
    const feeds = TIMEFRAMES.map((tf) => entry(symbol, tf).feed);
    const saved = combined.get(symbol);
    if (saved && saved.feeds.every((f, i) => f === feeds[i])) return saved.value;
    const value = Object.fromEntries(TIMEFRAMES.map((tf, i) => [tf, feeds[i]])) as MarketFeeds;
    combined.set(symbol, { feeds, value });
    return value;
  }, [symbol]);
  return useSyncExternalStore(sub, get, () => EMPTY_ALL);
}
