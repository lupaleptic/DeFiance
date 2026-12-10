import Link from "next/link";
import { getProjects, marketSnapshot } from "@/lib/projects";
import type {
  AnnouncementItem,
  EventItem,
  Project,
  ReportItem,
} from "@/lib/types";
import { chainInfo, longDate, shortDate, timeUTC } from "@/lib/format";
import { SectionTitle, status } from "@/components/ui";
import squad from "@/data/squad.json";
import { GUEST_NAME } from "@/lib/me";
import updatesSnapshot from "@/data/updates-snapshot.json";

/** When announcements were last collected: the 3-day window counts back from here. */
const updatesAsOf =
  (updatesSnapshot as { collectedAt?: string }).collectedAt ??
  marketSnapshot.fetchedAt;
import { ValidatorCount } from "@/components/home/validator-count";
import { CommunityAlerts } from "@/components/home/community-alerts";
import { allCommunityAlerts } from "@/lib/real-data";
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
import {
  Announcements,
  type AnnouncementWithProject,
} from "@/components/project/announcements";

/* ------------------------------------------------------------------ */
/* The home page leads with what is happening, not with prices.        */
/* ------------------------------------------------------------------ */

const ref = (p: Project) => ({ slug: p.slug, name: p.name });
/** Words left once links are taken out: a repost or bare link has few. */
const words = (a: AnnouncementItem) =>
  `${a.title} ${a.body ?? ""}`.replace(/https?:\/\/\S+/g, "").trim().length;
const day = (iso: string) => iso.slice(0, 10);

function validatedOf(p: Project) {
  const items = [...p.contracts, ...p.accounts];
  return {
    done: items.filter((x) => x.verification.status === "verified").length,
    total: items.length,
  };
}

function collect(projects: Project[]) {
  const today = day(marketSnapshot.fetchedAt);

  // Latest announcements: newest first, one per project so a single busy
  // channel can't fill the section. Posts with words beat bare links.
  const announcements: AnnouncementWithProject[] = projects
    .map((p) => {
      const own = p.feed
        .filter((i): i is AnnouncementItem => i.type === "announcement")
        // Only the last 3 days on the home page; older posts stay on the project page.
        .filter(
          (i) => Date.parse(updatesAsOf) - Date.parse(i.date) <= 3 * 86_400_000,
        )
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
      const best = own.find((a) => words(a) >= 60) ?? own[0];
      return best ? { ...best, project: ref(p) } : null;
    })
    .filter((a): a is NonNullable<typeof a> => a !== null)
    .sort(
      (a, b) =>
        Number(words(b) >= 60) - Number(words(a) >= 60) ||
        Date.parse(b.date) - Date.parse(a.date),
    )
    .slice(0, 4);

  const events = projects
    .flatMap((p) =>
      p.feed
        .filter((i): i is EventItem => i.type === "event")
        .filter((e) => day(e.date) >= today)
        .map((e) => ({ e, p })),
    )
    .sort((a, b) => a.e.date.localeCompare(b.e.date))
    .slice(0, 6);

  // Recent listings: newest day first; on the same day, the one added last.
  const order = new Map(projects.map((p, i) => [p.slug, i]));
  const listings = [...projects]
    .filter((p) => p.cohort !== "early")
    .sort(
      (a, b) =>
        day(b.listing.listedAt).localeCompare(day(a.listing.listedAt)) ||
        order.get(b.slug)! - order.get(a.slug)!,
    )
    .slice(0, 8);

  // Highlighted Pulse Report: the newest DeFiance Choice, else the newest report.
  const reports = projects
    .flatMap((p) =>
      p.feed
        .filter((i): i is ReportItem => i.type === "report")
        .map((r) => ({ r, p })),
    )
    .sort((a, b) => Date.parse(b.r.date) - Date.parse(a.r.date));
  const featured = reports.find((x) => x.r.choice) ?? reports[0];
  const seen = new Set([featured?.p.slug]);
  const more = reports
    .filter((x) => (seen.has(x.p.slug) ? false : (seen.add(x.p.slug), true)))
    .slice(0, 3);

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
  const rows: ProjectRow[] = projects.map((p) => {
    const v = validatedOf(p);
    const latest = p.feed
      .filter((i) => i.type !== "report" && day(i.date) <= today)
      .map((i) => i.date)
      .sort()
      .pop();
    return {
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
      marketCap: p.market.marketCap,
      validated: v.done,
      checks: v.total,
      pulse: p.pulse?.score ?? null,
      reports: p.pulse?.reviews ?? 0,
      latest: latest ?? null,
      isNew: Boolean(p.gathering),
    };
  });

  const stats = {
    projects: projects.length,
    validated: projects.reduce((n, p) => n + validatedOf(p).done, 0),
    risks: projects.reduce((n, p) => n + (p.profile?.risks.length ?? 0), 0),
  };

  return {
    addresses,
    projectEntries,
    rows,
    stats,
    announcements,
    events,
    listings,
    featured,
    more,
    today,
  };
}

