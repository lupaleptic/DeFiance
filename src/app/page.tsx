import Link from "next/link";
import { getProjects } from "@/lib/projects";
import type { AlertItem, EventItem, Project, ReportItem, Topic, UnlockItem } from "@/lib/types";
import { compact, grouped, relativeDays, shortDate } from "@/lib/format";
import { SectionTitle } from "@/components/ui";
import { AddressCheck, type AddressEntry, type ProjectEntry } from "@/components/home/address-check";
import { ProjectsTable, type ProjectRow } from "@/components/home/projects-table";

/* Reference "now" for the sample data. */
const AS_OF = "2026-12-05T18:00:00.000Z";

type Tagged<T> = T & { project: Project };

function collect(projects: Project[]) {
  const addresses: AddressEntry[] = projects.flatMap((p) =>
    p.contracts.map((c) => ({
      address: c.address,
      chain: c.chain.charAt(0).toUpperCase() + c.chain.slice(1),
      label: c.label,
      status: c.verification.status,
      confirmations: c.verification.confirmations,
      required: c.verification.required,
      by: c.verification.by,
      project: { slug: p.slug, name: p.name, ticker: p.ticker },
    })),
  );
  const projectEntries: ProjectEntry[] = projects.map((p) => ({ slug: p.slug, name: p.name, ticker: p.ticker, category: p.category }));
  const rows: ProjectRow[] = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
    category: p.category,
    gradient: p.logoGradient,
    price: p.market.price,
    change24h: p.market.change24h,
    marketCap: p.market.marketCap,
    pulse: p.pulse.score,
    reviews: p.pulse.reviews,
    verified: p.contracts.filter((c) => c.verification.status === "verified").length,
    contracts: p.contracts.length,
    status: p.listing.status,
  }));

  const now = Date.parse(AS_OF);
  const weekAgo = now - 7 * 86_400_000;

  const radar = projects
    .flatMap((p) => [
      ...p.feed
        .filter((i): i is AlertItem => i.type === "alert")
        .map((a) => ({ id: a.id, date: a.date, title: a.title, severity: a.severity, kind: "Community", confirmed: a.verification.status === "verified", project: p })),
      ...p.onchain.alerts.map((a) => ({ id: a.id, date: a.date, title: a.title, severity: a.severity, kind: "On-chain", confirmed: true, project: p })),
    ])
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const upcoming = projects
    .flatMap((p) =>
      p.feed
        .filter((i): i is EventItem | UnlockItem => (i.type === "event" || i.type === "unlock") && Date.parse(i.date) > now)
        .map((i) => ({ ...i, project: p }) as Tagged<EventItem | UnlockItem>),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const reports = projects
    .flatMap((p) => p.feed.filter((i): i is ReportItem => i.type === "report").map((r) => ({ ...r, project: p }) as Tagged<ReportItem>))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const topics = Array.from(new Map(projects.flatMap((p) => p.topics).map((t) => [t.id, t])).values()).sort(
    (a, b) => Date.parse(b.date) - Date.parse(a.date),
  );

  const stats = {
    projects: projects.filter((p) => p.listing.status !== "delisted").length,
    verified: addresses.filter((a) => a.status === "verified").length,
    pending: addresses.filter((a) => a.status !== "verified").length,
    confirmations: projects.reduce(
      (n, p) => n + p.contracts.reduce((m, c) => m + (c.verification.by === "team" ? 0 : c.verification.confirmations), 0),
      0,
    ),
    alertsWeek: radar.filter((a) => Date.parse(a.date) >= weekAgo).length,
  };

  return { addresses, projectEntries, rows, radar, upcoming, reports, topics, stats };
}

const sevDot = { high: "bg-down", medium: "bg-down", low: "bg-warn" } as const;
const sevText = { high: "text-down", medium: "text-down", low: "text-warn" } as const;

function scoreColor(n: number) {
  return n >= 7 ? "text-up" : n >= 5 ? "text-warn" : "text-down";
}

