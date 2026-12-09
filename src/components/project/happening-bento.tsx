import type { ReactNode } from "react";
import { AlertOwner } from "./alert-owner";
import { gatheringNote, status } from "@/components/ui";
import type {
  HappeningNotes,
  SupplyInfo,
  AlertItem,
  EventItem,
  FeedItem,
  MarketData,
  MilestoneItem,
  ProjectProfile,
  UnlockItem,
} from "@/lib/types";
import {
  compact,
  daysBetween,
  longDate,
  shortDate,
  timeUTC,
} from "@/lib/format";
import { VerificationBadge } from "../ui";
import { GoalsAhead } from "./project-profile";

/* ------------------------------------------------------------------ */
/* What's happening: one tile per job, bento layout                    */
/* ------------------------------------------------------------------ */

function Tile({
  title,
  meta,
  children,
  className = "",
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
        {meta && <div className="text-xs text-muted">{meta}</div>}
      </div>
      {children}
    </div>
  );
}

/** A new listing's gathering note shows in purple; researched notes stay muted. */
const toneFor = (note?: string) =>
  note?.startsWith("New listing:") ? status.gathering : undefined;

function Empty({
  children,
  tone = "text-muted",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <p className={`my-auto py-6 text-sm ${tone}`}>{children}</p>;
}

export function HappeningBento({
  items,
  asOf,
  ticker,
  market,
  notes,
  supply,
  goals,
  gathering = false,
  name = ticker,
}: {
  items: FeedItem[];
  asOf: string;
  ticker: string;
  market: MarketData;
  notes?: HappeningNotes;
  supply?: SupplyInfo | null;
  goals?: ProjectProfile["roadmap"];
  gathering?: boolean;
  name?: string;
}) {
  const gathered = gathering ? gatheringNote(name) : undefined;
  const now = Date.parse(asOf);
  const future = (i: FeedItem) => Date.parse(i.date) > now;
  const byDate = (a: FeedItem, b: FeedItem) =>
    Date.parse(a.date) - Date.parse(b.date);

  const upcoming = items
    .filter((i) => future(i) && (i.type === "event" || i.type === "unlock"))
    .sort(byDate) as (EventItem | UnlockItem)[];
  const unlocks = items
    .filter((i): i is UnlockItem => i.type === "unlock" && future(i))
    .sort(byDate);
  const milestones = items.filter(
    (i): i is MilestoneItem => i.type === "milestone",
  );
  const alerts = items
    .filter((i): i is AlertItem => i.type === "alert")
    .sort((a, b) => byDate(b, a));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <NextUp
        items={upcoming}
        asOf={asOf}
        ticker={ticker}
        note={notes?.events ?? gathered}
        className="lg:col-span-5"
      />
      <Unlocks
        unlocks={unlocks}
        asOf={asOf}
        ticker={ticker}
        market={market}
        supply={supply}
        note={notes?.unlocks}
        className="lg:col-span-7"
      />
      <Roadmap
        milestones={milestones}
        goals={goals}
        note={notes?.roadmap}
        className="lg:col-span-6"
      />
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-6">
        <Alerts items={alerts} note={notes?.alerts ?? gathered} />
        <div className="border border-line bg-panel p-6">
          <h3 className="text-sm font-semibold">
            Spotted something wrong or missing?
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            This section is collected automatically by DeFiance. Tell us and the
            team checks it.
          </p>
          <button
            type="button"
            className="mt-4 w-full rounded-md bg-chip py-2 text-sm hover:bg-line"
          >
            Report it
          </button>
        </div>
      </div>
    </div>
  );
}

/* Next up ------------------------------------------------------------ */

