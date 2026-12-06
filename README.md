# DeFiance

Every address verified by real people. Every approval on the record.

DeFiance is a community-verified DeFi and crypto aggregator. Contract addresses and official accounts are checked blind by independent members; Pulse Reports are weighted by each author's track record; listings and delistings go through Stewards and community validation.

![Project page](docs/project-page-preview.png)

## Tiers

1. **Securer** – verifies social channels and contract addresses (per chain).
2. **Analyst** – writes Pulse Reports.
3. **Steward** – lists projects (community validates in a time window) and rules on delisting requests.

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

## Structure

- `src/lib/types.ts` – the data model (projects, verification, feed items).
- `src/lib/mock-data.ts` – fictional sample projects. Replace `src/lib/projects.ts` with database queries when the backend exists.
- `src/app/projects/[slug]/page.tsx` – the project page.
- `src/components/project/` – page sections: header, contract addresses, stat cards, price chart, project feed, linked topics.
