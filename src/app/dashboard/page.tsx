import type { Metadata } from "next";
import Link from "next/link";
import { getProjects } from "@/lib/projects";
import { buildQueue } from "@/lib/dashboard";
import { defiantName, ME } from "@/lib/me";
import { SectionTitle } from "@/components/ui";
import { QueueProvider } from "@/components/dashboard/queue-context";
import { Overview } from "@/components/dashboard/overview";
import { ValidationQueue } from "@/components/dashboard/validation-queue";
import { ReportComposer } from "@/components/dashboard/report-composer";
import { YourActivity } from "@/components/dashboard/activity";

export const metadata: Metadata = { title: "Dashboard" };

const TIERS = [
  {
    n: "01",
    name: "Securer",
    does: "Checks addresses and accounts against official sources. Blind and independent: you never see the collected value before you submit.",
  },
  {
    n: "02",
    name: "Analyst",
    does: "Writes Pulse Reports and discloses whether they hold the token. Reports aren't verified; members can flag them.",
  },
  {
    n: "03",
    name: "Steward",
    does: "Lists and delists projects. A listing is validated by the community in a time window. Approving a scam costs reputation.",
  },
];

const COHORT = { top: "Top", mid: "Mid", early: "Early stage" } as const;

export default async function Dashboard() {
  const projects = (await getProjects()).filter((p) => !p.demo);
  const queue = buildQueue(projects);
  const options = projects.map((p) => ({ slug: p.slug, name: p.name, ticker: p.ticker }));
  const pending = new Map(queue.map((q) => [q.slug, q.items.length]));
  const cohorts = (["top", "mid", "early"] as const).map((c) => ({
    id: c,
    count: projects.filter((p) => (p.cohort ?? "top") === c).length,
  }));
  const validators = projects.reduce((n, p) => n + p.listing.validators, 0);
  const delisting = projects.filter((p) => p.listing.status === "delisting-requested");

  return (
    <QueueProvider queue={queue}>
      <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
        <div className="mt-4 border border-[#c056ff]/30 bg-[#c056ff]/[0.06] px-5 py-3 text-xs leading-relaxed text-[#d68cff] sm:px-7">
          Preview. Your checks and drafts are saved in this browser until member accounts go live. Nothing here is
          published yet.
        </div>

        {/* Who you are */}
        <section className="flex flex-col gap-6 px-1 pt-12 sm:px-6 sm:pt-16 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-[0.2em] text-muted">Your dashboard</div>
            <h1 className="mt-3 text-4xl font-light uppercase tracking-wide sm:text-6xl">{defiantName(ME.number)}</h1>
            <div className="mt-5 flex flex-wrap gap-2">
              {ME.tiers.map((t, i) => (
                <span key={t} className="rounded-full border border-line-strong px-3 py-1 text-xs text-ink/90">
                  Tier {i + 1} · {t}
                </span>
              ))}
              <span className="rounded-full bg-[#c056ff]/15 px-3 py-1 text-xs text-[#d68cff]">Founder</span>
            </div>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            Software collects. DeFiants confirm. Everything below is waiting for people to check it against official
            sources.
          </p>
        </section>

        <section className="mt-10">
          <Overview />
        </section>

        <section className="mt-20" id="validate">
          <SectionTitle>Validation queue</SectionTitle>
          <ValidationQueue />
        </section>

        <section className="mt-20" id="reports">
          <SectionTitle>Pulse Reports</SectionTitle>
          <ReportComposer projects={options} />
        </section>

        <section className="mt-20" id="steward">
          <SectionTitle>Steward desk</SectionTitle>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="grid min-w-0 grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4 lg:col-span-12">
              <div className="bg-panel p-6">
                <div className="text-xs uppercase tracking-wider text-muted">Listed projects</div>
                <div className="mt-4 text-5xl font-extralight tabular-nums">{projects.length}</div>
                <p className="mt-3 text-xs text-faint">
                  {cohorts.map((c) => `${c.count} ${COHORT[c.id].toLowerCase()}`).join(" · ")}
                </p>
              </div>
              <div className="bg-panel p-6">
                <div className="text-xs uppercase tracking-wider text-muted">Listings validated</div>
                <div className="mt-4 text-5xl font-extralight tabular-nums">{validators}</div>
                <p className="mt-3 text-xs text-faint">DeFiants who validated a listing in its window.</p>
              </div>
              <div className="bg-panel p-6">
                <div className="text-xs uppercase tracking-wider text-muted">Delisting requests</div>
                <div className="mt-4 text-5xl font-extralight tabular-nums">{delisting.length}</div>
                <p className="mt-3 text-xs text-faint">{delisting.length ? "Waiting for your decision." : "None open."}</p>
              </div>
              <div className="bg-panel p-6">
                <div className="text-xs uppercase tracking-wider text-muted">Items to validate</div>
                <div className="mt-4 text-5xl font-extralight tabular-nums">
                  {queue.reduce((n, q) => n + q.items.length, 0)}
                </div>
                <p className="mt-3 text-xs text-faint">Across all listings, before anyone has checked.</p>
              </div>
            </div>

            <div className="min-w-0 border border-line bg-panel lg:col-span-12">
              <div className="flex items-baseline justify-between border-b border-line px-5 py-4 sm:px-7">
                <h3 className="text-lg font-light uppercase tracking-wide">Listings</h3>
                <span className="text-xs text-muted">Listed by the DeFiance team</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider text-faint">
                      <th className="px-5 py-3 font-normal sm:px-7">Project</th>
                      <th className="px-3 py-3 font-normal">Stage</th>
                      <th className="px-3 py-3 font-normal">Status</th>
                      <th className="px-3 py-3 text-right font-normal">Validators</th>
                      <th className="px-3 py-3 text-right font-normal">Unchecked items</th>
                      <th className="px-5 py-3 sm:px-7" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {projects.map((p) => (
                      <tr key={p.slug}>
                        <td className="px-5 py-3 sm:px-7">
                          <span className="flex items-center gap-3">
                            {p.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.image} alt="" className="h-6 w-6 shrink-0 rounded-full bg-line" />
                            ) : (
                              <span className="h-6 w-6 shrink-0 rounded-full bg-line" />
                            )}
                            <span className="truncate">{p.name}</span>
                            <span className="text-xs text-muted">{p.ticker}</span>
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs text-muted">{COHORT[p.cohort ?? "top"]}</td>
                        <td className="px-3 py-3 text-xs capitalize text-ink/80">{p.listing.status.replace("-", " ")}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted">{p.listing.validators}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{pending.get(p.slug) ?? 0}</td>
                        <td className="px-5 py-3 text-right sm:px-7">
                          <Link href={`/projects/${p.slug}`} className="text-xs text-muted hover:text-ink">
                            Open ↗
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-20" id="tiers">
          <SectionTitle>Your tiers</SectionTitle>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="grid min-w-0 gap-6 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1 xl:grid-cols-3">
              {TIERS.map((t) => (
                <div key={t.n} className="flex flex-col border border-line bg-panel p-6">
                  <div className="flex items-start justify-between">
                    <span className="text-5xl font-extralight text-faint">{t.n}</span>
                    <span className="rounded-full bg-up/15 px-2.5 py-0.5 text-[11px] text-up">Yours</span>
                  </div>
                  <h3 className="mt-5 text-xl font-light uppercase tracking-wide">{t.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/75">{t.does}</p>
                </div>
              ))}
            </div>
            <div className="min-w-0 lg:col-span-5">
              <YourActivity />
            </div>
          </div>
        </section>
      </main>
    </QueueProvider>
  );
}
