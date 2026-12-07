"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CopyButton } from "@/components/project/copy-button";
import { Meter, Tile } from "@/components/ui";
import { ME } from "@/lib/me";
import { rankLabel, rankProgress, type Rank } from "@/lib/ranks";
import { useDashboard, useMe } from "./store";
import { recentPace, useProjectTasks } from "./tasks";

const noop = () => () => {};

/** Your link, built for whichever address the site is served from. */
export function useReferralLink() {
  return useSyncExternalStore(
    noop,
    () => `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/?ref=${ME.number}`,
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

const big = "text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none tabular-nums";
const buttonCls = "rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line";

/** A line of the project page's fact lists: label on the left, value on the right. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3 text-sm first:border-t-0">
      <span className="text-muted">{label}</span>
      <span className="tabular-nums text-ink/90">{children}</span>
    </div>
  );
}

function RankTile({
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
  const days = now ? Math.max(0, Math.floor((now - Date.parse(me.joined)) / 864e5)) : 0;
  // A preview at a lower rank starts from zero, the way a new DeFiant sees it.
  const fresh = preview !== null && preview < me.tier;
  const up = rankProgress(
    rank,
    fresh ? { validations: 0, reports: 0, days: 0 } : { validations, reports, days },
    fresh ? { validations: 0, reports: 0 } : pace,
  );

  const meta =
    me.role === "founder" ? (
      <span className="flex items-center gap-1">
        Preview as
        {([1, 2, 3] as Rank[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setPreview(r === me.tier ? null : r)}
            aria-pressed={rank === r}
            className={`px-1.5 ${rank === r ? "text-ink underline underline-offset-4" : "hover:text-ink"}`}
          >
            {r}
          </button>
        ))}
      </span>
    ) : undefined;

  return (
    <Tile title="Your rank" meta={meta} className="lg:col-span-5">
      <div className={big}>{rankLabel(rank)}</div>
      {up ? (
        <>
          <p className="mt-3 text-sm text-ink/70">
            {up.eta === null ? (
              <>Start validating to see how long until {rankLabel(up.next)}.</>
            ) : up.eta === 0 ? (
              <>
                <span className="text-up">Ready for {rankLabel(up.next)}.</span> The team confirms the move.
              </>
            ) : (
              <>
                About <span className="text-up">{up.eta} day{up.eta === 1 ? "" : "s"}</span> to {rankLabel(up.next)} at your current pace.
              </>
            )}
          </p>
          <div className="mt-auto space-y-4 pt-6">
            {[
              { label: "Validations", have: up.have.validations, need: up.need.validations },
              ...(up.need.reports ? [{ label: "Pulse Reports", have: up.have.reports, need: up.need.reports }] : []),
              { label: "Days as a DeFiant", have: up.have.days, need: up.need.days },
            ].map((b) => (
              <div key={b.label}>
                <div className="mb-1.5 flex items-baseline justify-between text-xs">
                  <span className="text-muted">{b.label}</span>
                  <span className={`tabular-nums ${b.have >= b.need ? "text-up" : "text-ink/80"}`}>
                    {Math.min(b.have, b.need)} / {b.need}
                  </span>
                </div>
                <Meter value={(b.have / b.need) * 100} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-ink/70">Top rank. You validate, write Pulse Reports, and list or delist projects.</p>
      )}
    </Tile>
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
  const matched = all.filter((c) => c.verdict === "match" || c.verdict === "confirmed").length;
  const wrong = all.filter((c) => c.verdict === "mismatch" || c.verdict === "rejected").length;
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
  const flagged = risks ?? [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Tile title="Total progress" meta={`${total.toLocaleString()} tasks`} className="lg:col-span-7">
          <div className="flex items-baseline gap-3">
            <span className="text-[clamp(3rem,5vw,4.5rem)] font-light leading-none tabular-nums">{pct}%</span>
            <span className="text-sm text-muted">done</span>
          </div>
          <div className="mt-6">
            <Meter value={pct} />
          </div>
          <div className="mt-6">
            <Row label="Tasks done">
              {done.toLocaleString()} / {total.toLocaleString()}
            </Row>
            <Row label="Projects completed">
              {completed} / {tasks.length}
            </Row>
          </div>
          <div className="mt-auto pt-6">
            <Link href="/dashboard/tasks" className={buttonCls}>
              Open Task center
            </Link>
          </div>
        </Tile>

        <RankTile validations={all.length} reports={drafts.length} pace={pace} now={now} />

        <Tile title="Validations" meta={<Link href="/dashboard/tasks" className="hover:text-ink">Validate</Link>} className="lg:col-span-4">
          <div className={big}>{all.length}</div>
          <div className="mt-2 text-sm text-muted">
            <span className="text-up">{matched} matched</span> · <span className="text-down">{wrong} marked wrong</span>
          </div>
        </Tile>
        <Tile title="Pulse Reports" meta={<Link href="/dashboard/tasks" className="hover:text-ink">Write</Link>} className="lg:col-span-4">
          <div className={big}>{drafts.length}</div>
          <div className="mt-2 text-sm text-muted">Drafts saved. Publishing opens when member accounts go live.</div>
        </Tile>
        <Tile title="Risks flagged" meta={<Link href="/dashboard/tasks" className="hover:text-ink">Flag</Link>} className="lg:col-span-4">
          <div className={big}>{flagged.length}</div>
          <div className="mt-2 text-sm text-muted">
            {flagged.length ? `On ${new Set(flagged.map((r) => r.project)).size} projects.` : "Flag a risk from any project in the Task center."}
          </div>
        </Tile>
      </div>

      <div className="flex flex-col gap-3 border border-line bg-panel p-5 sm:flex-row sm:items-center sm:gap-6 sm:px-7">
        <div className="shrink-0 text-xs uppercase tracking-wider text-muted">Your referral link</div>
        <div className="min-w-0 flex-1 break-all font-mono text-sm text-ink/90">{link}</div>
        <CopyButton value={link} label="Copy link" className="self-start sm:self-auto" />
      </div>
    </div>
  );
}

/** What's waiting: new listings, then the two kinds of checks. */
export function NextUp() {
  const tasks = useProjectTasks();
  const fresh = tasks.filter((t) => t.project.isNew && t.pending > 0);
  const left = (k: "contractsLeft" | "accountsLeft") => tasks.reduce((n, t) => n + t[k], 0);
  const totalOf = (kind: "contract" | "account") =>
    tasks.reduce((n, t) => n + t.project.items.filter((i) => i.kind === kind).length, 0);

  const jobs = [
    {
      href: "/dashboard/tasks?show=pending",
      title: "Contract addresses",
      body: "Find each address on the project's official site and paste it. You only see ours after you submit.",
      left: left("contractsLeft"),
      total: totalOf("contract"),
    },
    {
      href: "/dashboard/tasks?show=pending",
      title: "Social accounts",
      body: "Open the official website and check it links to the same X, Telegram, Discord or GitHub account.",
      left: left("accountsLeft"),
      total: totalOf("account"),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Tile title="New listings" meta={<span className="text-new">{fresh.length} waiting</span>} className="border-new/40">
        <p className="text-sm leading-relaxed text-ink/70">
          {fresh.length
            ? "Freshly listed projects that need their first checks. They're marked purple in the Task center."
            : "No new listings waiting. They show up here as they come in."}
        </p>
        {fresh.length > 0 && (
          <div className="mt-5 flex -space-x-2">
            {fresh.slice(0, 7).map((t) =>
              t.project.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={t.project.slug} src={t.project.image} alt="" className="h-8 w-8 rounded-full border-2 border-panel bg-line" />
              ) : (
                <span key={t.project.slug} className="h-8 w-8 rounded-full border-2 border-panel bg-line" />
              ),
            )}
            {fresh.length > 7 && (
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-panel bg-chip text-[10px] text-ink/80">
                +{fresh.length - 7}
              </span>
            )}
          </div>
        )}
        <div className="mt-auto pt-6">
          <Link href="/dashboard/tasks?show=new" className={buttonCls}>
            See new listings
          </Link>
        </div>
      </Tile>

      {jobs.map((j) => {
        const done = j.total - j.left;
        return (
          <Tile key={j.title} title={j.title} meta={`${done} / ${j.total} checked`}>
            <p className="text-sm leading-relaxed text-ink/70">{j.body}</p>
            <div className="mt-5">
              <Meter value={j.total ? (done / j.total) * 100 : 0} />
            </div>
            <div className="mt-auto pt-6">
              <Link href={j.href} className={buttonCls}>
                {j.left ? `Check ${j.left} left` : "All done"}
              </Link>
            </div>
          </Tile>
        );
      })}
    </div>
  );
}
