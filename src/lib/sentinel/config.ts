// Timeframes, markets and the futures market source, from Sentinel's
// lib/config.ts and lib/market-source.ts.
import sentinelData from "@/data/sentinel-markets.json";

export type Timeframe =
  | "3d"
  | "1d"
  | "8h"
  | "4h"
  | "1h"
  | "30m"
  | "15m"
  | "5m"
  | "3m";

/** Largest first, as Sentinel lists them. */
export const TIMEFRAMES: Timeframe[] = [
  "3d",
  "1d",
  "8h",
  "4h",
  "1h",
  "30m",
  "15m",
  "5m",
  "3m",
];
/** Sentinel opens on 1H. */
export const DEFAULT_TIMEFRAME: Timeframe = "1h";

export const TF_LABEL: Record<Timeframe, string> = {
  "3d": "3D",
  "1d": "1D",
  "8h": "8H",
  "4h": "4H",
  "1h": "1H",
  "30m": "30M",
  "15m": "15M",
  "5m": "5M",
  "3m": "3M",
};

export const INTERVAL_MS: Record<Timeframe, number> = {
  "3d": 259200000,
  "1d": 86400000,
  "8h": 28800000,
  "4h": 14400000,
  "1h": 3600000,
  "30m": 1800000,
  "15m": 900000,
  "5m": 300000,
  "3m": 180000,
};

/**
 * Sentinel's markets (USDT perpetual futures) and the DeFiance project each
 * one belongs to. Synced from Sentinel's own market list by
 * scripts/sync-sentinel.mjs every few hours: a market Sentinel adds shows up
 * here, and its project is added to DeFiance if it wasn't listed. Projects are
 * matched by CoinGecko id, never by ticker (tickers collide).
 */
export const SENTINEL_MARKETS: {
  symbol: string;
  name: string;
  ticker: string;
  coingeckoId: string | null;
  slug: string | null;
}[] = sentinelData.markets;

export type SentinelSymbol = string;

/** DeFiance project slug → Sentinel market symbol. */
export const SENTINEL_BY_SLUG: Record<string, SentinelSymbol> =
  Object.fromEntries(
    SENTINEL_MARKETS.filter((m) => m.slug).map((m) => [
      m.slug as string,
      m.symbol,
    ]),
  );

export const sentinelMarket = (slug: string) => {
  const symbol = SENTINEL_BY_SLUG[slug];
  return symbol
    ? (SENTINEL_MARKETS.find((m) => m.symbol === symbol) ?? null)
    : null;
};

// --- Market source (lib/market-source.ts) ---
export const MARKET_SOURCE = "perp-feed-01";
export const MARKET_REST = "https://api.mexc.com";
export const sourceKey = (key: string) => `${MARKET_SOURCE}:${key}`;
// Preserve the project's identity and settings after the exchange's rename.
export const marketSymbol = (symbol: string) =>
  (symbol === "TONUSDT" ? "GRAMUSDT" : symbol).replace(/USDT$/, "_USDT");
export const marketTicker = (symbol: string) =>
  marketSymbol(symbol).replace(/_USDT$/, "");
export const isCurrentMarketSource = (source: unknown) =>
  source === MARKET_SOURCE;
export function marketKlinesUrl(symbol: string, interval: string) {
  const url = new URL(
    `/api/v1/contract/kline/${marketSymbol(symbol)}`,
    MARKET_REST,
  );
  url.search = new URLSearchParams({ interval }).toString();
  return url;
}
