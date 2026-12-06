import type { ReactNode } from "react";
import type { ProjectProfile } from "@/lib/types";
import { longDate } from "@/lib/format";
import { AccountIcon } from "../icons";
import { PersonAvatar } from "./person-avatar";

/*
 * Pieces of the researched profile (scripts/research-profiles.mjs), each shown
 * in the page section it belongs to: team and token use at the top, supply in
 * On-chain data, goals ahead in the Roadmap, risks and audits in Pulse.
 */

function Tile({ title, meta, children, className = "" }: { title: string; meta?: ReactNode; children: ReactNode; className?: string }) {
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

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-faint">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-ink/85">{children}</dd>
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const month = (ym: string) => (/^\d{4}-\d{2}$/.test(ym) ? `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}` : ym);

/** Small print under each piece: where it came from and that it isn't validated yet. */
export function ProfileNote({ profile }: { profile: ProjectProfile }) {
  return (
    <p className="mt-4 text-xs text-muted">
      Researched {longDate(profile.researchedAt)} with AI tools from public information. Collected automatically, awaiting validation.
    </p>
  );
}

/* Team and token use (above contract addresses) ---------------------- */

export function TeamAndToken({ profile }: { profile: ProjectProfile }) {
  const { team } = profile;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <Tile title="Team" meta={profile.launched ? `Launched ${month(profile.launched)}` : undefined} className="lg:col-span-3">
        {team.people.length > 0 && (
          <ul className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            {team.people.map((p) => (
              <li key={p.name} className="flex min-w-0 items-center gap-3">
                <PersonAvatar name={p.name} x={p.x} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="truncate">{p.name}</span>
                    {p.x && (
                      <a
                        href={`https://x.com/${p.x}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-faint hover:text-ink"
                        title={`${p.name} on X: @${p.x}`}
                      >
                        <AccountIcon kind="x" className="h-3.5 w-3.5" />
                        <span className="sr-only">{p.name} on X</span>
                      </a>
                    )}
                  </div>
                  <div className="truncate text-xs text-muted">{p.role}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <dl className={`space-y-5 ${team.people.length > 0 ? "mt-8 border-t border-line pt-6" : ""}`}>
          {profile.organization && <Fact label="Behind it">{profile.organization}</Fact>}
          {team.summary && <Fact label={team.anonymous ? "Anonymous team" : "Who runs it"}>{team.summary}</Fact>}
        </dl>
      </Tile>

      <Tile title="Token use" className="lg:col-span-2">
        {profile.tokenUse.length === 0 ? (
          <p className="text-sm text-muted">No stated use found.</p>
        ) : (
          <ul className="space-y-3 text-sm leading-relaxed text-ink/85">
            {profile.tokenUse.map((u) => (
              <li key={u} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/50" aria-hidden />
                {u}
              </li>
            ))}
          </ul>
        )}
      </Tile>
    </div>
  );
}

/* Supply and distribution (On-chain data) ---------------------------- */

/** Categorical slots in fixed order, validated for colorblind separation and 3:1 contrast on the dark panel. */
const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

export function SupplyTile({ profile, className = "" }: { profile: ProjectProfile; className?: string }) {
  const { supply } = profile;
  if (!supply.summary && supply.distribution.length === 0 && !supply.concentration) return null;
  return (
    <Tile title="Supply and distribution" className={className}>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <dl className="space-y-5">
          {supply.summary && <Fact label="Supply">{supply.summary}</Fact>}
          {supply.concentration && <Fact label="Concentration">{supply.concentration}</Fact>}
        </dl>
        {supply.distribution.length > 0 ? (
          <div>
            <div className="text-xs uppercase tracking-wide text-faint">Distribution</div>
            <div className="mt-3 flex h-2.5 w-full gap-[2px] overflow-hidden rounded">
              {supply.distribution.map((d, i) => (
                <span
                  key={d.group}
                  className="h-full first:rounded-l last:rounded-r"
                  style={{ flexGrow: d.percent, flexBasis: 0, background: SERIES[i % SERIES.length] }}
                  title={`${d.group}: ${d.percent}%`}
                />
              ))}
            </div>
            <ul className="mt-4 space-y-1.5 text-sm text-ink/85">
              {supply.distribution.map((d, i) => (
                <li key={d.group} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} aria-hidden />
                    {d.group}
                  </span>
                  <span className="text-muted">{d.percent}%</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted">No allocation breakdown: mined, fair-launched, or not published.</p>
        )}
      </div>
    </Tile>
  );
}

/* Goals ahead (inside the Roadmap tile) ------------------------------ */

const GOAL = {
  delivered: { dot: "bg-up", text: "Delivered", cls: "text-up" },
  "in-progress": { dot: "bg-warn", text: "In progress", cls: "text-warn" },
  planned: { dot: "bg-muted", text: "Planned", cls: "text-muted" },
} as const;

export function GoalsAhead({ goals }: { goals: ProjectProfile["roadmap"] }) {
  return (
    <ol className="space-y-5 border-l border-line pl-5">
      {goals.map((r) => {
        const s = GOAL[r.status] ?? GOAL.planned;
        return (
          <li key={`${r.period}-${r.goal}`} className="relative">
            <span className={`absolute -left-[24.5px] top-1.5 h-2 w-2 rounded-full ring-4 ring-panel ${s.dot}`} />
            <div className="text-sm">{r.goal}</div>
            <div className="mt-0.5 text-xs text-muted">
              <span className={s.cls}>{s.text}</span>
              {r.period && <> · {r.period}</>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* Risks and audits (Pulse, the security section) --------------------- */

export function RisksAndAudits({ profile }: { profile: ProjectProfile }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Tile title="Risks to know" className="lg:col-span-2">
        {profile.risks.length === 0 ? (
          <p className="text-sm text-muted">No structural risks recorded yet.</p>
        ) : (
          <ul className="space-y-3 text-sm leading-relaxed text-ink/85">
            {profile.risks.map((r) => (
              <li key={r} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        )}
      </Tile>
      <Tile title="Audits">
        {profile.audits.length === 0 ? (
          <p className="text-sm text-muted">No published audits found.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {profile.audits.map((a) => (
              <li key={`${a.firm}-${a.date}`} className="flex justify-between gap-4">
                <span>{a.firm}</span>
                <span className="shrink-0 text-muted">{a.date ? month(a.date) : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </Tile>
    </div>
  );
}
