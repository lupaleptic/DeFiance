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

Live at **https://lupaleptic.github.io/DeFiance/**. A browser-only build of the site with sample data.

```bash
npm run build:pages     # writes out/ for the /DeFiance path; BASE_PATH= npm run build:pages for a domain root
```

`.github/workflows/pages.yml` rebuilds and publishes it on every push. One-time setup: repository **Settings → Pages → Source: GitHub Actions**.

## Structure

- `src/lib/types.ts` – the data model (projects, verification, feed items).
- `src/lib/mock-data.ts` – fictional sample projects. Replace `src/lib/projects.ts` with database queries when the backend exists.
- `src/app/projects/[slug]/page.tsx` – the project page.
- `src/components/project/` – page sections: header, contract addresses, stat cards, price chart, project feed, linked topics.
