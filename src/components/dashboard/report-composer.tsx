"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { defiantName, ME } from "@/lib/me";
import { update, useDashboard, type Draft } from "./store";
import { VoteList, type VoteProject } from "./report-voting";

interface Option {
  slug: string;
  name: string;
  ticker: string;
}

/** A report has to explain itself: one-line comments are not reports. */
const MIN_BODY = 150;

const BLANK = { project: "", score: 5, title: "", body: "", holdsToken: false };

/** Rank 2+ DeFiants write Pulse Reports here. Drafts stay in this browser until accounts go live. */
export function ReportComposer({
  projects,
  voting,
}: {
  projects: Option[];
  voting: VoteProject[];
}) {
  const { drafts, votes } = useDashboard();
  const me = defiantName(ME.number);
  const asked = useSearchParams().get("project");
  const [form, setForm] = useState({
    ...BLANK,
    project: projects.some((p) => p.slug === asked)
      ? asked!
      : (projects[0]?.slug ?? ""),
  });
  const [editing, setEditing] = useState<string | null>(null);
  const name = (slug: string) =>
    projects.find((p) => p.slug === slug)?.name ?? slug;
  // Before a report can be saved, its author votes for the best existing report
  // on the same project. Your own reports can't be picked.
  const candidates = (
    voting.find((v) => v.slug === form.project)?.reports ?? []
  ).filter((r) => r.author !== me);
  const pick = candidates.some((r) => r.id === votes[form.project])
    ? votes[form.project]
    : "";
  const needsPick = candidates.length > 0;
  const ready =
    form.project &&
    form.title.trim().length >= 6 &&
    form.body.trim().length >= MIN_BODY &&
    (!needsPick || pick);

  const save = () => {
    if (!ready) return;
    const draft: Draft = {
      id: editing ?? `${Date.now()}`,
      ...form,
      title: form.title.trim(),
      body: form.body.trim(),
      savedAt: new Date().toISOString(),
    };
    update((s) => ({
      ...s,
      drafts: [draft, ...s.drafts.filter((d) => d.id !== draft.id)],
    }));
    setForm({ ...BLANK, project: form.project });
    setEditing(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="min-w-0 border border-line bg-panel p-5 sm:p-7 xl:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="text-lg font-light uppercase tracking-wide">
            {editing ? "Edit draft" : "New Pulse Report"}
          </h3>
          <span className="text-xs text-faint">
            Signed as {defiantName(ME.number)}
          </span>
        </div>

        {needsPick && (
          <div className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm uppercase tracking-wide text-ink/90">
                1. Vote for the best report so far
              </span>
              <span className={`text-xs ${pick ? "text-up" : "text-warn"}`}>
                {pick ? "Voted ✓" : "Needed before you save"}
              </span>
            </div>
            <p className="mt-1 mb-4 text-xs leading-relaxed text-muted">
              Pick the one you found most useful. The most voted becomes the
              Community pick. You can change it any time, and you can&apos;t
              vote for your own.
            </p>
            <VoteList slug={form.project} reports={candidates} />
            <div className="mt-8 text-sm uppercase tracking-wide text-ink/90">
              2. Write yours
            </div>
          </div>
        )}

        <div
          className={`mt-6 grid gap-5 ${projects.length > 1 ? "sm:grid-cols-2" : ""}`}
        >
          {projects.length > 1 && (
            <label className="grid gap-2 text-xs text-muted">
              Project
              <select
                value={form.project}
                onChange={(e) => setForm({ ...form, project: e.target.value })}
                className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-line-strong focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.ticker})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="grid gap-2 text-xs text-muted">
            <span className="flex justify-between">
              Your score{" "}
              <span className="tabular-nums text-ink">
                {form.score.toFixed(1)} / 10
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={form.score}
              onChange={(e) =>
                setForm({ ...form, score: Number(e.target.value) })
              }
              className="mt-2 accent-[#c056ff]"
            />
          </label>
        </div>

        <label className="mt-5 grid gap-2 text-xs text-muted">
          Title
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={120}
            placeholder="One line on what you found"
            className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
          />
        </label>
        <label className="mt-5 grid gap-2 text-xs text-muted">
          Report
          <textarea
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            rows={8}
            placeholder="A report, not a comment, and not about price moves: what you looked at in the project (team, product, supply, holders, security), what you found, and why it matters for your score."
            className="resize-y rounded-md border border-line bg-bg px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
          />
          <span className="text-right text-[11px] text-faint">
            {form.body.trim().length < MIN_BODY
              ? `${MIN_BODY - form.body.trim().length} more characters`
              : "Ready"}
          </span>
        </label>

        <label className="mt-2 flex items-center gap-2 text-sm text-ink/80">
          <input
            type="checkbox"
            checked={form.holdsToken}
            onChange={(e) => setForm({ ...form, holdsToken: e.target.checked })}
            className="accent-[#c056ff]"
          />
          I hold this token
        </label>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={!ready}
            className="rounded-md bg-ink px-6 py-2 text-sm text-bg hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save draft
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ ...BLANK, project: form.project });
              }}
              className="rounded-md bg-chip px-5 py-2 text-sm text-ink/80 hover:bg-line"
            >
              Cancel
            </button>
          )}
          <span className="text-xs text-faint">
            Reports aren&apos;t verified. Members can flag them.
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col self-start border border-line bg-panel xl:col-span-5">
        <div className="flex items-baseline justify-between border-b border-line px-5 py-4 sm:px-7">
          <h3 className="text-lg font-light uppercase tracking-wide">
            Your drafts
          </h3>
          <span className="text-xs text-muted">{drafts.length}</span>
        </div>
        {drafts.length === 0 ? (
          <p className="px-5 py-8 text-sm leading-relaxed text-muted sm:px-7">
            No drafts yet. Reports you save here are kept in this browser and
            publish under your number once accounts go live.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {drafts.map((d) => (
              <li key={d.id} className="px-5 py-4 sm:px-7">
                <div className="flex items-baseline justify-between gap-3 text-[11px] uppercase tracking-wider">
                  <span className="text-[#c056ff]">{name(d.project)}</span>
                  <span className="tabular-nums text-faint">
                    {d.score.toFixed(1)} / 10
                  </span>
                </div>
                <div className="mt-1 text-sm">{d.title}</div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                  {d.body}
                </p>
                <div className="mt-2 flex gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(d.id);
                      setForm({
                        project: d.project,
                        score: d.score,
                        title: d.title,
                        body: d.body,
                        holdsToken: d.holdsToken,
                      });
                    }}
                    className="text-muted hover:text-ink"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update((s) => ({
                        ...s,
                        drafts: s.drafts.filter((x) => x.id !== d.id),
                      }))
                    }
                    className="text-faint hover:text-down"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
