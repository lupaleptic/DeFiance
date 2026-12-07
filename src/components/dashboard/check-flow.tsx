"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Meter } from "@/components/ui";
import type { QueueItem, QueueKind, QueueProject } from "@/lib/dashboard";
import { useQueue } from "./queue-context";
import { setCheck, useDashboard, type Check, type Verdict } from "./store";

type Item = QueueItem & { project: QueueProject };

const COHORT: Record<string, string> = { top: "Top", mid: "Mid", early: "Early stage" };

const RESULT: Record<Verdict, { text: string; cls: string }> = {
  match: { text: "Matched", cls: "text-up" },
  confirmed: { text: "Confirmed", cls: "text-up" },
  mismatch: { text: "No match", cls: "text-down" },
  rejected: { text: "Marked wrong", cls: "text-down" },
  unsure: { text: "Couldn't tell", cls: "text-muted" },
};

const host = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, "");
  } catch {
    return u;
  }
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
            <Link href={`/projects/${project.slug}`} className="shrink-0 text-xs text-muted hover:text-ink">
              Project page ↗
            </Link>
          </div>

          {/* One box per account or contract */}
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
            {items.map((item) =>
              kind === "contract" ? (
                <ContractBox key={item.id} item={item} check={checks[item.id]} />
              ) : (
                <AccountBox key={item.id} item={item} check={checks[item.id]} />
              ),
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

/** The box around one item: what it is on top, where it came from, and the check below. */
function Box({ item, check, children }: { item: Item; check?: Check; children: React.ReactNode }) {
  return (
    <article className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${check ? "opacity-80" : ""}`}>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-light uppercase tracking-wide">{item.label}</h3>
        {check ? (
          <span className={`text-xs ${RESULT[check.verdict].cls}`}>{RESULT[check.verdict].text}</span>
        ) : (
          item.sourceName && <span className="text-xs text-faint">from {item.sourceName}</span>
        )}
      </div>
      {children}
    </article>
  );
}

const btn = "rounded-md px-4 py-2 text-sm";

function Undo({ id }: { id: string }) {
  return (
    <button type="button" onClick={() => setCheck(id, null)} className="text-xs text-faint hover:text-ink">
      Undo
    </button>
  );
}

function ContractBox({ item, check }: { item: Item; check?: Check }) {
  const [value, setValue] = useState("");
  const submit = () => {
    const entered = value.trim();
    if (!entered) return;
    const match = entered.toLowerCase() === item.value.toLowerCase();
    setCheck(item.id, { verdict: match ? "match" : "mismatch", at: new Date().toISOString(), entered });
  };

  if (check) {
    const match = check.verdict === "match";
    return (
      <Box item={item} check={check}>
        <p className={`text-sm ${match ? "text-up" : "text-down"}`}>
          {match ? "You found the same address." : "Different address. It goes to review."}
        </p>
        <dl className="mb-5 mt-4 space-y-2 font-mono text-xs">
          <div>
            <dt className="text-faint">You found</dt>
            <dd className="break-all text-ink/90">{check.entered}</dd>
          </div>
          <div>
            <dt className="text-faint">Collected</dt>
            <dd className="break-all text-ink/90">{item.value}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-center gap-4 border-t border-line pt-4 text-xs">
          {item.explorerUrl && (
            <a href={item.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-ink">
              Explorer ↗
            </a>
          )}
          <span className="ml-auto">
            <Undo id={item.id} />
          </span>
        </div>
      </Box>
    );
  }

  return (
    <Box item={item}>
      <p className="text-sm leading-relaxed text-ink/75">
        Find this contract on the official site or docs and paste it. You see ours after you submit.
      </p>
      {item.checkUrl && (
        <a href={item.checkUrl} target="_blank" rel="noopener noreferrer" className="mt-3 self-start text-sm text-[#d68cff] hover:underline">
          Open {host(item.checkUrl)} ↗
        </a>
      )}
      <div className="mt-auto flex gap-2 pt-5">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Paste the address you found"
          aria-label={`Address you found for ${item.label}`}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 font-mono text-xs text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
        />
        <button type="button" onClick={submit} disabled={!value.trim()} className={`${btn} bg-ink text-bg hover:bg-ink/90 disabled:opacity-40`}>
          Submit
        </button>
      </div>
    </Box>
  );
}

const PLATFORM: Record<string, string> = {
  website: "website",
  docs: "docs",
  x: "X",
  telegram: "Telegram",
  discord: "Discord",
  github: "GitHub",
  youtube: "YouTube",
};

/**
 * The account itself is the main link (GitHub opens GitHub). The official
 * website is only the cross-check: it has to link to this same account.
 */
function AccountBox({ item, check }: { item: Item; check?: Check }) {
  const platform = item.platform ?? "website";
  const name = PLATFORM[platform] ?? platform;
  const site = item.checkUrl && item.checkUrl !== item.value ? item.checkUrl : null;
  const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const sameAsSite = platform === "docs" && item.checkUrl && bare(item.checkUrl) === bare(item.value);
  const open = platform === "website" ? "Open the website" : platform === "docs" ? "Open the docs" : `Open on ${name}`;
  const verdict = (v: "confirmed" | "rejected" | "unsure") => setCheck(item.id, { verdict: v, at: new Date().toISOString() });
  const siteLink = site && (
    <a href={site} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
      {host(site)}
    </a>
  );

  return (
    <Box item={item} check={check}>
      <div className="break-all text-2xl font-light">{item.detail || host(item.value)}</div>
      <div className="mt-1 break-all font-mono text-xs text-faint">{item.value}</div>
      <a
        href={item.value}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 self-start rounded-md border border-line-strong px-4 py-2 text-sm text-ink hover:border-ink"
      >
        {open} ↗
      </a>

      {!check && (
        <p className="mb-5 mt-4 text-xs leading-relaxed text-ink/65">
          {platform === "website" ? (
            <>Make sure it&apos;s the real project, not a copy with a similar address, and that its X account and docs point here.</>
          ) : platform === "docs" ? (
            <>
              Make sure the docs belong to this project and the official website{site && <> ({siteLink})</>} links to them.
              {sameAsSite && <span className="text-warn"> Same address as the website: wrong if the project has separate docs.</span>}
            </>
          ) : (
            <>
              Make sure it&apos;s the real {name} account, not a lookalike, and the official website{site && <> ({siteLink})</>} links to
              exactly this account.
            </>
          )}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {check ? (
          <span className="ml-auto">
            <Undo id={item.id} />
          </span>
        ) : (
          <>
            <button type="button" onClick={() => verdict("confirmed")} className={`${btn} border border-up/40 text-up hover:bg-up/10`}>
              Confirm
            </button>
            <button type="button" onClick={() => verdict("rejected")} className={`${btn} border border-down/40 text-down hover:bg-down/10`}>
              Wrong
            </button>
            <button type="button" onClick={() => verdict("unsure")} className={`${btn} bg-chip text-ink/70 hover:bg-line`}>
              Can&apos;t tell
            </button>
          </>
        )}
      </div>
    </Box>
  );
}
