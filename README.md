# DeFiance

Every address verified by real people. Every approval on the record.

DeFiance is a community-verified DeFi and crypto aggregator. Contract addresses and official accounts are checked blind by independent members; Pulse Reports are weighted by each author's track record; listings and delistings go through Rank 3 DeFiants and community validation.

![Project page](docs/project-page-preview.png)

## Tiers

Everyone is a DeFiant, shown only by number (DeFiant #1, #2, …). DeFiants are ranked, not named:

1. **Rank 1** – validates social accounts and contract addresses (per chain), blind.
2. **Rank 2** – also writes Pulse Reports.
3. **Rank 3** – also lists projects (community validates in a time window) and rules on delisting requests.

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and pick a project, e.g. `/projects/aurora-finance`.

## Web preview (GitHub Pages)

Live at **https://lupaleptic.github.io/DeFiance/**. A browser-only build of the site with a snapshot of real market data.

```bash
npm run build:pages     # writes out/ for the /DeFiance path; BASE_PATH= npm run build:pages for a domain root
```

`.github/workflows/pages.yml` rebuilds and publishes it on every push. One-time setup: repository **Settings → Pages → Source: GitHub Actions**.

## Market data

The site shows real market data for 40 projects: the top 20 by market cap (stablecoins and tokenized funds, stocks or metals left out), 10 DeFi projects ranked 100–200, and 10 young tokens trending on DEXes. It comes from CoinGecko, GeckoTerminal and DefiLlama and is stored in `src/data/market-snapshot.json`, so builds never depend on a live API.

```bash
npm run data:fetch
```

A full run takes about 25 minutes because of CoinGecko's free rate limit. `EARLY_ONLY=1` refreshes only the young tokens; `META_ONLY=1` refreshes only TVL and descriptions.

Contract addresses and official accounts are collected automatically and shown as unverified until members confirm them. No reviews, alerts or announcements are written for real projects. The fictional Aurora Finance page (`/projects/aurora-finance`) is kept as a labelled demo of a fully verified project.

### Sentiment

`npm run data:sentiment` computes **DeFiance Sentiment** (0–100) per project from public sources that allow automated reading: CoinGecko bullish votes; Telegram channel reactions and StockTwits posts and their authors' Bullish/Bearish tags; Bluesky cashtag posts; Reddit comments; and Google News RSS headlines from the last 5 days. Comments and headlines are each rated good, bad or neutral by Claude Haiku (word-list fallback without an API key). Only mood sources count toward the score: votes, Telegram reactions (only in channels where some 👎 appear, since many channels allow positive reactions only), StockTwits tags, rated comments and news. A project needs two of them to get a score. Community activity (members online, post reach) is shown next to it but not scored, because a busy community isn't necessarily a happy one. Every input is shown on the project page, with links to example comments. Daily rows go to `src/data/sentiment-history.json`. Sources that can't be reached are skipped and listed, never filled in. CoinMarketCap and Google search pages are not used: their terms forbid automated collection.

`.github/workflows/sentiment.yml` runs the collector daily on GitHub's runners (they can reach Telegram, Discord and Reddit), commits the data and redeploys the site. For AI rating, add an `ANTHROPIC_API_KEY` repository secret under **Settings → Secrets and variables → Actions**.

## Price and trend: Sentinel

Price and its movement come from **Sentinel** (https://lupaleptic.github.io/Sentinel/). For the projects that are Sentinel markets (Bitcoin, Ethereum, Solana, BNB, XRP, Dogecoin, Cardano, Chainlink, TRON, Litecoin, Bitcoin Cash, NEAR), the project page's price chart shows the last 120 hourly candles of the live perpetual futures price, Sentinel's confirmed 1H direction and the move since that trend was confirmed. Like Sentinel's web edition, each visitor's browser works this out from completed candles; there is no server. The engine in `src/lib/sentinel/` is a port of Sentinel's own code, with the same rule version (`sentinel-2026-12-ema-bb-macd-v1`), and `src/lib/sentinel/README.md` maps each file to its Sentinel original. Other projects show the collected price chart. When Sentinel adds a market DeFiance lists, add it to `SENTINEL_BY_SLUG` in `src/lib/sentinel/config.ts`.

## Structure

- `src/lib/types.ts` – the data model (projects, verification, feed items).
- `src/lib/mock-data.ts` – fictional sample projects. Replace `src/lib/projects.ts` with database queries when the backend exists.
- `src/app/projects/[slug]/page.tsx` – the project page.
- `src/components/project/` – page sections: header, contract addresses, stat cards, price chart (Sentinel 1H or collected), project feed, linked topics.
- `src/lib/sentinel/` – Sentinel's trend engine and futures feed, ported for the browser.

## Validation and the Special Squad

- `npm run data:validate` (scripts/validate-data.mjs) cross-checks every contract address and official account against DEX Screener and DefiLlama. Items that match an independent source show as **Validated**; the rest stay awaiting validation. It runs daily in the Activity workflow and writes `src/data/validation-snapshot.json`.
- Pulse Reports from the Special Squad (the DeFiance team) live in `src/data/pulse-reports.json`, each with its sources. The squad numbers publishing today are DeFiant #58, #96, #141, #204, #251, #302, #345 and #389: all operated by the DeFiance team with the help of AI tools, writing about utility, team, supply and wallet distribution and taking part in validation. They are not independent community members. The Terms list them automatically from the published reports. Who the squad is and what Validated means are disclosed on `/terms`, `/join` (the read-and-accept step) and `/about`, from `src/lib/disclosure.tsx`.
