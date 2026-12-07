import Link from "next/link";
import type { ReactNode } from "react";
import { demoSlug, getProjects, marketSnapshot } from "@/lib/projects";
import type { Project } from "@/lib/types";
import {
  chainInfo,
  compact,
  daysBetween,
  grouped,
  longDate,
  price,
  timeUTC,
} from "@/lib/format";
import { SectionTitle } from "@/components/ui";
import squad from "@/data/squad.json";
import { ValidatorCount } from "@/components/home/validator-count";
import {
  AddressCheck,
  type AddressEntry,
  type ProjectEntry,
} from "@/components/home/address-check";
import {
  Logo,
  ProjectsTable,
  type ProjectRow,
} from "@/components/home/projects-table";

/* ------------------------------------------------------------------ */
/* Everything on this page is computed from the collected market data. */
/* ------------------------------------------------------------------ */

type Severity = "high" | "medium" | "low";
interface Signal {
  id: string;
  severity: Severity;
  kind: string;
  text: string;
  weight: number;
  project: Project;
}

/** Automatic risk signals from market data. Not community alerts. */
function signals(projects: Project[]): Signal[] {
  const out: Signal[] = [];
  for (const p of projects) {
    const { market, dex, ath } = p;
    if (dex) {
      const liqShare = dex.liquidityUsd / (market.fdv || 1);
      if (liqShare < 0.04)
        out.push({
          id: `${p.slug}-liq`,
          severity: liqShare < 0.02 ? "high" : "medium",
          kind: "Liquidity",
          text: `$${compact(dex.liquidityUsd)} of liquidity behind a $${compact(market.fdv)} valuation`,
          weight: 1 - liqShare,
          project: p,
        });
      if (dex.top10Share !== null && dex.top10Share > 0.4)
        out.push({
          id: `${p.slug}-top10`,
          severity: dex.top10Share > 0.6 ? "high" : "medium",
          kind: "Concentration",
          text: `Top 10 addresses hold ${Math.round(dex.top10Share * 100)}% of supply (pools and contracts included)`,
          weight: dex.top10Share,
          project: p,
        });
      if (dex.sells24h > dex.buys24h * 1.2 && dex.sells24h + dex.buys24h > 300)
        out.push({
          id: `${p.slug}-sells`,
          severity: "medium",
          kind: "Sell pressure",
          text: `${grouped(dex.sells24h)} sells vs ${grouped(dex.buys24h)} buys in 24 hours`,
          weight: dex.sells24h / (dex.buys24h || 1) - 1,
          project: p,
        });
    }
    if (Math.abs(market.change24h) >= 15)
      out.push({
        id: `${p.slug}-move`,
        severity: Math.abs(market.change24h) >= 40 ? "medium" : "low",
        kind: "Volatility",
        text: `${market.change24h > 0 ? "Up" : "Down"} ${Math.abs(market.change24h).toFixed(0)}% in 24 hours`,
        weight: Math.abs(market.change24h) / 100,
        project: p,
      });
    const gap = market.marketCap ? market.fdv / market.marketCap : 1;
    if (!dex && gap >= 2.5)
      out.push({
        id: `${p.slug}-gap`,
        severity: gap >= 5 ? "medium" : "low",
        kind: "Unlock overhang",
        text: `Only ${Math.round(100 / gap)}% of supply circulates; $${compact(market.fdv - market.marketCap)} still to come`,
        weight: gap / 10,
        project: p,
      });
    if (
      ath?.changePct !== null &&
      ath?.changePct !== undefined &&
      ath.changePct <= -85 &&
      ath.changePct > -99.5
    )
      out.push({
        id: `${p.slug}-ath`,
        severity: "low",
        kind: "Drawdown",
        text: `${Math.abs(ath.changePct).toFixed(0)}% below its all-time high`,
        weight: -ath.changePct / 100,
        project: p,
      });
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort(
    (a, b) => rank[a.severity] - rank[b.severity] || b.weight - a.weight,
  );
}

function sparkline(p: Project) {
  const from = Date.parse(p.asOf) - 7 * 86_400_000;
  const week = p.prices.filter((x) => Date.parse(x.t) >= from).map((x) => x.p);
  const step = Math.max(1, Math.floor(week.length / 28));
  return week.filter((_, i) => i % step === 0 || i === week.length - 1);
}

function collect(projects: Project[]) {
  const addresses: AddressEntry[] = projects.flatMap((p) =>
    p.contracts.map((c) => ({
      address: c.address,
      chain: chainInfo(c.chain).name,
      label: c.label,
      status: c.verification.status,
      confirmations: c.verification.confirmations,
      required: c.verification.required,
      by: c.verification.by,
      source: c.verification.source,
      project: { slug: p.slug, name: p.name, ticker: p.ticker },
    })),
  );
  const projectEntries: ProjectEntry[] = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
    category: p.category,
  }));
  const rows: ProjectRow[] = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
    category: p.category,
    cohort: p.cohort ?? "top",
    rank: p.rank ?? null,
    image: p.image ?? null,
    gradient: p.logoGradient,
    price: p.market.price,
    change24h: p.market.change24h,
    change7d: p.market.change7d ?? null,
    marketCap: p.market.marketCap,
    volume24h: p.market.volume24h,
    spark: sparkline(p),
    verified: p.contracts.filter((c) => c.verification.status === "verified")
      .length,
    contracts: p.contracts.length,
    native: !!p.native,
  }));

  const listed = projects.filter((p) => p.cohort !== "early");
  const chainsCovered = new Set(
    projects.flatMap((p) => p.contracts.map((c) => c.chain)),
  );
  const stats = {
    projects: projects.length,
    marketCap: listed.reduce((n, p) => n + p.market.marketCap, 0),
    volume: projects.reduce((n, p) => n + p.market.volume24h, 0),
    tvl: projects.reduce((n, p) => n + (p.tvl?.usd ?? 0), 0),
    tvlCount: projects.filter((p) => p.tvl).length,
    addresses: addresses.length,
    verified: addresses.filter((a) => a.status === "verified").length,
    accounts: projects.reduce((n, p) => n + p.accounts.length, 0),
    chains: chainsCovered.size,
    early: projects.filter((p) => p.cohort === "early").length,
    accountsVerified: projects.reduce(
      (n, p) =>
        n +
        p.accounts.filter((a) => a.verification.status === "verified").length,
      0,
    ),
    reports: projects.reduce(
      (n, p) => n + p.feed.filter((i) => i.type === "report").length,
      0,
    ),
    roadmap: projects.reduce((n, p) => n + (p.profile?.roadmap.length ?? 0), 0),
    risks: projects.reduce((n, p) => n + (p.profile?.risks.length ?? 0), 0),
  };

  const byChange = [...projects].sort(
    (a, b) => b.market.change24h - a.market.change24h,
  );
  const gainers = byChange.filter((p) => p.market.change24h > 0).slice(0, 5);
  const losers = byChange
    .filter((p) => p.market.change24h < 0)
    .reverse()
    .slice(0, 5);
  const turnover = [...listed]
    .map((p) => ({
      p,
      t: p.market.marketCap
        ? (p.market.volume24h / p.market.marketCap) * 100
        : 0,
    }))
    .sort((a, b) => b.t - a.t)
    .slice(0, 5);

  const early = projects
    .filter((p) => p.cohort === "early" && p.dex)
    .sort((a, b) => b.market.volume24h - a.market.volume24h);
  const tvlLeaders = projects
    .filter((p) => p.tvl)
    .sort((a, b) => (b.tvl?.usd ?? 0) - (a.tvl?.usd ?? 0))
    .slice(0, 6);
  const withAth = listed.filter(
    (p) => typeof p.ath?.changePct === "number" && p.ath.changePct > -99.5,
  );
  const nearHigh = [...withAth]
    .sort((a, b) => (b.ath!.changePct ?? 0) - (a.ath!.changePct ?? 0))
    .slice(0, 3);
  const farHigh = [...withAth]
    .sort((a, b) => (a.ath!.changePct ?? 0) - (b.ath!.changePct ?? 0))
    .slice(0, 3);

  // Community mood: only projects with a DeFiance Sentiment score (two or more sources).
  const mood = projects
    .filter((p) => typeof p.sentiment?.score === "number")
    .map((p) => ({ p, v: p.sentiment!.score! }))
    .sort((a, b) => b.v - a.v);

  return {
    addresses,
    projectEntries,
    rows,
    stats,
    gainers,
    losers,
    turnover,
    early,
    tvlLeaders,
    nearHigh,
    farHigh,
    mood,
    radar: signals(projects),
  };
}

