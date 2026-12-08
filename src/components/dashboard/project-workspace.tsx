"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { Meter } from "@/components/ui";
import { AccountRows, ContractRows } from "./check-rows";
import { PageHeader } from "./page-header";
import { ReportComposer } from "./report-composer";
import { ReportVoting, type VoteProject } from "./report-voting";
import { useMe } from "./store";
import { RiskDialog } from "./task-center";
import { useProjectTasks } from "./tasks";

const buttonCls =
  "rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line";

/** One project's tasks: contracts, social accounts and its Pulse Report, with a way to flag a risk. */
export function ProjectWorkspace({
  slug,
  voting,
}: {
  slug: string;
  voting: VoteProject;
}) {
  const tasks = useProjectTasks();
  const me = useMe();
  const [flagging, setFlagging] = useState(false);
  const t = tasks.find((x) => x.project.slug === slug);

  if (!t) {
    return (
      <>
        <PageHeader eyebrow="Task center" title={voting.name} />
        <div className="border border-line bg-panel px-6 py-16 text-center text-sm text-muted">
          This project isn&apos;t listed for checks.
        </div>
      </>
    );
  }

  const { project: p } = t;
  const contracts = p.items.filter((i) => i.kind === "contract");
  const accounts = p.items.filter((i) => i.kind === "account");
  const site = accounts.find((i) => i.platform === "website")?.value;
  const complete = t.pending === 0;
  // Next project with work left, so you can keep going without the grid.
  const next = tasks.find(
    (x) =>
      x.project.slug !== slug && x.pending > 0 && (x.project.isNew || !p.isNew),
  );

  return (
    <>
      <div className="mb-6 text-xs text-muted">
        <Link href="/dashboard/tasks" className="hover:text-ink">
          ← Task center
        </Link>
      </div>

      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.image}
              alt=""
              className="h-14 w-14 shrink-0 rounded-full bg-line"
            />
          ) : (
            <span className="h-14 w-14 shrink-0 rounded-full bg-line" />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-light uppercase tracking-wide sm:text-5xl">
              {p.name}
            </h1>
            <div className="mt-1 text-sm text-muted">
              {p.ticker}
              {p.isNew && <span className="text-new"> · New listing</span>}
              {" · "}
              <span className={complete ? "text-up" : "text-warn"}>
                {complete ? "Completed" : `${t.pending} pending`}
              </span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href={`/projects/${p.slug}`} className={buttonCls}>
            Project page ↗
          </Link>
          <button
            type="button"
            onClick={() => setFlagging(true)}
            className="rounded-md border border-down/40 px-5 py-2 text-sm text-down hover:bg-down/10"
          >
            Flag a risk{t.risks ? ` (${t.risks})` : ""}
          </button>
        </div>
      </header>

      <div className="mb-6 border border-line bg-panel p-5 sm:px-7">
        <div className="flex items-baseline justify-between text-xs text-muted">
          <span>Progress on {p.name}</span>
          <span className="tabular-nums">
            {t.done} / {t.total} tasks done
          </span>
        </div>
        <div className="mt-2">
          <Meter
            value={t.total ? (t.done / t.total) * 100 : 100}
            className={complete ? "bg-up" : "bg-ink/70"}
          />
        </div>
      </div>

      <div className="space-y-6">
        <ContractRows items={contracts} site={site} />
        <AccountRows items={accounts} />

        <section>
          <div className="mb-4 mt-10 flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-2xl font-light uppercase tracking-wide">
              Pulse Report
            </h2>
            <span
              className={`text-xs ${me.tier < 2 ? "text-muted" : t.reportDue ? "text-warn" : "text-up"}`}
            >
              {me.tier < 2
                ? "Opens at Rank 2"
                : t.reportDue
                  ? "Not written yet"
                  : "Draft saved"}
            </span>
          </div>
          {voting.reports.length > 0 && <ReportVoting projects={[voting]} />}
          {me.tier < 2 ? (
            <div className="mt-6 border border-line bg-panel px-5 py-6 text-sm text-muted sm:px-7">
              Pulse Reports open at Rank 2. Keep validating to get there.
            </div>
          ) : (
            <div className="mt-6">
              <Suspense>
                <ReportComposer
                  projects={[{ slug: p.slug, name: p.name, ticker: p.ticker }]}
                  voting={[voting]}
                />
              </Suspense>
            </div>
          )}
        </section>
      </div>

      {next && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border border-line bg-panel px-5 py-4 text-sm sm:px-7">
          <span className="text-muted">
            Next with work left:{" "}
            <span className="text-ink/90">{next.project.name}</span> ·{" "}
            {next.pending} pending
          </span>
          <Link
            href={`/dashboard/project/${next.project.slug}`}
            className={
              complete
                ? "rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90"
                : buttonCls
            }
          >
            Next project →
          </Link>
        </div>
      )}

      {flagging && <RiskDialog t={t} onClose={() => setFlagging(false)} />}
    </>
  );
}
