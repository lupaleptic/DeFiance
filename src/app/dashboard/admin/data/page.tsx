import type { Metadata } from "next";
import { getProjects } from "@/lib/projects";
import { activityMeta, marketSnapshot, researchMeta, sentimentMeta } from "@/lib/real-data";
import { longDate, timeUTC } from "@/lib/format";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { SENTINEL_BY_SLUG } from "@/lib/sentinel/config";

export const metadata: Metadata = { title: "Aggregated data" };

const when = (iso: string | null) => (iso ? `${longDate(iso)}, ${timeUTC(iso)}` : "Never");

export default async function DataPage() {
  const projects = (await getProjects()).filter((p) => !p.demo);
  const researched = new Map(researchMeta.researched.map((r) => [r.slug, r.at]));

  const onSentinel = projects.filter((p) => SENTINEL_BY_SLUG[p.slug]).map((p) => p.name);

  const collectors: {
    name: string;
    gathers: string;
    from: string;
    schedule: string;
    last: string | null;
    lastLabel?: string;
    issues: string[];
    warn?: boolean;
  }[] = [
    {
      name: "Price & trend",
      gathers: `Live price, Sentinel's direction on 9 timeframes and the move since each trend was confirmed. Covers the ${onSentinel.length} projects that are Sentinel markets: ${onSentinel.join(", ")}. The rest show the collected price, with no trend reading.`,
      from: "Sentinel (USDT perpetual futures)",
      schedule: "Live, in each visitor's browser",
      last: null,
      lastLabel: "Live",
      issues: [],
    },
    {
      name: "Market data",
      gathers: "Collected prices and charts, market cap, volume, supply, contracts and official accounts",
      from: marketSnapshot.sources.join(", "),
      schedule: "By hand, not scheduled yet",
      last: marketSnapshot.fetchedAt,
      issues: [],
      warn: true,
    },
    {
      name: "Sentiment",
      gathers: "Comments and news from the past 5 days, rated by Claude",
      from: "CoinGecko, Telegram, Discord, StockTwits, Google News",
      schedule: "Daily, 06:23 UTC",
      last: sentimentMeta.collectedAt,
      issues: sentimentMeta.unreachable,
    },
    {
      name: "Activity",
      gathers: "Holders, liquidity, large trades and transfers, tracked wallets, announcements, news, hacks, alerts",
      from: "GeckoTerminal, Blockscout, Blockchair, GitHub, Telegram, DefiLlama, Google News",
      schedule: "Daily, 05:47 UTC",
      last: activityMeta.collectedAt,
      issues: activityMeta.unreachable,
    },
    {
      name: "Research",
      gathers: "Unlocks, events, roadmap and delays, alerts, official announcements, project wallets",
      from: "Web search by Claude, every item with its source",
      schedule: "Weekly, Mondays 04:13 UTC (needs API credit)",
      last: researchMeta.collectedAt,
      issues: [],
    },
  ];

  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="Aggregated data">
        Everything except addresses and accounts is collected by DeFiance from named sources. This is when each collector last
        ran and what it couldn&apos;t reach.
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {collectors.map((c) => (
          <div key={c.name} className="flex flex-col border border-line bg-panel p-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-light uppercase tracking-wide">{c.name}</h2>
              <span className={`text-xs ${c.warn ? "text-warn" : "text-muted"}`}>{c.schedule}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">{c.gathers}</p>
            <dl className="mt-5 grid gap-2 border-t border-line pt-4 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-faint">Last run</dt>
                <dd className="text-right">{c.lastLabel ?? when(c.last)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-faint">Sources</dt>
                <dd className="text-right text-muted">{c.from}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-faint">Couldn&apos;t reach</dt>
                <dd className={`text-right ${c.issues.length ? "text-warn" : "text-up"}`}>{c.issues.length ? c.issues.join(", ") : "Nothing"}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>

      <section className="mt-12 border border-line bg-panel p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-lg font-light uppercase tracking-wide">Research coverage</h2>
          <span className="text-sm tabular-nums text-muted">
            {researched.size} of {projects.length} projects
          </span>
        </div>
        <div className="mt-4 h-[3px] bg-line">
          <div className="h-full bg-[#c056ff]" style={{ width: `${(researched.size / projects.length) * 100}%` }} />
        </div>
        <ul className="mt-6 flex flex-wrap gap-2">
          {projects.map((p) => {
            const at = researched.get(p.slug);
            return (
              <li
                key={p.slug}
                title={at ? `Researched ${longDate(at)}` : "Not researched yet"}
                className={`rounded-full px-3 py-1 text-xs ${at ? "bg-[#c056ff]/15 text-[#d68cff]" : "bg-chip text-faint"}`}
              >
                {p.name}
              </li>
            );
          })}
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-faint">
          Highlighted projects have unlocks, events, roadmap and alerts filled from research. The rest show what the other
          collectors found until research runs for them.
        </p>
      </section>
    </GodModeGate>
  );
}
