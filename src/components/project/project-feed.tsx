"use client";

import { useMemo, useState } from "react";
import type { FeedItem, FeedSource, FeedType, MilestoneItem } from "@/lib/types";
import { compact, longDate, relativeDays, shortDate, timeUTC } from "@/lib/format";
import { VerificationBadge } from "../ui";

const typeMeta: Record<FeedType, { label: string; plural: string; dot: string }> = {
  milestone: { label: "Milestone", plural: "Milestones", dot: "bg-info" },
  unlock: { label: "Unlock", plural: "Unlocks", dot: "bg-warn" },
  event: { label: "Event", plural: "Events", dot: "bg-[#c056ff]" },
  announcement: { label: "Announcement", plural: "Announcements", dot: "bg-ink" },
  alert: { label: "Alert", plural: "Alerts", dot: "bg-down" },
  report: { label: "Pulse Report", plural: "Pulse Reports", dot: "bg-up" },
  listing: { label: "Listing", plural: "Listing", dot: "bg-muted" },
};

const sourceLabel: Record<FeedSource, string> = {
  community: "Community",
  project: "Project team",
  telegram: "Official Telegram",
  x: "Official X",
  onchain: "On-chain",
  github: "GitHub",
  defiance: "DeFiance",
};

const milestoneStatus = {
  delivered: { text: "Delivered", cls: "text-up border-up/40" },
  missed: { text: "Missed", cls: "text-down border-down/40" },
  "in-progress": { text: "In progress", cls: "text-warn border-warn/40" },
  upcoming: { text: "Upcoming", cls: "text-muted border-line-strong" },
} as const;

export function ProjectFeed({ items, asOf, ticker }: { items: FeedItem[]; asOf: string; ticker: string }) {
  const [filter, setFilter] = useState<FeedType | "all">("all");

  const types = useMemo(() => Array.from(new Set(items.map((i) => i.type))), [items]);
  const visible = filter === "all" ? items : items.filter((i) => i.type === filter);

  // Upcoming milestones are tracked as promises, not pinned as events.
  const isUpcoming = (i: FeedItem) => Date.parse(i.date) > Date.parse(asOf) && i.type !== "milestone";
  const upcoming = visible.filter(isUpcoming).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const past = visible.filter((i) => !isUpcoming(i)).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter feed">
          <FilterChip active={filter === "all"} value="all" onClick={() => setFilter("all")}>
            All
          </FilterChip>
          {types.map((t) => (
            <FilterChip key={t} active={filter === t} value={t} onClick={() => setFilter(t)}>
              <span className={`h-1.5 w-1.5 rounded-full ${typeMeta[t].dot}`} />
              {typeMeta[t].plural}
            </FilterChip>
          ))}
        </div>

        {upcoming.length > 0 && (
          <div className="mb-6 border border-line-strong bg-panel" data-upcoming>
            <div className="border-b border-line px-6 py-3 text-xs uppercase tracking-widest text-muted">Coming up</div>
            <ul className="divide-y divide-line">
              {upcoming.map((item) => (
                <FeedRow key={item.id} item={item} asOf={asOf} ticker={ticker} upcoming />
              ))}
            </ul>
          </div>
        )}

        <div className="border border-line bg-panel">
          {past.length === 0 ? (
            <p className="px-6 py-10 text-sm text-muted">Nothing here yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {past.map((item) => (
                <FeedRow key={item.id} item={item} asOf={asOf} ticker={ticker} />
              ))}
            </ul>
          )}
        </div>
      </div>

      <aside className="flex flex-col gap-6">
        <PromiseTracker milestones={items.filter((i): i is MilestoneItem => i.type === "milestone")} />
        <div className="border border-line bg-panel p-6">
          <h3 className="text-sm font-semibold">Know something we don&apos;t?</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Add a milestone, unlock, AMA or warning sign. It goes live once other members confirm it with evidence.
          </p>
          <button type="button" className="mt-4 w-full rounded-md bg-chip py-2 text-sm hover:bg-line">
            Submit to feed
          </button>
        </div>
      </aside>
    </div>
  );
}

