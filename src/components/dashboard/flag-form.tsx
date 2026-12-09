"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { shortDate } from "@/lib/format";
import { ME } from "@/lib/me";
import { useQueue } from "./queue-context";
import {
  flagRisk,
  removeRisk,
  RISK_CATEGORIES,
  riskLabel,
  useDashboard,
  type FlagStatus,
  type RiskCategory,
} from "./store";

type Mode = "link" | "write";

const field =
  "mt-2 w-full rounded-md border border-line bg-bg px-3 py-2.5 text-sm text-ink focus:border-line-strong focus:outline-none";
const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s.trim());

export const STATUS: Record<FlagStatus, { text: string; cls: string }> = {
  pending: { text: "Waiting for the AI team", cls: "text-warn" },
  verified: { text: "Verified · on Community alerts", cls: "text-up" },
  rejected: { text: "Not confirmed", cls: "text-muted" },
};

/**
 * Flag a risk: pick the project and the kind of risk, then post the link or
 * write what you found with a link to the evidence. The AI team (admins)
 * verifies the sources and the information before it goes on Community alerts.
 */
export function FlagForm() {
  const projects = [...useQueue()].sort((a, b) => a.name.localeCompare(b.name));
  const asked = useSearchParams().get("project") ?? "";
  const { risks } = useDashboard();
  const [project, setProject] = useState(
    projects.some((p) => p.slug === asked) ? asked : "",
  );
  const [category, setCategory] = useState<RiskCategory | "">("");
  const [mode, setMode] = useState<Mode>("link");
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  const linkOk = isUrl(link);
  const ready =
    project &&
    category &&
    linkOk &&
    (mode === "link" || note.trim().length >= 20);
  const mine = (risks ?? []).filter((r) => (r.by ?? ME.number) === ME.number);
  const name = (slug: string) =>
    projects.find((p) => p.slug === slug)?.name ?? slug;
  const hint = RISK_CATEGORIES.find((c) => c.id === category)?.hint;

  const reset = () => {
    setCategory("");
    setLink("");
    setNote("");
    setSent(false);
  };

  return (
    <div className="space-y-8">
      <section className="border border-line bg-panel p-5 sm:p-7">
        <h2 className="text-lg font-light uppercase tracking-wide">
          Flag a risk
        </h2>
        {sent ? (
          <div className="mt-5 border border-up/30 p-5 text-sm leading-relaxed text-ink/90">
            Sent. The AI team checks the sources and the information. Once
            verified it shows on Community alerts, linked to your DeFiant
            number.
            <button
              type="button"
              onClick={reset}
              className="ml-2 text-up hover:underline"
            >
              Flag another
            </button>
          </div>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <label className="block text-xs text-muted">
              1. Project
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className={field}
              >
                <option value="">Choose a project</option>
                {projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.ticker})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-muted">
              2. Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RiskCategory)}
                className={field}
              >
                <option value="">Choose the kind of risk</option>
                {RISK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              {hint && (
                <span className="mt-1.5 block text-[11px] text-faint">
                  {hint}
                </span>
              )}
            </label>

            <div className="lg:col-span-2">
              <div className="text-xs text-muted">3. What you found</div>
              <div className="mt-2 inline-flex rounded-md bg-chip p-1 text-sm">
                {(
                  [
                    ["link", "Post a link"],
                    ["write", "Write it, with evidence"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    aria-pressed={mode === id}
                    className={`rounded px-4 py-1.5 ${mode === id ? "bg-ink text-bg" : "text-ink/80 hover:text-ink"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === "write" && (
                <label className="mt-4 block text-xs text-muted">
                  The flag, in your words
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={4}
                    placeholder="What happened, when, and why it matters"
                    className={field}
                  />
                  <span className="mt-1.5 block text-[11px] text-faint">
                    At least 20 characters.
                  </span>
                </label>
              )}
              <label className="mt-4 block text-xs text-muted">
                {mode === "link"
                  ? "Link (a post, an article, a transaction)"
                  : "Link to the evidence"}
                <input
                  type="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://"
                  className={field}
                />
                {link && !linkOk && (
                  <span className="mt-1.5 block text-[11px] text-down">
                    Enter a full link starting with https://
                  </span>
                )}
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 lg:col-span-2">
              <span className="text-[11px] text-faint">
                The AI team (DeFiance admins) verifies every flag before it is
                shown. Flags say &ldquo;possible&rdquo; until confirmed.
              </span>
              <button
                type="button"
                disabled={!ready}
                onClick={() => {
                  if (!ready || !category) return;
                  flagRisk(project, category, note, link);
                  setSent(true);
                }}
                className="rounded-md bg-ink px-6 py-2.5 text-sm text-bg hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Submit flag
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="border border-line bg-panel p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-light uppercase tracking-wide">
            Your flags
          </h2>
          <span className="text-xs text-muted">{mine.length}</span>
        </div>
        {mine.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Nothing flagged yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {mine.map((r) => {
              const st = STATUS[r.status ?? "pending"];
              return (
                <li
                  key={r.id}
                  className="grid gap-2 py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Link
                        href={`/projects/${r.project}`}
                        className="hover:underline"
                      >
                        {name(r.project)}
                      </Link>
                      <span className="text-[11px] uppercase tracking-[0.16em] text-faint">
                        {riskLabel(r.category)}
                      </span>
                      <span className="text-xs text-faint">
                        {shortDate(r.at)}
                      </span>
                    </div>
                    {r.note && <p className="mt-1 text-ink/70">{r.note}</p>}
                    {r.link && (
                      <a
                        href={r.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block truncate text-xs text-muted hover:text-ink"
                      >
                        {r.link} ↗
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-4 sm:justify-end">
                    <span className={`whitespace-nowrap text-xs ${st.cls}`}>
                      {st.text}
                    </span>
                    {(r.status ?? "pending") === "pending" && (
                      <button
                        type="button"
                        onClick={() => removeRisk(r.id)}
                        className="text-xs text-faint hover:text-down"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
