// Candle checks from Sentinel's lib/market-data.ts and reading types from
// lib/signals.ts.
import { INTERVAL_MS, isCurrentMarketSource, MARKET_SOURCE, type Timeframe } from "./config";

export type IndicatorState = "UPTREND" | "DOWNTREND" | "NO CONFIRMED TREND" | "UNAVAILABLE";

/** Reading from the last completed (or previewed) candle. */
export type Snapshot = {
  ready: boolean;
  /** EMA of close (default 5). */
  emaValue: number;
  /** Bollinger Bands middle line: SMA of close (default 20). */
  basisValue: number;
  /** MACD line: fast EMA - slow EMA of close (default 5 / 24). */
  macdValue: number;
  /** Recent MACD line values (oldest first) for the momentum chart. */
  macdLine: number[];
};

export type Candle = {
  openTime: number;
  closeTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  closed: boolean;
};

export type MarketData = {
  marketSource?: string;
  symbol: string;
  interval: Timeframe;
  candles: Candle[];
  fetchedAt: number;
};

const number = (v: unknown) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN);

export function validCandle(c: Candle): boolean {
  return (
    [c.openTime, c.closeTime, c.open, c.high, c.low, c.close].every(Number.isFinite) &&
    c.openTime >= 0 &&
    c.closeTime > c.openTime &&
    c.low > 0 &&
    c.low <= Math.min(c.open, c.close) &&
    c.high >= Math.max(c.open, c.close) &&
    typeof c.closed === "boolean"
  );
}

export function parseKlines(rows: unknown, symbol: string, interval: Timeframe, now: number, minimumCandles = 80): MarketData {
  if (!Array.isArray(rows) || rows.length < minimumCandles || rows.length > 1000) throw new Error("Incomplete candle history");
  const candles = rows.map((row: unknown) => {
    if (!Array.isArray(row) || row.length < 7) throw new Error("Invalid candle");
    const c: Candle = {
      openTime: number(row[0]),
      open: number(row[1]),
      high: number(row[2]),
      low: number(row[3]),
      close: number(row[4]),
      closeTime: number(row[6]),
      closed: number(row[6]) < now,
    };
    if (!validCandle(c)) throw new Error("Invalid candle");
    return c;
  });
  validateHistory(candles, interval, now, minimumCandles);
  return { marketSource: MARKET_SOURCE, symbol, interval, candles, fetchedAt: now };
}

export function validateHistory(candles: Candle[], interval: Timeframe, now: number, minimumCandles = 80) {
  if (!(interval in INTERVAL_MS) || candles.length < minimumCandles || candles.length > 1000) throw new Error("Invalid candle history");
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (
      !validCandle(c) ||
      c.openTime > now + 5000 ||
      c.closeTime - c.openTime !== INTERVAL_MS[interval] - 1 ||
      (i > 0 && c.openTime - candles[i - 1].openTime !== INTERVAL_MS[interval])
    )
      throw new Error("Invalid or missing candle interval");
    if (i < candles.length - 1 && !c.closed) throw new Error("Incomplete historical candle");
  }
  if (now - candles[candles.length - 1].closeTime > 15000) throw new Error("Outdated candle history");
}

export function validateMarketData(value: unknown, symbol: string, interval: Timeframe, minimumCandles = 80): MarketData {
  const data = value as MarketData;
  if (
    !data ||
    !isCurrentMarketSource(data.marketSource) ||
    data.symbol !== symbol ||
    data.interval !== interval ||
    !Number.isFinite(data.fetchedAt) ||
    !Array.isArray(data.candles)
  )
    throw new Error("Wrong market response");
  validateHistory(data.candles, interval, data.fetchedAt, minimumCandles);
  return data;
}
