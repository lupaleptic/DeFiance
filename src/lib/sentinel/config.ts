// Timeframes, markets and the futures market source, from Sentinel's
// lib/config.ts and lib/market-source.ts.

export type Timeframe = "3d" | "1d" | "8h" | "4h" | "1h" | "30m" | "15m" | "5m" | "3m";

/** Where people read the full reading. */
export const SENTINEL_URL = "https://lupaleptic.github.io/Sentinel/";

/** Largest first, as Sentinel lists them. */
export const TIMEFRAMES: Timeframe[] = ["3d", "1d", "8h", "4h", "1h", "30m", "15m", "5m", "3m"];
/** Sentinel opens on 1H. */
export const DEFAULT_TIMEFRAME: Timeframe = "1h";

export const TF_LABEL: Record<Timeframe, string> = {
  "3d": "3D", "1d": "1D", "8h": "8H", "4h": "4H", "1h": "1H", "30m": "30M", "15m": "15M", "5m": "5M", "3m": "3M",
};

export const INTERVAL_MS: Record<Timeframe, number> = {
  "3d": 259200000, "1d": 86400000, "8h": 28800000, "4h": 14400000, "1h": 3600000,
  "30m": 1800000, "15m": 900000, "5m": 300000, "3m": 180000,
};

/** Sentinel's markets (USDT perpetual futures). */
export const SENTINEL_MARKETS = [
  { symbol: "BTCUSDT", name: "Bitcoin", ticker: "BTC" },
  { symbol: "ETHUSDT", name: "Ethereum", ticker: "ETH" },
  { symbol: "SOLUSDT", name: "Solana", ticker: "SOL" },
  { symbol: "BNBUSDT", name: "BNB", ticker: "BNB" },
  { symbol: "XRPUSDT", name: "XRP", ticker: "XRP" },
  { symbol: "DOGEUSDT", name: "Dogecoin", ticker: "DOGE" },
  { symbol: "ADAUSDT", name: "Cardano", ticker: "ADA" },
  { symbol: "AVAXUSDT", name: "Avalanche", ticker: "AVAX" },
  { symbol: "LINKUSDT", name: "Chainlink", ticker: "LINK" },
  { symbol: "SUIUSDT", name: "Sui", ticker: "SUI" },
  { symbol: "TRXUSDT", name: "TRON", ticker: "TRX" },
  { symbol: "DOTUSDT", name: "Polkadot", ticker: "DOT" },
  { symbol: "LTCUSDT", name: "Litecoin", ticker: "LTC" },
  { symbol: "BCHUSDT", name: "Bitcoin Cash", ticker: "BCH" },
  { symbol: "NEARUSDT", name: "NEAR", ticker: "NEAR" },
  { symbol: "APTUSDT", name: "Aptos", ticker: "APT" },
  { symbol: "PEPEUSDT", name: "Pepe", ticker: "PEPE" },
  { symbol: "ICPUSDT", name: "Internet Computer", ticker: "ICP" },
  { symbol: "UNIUSDT", name: "Uniswap", ticker: "UNI" },
  { symbol: "AAVEUSDT", name: "Aave", ticker: "AAVE" },
  { symbol: "TONUSDT", name: "Toncoin", ticker: "TON" },
  { symbol: "SHIBUSDT", name: "Shiba Inu", ticker: "SHIB" },
  { symbol: "FILUSDT", name: "Filecoin", ticker: "FIL" },
  { symbol: "ARBUSDT", name: "Arbitrum", ticker: "ARB" },
  { symbol: "DOGSUSDT", name: "Dogs", ticker: "DOGS" },
  { symbol: "SAGAUSDT", name: "Saga", ticker: "SAGA" },
  { symbol: "THEUSDT", name: "THENA", ticker: "THE" },
] as const;

export type SentinelSymbol = (typeof SENTINEL_MARKETS)[number]["symbol"];

/**
 * DeFiance projects that are Sentinel markets, matched by slug (never by
 * ticker: tickers collide). Add a line when Sentinel adds a market that
 * DeFiance lists.
 */
export const SENTINEL_BY_SLUG: Record<string, SentinelSymbol> = {
  bitcoin: "BTCUSDT",
  ethereum: "ETHUSDT",
  solana: "SOLUSDT",
  bnb: "BNBUSDT",
  xrp: "XRPUSDT",
  dogecoin: "DOGEUSDT",
  cardano: "ADAUSDT",
  chainlink: "LINKUSDT",
  tron: "TRXUSDT",
  litecoin: "LTCUSDT",
  "bitcoin-cash": "BCHUSDT",
  "near-protocol": "NEARUSDT",
};

export const sentinelMarket = (slug: string) => {
  const symbol = SENTINEL_BY_SLUG[slug];
  return symbol ? SENTINEL_MARKETS.find((m) => m.symbol === symbol) ?? null : null;
};

// --- Market source (lib/market-source.ts) ---
export const MARKET_SOURCE = "perp-feed-01";
export const MARKET_REST = "https://api.mexc.com";
export const sourceKey = (key: string) => `${MARKET_SOURCE}:${key}`;
// Preserve the project's identity and settings after the exchange's rename.
export const marketSymbol = (symbol: string) => (symbol === "TONUSDT" ? "GRAMUSDT" : symbol).replace(/USDT$/, "_USDT");
export const marketTicker = (symbol: string) => marketSymbol(symbol).replace(/_USDT$/, "");
export const isCurrentMarketSource = (source: unknown) => source === MARKET_SOURCE;
export function marketKlinesUrl(symbol: string, interval: string) {
  const url = new URL(`/api/v1/contract/kline/${marketSymbol(symbol)}`, MARKET_REST);
  url.search = new URLSearchParams({ interval }).toString();
  return url;
}
