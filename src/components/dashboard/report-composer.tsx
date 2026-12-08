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

/** Rank 2+ DeFiants write Pulse Reports here. Reports stay in this browser until accounts go live. */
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
  const first = projects.some((p) => p.slug === asked)
    ? asked!
    : (projects[0]?.slug ?? "");
  const existing = drafts.find((d) => d.project === first);
  const [form, setForm] = useState(
    existing
      ? {
          project: existing.project,
          score: existing.score,
          title: existing.title,
          body: existing.body,
          holdsToken: existing.holdsToken,
        }
      : { ...BLANK, project: first },
  );
  const [editing, setEditing] = useState<string | null>(existing?.id ?? null);
  const [sent, setSent] = useState(false);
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
    setEditing(draft.id);
    setSent(true);
  };

  return (
    <div className="border border-line bg-panel p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-light uppercase tracking-wide">
          Your Pulse Report
        </h3>
        <span className="text-xs text-faint">
          Signed as {defiantName(ME.number)}
        </span>
      </div>

      {needsPick && (
        <div className="mt-6 text-sm uppercase tracking-wide text-ink/90">
          1. Write your report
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

      {needsPick && (
        <div className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm uppercase tracking-wide text-ink/90">
              2. Vote for the best report so far
            </span>
            <span className={`text-xs ${pick ? "text-up" : "text-warn"}`}>
              {pick ? "Voted ✓" : "Needed before you submit"}
            </span>
          </div>
          <p className="mt-1 mb-4 text-xs leading-relaxed text-muted">
            Pick the one you found most useful. The most voted becomes the
            Community pick. You can change it any time, and you can&apos;t vote
            for your own.
          </p>
          <VoteList slug={form.project} reports={candidates} />
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={!ready}
          className="rounded-md bg-ink px-6 py-2 text-sm text-bg hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {editing ? "Update report" : "Submit report"}
        </button>
        {sent ? (
          <span className="text-xs text-up">
            Submitted ✓ Kept in this browser until member accounts go live.
          </span>
        ) : (
          <span className="text-xs text-faint">
            Reports aren&apos;t verified. Members can flag them.
          </span>
        )}
      </div>
    </div>
  );
}
