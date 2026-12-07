"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Meter } from "@/components/ui";
import type { QueueItem, QueueKind, QueueProject } from "@/lib/dashboard";
import { useQueue } from "./queue-context";
import { AccountRows, ContractRows, host } from "./check-rows";
import { setCheck, useDashboard, type Verdict } from "./store";

type Item = QueueItem & { project: QueueProject };

const COHORT: Record<string, string> = { top: "Top", mid: "Mid", early: "Early stage" };

const RESULT: Record<Verdict, { text: string; cls: string }> = {
  match: { text: "Matched", cls: "text-up" },
  confirmed: { text: "Confirmed", cls: "text-up" },
  mismatch: { text: "No match", cls: "text-down" },
  rejected: { text: "Marked wrong", cls: "text-down" },
  unsure: { text: "Couldn't tell", cls: "text-muted" },
};

/**
 * One project at a time, with every account or contract as its own box.
 * Contracts are blind; accounts are checked against the official website.
 */
export function CheckFlow({ kind }: { kind: QueueKind }) {
  const queue = useQueue();
  const { checks } = useDashboard();
  const params = useSearchParams();
  const [picked, setPicked] = useState(() => params.get("project") ?? "all");
  /** In "all projects", the project you moved on to (a skipped one stays skipped until you come back). */
  const [skipped, setSkipped] = useState<string[]>([]);

  const projects = useMemo(() => queue.filter((p) => p.items.some((i) => i.kind === kind)), [queue, kind]);
  const all = useMemo<Item[]>(
    () => projects.flatMap((p) => p.items.filter((i) => i.kind === kind).map((i) => ({ ...i, project: p }))),
    [projects, kind],
  );
  const done = all.filter((i) => checks[i.id]).length;
  const leftOn = (p: QueueProject) => p.items.filter((i) => i.kind === kind && !checks[i.id]).length;

  const withWork = projects.filter((p) => leftOn(p) > 0);
  const project =
    picked === "all"
      ? (withWork.find((p) => !skipped.includes(p.slug)) ?? withWork[0])
      : projects.find((p) => p.slug === picked);
  const items = project ? all.filter((i) => i.project.slug === project.slug) : [];
  const projectLeft = project ? leftOn(project) : 0;
  const nextProject = withWork.find((p) => p.slug !== project?.slug && !skipped.includes(p.slug)) ?? withWork.find((p) => p.slug !== project?.slug);

  const goNext = () => {
    if (!project) return;
    if (picked === "all") setSkipped((s) => [...s.filter((x) => x !== project.slug), project.slug]);
    else if (nextProject) setPicked(nextProject.slug);
  };

  const history = all
    .filter((i) => checks[i.id])
    .sort((a, b) => checks[b.id].at.localeCompare(checks[a.id].at));

  return (
    <div>
      {/* Progress and project picker */}
      <div className="flex flex-col gap-4 border border-line bg-panel p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4 text-xs text-muted">
            <span>Your progress</span>
            <span className="tabular-nums">
              {done} of {all.length} checked
            </span>
          </div>
          <div className="mt-2">
            <Meter value={all.length ? (done / all.length) * 100 : 0} />
          </div>
        </div>
        <select
          value={picked}
          onChange={(e) => {
            setPicked(e.target.value);
            setSkipped([]);
          }}
          aria-label="Project"
          className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-line-strong focus:outline-none sm:w-64"
        >
          <option value="all">All projects ({all.length - done} left)</option>
          {projects.map((p) => {
            const left = leftOn(p);
            return (
              <option key={p.slug} value={p.slug}>
                {p.name} ({left ? `${left} left` : "done"})
              </option>
            );
          })}
        </select>
      </div>

      {!project ? (
        <div className="mt-6 border border-line bg-panel px-6 py-16 text-center">
          <div className="text-lg font-light uppercase tracking-wide">All checked</div>
          <p className="mt-2 text-sm text-muted">Nothing left for you here. New listings show up as they come in.</p>
        </div>
      ) : (
        <>
          {/* The project */}
          <div className="mt-6 flex flex-wrap items-center gap-4 border border-line bg-panel px-5 py-4 sm:px-7">
            {project.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={project.image} alt="" className="h-10 w-10 shrink-0 rounded-full bg-line" />
            ) : (
              <span className="h-10 w-10 shrink-0 rounded-full bg-line" />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-lg font-light uppercase tracking-wide">
                {project.name} <span className="text-sm normal-case text-muted">{project.ticker}</span>
              </div>
              <div className="text-xs text-faint">
                {COHORT[project.cohort] ?? project.cohort}
                {project.isNew && <span className="text-new"> · New listing</span>}
                {" · "}
                <span className={projectLeft ? "text-warn" : "text-up"}>{projectLeft ? `${projectLeft} left` : "All checked"}</span>
              </div>
            </div>
            <Link href={`/dashboard/project/${project.slug}`} className="shrink-0 text-xs text-muted hover:text-ink">
              All tasks on {project.name} →
            </Link>
          </div>

          {/* Every account or contract on the project, one row each */}
          <div className="mt-6">
            {kind === "contract" ? (
              <ContractRows items={items} site={project.items.find((i) => i.platform === "website")?.value} />
            ) : (
              <AccountRows items={items} />
            )}
          </div>

          {nextProject && (
            <div className="mt-6 flex items-center justify-between gap-4 border border-line bg-panel px-5 py-4 text-sm sm:px-7">
              <span className="text-muted">
                {projectLeft ? `${projectLeft} left on ${project.name}.` : `${project.name} is done.`} Next: {nextProject.name}
              </span>
              <button
                type="button"
                onClick={goNext}
                className={`rounded-md px-5 py-2 text-sm ${projectLeft ? "bg-chip text-ink/90 hover:bg-line" : "bg-ink text-bg hover:bg-ink/90"}`}
              >
                {projectLeft ? "Skip for now →" : "Next project →"}
              </button>
            </div>
          )}
        </>
      )}

      {/* What you've checked */}
      {history.length > 0 && (
        <details className="group mt-10 border border-line bg-panel">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm sm:px-7">
            <span>Checked by you</span>
            <span className="text-xs text-muted">
              {history.length} <span className="ml-2 inline-block transition group-open:rotate-180">▾</span>
            </span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {history.map((i) => {
              const c = checks[i.id];
              return (
                <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-5 py-3 sm:px-7">
                  <span className="truncate text-sm">
                    {i.project.name} <span className="text-muted">· {kind === "account" ? i.detail || host(i.value) : i.label}</span>
                  </span>
                  <span className={`text-xs ${RESULT[c.verdict].cls}`}>{RESULT[c.verdict].text}</span>
                  <button type="button" onClick={() => setCheck(i.id, null)} className="text-xs text-faint hover:text-ink">
                    Undo
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
