"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { shortDate } from "@/lib/format";
import { Meter } from "@/components/ui";
import { flagRisk, removeRisk, RISK_CATEGORIES, useDashboard, type RiskCategory } from "./store";
import { useProjectTasks, type ProjectTasks } from "./tasks";

type Show = "all" | "pending" | "completed" | "new";

const FILTERS: { id: Show; label: string }[] = [
  { id: "all", label: "All projects" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
  { id: "new", label: "New listings" },
];

const riskLabel = (id: RiskCategory) => RISK_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Every project as a box: what's left for you, or Completed. New listings stand out. */
export function TaskCenter() {
  const params = useSearchParams();
  const tasks = useProjectTasks();
  const [show, setShow] = useState<Show>(() => {
    const s = params.get("show");
    return FILTERS.some((f) => f.id === s) ? (s as Show) : "all";
  });
  const [query, setQuery] = useState("");
  const [flagging, setFlagging] = useState<ProjectTasks | null>(null);

  const counts = {
    all: tasks.length,
    pending: tasks.filter((t) => t.pending > 0).length,
    completed: tasks.filter((t) => t.pending === 0).length,
    new: tasks.filter((t) => t.project.isNew).length,
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks
      .filter((t) =>
        show === "pending" ? t.pending > 0 : show === "completed" ? t.pending === 0 : show === "new" ? t.project.isNew : true,
      )
      .filter((t) => !q || t.project.name.toLowerCase().includes(q) || t.project.ticker.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(b.project.isNew && b.pending > 0) - Number(a.project.isNew && a.pending > 0) ||
          Number(b.pending > 0) - Number(a.pending > 0) ||
          b.pending - a.pending ||
          a.project.name.localeCompare(b.project.name),
      );
  }, [tasks, show, query]);

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setShow(f.id)}
              aria-pressed={show === f.id}
              className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm transition ${
                show === f.id ? "bg-ink text-bg" : f.id === "new" ? "bg-chip text-new hover:bg-line" : "bg-chip text-ink/80 hover:bg-line"
              }`}
            >
              {f.label}
              <span className="tabular-nums opacity-60">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a project"
          aria-label="Find a project"
          className="w-full rounded-md border border-line bg-panel px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none lg:w-64"
        />
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 border border-line bg-panel px-6 py-16 text-center">
          <div className="text-lg font-light uppercase tracking-wide">
            {show === "completed" ? "Nothing completed yet" : show === "pending" ? "Nothing pending" : "No projects here"}
          </div>
          <p className="mt-2 text-sm text-muted">
            {show === "completed" ? "Finish every task on a project and it lands here." : "Try another filter."}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((t) => (
            <ProjectBox key={t.project.slug} t={t} onFlag={() => setFlagging(t)} />
          ))}
        </div>
      )}

      {flagging && <RiskDialog t={flagging} onClose={() => setFlagging(null)} />}
    </div>
  );
}

function ProjectBox({ t, onFlag }: { t: ProjectTasks; onFlag: () => void }) {
  const { project: p } = t;
  const complete = t.pending === 0;
  const parts = [
    t.contractsLeft && `${t.contractsLeft} contract${t.contractsLeft === 1 ? "" : "s"}`,
    t.accountsLeft && `${t.accountsLeft} account${t.accountsLeft === 1 ? "" : "s"}`,
    t.reportDue && "a Pulse Report",
  ].filter(Boolean);
  const link = "text-ink/80 hover:text-ink";

  return (
    <article className={`flex min-w-0 flex-col border bg-panel p-5 sm:p-7 ${p.isNew ? "border-new/50" : "border-line"}`}>
      <div className="flex items-start gap-3">
        {p.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-full bg-line" />
        ) : (
          <span className="h-10 w-10 shrink-0 rounded-full bg-line" />
        )}
        <div className="min-w-0 flex-1">
          <Link href={`/projects/${p.slug}`} className="block truncate text-lg font-light uppercase tracking-wide hover:underline">
            {p.name}
          </Link>
          <div className="text-xs text-muted">
            {p.ticker}
            {p.isNew && <span className="text-new"> · New listing</span>}
          </div>
        </div>
        <div className={`shrink-0 text-xs ${complete ? "text-up" : "text-warn"}`}>{complete ? "Completed" : `${t.pending} pending`}</div>
      </div>

      <div className="mt-6 flex items-baseline gap-2">
        <span className="text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none tabular-nums">{t.done}</span>
        <span className="text-sm text-muted">/ {t.total} tasks done</span>
      </div>
      <div className="mt-4">
        <Meter value={t.total ? (t.done / t.total) * 100 : 100} className={complete ? "bg-up" : p.isNew ? "bg-new" : "bg-ink/70"} />
      </div>
      <p className="mt-3 text-xs text-muted">{complete ? "Nothing left. Anything new on it brings it back to pending." : `Left: ${parts.join(", ")}`}</p>

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs">
        {t.contractsLeft > 0 && (
          <Link href={`/dashboard/contracts?project=${p.slug}`} className={link}>
            Check contracts
          </Link>
        )}
        {t.accountsLeft > 0 && (
          <Link href={`/dashboard/socials?project=${p.slug}`} className={link}>
            Check accounts
          </Link>
        )}
        {t.reportDue && (
          <Link href={`/dashboard/reports?project=${p.slug}`} className={link}>
            Write report
          </Link>
        )}
        <button type="button" onClick={onFlag} className="ml-auto text-down/90 hover:text-down">
          Flag a risk{t.risks ? ` (${t.risks})` : ""}
        </button>
      </div>
    </article>
  );
}

function RiskDialog({ t, onClose }: { t: ProjectTasks; onClose: () => void }) {
  const { risks } = useDashboard();
  const [category, setCategory] = useState<RiskCategory | null>(null);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const mine = (risks ?? []).filter((r) => r.project === t.project.slug);
  const ready = category && note.trim().length >= 10;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Flag a risk on ${t.project.name}`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-line bg-panel p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs text-down">Flag a risk</div>
            <h2 className="mt-1 text-2xl font-light uppercase tracking-wide">{t.project.name}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md bg-chip px-4 py-2 text-xs text-ink/80 hover:bg-line">
            Close
          </button>
        </div>

        {sent ? (
          <div className="mt-6 border border-up/30 p-5 text-sm text-ink/90">
            Thanks. Your flag is saved and the team looks at it before anything changes on the project page.
            <button type="button" onClick={() => { setSent(false); setCategory(null); setNote(""); }} className="ml-2 text-up hover:underline">
              Flag another
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 text-xs text-muted">What kind of risk?</div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RISK_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  aria-pressed={category === c.id}
                  className={`border p-3 text-left transition ${category === c.id ? "border-down/60 bg-down/[0.06]" : "border-line hover:border-line-strong"}`}
                >
                  <div className="text-sm">{c.label}</div>
                  <div className="mt-1 text-[11px] leading-snug text-muted">{c.hint}</div>
                </button>
              ))}
            </div>
            <label className="mt-5 block text-xs text-muted" htmlFor="risk-note">
              What did you see? Add a link if you have one.
            </label>
            <textarea
              id="risk-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="mt-2 w-full border border-line bg-bg p-3 text-sm text-ink focus:border-line-strong focus:outline-none"
            />
            <div className="mt-4 flex items-center justify-between gap-4">
              <span className="text-[11px] text-faint">At least 10 characters.</span>
              <button
                type="button"
                disabled={!ready}
                onClick={() => {
                  if (!category) return;
                  flagRisk(t.project.slug, category, note);
                  setSent(true);
                }}
                className="rounded-md bg-down px-5 py-2 text-sm text-bg disabled:cursor-not-allowed disabled:opacity-40"
              >
                Flag risk
              </button>
            </div>
          </>
        )}

        {mine.length > 0 && (
          <div className="mt-7 border-t border-line pt-5">
            <div className="text-xs text-muted">Your flags on {t.project.name}</div>
            <ul className="mt-3 space-y-2">
              {mine.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-4 border border-line p-3 text-sm">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="text-down">{riskLabel(r.category)}</span> · <span className="text-ink/80">{r.note}</span>
                    <span className="mt-1 block text-[11px] text-faint">{shortDate(r.at)}</span>
                  </span>
                  <button type="button" onClick={() => removeRisk(r.id)} className="shrink-0 text-xs text-muted hover:text-ink">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