const sevDot = { high: "bg-down", medium: "bg-warn", low: "bg-muted" } as const;
const sevText = {
  high: "text-down",
  medium: "text-warn",
  low: "text-muted",
} as const;

function Tile({
  title,
  meta,
  children,
  className = "",
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
        {meta && <span className="text-xs text-muted">{meta}</span>}
      </div>
      {children}
    </div>
  );
}

function ProjectLink({ p }: { p: Project }) {
  return (
    <Link
      href={`/projects/${p.slug}`}
      className="flex min-w-0 items-center gap-3 text-sm hover:underline"
    >
      <Logo
        image={p.image ?? null}
        gradient={p.logoGradient}
        ticker={p.ticker}
        size={24}
      />
      <span className="truncate">
        {p.name} <span className="text-muted">{p.ticker}</span>
      </span>
    </Link>
  );
}

function Change({
  n,
  className = "text-2xl",
}: {
  n: number;
  className?: string;
}) {
  return (
    <span
      className={`whitespace-nowrap font-extralight ${className} ${n >= 0 ? "text-up" : "text-down"}`}
    >
      {n >= 0 ? "+" : "−"}
      {Math.abs(n).toFixed(1)}%
    </span>
  );
}

export default async function Home() {
  const projects = await getProjects();
  const {
    addresses,
    projectEntries,
    rows,
    stats,
    gainers,
    losers,
    turnover,
    early,
    tvlLeaders,
    nearHigh,
    farHigh,
    mood,
    radar,
  } = collect(projects);
  const asOf = marketSnapshot.fetchedAt;

  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      {/* Hero */}
      <section className="grid gap-12 px-1 pb-10 pt-14 sm:px-6 sm:pt-24 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <p className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-up" />
            </span>
            Market data updated{" "}
            <span className="text-ink">
              {longDate(asOf)}, {timeUTC(asOf)}
            </span>
            <span className="text-faint">
              · community validation opens soon
            </span>
          </p>
          <h1 className="text-[clamp(2.4rem,5vw,4.6rem)] font-light uppercase leading-[1.02] tracking-tight [text-wrap:balance]">
            Every address validated.
          </h1>
          <p className="mt-5 text-lg font-light text-muted sm:text-2xl">
            Every approval on the record.
          </p>
        </div>
        <div className="flex items-end lg:col-span-6">
          <AddressCheck addresses={addresses} projects={projectEntries} />
        </div>
      </section>

      {/* Numbers */}
      <section
        aria-label="DeFiance in numbers"
        className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-4"
      >
        {[
          [
            <ValidatorCount key="v" fallback={squad.roster.length + 1} />,
            "Validators",
          ],
          [String(stats.projects), "Projects tracked"],
          [String(stats.verified + stats.accountsVerified), "Validations"],
          [String(stats.risks), "Risks flagged"],
        ].map(([n, label]) => (
          <div key={String(label)} className="bg-bg px-6 py-7 sm:px-8">
            <div className="text-[clamp(2.2rem,4vw,3.6rem)] font-extralight leading-none">
              {n}
            </div>
            <div className="mt-3 text-xs text-muted">{label}</div>
          </div>
        ))}
      </section>
      <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">
        Validators are the founder and the Special Squad, DeFiance team
        accounts, until member validation opens. Validations count every
        contract address and official account confirmed by independent sources
        and DeFiants. Risks are the ones documented on each project page.
      </p>

      {/* Projects */}
      <section className="mt-20">
        <SectionTitle id="projects">Projects</SectionTitle>
        <ProjectsTable rows={rows} />
      </section>

      {/* Market pulse */}
      <section className="mt-20">
        <SectionTitle id="market">Market pulse</SectionTitle>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          <Tile title="Top gainers" meta="24h">
            <ul className="space-y-4">
              {gainers.map((p) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-4"
                >
                  <ProjectLink p={p} />
                  <Change n={p.market.change24h} />
                </li>
              ))}
            </ul>
          </Tile>
          <Tile title="Top losers" meta="24h">
            <ul className="space-y-4">
              {losers.map((p) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-4"
                >
                  <ProjectLink p={p} />
                  <Change n={p.market.change24h} />
                </li>
              ))}
            </ul>
          </Tile>
          <Tile title="Most traded" meta="Volume ÷ market cap">
            <ul className="space-y-4">
              {turnover.map(({ p, t }) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-4"
                >
                  <ProjectLink p={p} />
                  <span className="whitespace-nowrap text-sm">
                    <span className="text-2xl font-extralight">
                      {t.toFixed(0)}%
                    </span>{" "}
                    <span className="text-xs text-muted">
                      ${compact(p.market.volume24h)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Tile>
          <Tile title="Community mood" meta="DeFiance Sentiment">
            {mood.length < 3 ? (
              <p className="text-sm leading-relaxed text-muted">
                Scores need at least two sources per project: CoinGecko votes
                plus Telegram, Discord or Reddit. They appear here once those
                collectors run.
              </p>
            ) : (
              <>
                <div className="text-xs uppercase tracking-wider text-[#c056ff]">
                  Most positive
                </div>
                <ul className="mt-3 space-y-3">
                  {mood.slice(0, 3).map(({ p, v }) => (
                    <li
                      key={p.slug}
                      className="flex items-center justify-between gap-3"
                    >
                      <ProjectLink p={p} />
                      <span className="whitespace-nowrap text-xl font-extralight text-up">
                        {Math.round(v)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 text-xs uppercase tracking-wider text-[#c056ff]">
                  Most negative
                </div>
                <ul className="mt-3 space-y-3">
                  {mood
                    .slice(-2)
                    .reverse()
                    .map(({ p, v }) => (
                      <li
                        key={p.slug}
                        className="flex items-center justify-between gap-3"
                      >
                        <ProjectLink p={p} />
                        <span
                          className={`whitespace-nowrap text-xl font-extralight ${v < 45 ? "text-down" : "text-ink"}`}
                        >
                          {Math.round(v)}
                        </span>
                      </li>
                    ))}
                </ul>
              </>
            )}
          </Tile>
        </div>
      </section>

      {/* Early & meme */}
      {early.length > 0 && (
        <section className="mt-20">
          <SectionTitle id="early">Early &amp; meme</SectionTitle>
          <p className="-mt-2 mb-6 max-w-3xl px-1 text-sm leading-relaxed text-muted sm:px-6">
            <span className="text-[#9b8cff]">
              Young tokens trending on DEXes right now.
            </span>{" "}
            Each one has a public website or X account and real liquidity, but
            none is verified yet. Most tokens like these lose most of their
            value.
          </p>
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-5">
            {early.map((p) => {
              const d = p.dex!;
              const total = d.buys24h + d.sells24h || 1;
              const buyPct = Math.round((d.buys24h / total) * 100);
              return (
                <li key={p.slug} className="min-w-0">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="flex h-full min-w-0 flex-col border border-line bg-panel p-5 hover:border-line-strong"
                  >
                    <div className="flex items-center gap-3">
                      <Logo
                        image={p.image ?? null}
                        gradient={p.logoGradient}
                        ticker={p.ticker}
                        size={36}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm uppercase tracking-wide">
                          {p.name}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {p.ticker} · {chainInfo(d.network).name} ·{" "}
                          {Math.max(0, daysBetween(d.createdAt, asOf))}d old
                        </div>
                      </div>
                    </div>
                    <div className="mt-6 flex items-end justify-between gap-3">
                      <Change
                        n={p.market.change24h}
                        className="text-[clamp(2rem,3vw,2.75rem)] leading-none"
                      />
                      <span className="text-right text-xs text-muted">
                        {price(p.market.price)}
                        <br />${compact(p.market.marketCap)} cap
                      </span>
                    </div>
                    <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-faint">Liquidity</dt>
                        <dd className="mt-0.5 text-ink/90">
                          ${compact(d.liquidityUsd)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-faint">Volume 24h</dt>
                        <dd className="mt-0.5 text-ink/90">
                          ${compact(p.market.volume24h)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-faint">Holders</dt>
                        <dd className="mt-0.5 text-ink/90">
                          {d.holders ? compact(d.holders) : "–"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-faint">Top 10 addresses</dt>
                        <dd
                          className={`mt-0.5 ${d.top10Share !== null && d.top10Share > 0.5 ? "text-down" : "text-ink/90"}`}
                        >
                          {d.top10Share !== null
                            ? `${Math.round(d.top10Share * 100)}%`
                            : "–"}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-auto pt-6">
                      <div
                        className="flex h-1.5 w-full overflow-hidden bg-line"
                        title={`${d.buys24h} buys, ${d.sells24h} sells in 24h`}
                      >
                        <div
                          className="bg-up"
                          style={{ width: `${buyPct}%` }}
                        />
                        <div
                          className="bg-down"
                          style={{ width: `${100 - buyPct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[11px] text-faint">
                        <span>{grouped(d.buys24h)} buys</span>
                        <span>{grouped(d.sells24h)} sells</span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Across DeFiance */}
      <section className="mt-20">
        <SectionTitle id="across">Across DeFiance</SectionTitle>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Tile
            title="Risk radar"
            meta="Automatic signals"
            className="lg:col-span-5"
          >
            <ul className="space-y-5">
              {radar.slice(0, 7).map((a) => (
                <li key={a.id} className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${sevDot[a.severity]}`}
                    />
                    <span className={sevText[a.severity]}>{a.severity}</span>
                    <span className="text-faint">· {a.kind}</span>
                  </div>
                  <Link
                    href={`/projects/${a.project.slug}`}
                    className="mt-1.5 block text-sm leading-snug hover:underline"
                  >
                    <span className="text-muted">{a.project.name}:</span>{" "}
                    {a.text}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-6 text-[11px] leading-relaxed text-faint">
              Computed by DeFiance from market and DEX data.
            </p>
          </Tile>

          <Tile title="Value locked" meta="DefiLlama" className="lg:col-span-3">
            <ul className="divide-y divide-line">
              {tvlLeaders.map((p) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0"
                >
                  <ProjectLink p={p} />
                  <span className="whitespace-nowrap text-right text-sm">
                    ${compact(p.tvl!.usd)}
                    {p.tvl!.change7d !== null && (
                      <span
                        className={`block text-[11px] ${p.tvl!.change7d >= 0 ? "text-up" : "text-down"}`}
                      >
                        {p.tvl!.change7d >= 0 ? "+" : "−"}
                        {Math.abs(p.tvl!.change7d).toFixed(1)}% 7d
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Tile>

          <Tile
            title="All-time highs"
            meta="Distance from the peak"
            className="lg:col-span-4"
          >
            <div className="text-xs uppercase tracking-wider text-[#c056ff]">
              Closest to the high
            </div>
            <ul className="mt-3 space-y-3">
              {nearHigh.map((p) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-3"
                >
                  <ProjectLink p={p} />
                  <span className="whitespace-nowrap text-xl font-extralight">
                    {p.ath!.changePct!.toFixed(0)}%
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-8 text-xs uppercase tracking-wider text-[#c056ff]">
              Furthest from the high
            </div>
            <ul className="mt-3 space-y-3">
              {farHigh.map((p) => (
                <li
                  key={p.slug}
                  className="flex items-center justify-between gap-3"
                >
                  <ProjectLink p={p} />
                  <span className="whitespace-nowrap text-xl font-extralight text-down">
                    {p.ath!.changePct!.toFixed(0)}%
                  </span>
                </li>
              ))}
            </ul>
          </Tile>
        </div>
      </section>

      {/* What members add */}
      <section className="mt-20">
        <SectionTitle id="community">From the community</SectionTitle>
        <div className="grid grid-cols-1 border border-line lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <h3 className="text-[clamp(1.8rem,3.2vw,3rem)] font-light leading-[1.1] tracking-tight [text-wrap:balance]">
              <span className="text-[#9b8cff]">
                Announcements, Pulse Reports and topics
              </span>{" "}
              appear here as members publish them.
            </h3>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-ink/80">
              Nothing in this section is written by DeFiance on anyone&apos;s
              behalf. Until the first members join, the demo project shows how a
              fully verified page looks.
            </p>
            <div className="mt-10">
              <Link
                href={`/projects/${demoSlug}`}
                className="rounded-md bg-chip px-5 py-2.5 text-sm text-ink/90 hover:bg-line"
              >
                See the demo project →
              </Link>
            </div>
          </div>
          <ul className="divide-y divide-line border-t border-line lg:col-span-5 lg:border-l lg:border-t-0">
            {[
              [
                "Rank 1 DeFiant",
                "Confirm contract addresses and official accounts, blind and independently.",
              ],
              [
                "Rank 2 DeFiant",
                "Also write Pulse Reports. Anyone can flag abuse; the team removes it and penalises the author.",
              ],
              [
                "Rank 3 DeFiant",
                "Also list new projects for community validation and rule on delisting requests.",
              ],
            ].map(([t, d]) => (
              <li key={t} className="p-6 sm:p-8">
                <div className="text-xs text-muted">{t}</div>
                <p className="mt-2 text-lg font-light leading-snug">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
