import type { ReactNode } from "react";
import type {
  AlertItem,
  AnnouncementItem,
  EventItem,
  FeedItem,
  MarketData,
  MilestoneItem,
  UnlockItem,
} from "@/lib/types";
import { compact, daysBetween, longDate, shortDate, timeUTC } from "@/lib/format";
import { AccountIcon } from "../icons";
import { VerificationBadge } from "../ui";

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
    <div className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
        {meta && <div className="text-xs text-muted">{meta}</div>}
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="my-auto py-6 text-sm text-muted">{children}</p>;
}

export function HappeningBento({
  items,
  asOf,
  ticker,
  market,
}: {
  items: FeedItem[];
  asOf: string;
  ticker: string;
  market: MarketData;
}) {
  const now = Date.parse(asOf);
  const future = (i: FeedItem) => Date.parse(i.date) > now;
  const byDate = (a: FeedItem, b: FeedItem) => Date.parse(a.date) - Date.parse(b.date);

  const upcoming = items.filter((i) => future(i) && (i.type === "event" || i.type === "unlock")).sort(byDate) as (
    | EventItem
    | UnlockItem
  )[];
  const unlocks = items.filter((i): i is UnlockItem => i.type === "unlock" && future(i)).sort(byDate);
  const milestones = items.filter((i): i is MilestoneItem => i.type === "milestone");
  const announcements = items
    .filter((i): i is AnnouncementItem => i.type === "announcement")
    .sort((a, b) => byDate(b, a));
  const alerts = items.filter((i): i is AlertItem => i.type === "alert").sort((a, b) => byDate(b, a));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <NextUp items={upcoming} asOf={asOf} ticker={ticker} className="lg:col-span-5" />
      <Unlocks unlocks={unlocks} asOf={asOf} ticker={ticker} market={market} className="lg:col-span-7" />
      <Roadmap milestones={milestones} className="lg:col-span-4" />
      <Announcements items={announcements} className="lg:col-span-5" />
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-3">
        <Alerts items={alerts} />
        <div className="border border-line bg-panel p-6">
          <h3 className="text-sm font-semibold">Know something we don&apos;t?</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Add a milestone, unlock, AMA or warning sign. It goes live once other members confirm it.
          </p>
          <button type="button" className="mt-4 w-full rounded-md bg-chip py-2 text-sm hover:bg-line">
            Submit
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
  className,
}: {
  items: (EventItem | UnlockItem)[];
  asOf: string;
  ticker: string;
  className: string;
}) {
  const [next, ...later] = items;
  if (!next) {
    return (
      <Tile title="Next up" className={className}>
        <Empty>No scheduled events or unlocks.</Empty>
      </Tile>
    );
  }
  const days = daysBetween(asOf, next.date);
  return (
    <Tile title="Next up" meta={<VerificationBadge v={next.verification} />} className={className}>
      <div className="flex items-end gap-4">
        <span className="text-[6.5rem] font-extralight leading-[0.8] tracking-tighter sm:text-[8rem]">
          {Math.max(0, days)}
        </span>
        <span className="pb-1 text-2xl font-light text-muted">{days === 1 ? "day" : "days"}</span>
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
      </div>
      {later.length > 0 && (
        <div className="mt-auto pt-8">
        <ul className="divide-y divide-line border-t border-line pt-1">
          {later.slice(0, 3).map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="mr-3 text-muted">{shortDate(i.date)}</span>
                {i.title}
              </span>
              <span className="shrink-0 text-xs text-muted">{i.type === "event" ? i.kind : "Unlock"}</span>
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
  className,
}: {
  unlocks: UnlockItem[];
  asOf: string;
  ticker: string;
  market: MarketData;
  className: string;
}) {
  const circulating = Math.round((market.marketCap / market.fdv) * 100);
  const upcomingPct = unlocks.reduce((n, u) => n + u.percentOfSupply, 0);
  const max = Math.max(...unlocks.map((u) => u.percentOfSupply), 1);
  const next = unlocks[0];

  return (
    <Tile title="Token unlocks" meta={unlocks.length ? `${upcomingPct.toFixed(1)}% of supply scheduled` : undefined} className={className}>
      <div className="grid gap-8 sm:grid-cols-[auto_1fr] sm:items-end">
        {next ? (
          <div>
            <div className="text-xs text-muted">Next unlock · in {daysBetween(asOf, next.date)} days</div>
            <div className="mt-1 text-5xl font-light tracking-tight text-warn sm:text-6xl">
              {compact(next.amount)} <span className="text-2xl text-ink">{ticker}</span>
            </div>
            <div className="mt-1 text-sm text-muted">
              {next.percentOfSupply}% of supply · {next.recipient}
            </div>
          </div>
        ) : (
          <Empty>No unlocks scheduled.</Empty>
        )}
        <div>
          <div className="flex justify-between text-xs text-muted">
            <span>
              Circulating <span className="text-ink">{circulating}%</span>
            </span>
            <span>Locked {100 - circulating}%</span>
          </div>
          <div className="mt-2 flex h-2 w-full overflow-hidden bg-line">
            <div className="bg-ink" style={{ width: `${circulating}%` }} />
            <div className="bg-warn/80" style={{ width: `${Math.min(upcomingPct, 100 - circulating)}%` }} title="Unlocking soon" />
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-faint">
            <span className="h-1.5 w-1.5 bg-warn/80" /> unlocking in the schedule below
          </div>
        </div>
      </div>

      {unlocks.length > 0 && (
        <ul className="mt-8 space-y-3">
          {unlocks.map((u) => (
            <li key={u.id} className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-3 text-sm sm:grid-cols-[84px_150px_minmax(0,1fr)_auto] sm:gap-4">
              <span className="whitespace-nowrap text-muted">{shortDate(u.date)}</span>
              <span className="hidden truncate sm:block">{u.recipient}</span>
              <span className="flex min-w-0 items-center gap-3">
                <span className="h-1.5 shrink bg-warn" style={{ width: `${(u.percentOfSupply / max) * 100}%`, minWidth: 6 }} />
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

function Roadmap({ milestones, className }: { milestones: MilestoneItem[]; className: string }) {
  const delivered = milestones.filter((m) => m.status === "delivered").length;
  const missed = milestones.filter((m) => m.status === "missed").length;
  const delays = milestones.reduce((n, m) => n + m.delays, 0);
  const due = delivered + missed;
  const order = { "in-progress": 0, upcoming: 1, missed: 2, delivered: 3 };
  const sorted = [...milestones].sort((a, b) => order[a.status] - order[b.status]);

  return (
    <Tile title="Roadmap" meta="Promised vs. delivered" className={className}>
      {milestones.length === 0 ? (
        <Empty>No roadmap tracked yet.</Empty>
      ) : (
        <>
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-6xl font-extralight leading-none">{due ? `${Math.round((delivered / due) * 100)}%` : "–"}</div>
              <div className="mt-2 text-xs text-muted">of due milestones delivered</div>
            </div>
            <div className="text-right text-xs text-muted">
              <div>
                <span className="text-up">{delivered}</span> delivered · <span className="text-down">{missed}</span> missed
              </div>
              <div className={delays ? "text-warn" : ""}>{delays} deadline moves</div>
            </div>
          </div>
          <ol className="mt-8 space-y-5 border-l border-line pl-5">
            {sorted.map((m) => {
              const s = msStatus[m.status];
              return (
                <li key={m.id} className="relative">
                  <span className={`absolute -left-[24.5px] top-1.5 h-2 w-2 rounded-full ring-4 ring-panel ${s.dot}`} />
                  <div className="text-sm">{m.title}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    <span className={s.cls}>{s.text}</span> · promised {shortDate(m.promisedFor)}
                    {m.delays > 0 && <span className="text-warn"> · moved {m.delays}×</span>}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Tile>
  );
}

/* Announcements ------------------------------------------------------ */

function Announcements({ items, className }: { items: AnnouncementItem[]; className: string }) {
  return (
    <Tile title="Announcements" meta="From verified official channels" className={className}>
      {items.length === 0 ? (
        <Empty>No announcements yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {items.slice(0, 4).map((a) => (
            <li key={a.id} className="grid grid-cols-[28px_1fr] gap-3 py-4 first:pt-0">
              <span className="mt-0.5 text-ink/80">
                {a.source === "telegram" || a.source === "x" ? (
                  <AccountIcon kind={a.source} className="h-4 w-4" />
                ) : (
                  <span className="mt-1.5 block h-2 w-2 rounded-full bg-ink/60" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <a
                    href={a.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-sm hover:underline"
                  >
                    {a.title}
                  </a>
                  <span className="shrink-0 text-xs text-muted">{shortDate(a.date)}</span>
                </div>
                {a.body && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{a.body}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* Alerts ------------------------------------------------------------- */

function Alerts({ items }: { items: AlertItem[] }) {
  const open = items.length;
  return (
    <Tile
      title="Alerts"
      meta={open ? <span className="text-down">{open} open</span> : <span className="text-up">All clear</span>}
      className="flex-1"
    >
      {open === 0 ? (
        <Empty>Nothing flagged by on-chain monitoring or the community.</Empty>
      ) : (
        <ul className="space-y-5">
          {items.map((a) => {
            const confirmed = a.verification.status === "verified";
            return (
              <li key={a.id}>
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-down" />
                  <span className="text-down">{a.severity}</span>
                  <span className="text-faint">· {shortDate(a.date)}</span>
                </div>
                <div className="mt-1.5 text-sm leading-snug">{a.title}</div>
                <div className="mt-2">
                  <VerificationBadge v={a.verification} />
                </div>
                {!confirmed && (
                  <p className="mt-2 text-[11px] leading-relaxed text-warn">
                    Detected automatically, awaiting community review. Don&apos;t act on this alone.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Tile>
  );
}