const kindTone: Record<EventItem["kind"], string> = {
  AMA: "text-[#9b8cff]",
  Launch: "text-up",
  Conference: "text-[#e9c96f]",
  "Governance vote": "text-warn",
};

export default async function Home() {
  const projects = await getProjects();
  // Community alerts: high and medium from the last 7 days, else the newest.
  const recentAlerts = allCommunityAlerts();
  const weekAlerts = recentAlerts.filter(
    (a) =>
      a.severity !== "low" &&
      Date.parse(updatesAsOf) - Date.parse(a.date) <= 7 * 86_400_000,
  );
  const homeAlerts = (weekAlerts.length ? weekAlerts : recentAlerts)
    .slice(0, 8)
    .map((a) => ({
      id: a.id,
      slug: a.slug,
      date: a.date,
      category: a.category,
      severity: a.severity,
      title: a.title,
    }));
  const projectNames = Object.fromEntries(
    projects.map((p) => [p.slug, p.name]),
  );

  const {
    addresses,
    projectEntries,
    rows,
    stats,
    announcements,
    events,
    listings,
    featured,
    more,
    today,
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
            Updated{" "}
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
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted">
            Crypto projects in one place, with the contract addresses and
            official accounts checked by the community. Plus the news, events,
            unlocks and risks that matter, each with its source.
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
          [String(stats.validated), "Validations"],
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
        {GUEST_NAME
          ? "Validators are the DeFiance team until member validation opens."
          : "Validators are the founder and the Special Squad, DeFiance team accounts, until member validation opens."}{" "}
        Validations count every contract address and official account confirmed
        by independent sources and DeFiants. Risks are the ones documented on
        each project page.
      </p>

      {/* Latest announcements */}
      <section className="mt-20">
        <SectionTitle id="announcements">Latest announcements</SectionTitle>
        <Announcements items={announcements} />
        <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">
          Collected from official channels, one per project. Open a project for
          its full feed.
        </p>
      </section>

      {/* Community alerts */}
      <section className="mt-20">
        <SectionTitle id="alerts">Community alerts</SectionTitle>
        <CommunityAlerts alerts={homeAlerts} names={projectNames} />
        <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">
          Found in public news, tracker channels and exchange notices, or
          flagged by DeFiants, and checked by the AI team (DeFiance admins).
          Each alert says possible until confirmed: check the source.
        </p>
      </section>

      {/* Upcoming events */}
      <section className="mt-20">
        <SectionTitle id="events">Upcoming AMAs &amp; events</SectionTitle>
        {events.length === 0 ? (
          <p className="border border-line p-8 text-sm text-muted">
            Nothing scheduled yet.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {events.map(({ e, p }) => {
              const d = new Date(`${day(e.date)}T00:00:00Z`);
              const soon =
                (d.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
              return (
                <li
                  key={e.id}
                  className="flex min-w-0 gap-6 border border-line bg-panel p-5 sm:p-7"
                >
                  <div className="w-14 shrink-0 text-center">
                    <div className="text-[11px] uppercase tracking-wider text-muted">
                      {d.toLocaleDateString("en-US", {
                        month: "short",
                        timeZone: "UTC",
                      })}
                    </div>
                    <div className="text-4xl font-extralight leading-none">
                      {d.getUTCDate()}
                    </div>
                    <div className="mt-1 text-[11px] text-faint">
                      {soon <= 0
                        ? "today"
                        : soon < 7
                          ? `in ${soon}d`
                          : d.getUTCFullYear()}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[11px] uppercase tracking-wider ${kindTone[e.kind]}`}
                    >
                      {e.kind}
                    </div>
                    <p className="mt-2 text-[15px] leading-snug text-ink/90">
                      {e.link ? (
                        <a
                          href={e.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          {e.title}
                        </a>
                      ) : (
                        e.title
                      )}
                    </p>
                    <p className="mt-1 text-xs text-faint">{e.where}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <Link
                        href={`/projects/${p.slug}`}
                        className="flex items-center gap-2 uppercase tracking-wide text-ink/80 hover:underline"
                      >
                        <Logo
                          image={p.image ?? null}
                          gradient={p.logoGradient}
                          ticker={p.ticker}
                          size={20}
                        />
                        {p.name}
                      </Link>
                      <span className="flex items-center gap-4">
                        {e.sourceUrl && (
                          <a
                            href={e.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-faint hover:text-ink"
                          >
                            Source
                          </a>
                        )}
                        {e.link && (
                          <a
                            href={e.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-md bg-ink px-3 py-1 text-bg hover:bg-ink/85"
                          >
                            {e.kind === "AMA" ? "Join" : "Go to event"} ↗
                          </a>
                        )}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Recent listings */}
      <section className="mt-20">
        <SectionTitle id="listings">Recent listings</SectionTitle>
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {listings.map((p) => {
            const v = validatedOf(p);
            return (
              <li key={p.slug} className="min-w-0">
                <Link
                  href={`/projects/${p.slug}`}
                  className={`flex h-full min-w-0 flex-col border bg-panel p-5 hover:border-line-strong sm:p-6 ${p.gathering ? "border-new/40" : "border-line"}`}
                >
                  <div className="flex items-center gap-4">
                    <Logo
                      image={p.image ?? null}
                      gradient={p.logoGradient}
                      ticker={p.ticker}
                      size={40}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-light uppercase tracking-wide">
                        {p.name}
                      </div>
                      <div className="truncate text-xs text-muted">
                        {p.ticker} · {p.category}
                      </div>
                    </div>
                  </div>
                  <div className="mt-6 flex items-end justify-between gap-3 text-xs">
                    <span className="text-muted">
                      Listed {shortDate(p.listing.listedAt)}
                    </span>
                    {p.gathering ? (
                      <span className={status.gathering}>Gathering data</span>
                    ) : (
                      <span className="text-ink/80">
                        {v.done}/{v.total} validated
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Highlighted Pulse Report */}
      {featured && (
        <section className="mt-20">
          <SectionTitle id="pulse">Pulse Report highlight</SectionTitle>
          <div className="grid grid-cols-1 border border-line lg:grid-cols-12">
            <article className="flex min-w-0 flex-col justify-between gap-10 border-b border-line p-6 sm:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-wider">
                  <Link
                    href={`/projects/${featured.p.slug}`}
                    className="text-[#9b8cff] hover:underline"
                  >
                    {featured.p.name}
                  </Link>
                  {featured.r.choice && (
                    <span className="text-[#e9c96f]">DeFiance Choice</span>
                  )}
                </div>
                <h3 className="mt-4 text-[clamp(1.6rem,2.6vw,2.4rem)] font-light uppercase leading-[1.1] tracking-tight [text-wrap:balance]">
                  {featured.r.title}
                </h3>
                <p className="mt-5 max-w-3xl text-[15px] leading-relaxed text-ink/80">
                  {featured.r.body}
                </p>
              </div>
              <footer className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-5xl font-extralight leading-none">
                    {featured.r.score.toFixed(1)}
                    <span className="text-lg text-muted"> / 10</span>
                  </div>
                  <div className="mt-2 text-xs text-muted">
                    {featured.r.author.handle} · {shortDate(featured.r.date)}
                  </div>
                </div>
                <Link
                  href={`/projects/${featured.p.slug}#pulse`}
                  className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/85"
                >
                  All {featured.p.name} reports →
                </Link>
              </footer>
            </article>
            <ul className="grid grid-cols-1 divide-y divide-line lg:col-span-5">
              {more.map(({ r, p }) => (
                <li key={r.id} className="min-w-0 p-6 sm:p-8">
                  <div className="flex items-baseline justify-between gap-3 text-[11px] uppercase tracking-wider">
                    <Link
                      href={`/projects/${p.slug}`}
                      className="text-[#9b8cff] hover:underline"
                    >
                      {p.name}
                    </Link>
                    <span className="text-xl font-extralight normal-case tracking-normal text-ink/90">
                      {r.score.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-medium uppercase tracking-wide">
                    {r.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-ink/70">
                    {r.body}
                  </p>
                  <div className="mt-2 text-xs text-muted">
                    {r.author.handle}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {featured.r.author.team && (
            <p className="mt-2 px-1 text-[11px] text-faint sm:px-6">
              {GUEST_NAME
                ? "Reports so far are written by the DeFiance team with AI assistance, until member reports open."
                : "Reports so far come from the Special Squad, DeFiance team accounts that are AI assisted, until member reports open."}
            </p>
          )}
        </section>
      )}

      {/* Projects */}
      <section className="mt-20">
        <SectionTitle id="projects">All projects</SectionTitle>
        <ProjectsTable rows={rows} />
      </section>
    </main>
  );
}