function FilterChip({ active, value, onClick, children }: { active: boolean; value: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      data-filter={value}
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded px-3 py-1.5 text-xs transition ${
        active ? "bg-ink text-bg" : "bg-chip text-ink/80 hover:bg-line"
      }`}
    >
      {children}
    </button>
  );
}

/** Roadmap accountability: what was promised vs. what shipped. */
function PromiseTracker({ milestones }: { milestones: MilestoneItem[] }) {
  if (milestones.length === 0) return null;
  const delivered = milestones.filter((m) => m.status === "delivered").length;
  const missed = milestones.filter((m) => m.status === "missed").length;
  const open = milestones.filter((m) => m.status === "in-progress" || m.status === "upcoming").length;
  const delays = milestones.reduce((n, m) => n + m.delays, 0);
  const closed = delivered + missed;
  const rate = closed ? Math.round((delivered / closed) * 100) : null;

  return (
    <div className="border border-line bg-panel p-6">
      <h3 className="text-xs uppercase tracking-widest text-muted">Promise tracker</h3>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-5xl font-extralight">{rate === null ? "–" : `${rate}%`}</div>
          <div className="mt-1 text-xs text-muted">of due milestones delivered</div>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-y-3 text-sm">
        <dt className="text-muted">Delivered</dt>
        <dd className="text-right text-up">{delivered}</dd>
        <dt className="text-muted">Missed</dt>
        <dd className="text-right text-down">{missed}</dd>
        <dt className="text-muted">Open</dt>
        <dd className="text-right">{open}</dd>
        <dt className="text-muted">Deadline moves</dt>
        <dd className={`text-right ${delays > 0 ? "text-warn" : ""}`}>{delays}</dd>
      </dl>
      <p className="mt-4 text-[11px] leading-relaxed text-faint">Tracked from the project&apos;s own roadmap by the community.</p>
    </div>
  );
}

function FeedRow({ item, asOf, ticker, upcoming = false }: { item: FeedItem; asOf: string; ticker: string; upcoming?: boolean }) {
  const meta = typeMeta[item.type];
  const unconfirmed = item.verification.status !== "verified";

  return (
    <li data-type={item.type} className={`grid gap-4 px-6 py-5 md:grid-cols-[150px_1fr_auto] ${unconfirmed && item.type === "alert" ? "bg-down/[0.03]" : ""}`}>
      <div className="flex items-center gap-3 md:block">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-ink/80">
          <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
          {meta.label}
        </div>
        <div className="text-xs text-muted md:mt-2">
          {shortDate(item.date)}
          {upcoming && <span className="ml-2 text-ink md:ml-0 md:mt-1 md:block">{relativeDays(asOf, item.date)}</span>}
        </div>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-medium">{item.title}</h3>
          {item.type === "milestone" && (
            <span className={`rounded-full border px-2 py-0.5 text-[11px] ${milestoneStatus[item.status].cls}`}>
              {milestoneStatus[item.status].text}
            </span>
          )}
          {item.type === "alert" && (
            <span className="rounded-full border border-down/40 px-2 py-0.5 text-[11px] uppercase text-down">{item.severity}</span>
          )}
        </div>

        {item.body && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{item.body}</p>}

        <TypeDetails item={item} ticker={ticker} />

        {unconfirmed && item.type === "alert" && (
          <p className="mt-2 text-xs text-warn">
            Unconfirmed. Detected automatically, awaiting community review. Don&apos;t act on this alone.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
          <span>
            Source:{" "}
            {item.sourceUrl ? (
              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-muted underline-offset-2 hover:underline">
                {sourceLabel[item.source]} ↗
              </a>
            ) : (
              <span className="text-muted">{sourceLabel[item.source]}</span>
            )}
          </span>
          {item.submittedBy && (
            <span>
              Added by <span className="text-muted">{item.submittedBy.handle}</span>
            </span>
          )}
        </div>
      </div>

      <div className="md:text-right">
        <VerificationBadge v={item.verification} />
      </div>
    </li>
  );
}

function TypeDetails({ item, ticker }: { item: FeedItem; ticker: string }) {
  switch (item.type) {
    case "milestone":
      return (
        <p className="mt-2 text-xs text-ink/70">
          Promised for {longDate(item.promisedFor)}
          {item.delays > 0 && <span className="text-warn"> · deadline moved {item.delays}×</span>}
          {item.status === "in-progress" && <> · current target {longDate(item.date)}</>}
        </p>
      );
    case "unlock":
      return (
        <p className="mt-2 text-xs text-ink/70">
          <span className="text-warn">
            {compact(item.amount)} {ticker}
          </span>{" "}
          · {item.percentOfSupply}% of supply · to {item.recipient}
        </p>
      );
    case "event":
      return (
        <p className="mt-2 text-xs text-ink/70">
          {item.kind} · {item.where} · {longDate(item.date)}, {timeUTC(item.date)}
        </p>
      );
    case "report":
      return (
        <p className="mt-2 text-xs text-ink/70">
          Score <span className="text-ink">{item.score.toFixed(1)}</span> · by {item.author.handle} (Tier {item.author.tier}, rep{" "}
          {item.author.reputation.toLocaleString("en-US")}) ·{" "}
          <span className={item.holdsToken ? "text-warn" : ""}>{item.holdsToken ? `holds ${ticker}` : `no ${ticker} position`}</span>
        </p>
      );
    default:
      return null;
  }
}
