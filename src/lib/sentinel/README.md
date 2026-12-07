# Sentinel on DeFiance

Price and price movement on project pages come from **Sentinel**
(https://lupaleptic.github.io/Sentinel/, repo `lupaleptic/sentinel`).

These files are a port of Sentinel's static (browser) edition at commit
`1f6ddf9`. The trend rule, its version id, the candle checks, the paging and
the 3M / 3D aggregation are copied unchanged, so a reading here matches the
same market and timeframe on Sentinel.

| Here | Sentinel |
| --- | --- |
| `config.ts` | `lib/config.ts` (timeframes, markets), `lib/market-source.ts` |
| `strategy.ts` | `lib/strategy-config.ts` |
| `candles.ts` | `lib/market-data.ts` (candle checks), `lib/signals.ts` (types) |
| `feed.ts` | `lib/mexc-feed.ts`, `lib/gate-feed.ts`, `lib/trend-history.ts` |
| `engine.ts` | `lib/trend-engine.ts` |
| `recovery.ts` | `lib/trend-recovery.ts`, `lib/performance-periods.ts` |
| `client.ts` | `lib/trend-client.ts` (static edition path only) |
| `market-store.ts` | `hooks/use-market-feed.ts` (polling the latest candles), shared by every component on the page |
| `use-sentinel.ts` | `hooks/use-market-feed.ts`, `hooks/use-confirmed-trend.ts` (one market and timeframe) |

When Sentinel changes its rule (a new version id) or adds a market, bring the
change here too. Markets are matched to DeFiance projects by slug in
`src/data/sentinel-markets.json` (synced by `scripts/sync-sentinel.mjs`), never by ticker.

Like Sentinel, the UI never names the exchange the candles come from.
