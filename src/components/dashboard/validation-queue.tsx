"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { QueueItem, QueueKind } from "@/lib/dashboard";
import { useQueue } from "./queue-context";
import { setCheck, useDashboard, type Check } from "./store";

const FILTERS: { id: string; label: string; kinds: QueueKind[] }[] = [
  { id: "all", label: "All", kinds: ["contract", "account", "unlock", "event", "milestone", "alert", "announcement"] },
  { id: "addresses", label: "Addresses", kinds: ["contract"] },
  { id: "accounts", label: "Accounts", kinds: ["account"] },
  { id: "research", label: "Unlocks, events & roadmap", kinds: ["unlock", "event", "milestone"] },
  { id: "news", label: "Alerts & announcements", kinds: ["alert", "announcement"] },
];

const COHORT: Record<string, string> = { top: "Top", mid: "Mid", early: "Early" };

const short = (a: string) => (a.length > 18 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" }).replace(/\//g, " / ");

/** New projects arrive here; DeFiants check each collected item against official sources. */
export function ValidationQueue() {
  const projects = useQueue();
  const { checks } = useDashboard();
  const [selected, setSelected] = useState(projects[0]?.slug ?? "");
  const [filter, setFilter] = useState("all");
  const [hideDone, setHideDone] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const pick = (slug: string) => {
    setSelected(slug);
    setFilter("all");
    // Bring the new project's first item into view when you've scrolled past it.
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight) panel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const project = projects.find((p) => p.slug === selected) ?? projects[0];
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds;
  const items = useMemo(
    () => (project?.items ?? []).filter((i) => kinds.includes(i.kind) && (!hideDone || !checks[i.id])),
    [project, kinds, hideDone, checks],
  );

  if (!project) return <p className="border border-line bg-panel p-8 text-sm text-muted">Nothing waiting for validation.</p>;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Notifications: one per project */}
      <div className="flex min-w-0 flex-col self-start border border-line bg-panel lg:sticky lg:top-6 lg:col-span-4">
        <div className="flex items-baseline justify-between border-b border-line px-5 py-4 sm:px-7">
          <h3 className="text-lg font-light uppercase tracking-wide">New projects</h3>
          <span className="text-xs text-muted">{projects.length} waiting</span>
        </div>
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto lg:max-h-[calc(100vh-7rem)]">
          {projects.map((p) => {
            const done = p.items.filter((i) => checks[i.id]).length;
            const active = p.slug === project.slug;
            return (
              <li key={p.slug}>
                <button
                  type="button"
                  onClick={() => pick(p.slug)}
                  className={`flex w-full items-center gap-4 px-5 py-4 text-left transition sm:px-7 ${active ? "bg-chip" : "hover:bg-chip/60"}`}
                  aria-current={active}
                >
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt="" className="h-9 w-9 shrink-0 rounded-full bg-line" />
                  ) : (
                    <span className="h-9 w-9 shrink-0 rounded-full bg-line" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm">{p.name}</span>
                      <span className="shrink-0 text-[11px] uppercase tracking-wider text-faint">{COHORT[p.cohort] ?? p.cohort}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {done === p.items.length ? "All checked by you" : `${p.items.length - done} of ${p.items.length} items to check`}
                    </span>
                    <span className="mt-2 block h-[3px] bg-line">
                      <span className="block h-full bg-up" style={{ width: `${(done / p.items.length) * 100}%` }} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Items of the selected project */}
      <div ref={panel} className="flex min-w-0 scroll-mt-6 flex-col border border-line bg-panel lg:col-span-8">
        <div className="border-b border-line px-5 py-4 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="text-lg font-light uppercase tracking-wide">
              {project.name} <span className="text-sm text-muted">{project.ticker}</span>
            </h3>
            <Link href={`/projects/${project.slug}`} className="text-xs text-muted hover:text-ink">
              Open project page ↗
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => {
              const n = project.items.filter((i) => f.kinds.includes(i.kind)).length;
              if (!n && f.id !== "all") return null;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs ${filter === f.id ? "bg-ink text-bg" : "bg-chip text-ink/80 hover:bg-line"}`}
                >
                  {f.label} <span className="opacity-60">{n}</span>
                </button>
              );
            })}
            <label className="ml-auto flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="accent-[#c056ff]" />
              Hide checked
            </label>
          </div>
        </div>

        {items.length === 0 ? (
          <p className="px-5 py-10 text-sm text-muted sm:px-7">Nothing left here. Pick another project or filter.</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="px-5 py-5 sm:px-7">
                {item.kind === "contract" ? (
                  <BlindAddress item={item} check={checks[item.id]} />
                ) : (
                  <FactCheck item={item} check={checks[item.id]} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Head({ item }: { item: QueueItem }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uppercase tracking-wider">
      <span className="text-[#c056ff]">{item.label}</span>
      {item.date && <span className="text-faint">{day(item.date)}</span>}
      {item.sourceName && <span className="normal-case tracking-normal text-faint">from {item.sourceName}</span>}
    </div>
  );
}

function Undo({ id }: { id: string }) {
  return (
    <button type="button" onClick={() => setCheck(id, null)} className="text-xs text-faint underline-offset-4 hover:text-ink hover:underline">
      Undo
    </button>
  );
}

/**
 * Blind check: you find the address on the project's official site and paste
 * it. We compare it with what was collected, without showing it first.
 */
function BlindAddress({ item, check }: { item: QueueItem; check?: Check }) {
  const [value, setValue] = useState("");
  const submit = () => {
    const entered = value.trim();
    if (!entered) return;
    const match = entered.toLowerCase() === item.value.toLowerCase();
    setCheck(item.id, { verdict: match ? "match" : "mismatch", at: new Date().toISOString(), entered });
  };

  return (
    <div>
      <Head item={item} />
      {check ? (
        <div className="mt-3">
          <div className={`text-sm ${check.verdict === "match" ? "text-up" : "text-down"}`}>
            {check.verdict === "match" ? "Match. Your address is the same as the one collected." : "No match. This address goes to review."}
          </div>
          <div className="mt-2 grid gap-1 font-mono text-xs text-muted">
            <span>You found: {check.entered}</span>
            <span>Collected: {item.value}</span>
          </div>
          <div className="mt-3 flex items-center gap-4">
            {item.explorerUrl && (
              <a href={item.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-muted hover:text-ink">
                Explorer ↗
              </a>
            )}
            <Undo id={item.id} />
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">
            Find this contract on the project&apos;s official site or docs and paste it here. You won&apos;t see the collected address until you submit.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Paste the address you found"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none"
            />
            <button type="button" onClick={submit} className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90">
              Submit
            </button>
          </div>
          {item.checkUrl && (
            <a href={item.checkUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-muted hover:text-ink">
              Official source ↗
            </a>
          )}
        </>
      )}
    </div>
  );
}

const VERDICT = {
  confirmed: { text: "You confirmed this", cls: "text-up" },
  rejected: { text: "You marked this wrong", cls: "text-down" },
  unsure: { text: "You couldn't tell", cls: "text-muted" },
} as const;

/** Accounts and researched facts: open the source, then confirm, reject or skip. */
function FactCheck({ item, check }: { item: QueueItem; check?: Check }) {
  const isAccount = item.kind === "account";
  const act = (verdict: "confirmed" | "rejected" | "unsure") => setCheck(item.id, { verdict, at: new Date().toISOString() });
  const v = check && check.verdict in VERDICT ? VERDICT[check.verdict as keyof typeof VERDICT] : null;

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="min-w-0">
        <Head item={item} />
        <div className="mt-2 break-words text-sm leading-snug">
          {isAccount ? (
            <a href={item.value} target="_blank" rel="noopener noreferrer" className="hover:underline">
              {item.detail || short(item.value)} ↗
            </a>
          ) : (
            item.value
          )}
        </div>
        {!isAccount && item.detail && <p className="mt-1 text-xs leading-relaxed text-muted">{item.detail}</p>}
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
          {isAccount && item.checkUrl && item.checkUrl !== item.value && (
            <a href={item.checkUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
              Check it&apos;s linked from the official website ↗
            </a>
          )}
          {item.sourceUrl && (
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
              Read the source ↗
            </a>
          )}
        </div>
      </div>
      {v ? (
        <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1">
          <span className={`text-xs ${v.cls}`}>{v.text}</span>
          <Undo id={item.id} />
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={() => act("confirmed")} className="rounded-md border border-up/40 px-3 py-1.5 text-xs text-up hover:bg-up/10">
            Confirm
          </button>
          <button type="button" onClick={() => act("rejected")} className="rounded-md border border-down/40 px-3 py-1.5 text-xs text-down hover:bg-down/10">
            Wrong
          </button>
          <button type="button" onClick={() => act("unsure")} className="rounded-md bg-chip px-3 py-1.5 text-xs text-ink/70 hover:bg-line">
            Can&apos;t tell
          </button>
        </div>
      )}
    </div>
  );
}
