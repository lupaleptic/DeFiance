"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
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
 * One item at a time: check it, see the result, move on. Contracts are blind;
 * accounts are checked against the official website.
 */
export function CheckFlow({ kind }: { kind: QueueKind }) {
  const queue = useQueue();
  const { checks } = useDashboard();
  const params = useSearchParams();
  const [project, setProject] = useState(() => params.get("project") ?? "all");
  const [cursor, setCursor] = useState<string | null>(null);
  /** A contract you just submitted, kept on screen to show the result. */
  const [result, setResult] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: string; text: string } | null>(null);

  const all = useMemo<Item[]>(
    () => queue.flatMap((p) => p.items.filter((i) => i.kind === kind).map((i) => ({ ...i, project: p }))),
    [queue, kind],
  );
  const pool = project === "all" ? all : all.filter((i) => i.project.slug === project);
  const open = pool.filter((i) => !checks[i.id]);
  const done = all.length - all.filter((i) => !checks[i.id]).length;
  const current = (result && pool.find((i) => i.id === result)) || open.find((i) => i.id === cursor) || open[0];

  /** The next unchecked item after `id`, in queue order. */
  const nextAfter = (id: string) => {
    const at = pool.findIndex((i) => i.id === id);
    return [...pool.slice(at + 1), ...pool.slice(0, at)].find((i) => i.id !== id && !checks[i.id])?.id ?? null;
  };

  const record = (item: Item, check: Check) => {
    setCheck(item.id, check);
    if (kind === "contract") {
      setResult(item.id);
    } else {
      setToast({ id: item.id, text: `${RESULT[check.verdict].text}: ${item.project.name} ${item.label}` });
      setCursor(nextAfter(item.id));
    }
  };

  const projects = queue.filter((p) => p.items.some((i) => i.kind === kind));
  const history = all
    .filter((i) => checks[i.id])
    .sort((a, b) => checks[b.id].at.localeCompare(checks[a.id].at));

  return (
    <div>
      {/* Progress and project picker */}
      <div className="flex flex-col gap-4 border border-line bg-panel p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4 text-xs text-muted">
            <span>Your progress</span>
            <span className="tabular-nums">
              {done} of {all.length} checked
            </span>
          </div>
          <div className="mt-2 h-[3px] bg-line">
            <div className="h-full bg-up transition-all" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
          </div>
        </div>
        <select
          value={project}
          onChange={(e) => {
            setProject(e.target.value);
            setCursor(null);
            setResult(null);
          }}
          aria-label="Project"
          className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-line-strong focus:outline-none sm:w-64"
        >
          <option value="all">All projects ({all.length - done} left)</option>
          {projects.map((p) => {
            const left = p.items.filter((i) => i.kind === kind && !checks[i.id]).length;
            return (
              <option key={p.slug} value={p.slug}>
                {p.name} ({left ? `${left} left` : "done"})
              </option>
            );
          })}
        </select>
      </div>

      {/* The item */}
      <div className="mt-6">
        {!current ? (
          <div className="border border-line bg-panel px-6 py-16 text-center">
            <div className="text-lg font-light uppercase tracking-wide">All checked</div>
            <p className="mt-2 text-sm text-muted">
              {project === "all" ? "Nothing left for you here. New listings will show up as they come in." : "Pick another project to keep going."}
            </p>
          </div>
        ) : (
          <article key={current.id} className="border border-line bg-panel">
            <div className="flex items-center gap-4 border-b border-line px-5 py-4 sm:px-7">
              {current.project.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.project.image} alt="" className="h-10 w-10 shrink-0 rounded-full bg-line" />
              ) : (
                <span className="h-10 w-10 shrink-0 rounded-full bg-line" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-base">
                  {current.project.name} <span className="text-sm text-muted">{current.project.ticker}</span>
                </div>
                <div className="text-xs text-faint">{COHORT[current.project.cohort] ?? current.project.cohort}</div>
              </div>
              <Link href={`/projects/${current.project.slug}`} className="shrink-0 text-xs text-muted hover:text-ink">
                Project page ↗
              </Link>
            </div>
            <div className="px-5 py-7 sm:px-7 sm:py-9">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-wider">
                <span className="text-[#c056ff]">{current.label}</span>
                {current.sourceName && <span className="normal-case tracking-normal text-faint">collected from {current.sourceName}</span>}
              </div>
              {kind === "contract" ? (
                <BlindAddress
                  key={current.id}
                  item={current}
                  check={checks[current.id]}
                  onSubmit={(c) => record(current, c)}
                  onNext={() => {
                    setResult(null);
                    setCursor(nextAfter(current.id));
                  }}
                />
              ) : (
                <AccountCheck item={current} onVerdict={(v) => record(current, { verdict: v, at: new Date().toISOString() })} />
              )}
            </div>
            {!(kind === "contract" && checks[current.id]) && open.length > 1 && (
              <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-faint sm:px-7">
                <span>{open.length - 1} more after this one</span>
                <button type="button" onClick={() => setCursor(nextAfter(current.id))} className="text-muted hover:text-ink">
                  Skip for now →
                </button>
              </div>
            )}
          </article>
        )}

        {toast && (
          <div className="mt-3 flex items-center justify-between gap-4 rounded-md bg-chip px-4 py-2.5 text-xs" role="status">
            <span className="truncate text-ink/80">Saved · {toast.text}</span>
            <button
              type="button"
              onClick={() => {
                setCheck(toast.id, null);
                setCursor(toast.id);
                setToast(null);
              }}
              className="shrink-0 text-muted hover:text-ink"
            >
              Undo
            </button>
          </div>
        )}
      </div>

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

function BlindAddress({
  item,
  check,
  onSubmit,
  onNext,
}: {
  item: Item;
  check?: Check;
  onSubmit: (c: Check) => void;
  onNext: () => void;
}) {
  const [value, setValue] = useState("");
  const submit = () => {
    const entered = value.trim();
    if (!entered) return;
    const match = entered.toLowerCase() === item.value.toLowerCase();
    onSubmit({ verdict: match ? "match" : "mismatch", at: new Date().toISOString(), entered });
  };

  if (check) {
    const match = check.verdict === "match";
    return (
      <div className="mt-5">
        <div className={`text-xl font-light ${match ? "text-up" : "text-down"}`}>
          {match ? "Match. You found the same address." : "No match. This address goes to review."}
        </div>
        <dl className="mt-5 grid gap-2 font-mono text-xs">
          <div className="grid gap-1 sm:grid-cols-[110px_minmax(0,1fr)]">
            <dt className="text-faint">You found</dt>
            <dd className="break-all text-ink/90">{check.entered}</dd>
          </div>
          <div className="grid gap-1 sm:grid-cols-[110px_minmax(0,1fr)]">
            <dt className="text-faint">Collected</dt>
            <dd className="break-all text-ink/90">{item.value}</dd>
          </div>
        </dl>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <button type="button" onClick={onNext} className="rounded-md bg-ink px-6 py-2 text-sm text-bg hover:bg-ink/90" autoFocus>
            Next →
          </button>
          {item.explorerUrl && (
            <a href={item.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-muted hover:text-ink">
              Open in explorer ↗
            </a>
          )}
          <button type="button" onClick={() => setCheck(item.id, null)} className="text-xs text-faint hover:text-ink">
            Undo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <p className="max-w-2xl text-sm leading-relaxed text-ink/80">
        Find this contract on the project&apos;s official website or docs and paste it below. You&apos;ll see the address we collected
        after you submit.
      </p>
      {item.checkUrl && (
        <a href={item.checkUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-[#d68cff] hover:underline">
          Open {host(item.checkUrl)} ↗
        </a>
      )}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Paste the address you found"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-md border border-line bg-bg px-4 py-3 font-mono text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
        />
        <button type="button" onClick={submit} disabled={!value.trim()} className="rounded-md bg-ink px-6 py-3 text-sm text-bg hover:bg-ink/90 disabled:opacity-40">
          Submit
        </button>
      </div>
    </div>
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
function AccountCheck({ item, onVerdict }: { item: Item; onVerdict: (v: "confirmed" | "rejected" | "unsure") => void }) {
  const platform = item.platform ?? "website";
  const name = PLATFORM[platform] ?? platform;
  const site = item.checkUrl && item.checkUrl !== item.value ? item.checkUrl : null;
  const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const sameAsSite = platform === "docs" && item.checkUrl && bare(item.checkUrl) === bare(item.value);
  const open = platform === "website" ? "Open the website" : platform === "docs" ? "Open the docs" : `Open on ${name}`;

  return (
    <div className="mt-5">
      <div className="break-all text-2xl font-light">{item.detail || host(item.value)}</div>
      <div className="mt-1 break-all font-mono text-xs text-faint">{item.value}</div>
      <a
        href={item.value}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 rounded-md border border-line-strong px-5 py-2.5 text-sm text-ink hover:border-ink"
      >
        {open} ↗
      </a>

      <ol className="mt-7 max-w-2xl space-y-2 text-sm leading-relaxed text-ink/75">
        {platform === "website" ? (
          <>
            <li>1. Open it and make sure it&apos;s the real project, not a copy with a similar address.</li>
            <li>2. Check the project&apos;s X account and docs point to this same address.</li>
          </>
        ) : platform === "docs" ? (
          <>
            <li>1. Open the docs and make sure they belong to this project.</li>
            <li>
              2. Check the official website
              {site && (
                <>
                  {" "}
                  (
                  <a href={site} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
                    {host(site)} ↗
                  </a>
                  )
                </>
              )}{" "}
              links to them.
            </li>
            {sameAsSite && <li className="text-warn">This is the same address as the website. Wrong if the project has separate docs.</li>}
          </>
        ) : (
          <>
            <li>1. Open it and make sure it&apos;s the project&apos;s real {name} account, not a lookalike.</li>
            <li>
              2. On the official website
              {site && (
                <>
                  {" "}
                  (
                  <a href={site} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
                    {host(site)} ↗
                  </a>
                  )
                </>
              )}
              , find the link to {name}. It must go to exactly this account.
            </li>
          </>
        )}
      </ol>

      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" onClick={() => onVerdict("confirmed")} className="rounded-md border border-up/40 px-5 py-2 text-sm text-up hover:bg-up/10">
          Confirm
        </button>
        <button type="button" onClick={() => onVerdict("rejected")} className="rounded-md border border-down/40 px-5 py-2 text-sm text-down hover:bg-down/10">
          Wrong
        </button>
        <button type="button" onClick={() => onVerdict("unsure")} className="rounded-md bg-chip px-5 py-2 text-sm text-ink/70 hover:bg-line">
          Can&apos;t tell
        </button>
      </div>
    </div>
  );
}
