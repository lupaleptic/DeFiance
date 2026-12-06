// Confirmed readings, cached per market and timeframe and shared by every
// component on the page. From Sentinel's lib/trend-client.ts, static edition
// path: there is no server, so each visitor's browser rebuilds the reading
// from completed candles.
import { INTERVAL_MS, MARKET_SOURCE, sourceKey, type Timeframe } from "./config";
import { TREND_VERSION, type TrendResult } from "./engine";
import { DEFAULT_STRATEGY, type StrategyConfig } from "./strategy";

const cache = new Map<string, TrendResult>(), pending = new Map<string, Promise<TrendResult>>();
const listeners = new Map<string, Set<() => void>>(), nextAttempt = new Map<string, number>(), errors = new Map<string, string>();

export const trendKey = (symbol: string, interval: Timeframe, version = TREND_VERSION) => sourceKey(`${version}:${symbol}:${interval}`);
export const getCachedTrend = (key: string) => cache.get(key) ?? null;
export const getTrendError = (key: string) => errors.get(key) ?? "";
const notify = (key: string) => listeners.get(key)?.forEach((fn) => fn());
export function subscribeTrend(key: string, listener: () => void) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(listener);
  return () => { set.delete(listener); };
}
export function trendIsCurrent(result: TrendResult | null, interval: Timeframe, now: number, version = TREND_VERSION) {
  return !!result && result.marketSource === MARKET_SOURCE && result.version === version && !!result.memory.snapshot?.ready &&
    result.through >= Math.floor(now / INTERVAL_MS[interval]) * INTERVAL_MS[interval] && result.through <= now;
}

async function computeInBrowser(symbol: string, interval: Timeframe, config: StrategyConfig, previous: TrendResult | undefined) {
  const { recoverDirectTrend } = await import("./recovery");
  return recoverDirectTrend(symbol, interval, Date.now(), previous, undefined, config);
}

export function requestTrend(symbol: string, interval: Timeframe, force = false, config: StrategyConfig = DEFAULT_STRATEGY): Promise<TrendResult> {
  const key = trendKey(symbol, interval, config.version), saved = cache.get(key), now = Date.now();
  if (!/^[A-Z0-9]{2,25}USDT$/.test(symbol) || !Object.hasOwn(INTERVAL_MS, interval))
    return Promise.reject(new Error("Unsupported market or timeframe"));
  if (!force && saved && trendIsCurrent(saved, interval, now, config.version) && now < (nextAttempt.get(key) ?? 0))
    return Promise.resolve(saved);
  if (pending.has(key)) return pending.get(key)!;
  if (!force && now < (nextAttempt.get(key) ?? 0))
    return saved ? Promise.resolve(saved) : Promise.reject(new Error(getTrendError(key) || "Reading is updating"));
  const retryAt = now + 10000;
  const job = (async () => {
    const result = await computeInBrowser(symbol, interval, config, saved);
    if (result.marketSource !== MARKET_SOURCE || result.version !== config.version || result.symbol !== symbol || result.interval !== interval ||
      !Number.isFinite(result.through) || result.through > Date.now() || !result.memory?.snapshot?.ready || !result.memory.last?.closed ||
      result.memory.last.closeTime + 1 !== result.through || !Array.isArray(result.events) || result.events.some((e) => e.version !== config.version))
      throw new Error("Invalid confirmed reading");
    const previous = cache.get(key);
    if (!previous || result.through >= previous.through) cache.set(key, result);
    errors.delete(key);
    nextAttempt.set(key, Date.now() + 5000);
    notify(key);
    return cache.get(key)!;
  })()
    .catch((error) => { errors.set(key, error.message); nextAttempt.set(key, retryAt); notify(key); throw error; })
    .finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

export function retryTrend(symbol: string, interval: Timeframe, config = DEFAULT_STRATEGY) {
  nextAttempt.delete(trendKey(symbol, interval, config.version));
  return requestTrend(symbol, interval, true, config);
}