function NextUp({
  items,
  asOf,
  ticker,
  note,
  className,
}: {
  items: (EventItem | UnlockItem)[];
  asOf: string;
  ticker: string;
  note?: string;
  className: string;
}) {
  const [next, ...later] = items;
  if (!next) {
    return (
      <Tile title="Next up" className={className}>
        <Empty tone={toneFor(note)}>
          {note || "No scheduled events or unlocks."}
        </Empty>
      </Tile>
    );
  }
  const days = daysBetween(asOf, next.date);
  return (
    <Tile
      title="Next up"
      meta={<VerificationBadge v={next.verification} />}
      className={className}
    >
      <div className="flex items-end gap-4">
        <span className="text-[6.5rem] font-extralight leading-[0.8] tracking-tighter sm:text-[8rem]">
          {Math.max(0, days)}
        </span>
        <span className="pb-1 text-2xl font-light text-muted">
          {days === 1 ? "day" : "days"}
        </span>
      </div>
      <div className="mt-6">
        <div className="text-xs uppercase tracking-wider text-[#c056ff]">
          {next.type === "event" ? next.kind : "Token unlock"}
        </div>
        <div className="mt-1 text-xl font-light">{next.title}</div>
        <div className="mt-1 text-sm text-muted">
          {next.type === "event"
            ? `${next.where} · ${longDate(next.date)}, ${timeUTC(next.date)}`
            : `${compact(next.amount)} ${ticker} · ${next.percentOfSupply}% of supply · ${longDate(next.date)}`}
        </div>
        {next.type === "event" && next.link && (
          <a
            href={next.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block rounded-md bg-ink px-4 py-1.5 text-sm text-bg hover:bg-ink/85"
          >
            {next.kind === "AMA" ? "Join" : "Go to event"} ↗
          </a>
        )}
      </div>
      {later.length > 0 && (
        <div className="mt-auto pt-8">
          <ul className="divide-y divide-line border-t border-line pt-1">
            {later.slice(0, 3).map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <span className="min-w-0 truncate">
                  <span className="mr-3 text-muted">{shortDate(i.date)}</span>
                  {i.type === "event" && i.link ? (
                    <a
                      href={i.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {i.title} ↗
                    </a>
                  ) : (
                    i.title
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {i.type === "event" ? i.kind : "Unlock"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Tile>
  );
}

/* Token unlocks ------------------------------------------------------ */

function Unlocks({
  unlocks,
  asOf,
  ticker,
  market,
  supply,
  note,
  className,
}: {
  unlocks: UnlockItem[];
  asOf: string;
  ticker: string;
  market: MarketData;
  supply?: SupplyInfo | null;
  note?: string;
  className: string;
}) {
  const cap = supply?.max ?? supply?.total ?? null;
  const circulating =
    supply?.circulating && cap
      ? Math.min(100, Math.round((supply.circulating / cap) * 100))
      : market.fdv > 0
        ? Math.min(100, Math.round((market.marketCap / market.fdv) * 100))
        : 100;
  const upcomingPct = unlocks.reduce((n, u) => n + u.percentOfSupply, 0);
  const max = Math.max(...unlocks.map((u) => u.percentOfSupply), 1);
  const next = unlocks[0];

  return (
    <Tile
      title="Token unlocks"
      meta={
        unlocks.length
          ? `${upcomingPct.toFixed(1)}% of supply scheduled`
          : undefined
      }
      className={className}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:gap-12">
        {next ? (
          <div>
            <div className="text-xs text-muted">
              Next unlock · in {daysBetween(asOf, next.date)} days
            </div>
            <div className="mt-1 text-5xl font-light tracking-tight text-warn sm:text-6xl">
              {compact(next.amount)}{" "}
              <span className="text-2xl text-ink">{ticker}</span>
            </div>
            <div className="mt-1 text-sm text-muted">
              {next.percentOfSupply}% of supply · {next.recipient}
            </div>
          </div>
        ) : (
          <Empty tone={toneFor(note)}>{note || "No unlocks scheduled."}</Empty>
        )}
        <div className="border-t border-line pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="text-[11px] uppercase tracking-[0.18em] text-faint">
            Supply
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extralight tracking-tight">
              {circulating}%
            </span>
            <span className="text-sm text-muted">circulating</span>
          </div>
          <div className="mt-4 flex h-[3px] w-full overflow-hidden bg-line">
            <div className="bg-ink" style={{ width: `${circulating}%` }} />
            {unlocks.length > 0 && (
              <div
                className="bg-warn"
                style={{
                  width: `${Math.min(upcomingPct, 100 - circulating)}%`,
                }}
              />
            )}
          </div>
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="flex items-center gap-2 text-muted">
                <span className="h-1.5 w-1.5 bg-ink" /> Circulating
              </dt>
              <dd className="tabular-nums">{circulating}%</dd>
            </div>
            {unlocks.length > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="flex items-center gap-2 text-muted">
                  <span className="h-1.5 w-1.5 bg-warn" /> Scheduled to unlock
                </dt>
                <dd className="tabular-nums">{upcomingPct.toFixed(1)}%</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="flex items-center gap-2 text-muted">
                <span className="h-1.5 w-1.5 bg-line" />{" "}
                {unlocks.length ? "Locked or not issued" : "Not yet issued"}
              </dt>
              <dd className="tabular-nums">{100 - circulating}%</dd>
            </div>
          </dl>
        </div>
      </div>

      {unlocks.length > 0 && (
        <ul className="mt-8 space-y-3">
          {unlocks.map((u) => (
            <li
              key={u.id}
              className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-3 text-sm sm:grid-cols-[84px_150px_minmax(0,1fr)_auto] sm:gap-4"
            >
              <span className="whitespace-nowrap text-muted">
                {shortDate(u.date)}
              </span>
              <span className="hidden truncate sm:block">{u.recipient}</span>
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className="h-1.5 shrink bg-warn"
                  style={{
                    width: `${(u.percentOfSupply / max) * 100}%`,
                    minWidth: 6,
                  }}
                />
                <span className="whitespace-nowrap text-xs text-ink/80">
                  {compact(u.amount)} · {u.percentOfSupply}%
                </span>
              </span>
              <VerificationBadge v={u.verification} compact />
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* Roadmap ------------------------------------------------------------ */

const msStatus = {
  delivered: { text: "Delivered", dot: "bg-up", cls: "text-up" },
  missed: { text: "Missed", dot: "bg-down", cls: "text-down" },
  "in-progress": { text: "In progress", dot: "bg-warn", cls: "text-warn" },
  upcoming: { text: "Upcoming", dot: "bg-muted", cls: "text-muted" },
} as const;

function Roadmap({
  milestones,
  goals = [],
  note,
  className,
}: {
  milestones: MilestoneItem[];
  goals?: ProjectProfile["roadmap"];
  note?: string;
  className: string;
}) {
  const delivered = milestones.filter((m) => m.status === "delivered").length;
  const missed = milestones.filter((m) => m.status === "missed").length;
  const delays = milestones.reduce((n, m) => n + m.delays, 0);
  const due = delivered + missed;
  const order = { "in-progress": 0, upcoming: 1, missed: 2, delivered: 3 };
  const sorted = [...milestones].sort(
    (a, b) => order[a.status] - order[b.status],
  );

  return (
    <Tile title="Roadmap" meta="Promised vs. delivered" className={className}>
      {milestones.length === 0 ? (
        goals.length === 0 && (
          <Empty tone={note ? toneFor(note) : status.missing}>
            {note || "No roadmap tracked yet."}
          </Empty>
        )
      ) : (
        <>
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-6xl font-extralight leading-none">
                {due ? `${Math.round((delivered / due) * 100)}%` : "–"}
              </div>
              <div className="mt-2 text-xs text-muted">
                of due milestones delivered
              </div>
            </div>
            <div className="text-right text-xs text-muted">
              <div>
                <span className="text-up">{delivered}</span> delivered ·{" "}
                <span className="text-down">{missed}</span> missed
              </div>
              <div className={delays ? "text-warn" : ""}>
                {delays} deadline moves
              </div>
            </div>
          </div>
          <ol className="mt-8 space-y-5 border-l border-line pl-5">
            {sorted.map((m) => {
              const s = msStatus[m.status];
              return (
                <li key={m.id} className="relative">
                  <span
                    className={`absolute -left-[24.5px] top-1.5 h-2 w-2 rounded-full ring-4 ring-panel ${s.dot}`}
                  />
                  <div className="text-sm">{m.title}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    <span className={s.cls}>{s.text}</span> · promised{" "}
                    {shortDate(m.promisedFor)}
                    {m.delays > 0 && (
                      <span className="text-warn"> · moved {m.delays}×</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {goals.length > 0 && (
        <div
          className={
            milestones.length > 0 ? "mt-10 border-t border-line pt-6" : ""
          }
        >
          <div className="mb-5 text-xs uppercase tracking-wide text-faint">
            Published goals ahead
          </div>
          <GoalsAhead goals={goals} />
        </div>
      )}
    </Tile>
  );
}

/* Alerts ------------------------------------------------------------- */

function Alerts({ items, note }: { items: AlertItem[]; note?: string }) {
  const open = items.length;
  return (
    <Tile
      title="Community alerts"
      meta={
        open ? (
          <span className="text-down">{open} open</span>
        ) : toneFor(note) ? null : (
          <span className="text-up">All clear</span>
        )
      }
      className="flex-1"
    >
      {open === 0 ? (
        <Empty tone={toneFor(note)}>
          {note || "Nothing reported by the community or the project."}
        </Empty>
      ) : (
        <ul className="space-y-5">
          {items.map((a) => {
            const confirmed = a.verification.status === "verified";
            return (
              <li key={a.id}>
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${a.severity === "high" ? "bg-down" : a.severity === "medium" ? "bg-warn" : "bg-muted"}`}
                  />
                  <span
                    className={
                      a.severity === "high"
                        ? "text-down"
                        : a.severity === "medium"
                          ? "text-warn"
                          : "text-muted"
                    }
                  >
                    {a.severity}
                  </span>
                  {a.category && (
                    <span className="text-faint">· {a.category}</span>
                  )}
                  <span className="text-faint">· {shortDate(a.date)}</span>
                  <span className="text-faint">
                    · <AlertOwner id={a.sourceUrl || a.id} />
                  </span>
                  {a.sourceUrl && (
                    <a
                      href={a.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto normal-case tracking-normal text-faint hover:text-ink"
                    >
                      Source ↗
                    </a>
                  )}
                </div>
                <div className="mt-1.5 text-sm leading-snug">{a.title}</div>
                {a.verification.status !== "aggregated" && (
                  <div className="mt-2">
                    <VerificationBadge v={a.verification} />
                  </div>
                )}
                {a.body && (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {a.body}
                  </p>
                )}
                {!confirmed && a.verification.status !== "aggregated" && (
                  <p className="mt-2 text-[11px] leading-relaxed text-warn">
                    Unconfirmed report. Don&apos;t act on this alone.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {open > 0 && (
        <p className="mt-auto pt-6 text-[11px] leading-relaxed text-faint">
          Submitted by DeFiants and verified by our admin team (the AI team).
          Always do your own due diligence: check the source before you act.
          Alerts drop off after 30 days.
        </p>
      )}
    </Tile>
  );
}
