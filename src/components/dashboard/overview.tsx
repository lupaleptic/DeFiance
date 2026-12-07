"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CopyButton } from "@/components/project/copy-button";
import { ME } from "@/lib/me";
import { rankLabel, rankProgress, type Rank } from "@/lib/ranks";
import { useDashboard, useMe } from "./store";
import { recentPace, useProjectTasks } from "./tasks";

const noop = () => () => {};

/** Your link, built for whichever address the site is served from. */
export function useReferralLink() {
  return useSyncExternalStore(
    noop,
    () =>
      `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/?ref=${ME.number}`,
    () => `/?ref=${ME.number}`,
  );
}

let clock = 0;
/** The time the page opened, read in the browser only (0 while prerendering). */
function useNow() {
  return useSyncExternalStore(
    noop,
    () => (clock ||= Date.now()),
    () => 0,
  );
}

/** A cheer for where you are. */
function cheer(pct: number) {
  if (pct >= 100) return "Everything's done. Legend.";
  if (pct >= 75) return "Almost there. Finish strong.";
  if (pct >= 50) return "Over halfway. Keep rolling.";
  if (pct >= 25) return "Nice pace. You're warming up.";
  if (pct > 0) return "Good start. Every check counts.";
  return "Fresh slate. Let's get going.";
}

