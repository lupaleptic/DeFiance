import Link from "next/link";
import { getProjects, recentActivity, topValidators } from "@/lib/projects";
import type { AlertItem, EventItem, Project, ReportItem, Topic, UnlockItem } from "@/lib/types";
import { compact, grouped, relativeDays, shortDate } from "@/lib/format";
import { SectionTitle } from "@/components/ui";
import { AddressCheck, type AddressEntry, type ProjectEntry } from "@/components/home/address-check";
import { ProjectsTable, type ProjectRow } from "@/components/home/projects-table";

/* Reference "now" for the sample data. */
const AS_OF = "2026-12-05T18:00:00.000Z";

/* Members verifying right now and checks completed in the last hour (sample). */
const LIVE = { validators: 128, checksLastHour: 342 };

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

  const verifiedFeed = (types: string[]) =>
    projects.reduce(
      (n, p) => n + p.feed.filter((i) => i.type !== "report" && types.includes(i.type) && i.verification.status === "verified").length,
      0,
    );
  const allVerifications = projects.flatMap((p) => [
    ...p.contracts.map((c) => c.verification),
    ...p.accounts.map((a) => a.verification),
    ...p.feed.flatMap((i) => (i.type === "report" ? [] : [i.verification])),
  ]);

  const stats = {
    projects: projects.filter((p) => p.listing.status !== "delisted").length,
    accounts: projects.reduce((n, p) => n + p.accounts.filter((a) => a.verification.status === "verified").length, 0),
    events: verifiedFeed(["milestone", "unlock", "event", "announcement"]),
    alertsConfirmed: verifiedFeed(["alert"]),
    reports: projects.reduce((n, p) => n + p.pulse.reviews, 0),
    listings: projects.filter((p) => p.listing.status !== "validating").reduce((n, p) => n + p.listing.validators, 0),
    verified: addresses.filter((a) => a.status === "verified").length,
    pending: addresses.filter((a) => a.status !== "verified").length,
    confirmations: allVerifications.reduce((n, v) => n + (v.by === "team" ? 0 : v.confirmations), 0),
    alertsWeek: radar.filter((a) => Date.parse(a.date) >= weekAgo).length,
  };

  const awaitingListing = projects.filter((p) => p.listing.status === "validating");
  const pendingAddresses = projects
    .flatMap((p) => p.contracts.filter((c) => c.verification.status !== "verified").map((c) => ({ ...c, project: p })))
    .sort((a, b) => b.verification.confirmations - a.verification.confirmations);

  const listed = projects.filter((p) => p.listing.status !== "validating");
  const movers = [...listed].sort((a, b) => Math.abs(b.market.change24h) - Math.abs(a.market.change24h)).slice(0, 5);
  const talked = [...projects].sort((a, b) => b.social.mentions - a.social.mentions).slice(0, 5);

  return { addresses, projectEntries, rows, radar, upcoming, reports, topics, stats, awaitingListing, pendingAddresses, movers, talked };
}

const sevDot = { high: "bg-down", medium: "bg-down", low: "bg-warn" } as const;
const sevText = { high: "text-down", medium: "text-down", low: "text-warn" } as const;

function scoreColor(n: number) {
  return n >= 7 ? "text-up" : n >= 5 ? "text-warn" : "text-down";
}

