// Sentinel trend rule (lib/strategy-config.ts): EMA 5 vs the Bollinger Bands
// middle line (SMA 20 of close) plus the MACD line (EMA 5 - EMA 24 of close)
// vs zero.
//   EMA above middle + MACD line above 0  -> Uptrend
//   EMA below middle + MACD line below 0  -> Downtrend
//   anything else                         -> No confirmed trend
// Only completed candles decide ("wait for timeframe closes").
export const DEFAULT_VERSION = "sentinel-2026-12-ema-bb-macd-v1";
export const DEFAULT_PARAMETERS = Object.freeze({
  emaLength: 5, bbLength: 20, macdFast: 5, macdSlow: 24, warmup: 80,
});
export type StrategyParameters = {
  -readonly [K in keyof typeof DEFAULT_PARAMETERS]: (typeof DEFAULT_PARAMETERS)[K];
};
export type StrategyConfig = {
  version: string;
  name: string;
  parameters: StrategyParameters;
  publishedAt: number;
};
export const DEFAULT_NAME = "Sentinel EMA · BB · MACD";
export const DEFAULT_STRATEGY: StrategyConfig = { version: DEFAULT_VERSION, name: DEFAULT_NAME, parameters: { ...DEFAULT_PARAMETERS }, publishedAt: 0 };