export default async function Home() {
  const projects = await getProjects();
  const { addresses, projectEntries, rows, radar, upcoming, reports, topics, stats } = collect(projects);
  const [topic, ...moreTopics] = topics;

  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      {/* Hero */}
      <section className="grid gap-12 px-1 pb-10 pt-14 sm:px-6 sm:pt-24 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <h1 className="text-[clamp(2.4rem,5vw,4.6rem)] font-light uppercase leading-[1.02] tracking-tight [text-wrap:balance]">
            Every address verified by real people.
          </h1>
          <p className="mt-5 text-lg font-light text-muted sm:text-2xl">Every approval on the record.</p>
        </div>
        <div className="flex items-end lg:col-span-6">
          <AddressCheck addresses={addresses} projects={projectEntries} />
        </div>
      </section>

      {/* Numbers */}
      <section aria-label="DeFiance in numbers" className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        {[
          [String(stats.projects), "Projects tracked"],
          [String(stats.verified), `Addresses verified · ${stats.pending} pending`],
          [grouped(stats.confirmations), "Independent confirmations"],
          [String(stats.alertsWeek), "Alerts this week"],
        ].map(([n, label]) => (
          <div key={label} className="bg-bg px-6 py-7 sm:px-8">
            <div className="text-[clamp(2.4rem,4.4vw,4rem)] font-extralight leading-none">{n}</div>
            <div className="mt-3 text-xs text-muted">{label}</div>
          </div>
        ))}
      </section>
      <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">Sample data while DeFiance is in design.</p>

      {/* Topic of the week */}
      {topic && (
        <section className="mt-20">
          <SectionTitle id="topic">Topic of the week</SectionTitle>
          <div className="grid grid-cols-1 border border-line lg:grid-cols-12">
            <FeaturedTopic topic={topic} />
            <ul className="divide-y divide-line border-t border-line lg:col-span-5 lg:border-l lg:border-t-0">
              {moreTopics.slice(0, 3).map((t) => (
                <li key={t.id} className="p-6 sm:p-8">
                  <div className="text-xs text-muted">
                    {t.category} · {shortDate(t.date)}
                  </div>
                  <h3 className="mt-2 text-lg font-light leading-snug">{t.title}</h3>
                  <div className="mt-3 text-xs text-faint">
                    {grouped(t.views)} views · {t.likes} likes · {t.shares} shares
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Projects */}
      <section className="mt-20">
        <SectionTitle id="projects">Projects</SectionTitle>
        <ProjectsTable rows={rows} />
      </section>

      {/* Across all projects */}
      <section className="mt-20">
        <SectionTitle id="across">Across DeFiance</SectionTitle>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Risk radar */}
          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-5">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Risk radar</h3>
              <span className="text-xs text-down">{stats.alertsWeek} alerts this week</span>
            </div>
            <ul className="space-y-5">
              {radar.slice(0, 5).map((a) => (
                <li key={a.id} className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
                    <span className={`h-1.5 w-1.5 rounded-full ${sevDot[a.severity]}`} />
                    <span className={sevText[a.severity]}>{a.severity}</span>
                    <span className="text-faint">
                      · {a.kind} · {shortDate(a.date)}
                    </span>
                    {!a.confirmed && <span className="normal-case tracking-normal text-warn">· unconfirmed</span>}
                  </div>
                  <Link href={`/projects/${a.project.slug}`} className="mt-1.5 block text-sm leading-snug hover:underline">
                    <span className="text-muted">{a.project.name}:</span> {a.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Coming up */}
          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-3">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Coming up</h3>
              <span className="text-xs text-muted">Unlocks & events</span>
            </div>
            <ul className="divide-y divide-line">
              {upcoming.slice(0, 6).map((u) => (
                <li key={u.id} className="py-3 first:pt-0">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-muted">{shortDate(u.date)}</span>
                    <span className="text-faint">{relativeDays(AS_OF, u.date)}</span>
                  </div>
                  <Link href={`/projects/${u.project.slug}`} className="mt-1 block text-sm leading-snug hover:underline">
                    {u.project.ticker} · {u.type === "unlock" ? `${compact(u.amount)} unlock (${u.percentOfSupply}%)` : u.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Latest Pulse Reports */}
          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-4">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Latest Pulse Reports</h3>
            </div>
            <ul className="space-y-6">
              {reports.slice(0, 3).map((r) => (
                <li key={r.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-4">
                  <span className={`text-4xl font-extralight leading-none ${scoreColor(r.score)}`}>{r.score.toFixed(1)}</span>
                  <div className="min-w-0">
                    <Link href={`/projects/${r.project.slug}#pulse`} className="text-sm leading-snug hover:underline">
                      {r.title}
                    </Link>
                    <div className="mt-1 text-xs text-muted">
                      {r.project.name} · {r.author.handle} (Tier {r.author.tier}) · {shortDate(r.date)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mt-20">
        <SectionTitle id="how">How DeFiance works</SectionTitle>
        <div className="grid grid-cols-1 gap-px border border-line bg-line md:grid-cols-3">
          {[
            ["Securers", "Check official channels and contract addresses on every chain. Each submission is blind and independent; an address goes live once five people match."],
            ["Analysts", "Write Pulse Reports. Scores are weighted by each author's track record, and authors disclose whether they hold the token."],
            ["Stewards", "List projects for the community to validate, and decide on delisting requests. Approving a scam costs them reputation."],
          ].map(([name, body], i) => (
            <div key={name} className="bg-bg p-6 sm:p-8">
              <div className="text-xs text-muted">Tier {i + 1}</div>
              <h3 className="mt-2 text-2xl font-light uppercase tracking-wide">{name}</h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/80">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-line bg-panel px-6 py-6 sm:px-8">
          <p className="max-w-2xl text-lg font-light">
            Start as a Securer. Nobody gains power without a track record, and everyone starts at tier 1.
          </p>
          <button type="button" className="rounded-md bg-ink px-6 py-3 text-sm text-bg hover:bg-ink/90">
            Join DeFiance
          </button>
        </div>
      </section>
    </main>
  );
}

function FeaturedTopic({ topic }: { topic: Topic }) {
  const [lead, ...rest] = topic.title.split(":");
  return (
    <article className="flex min-h-[320px] flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:min-h-[440px]">
      <div>
        <div className="text-xs text-muted">{topic.category}</div>
        <h3 className="mt-4 text-[clamp(1.8rem,3.2vw,3rem)] font-light leading-[1.1] tracking-tight [text-wrap:balance]">
          {rest.length ? (
            <>
              <span className="text-[#9b8cff]">{lead}:</span>
              {rest.join(":")}
            </>
          ) : (
            topic.title
          )}
        </h3>
        <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-ink/80">{topic.summary}</p>
      </div>
      <footer className="mt-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 text-[13px] text-ink/80">
        <span>
          Listed by <span className="font-semibold text-ink">{topic.listedBy}</span>
        </span>
        <span className="flex flex-wrap gap-x-8 gap-y-1">
          <span>{shortDate(topic.date)}</span>
          <span>{grouped(topic.views)} views</span>
          <span>{topic.likes} likes</span>
          <span>{topic.shares} shares</span>
        </span>
      </footer>
    </article>
  );
}
