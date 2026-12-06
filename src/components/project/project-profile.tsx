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

/**
 * Glass tile in DeFiance purple. `t` (0-1) is the group's share relative to
 * the largest one: bigger shares glow brighter, so size reads at a glance.
 */
function glass(t: number) {
  const a = (min: number, max: number) => (min + (max - min) * t).toFixed(2);
  return {
    background: `radial-gradient(130% 110% at 0% 0%, rgba(192,86,255,${a(0.18, 0.55)}) 0%, rgba(120,40,200,${a(0.08, 0.22)}) 38%, rgba(20,8,36,0.9) 72%), linear-gradient(160deg, #1d0b33, #0d0618)`,
    border: `1px solid rgba(214,140,255,${a(0.14, 0.55)})`,
    boxShadow: `inset 0 0 ${Math.round(14 + 26 * t)}px rgba(192,86,255,${a(0.12, 0.45)}), inset 0 1px 0 rgba(255,255,255,${a(0.06, 0.28)}), 0 0 ${Math.round(8 + 34 * t)}px rgba(192,86,255,${a(0.04, 0.3)})`,
  };
}

export function SupplyTile({ profile, className = "" }: { profile: ProjectProfile; className?: string }) {
  const { supply } = profile;
  if (!supply.summary && supply.distribution.length === 0 && !supply.concentration) return null;
  const parts = [...supply.distribution].sort((a, b) => b.percent - a.percent);
  return (
    <div className={`grid grid-cols-1 gap-6 lg:grid-cols-12 ${className}`}>
      <Tile title="Supply" className={parts.length ? "lg:col-span-5" : "lg:col-span-12"}>
        <dl className="space-y-5">
          {supply.summary && <Fact label="How it works">{supply.summary}</Fact>}
          {supply.concentration && <Fact label="Concentration">{supply.concentration}</Fact>}
          {!parts.length && <Fact label="Distribution">No allocation breakdown: mined, fair-launched, or not published.</Fact>}
        </dl>
      </Tile>

      {parts.length > 0 && (
        <Tile title="Distribution" meta="Share of the initial supply" className="lg:col-span-7">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {parts.map((d) => {
              const t = parts[0].percent ? d.percent / parts[0].percent : 0;
              return (
                <li
                  key={d.group}
                  className="relative flex aspect-square min-w-0 flex-col justify-between overflow-hidden rounded-[22px] p-4"
                  style={glass(t)}
                >
                  <span className="self-start text-[11px] tracking-wide text-white/80 [writing-mode:vertical-rl]">
                    <span className="text-white">{d.percent}%</span> of supply
                  </span>
                  <span className="flex min-w-0 items-start gap-1.5 text-[11px] leading-snug text-white/85">
                    <span className="mt-[3px] text-[8px] text-[#d68cff]" aria-hidden>
                      ▲
                    </span>
                    <span className="line-clamp-2 break-words">{d.group}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Tile>
      )}
    </div>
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