function Ring({ pct }: { pct: number }) {
  const r = 84;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 200 200"
      className="h-44 w-44 shrink-0 -rotate-90 sm:h-52 sm:w-52"
      aria-hidden
    >
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1fe07a" />
          <stop offset="55%" stopColor="#6c8cff" />
          <stop offset="100%" stopColor="#c056ff" />
        </linearGradient>
      </defs>
      <circle
        cx="100"
        cy="100"
        r={r}
        fill="none"
        stroke="#262626"
        strokeWidth="14"
      />
      {pct > 0 && (
        <circle
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke="url(#ring)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(pct, 100) / 100) * c} ${c}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      )}
    </svg>
  );
}

function Tile({
  label,
  value,
  accent,
  children,
  href,
}: {
  label: string;
  value: string | number;
  accent: string;
  children?: React.ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl"
        style={{ background: accent }}
      />
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted sm:text-xs">
        <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
        {label}
      </div>
      <div className="mt-4 text-5xl font-extralight tabular-nums sm:text-6xl">
        {value}
      </div>
      <div className="mt-3 text-xs leading-relaxed text-ink/60">{children}</div>
    </>
  );
  const cls =
    "relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel p-5 sm:p-6";
  return href ? (
    <Link
      href={href}
      className={`${cls} transition hover:-translate-y-0.5 hover:border-line-strong`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Bar({
  label,
  have,
  need,
  color,
}: {
  label: string;
  have: number;
  need: number;
  color: string;
}) {
  const pct = need ? Math.min(100, (have / need) * 100) : 100;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-ink/80">{label}</span>
        <span className="tabular-nums text-muted">
          {Math.min(have, need)} / {need}{" "}
          {have >= need && <span className="text-up">✓</span>}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

function RankCard({
  validations,
  reports,
  pace,
  now,
}: {
  validations: number;
  reports: number;
  pace: { validations: number; reports: number };
  now: number;
}) {
  const me = useMe();
  const [preview, setPreview] = useState<Rank | null>(null);
  const rank = (preview ?? me.tier) as Rank;
  const days = now
    ? Math.max(0, Math.floor((now - Date.parse(me.joined)) / 864e5))
    : 0;
  // A preview at a lower rank starts from zero, the way a new DeFiant would see it.
  const have =
    preview && preview < me.tier
      ? { validations: 0, reports: 0, days: 0 }
      : { validations, reports, days };
  const up = rankProgress(
    rank,
    have,
    preview && preview < me.tier ? { validations: 0, reports: 0 } : pace,
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-5 sm:p-7 lg:col-span-7">
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-[#c056ff] opacity-15 blur-3xl" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">
            Your rank
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="bg-gradient-to-r from-[#6c8cff] to-[#c056ff] bg-clip-text text-5xl font-light text-transparent sm:text-6xl">
              {rankLabel(rank)}
            </span>
            {up && (
              <span className="text-sm text-muted">→ {rankLabel(up.next)}</span>
            )}
          </div>
        </div>
        {me.role === "founder" && (
          <div
            className="flex items-center gap-1 rounded-full border border-line p-1 text-[11px]"
            aria-label="Preview rank"
          >
            <span className="px-2 text-faint">Preview</span>
            {([1, 2, 3] as Rank[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setPreview(r === me.tier ? null : r)}
                className={`rounded-full px-2.5 py-1 ${rank === r ? "bg-ink text-bg" : "text-ink/70 hover:text-ink"}`}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {up ? (
        <>
          <p className="mt-5 text-lg font-light sm:text-xl">
            {up.eta === null ? (
              <>Start checking to see how long until {rankLabel(up.next)}.</>
            ) : up.eta === 0 ? (
              <>
                You&apos;ve made it. {rankLabel(up.next)} is waiting for you. 🎉
              </>
            ) : (
              <>
                About{" "}
                <span className="text-up">
                  {up.eta} day{up.eta === 1 ? "" : "s"}
                </span>{" "}
                to {rankLabel(up.next)} at your current pace.
              </>
            )}
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Bar
              label="Validations"
              have={up.have.validations}
              need={up.need.validations}
              color="#1fe07a"
            />
            {up.need.reports > 0 && (
              <Bar
                label="Pulse Reports"
                have={up.have.reports}
                need={up.need.reports}
                color="#c056ff"
              />
            )}
            <Bar
              label="Days as a DeFiant"
              have={up.have.days}
              need={up.need.days}
              color="#6c8cff"
            />
          </div>
        </>
      ) : (
        <p className="mt-5 text-lg font-light sm:text-xl">
          Top rank. You can validate, write Pulse Reports, and list or delist
          projects. 👑
        </p>
      )}
    </div>
  );
}

export function Overview() {
  const { checks, drafts, risks } = useDashboard();
  const tasks = useProjectTasks();
  const link = useReferralLink();
  const now = useNow();

  const total = tasks.reduce((n, t) => n + t.total, 0);
  const done = tasks.reduce((n, t) => n + t.done, 0);
  // Any progress shows at least 1%, so your first checks register.
  const pct = total && done ? Math.max(1, Math.floor((done / total) * 100)) : 0;
  const completed = tasks.filter((t) => t.pending === 0).length;

  const all = Object.values(checks);
  const matched = all.filter(
    (c) => c.verdict === "match" || c.verdict === "confirmed",
  ).length;
  const wrong = all.filter(
    (c) => c.verdict === "mismatch" || c.verdict === "rejected",
  ).length;
  const pace = {
    validations: recentPace(
      all.map((c) => c.at),
      now,
    ),
    reports: recentPace(
      drafts.map((d) => d.savedAt),
      now,
    ),
  };
  const flagged = (risks ?? []).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Total progress */}
        <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-6 sm:p-8 lg:col-span-5 lg:row-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#1fe07a] opacity-10 blur-3xl" />
          <div className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">
            Total progress
          </div>
          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row lg:flex-col 2xl:flex-row">
            <div className="relative">
              <Ring pct={pct} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-5xl font-extralight tabular-nums sm:text-6xl">
                  {pct}%
                </span>
                <span className="mt-1 text-xs text-muted">complete</span>
              </div>
            </div>
            <div className="min-w-0 text-center sm:text-left lg:text-center 2xl:text-left">
              <p className="text-xl font-light leading-snug">{cheer(pct)}</p>
              <p className="mt-3 text-sm tabular-nums text-ink/60">
                {done.toLocaleString()} of {total.toLocaleString()} tasks done
              </p>
              <p className="mt-1 text-sm tabular-nums text-ink/60">
                {completed} of {tasks.length} projects completed
              </p>
              <Link
                href="/dashboard/tasks"
                className="mt-5 inline-block rounded-full bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/85"
              >
                Open Task center →
              </Link>
            </div>
          </div>
        </div>

        {/* Counters */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6 lg:col-span-7">
          <Tile
            label="Validations"
            value={all.length}
            accent="#1fe07a"
            href="/dashboard/contracts"
          >
            <span className="text-up">{matched} matched</span> ·{" "}
            <span className="text-down">{wrong} marked wrong</span>
          </Tile>
          <Tile
            label="Pulse Reports"
            value={drafts.length}
            accent="#c056ff"
            href="/dashboard/reports"
          >
            Drafts saved. Publishing opens when member accounts go live.
          </Tile>
          <Tile
            label="Risks flagged"
            value={flagged}
            accent="#ffb21f"
            href="/dashboard/tasks"
          >
            Spotted something off? Flag it from any project in the Task center.
          </Tile>
        </div>

        <RankCard
          validations={all.length}
          reports={drafts.length}
          pace={pace}
          now={now}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
        <div className="shrink-0 text-xs uppercase tracking-wider text-muted">
          Your referral link
        </div>
        <div className="min-w-0 flex-1 break-all font-mono text-sm text-ink/90">
          {link}
        </div>
        <CopyButton
          value={link}
          label="Copy link"
          className="self-start sm:self-auto"
        />
      </div>
    </div>
  );
}

/** What's waiting: new listings first, then the two kinds of checks. */
export function NextUp() {
  const tasks = useProjectTasks();
  const fresh = tasks.filter((t) => t.project.isNew && t.pending > 0);
  const left = (k: "contractsLeft" | "accountsLeft") =>
    tasks.reduce((n, t) => n + t[k], 0);
  const totalOf = (kind: "contract" | "account") =>
    tasks.reduce(
      (n, t) => n + t.project.items.filter((i) => i.kind === kind).length,
      0,
    );

  const jobs = [
    {
      href: "/dashboard/contracts",
      title: "Contract addresses",
      emoji: "🔍",
      body: "Find each address on the project's official site and paste it. You only see ours after you submit.",
      left: left("contractsLeft"),
      total: totalOf("contract"),
      color: "#1fe07a",
    },
    {
      href: "/dashboard/socials",
      title: "Social accounts",
      emoji: "🔗",
      body: "Open the official website and check it links to the same X, Telegram, Discord or GitHub account.",
      left: left("accountsLeft"),
      total: totalOf("account"),
      color: "#6c8cff",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {fresh.length > 0 && (
        <Link
          href="/dashboard/tasks?show=new"
          className="group relative block overflow-hidden rounded-2xl border border-[#b18cff]/40 bg-[#b18cff]/[0.06] p-5 transition hover:border-[#b18cff]/70 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-new">
                <span className="h-2 w-2 animate-pulse rounded-full bg-new" />{" "}
                New listings
              </div>
              <p className="mt-2 text-lg font-light">
                {fresh.length} new project{fresh.length === 1 ? "" : "s"} need
                {fresh.length === 1 ? "s" : ""} first checks
              </p>
            </div>
            <div className="flex -space-x-2">
              {fresh.slice(0, 8).map((t) =>
                t.project.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={t.project.slug}
                    src={t.project.image}
                    alt=""
                    className="h-9 w-9 rounded-full border-2 border-bg bg-line"
                  />
                ) : (
                  <span
                    key={t.project.slug}
                    className="h-9 w-9 rounded-full border-2 border-bg bg-line"
                  />
                ),
              )}
              {fresh.length > 8 && (
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-bg bg-chip text-[10px] text-ink/80">
                  +{fresh.length - 8}
                </span>
              )}
            </div>
          </div>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
        {jobs.map((j) => {
          const done = j.total - j.left;
          return (
            <Link
              key={j.href}
              href={j.href}
              className="group flex flex-col rounded-2xl border border-line bg-panel p-6 transition hover:-translate-y-0.5 hover:border-line-strong sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-light uppercase tracking-wide">
                  <span className="mr-2">{j.emoji}</span>
                  {j.title}
                </h3>
                <span className="rounded-full bg-chip px-3 py-1 text-xs tabular-nums text-ink/80">
                  {j.left} left
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">
                {j.body}
              </p>
              <div className="mt-6 h-2 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${j.total ? (done / j.total) * 100 : 0}%`,
                    background: j.color,
                  }}
                />
              </div>
              <div className="mt-2 text-xs tabular-nums text-muted">
                {done} / {j.total} checked
              </div>
              <span className="mt-5 text-sm text-ink/90 group-hover:text-ink">
                {j.left ? "Keep going →" : "All done 🎉"}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