export default async function Home() {
  const projects = await getProjects();
  const { addresses, projectEntries, rows, radar, upcoming, reports, topics, stats, awaitingListing, pendingAddresses, movers, talked } =
    collect(projects);
  const [topic, ...moreTopics] = topics;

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
            Live validators: <span className="text-ink">{LIVE.validators}</span>
            <span className="text-faint">· {grouped(LIVE.checksLastHour)} checks in the last hour</span>
          </p>
          <h1 className="text-[clamp(2.4rem,5vw,4.6rem)] font-light uppercase leading-[1.02] tracking-tight [text-wrap:balance]">
            Every address verified by real people.
          </h1>
          <p className="mt-5 text-lg font-light text-muted sm:text-2xl">Every approval on the record.</p>
        </div>
        <div className="flex items-end lg:col-span-6">
          <AddressCheck addresses={addresses} projects={projectEntries} />
        </div>
      </section>

      {/* Numbers: everything the community has validated */}
      <section aria-label="Validated on DeFiance" className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-4">
        {[
          [String(stats.projects), "Projects tracked"],
          [String(stats.verified), `Contract addresses verified · ${stats.pending} pending`],
          [String(stats.accounts), "Official accounts verified"],
          [String(stats.events), "Milestones, unlocks & events checked"],
          [String(stats.alertsConfirmed), "Alerts confirmed"],
          [grouped(stats.reports), "Pulse Reports published"],
          [grouped(stats.listings), "Listing validations"],
          [grouped(stats.confirmations), "Independent confirmations in total"],
        ].map(([n, label]) => (
          <div key={label} className="bg-bg px-6 py-7 sm:px-8">
            <div className="text-[clamp(2.2rem,4vw,3.6rem)] font-extralight leading-none">{n}</div>
            <div className="mt-3 text-xs text-muted">{label}</div>
          </div>
        ))}
      </section>
      <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">Sample data while DeFiance is in design.</p>

      {/* Needs validation + live activity */}
      <section className="mt-20">
        <SectionTitle id="validate">Needs validation</SectionTitle>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-7">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Listings in their window</h3>
              <span className="text-xs text-muted">Community validates within 72 hours</span>
            </div>
            <ul className="divide-y divide-line">
              {awaitingListing.map((p) => {
                const need = 25;
                const pct = Math.min(100, (p.listing.validators / need) * 100);
                return (
                  <li key={p.slug} className="grid grid-cols-1 gap-4 py-5 first:pt-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <Link href={`/projects/${p.slug}`} className="text-lg font-light uppercase tracking-wide hover:underline">
                        {p.name} <span className="text-sm normal-case text-muted">{p.ticker}</span>
                      </Link>
                      <div className="mt-1 text-xs text-muted">
                        Proposed by {p.listing.listedBy.handle} · closes {p.listing.windowEndsAt ? relativeDays(AS_OF, p.listing.windowEndsAt) : "soon"}
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <span className="h-1.5 flex-1 bg-line">
                          <span className="block h-full bg-warn" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="whitespace-nowrap text-xs text-ink/80">
                          {p.listing.validators} / {need}
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/projects/${p.slug}`}
                      className="rounded-md border border-warn/40 px-5 py-2 text-center text-sm text-warn hover:bg-warn/10"
                    >
                      Validate
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 border-t border-line pt-6">
              <div className="mb-4 text-xs text-muted">Addresses waiting for confirmations</div>
              <ul className="space-y-3">
                {pendingAddresses.slice(0, 4).map((c) => (
                  <li key={c.project.slug + c.address} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 text-sm">
                    <Link href={`/projects/${c.project.slug}#contracts`} className="min-w-0 truncate hover:underline">
                      {c.project.name} <span className="text-muted">· {c.label} on {c.chain.charAt(0).toUpperCase() + c.chain.slice(1)}</span>
                    </Link>
                    <span className="whitespace-nowrap text-xs text-warn">
                      {c.verification.confirmations} / {c.verification.required}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-5">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Live verification</h3>
              <span className="flex items-center gap-2 text-xs text-up">
                <span className="h-1.5 w-1.5 rounded-full bg-up" /> Live
              </span>
            </div>
            <ul className="space-y-4">
              {recentActivity.map((a) => (
                <li key={a.id} className="grid grid-cols-[60px_minmax(0,1fr)] gap-3 text-sm">
                  <span className="whitespace-nowrap text-xs text-faint">{a.minutesAgo}m ago</span>
                  <span className="min-w-0 leading-snug">
                    <span className="font-semibold">{a.member.handle}</span> <span className="text-muted">{a.action}</span>{" "}
                    <Link href={`/projects/${a.projectSlug}`} className="hover:underline">
                      {a.target}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Projects */}
      <section className="mt-20">
        <SectionTitle id="projects">Projects</SectionTitle>
        <ProjectsTable rows={rows} />
      </section>

      {/* Market pulse + community */}
      <section className="mt-20">
        <SectionTitle id="market">Market pulse</SectionTitle>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Top movers</h3>
              <span className="text-xs text-muted">24h</span>
            </div>
            <ul className="space-y-4">
              {movers.map((p) => {
                const up = p.market.change24h >= 0;
                return (
                  <li key={p.slug} className="flex items-center justify-between gap-4">
                    <Link href={`/projects/${p.slug}`} className="min-w-0 truncate text-sm hover:underline">
                      {p.name} <span className="text-muted">{p.ticker}</span>
                    </Link>
                    <span className={`whitespace-nowrap text-2xl font-extralight ${up ? "text-up" : "text-down"}`}>
                      {up ? "+" : "−"}
                      {Math.abs(p.market.change24h).toFixed(1)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Most talked about</h3>
              <span className="text-xs text-muted">Mentions · velocity</span>
            </div>
            <ul className="space-y-4">
              {talked.map((p) => (
                <li key={p.slug} className="flex items-center justify-between gap-4">
                  <Link href={`/projects/${p.slug}`} className="min-w-0 truncate text-sm hover:underline">
                    {p.name} <span className="text-muted">{p.ticker}</span>
                  </Link>
                  <span className="whitespace-nowrap text-sm">
                    {compact(p.social.mentions)}{" "}
                    <span className={p.social.velocityPerHour >= 0 ? "text-up" : "text-down"}>
                      {p.social.velocityPerHour >= 0 ? "+" : "−"}
                      {Math.abs(p.social.velocityPerHour)}%/h
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 md:col-span-2 lg:col-span-1">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-light uppercase tracking-wide">Top validators</h3>
              <span className="text-xs text-muted">This week</span>
            </div>
            <ol className="space-y-4">
              {topValidators.map((t, i) => (
                <li key={t.member.handle} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="text-faint">{i + 1}</span>
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{t.member.handle}</span>{" "}
                    <span className="text-xs text-muted">Tier {t.member.tier}</span>
                  </span>
                  <span className="whitespace-nowrap text-right text-xs text-ink/80">
                    {t.checksThisWeek} checks · <span className="text-up">{Math.round(t.accuracy * 100)}%</span> accurate
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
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
