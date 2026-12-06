import type { ReactNode } from "react";
import type { ProjectProfile } from "@/lib/types";
import { longDate } from "@/lib/format";

function Tile({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}>
      <h3 className="mb-6 text-lg font-light uppercase tracking-wide">{title}</h3>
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

const STATUS = {
  delivered: { dot: "bg-up", text: "Delivered", cls: "text-up" },
  "in-progress": { dot: "bg-warn", text: "In progress", cls: "text-warn" },
  planned: { dot: "bg-line-strong", text: "Planned", cls: "text-muted" },
} as const;

const SHADES = ["bg-ink/80", "bg-ink/60", "bg-ink/45", "bg-ink/32", "bg-ink/22", "bg-ink/15", "bg-ink/10", "bg-ink/6"];

/** Team, token, roadmap and risks from the researched profile. */
export function ProjectProfileSection({ profile }: { profile: ProjectProfile }) {
  const { team, supply } = profile;
  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Tile title="Team">
          <dl className="space-y-5">
            {profile.launched && <Fact label="Launched">{month(profile.launched)}</Fact>}
            {profile.organization && <Fact label="Behind it">{profile.organization}</Fact>}
            {team.people.length > 0 && (
              <Fact label="Key people">
                <ul className="space-y-1">
                  {team.people.map((p) => (
                    <li key={p.name}>
                      {p.name} <span className="text-muted">· {p.role}</span>
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            {team.summary && <Fact label={team.anonymous ? "Anonymous team" : "Who runs it"}>{team.summary}</Fact>}
          </dl>
        </Tile>

        <Tile title="Token">
          <dl className="space-y-5">
            {profile.tokenUse.length > 0 && (
              <Fact label="Used for">
                <ul className="list-disc space-y-1 pl-4">
                  {profile.tokenUse.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </Fact>
            )}
            {supply.summary && <Fact label="Supply">{supply.summary}</Fact>}
            {supply.distribution.length > 0 && (
              <Fact label="Initial distribution">
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-chip">
                  {supply.distribution.map((d, i) => (
                    <span key={d.group} className={SHADES[i % SHADES.length]} style={{ width: `${d.percent}%` }} />
                  ))}
                </div>
                <ul className="mt-3 space-y-1">
                  {supply.distribution.map((d, i) => (
                    <li key={d.group} className="flex items-center justify-between gap-4">
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${SHADES[i % SHADES.length]}`} aria-hidden />
                        {d.group}
                      </span>
                      <span className="text-muted">{d.percent}%</span>
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            {supply.concentration && <Fact label="Concentration">{supply.concentration}</Fact>}
          </dl>
        </Tile>

        <Tile title="Roadmap ahead">
          {profile.roadmap.length === 0 ? (
            <p className="text-sm text-muted">The project doesn&apos;t publish a roadmap.</p>
          ) : (
            <ol className="relative ml-1 space-y-5 border-l border-line pl-5">
              {profile.roadmap.map((r) => {
                const s = STATUS[r.status] ?? STATUS.planned;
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
          )}
        </Tile>
      </div>

      {(profile.risks.length > 0 || profile.audits.length > 0) && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {profile.risks.length > 0 && (
            <Tile title="Risks to know" className="lg:col-span-2">
              <ul className="space-y-3 text-sm leading-relaxed text-ink/85">
                {profile.risks.map((r) => (
                  <li key={r} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </Tile>
          )}
          <Tile title="Audits" className={profile.risks.length > 0 ? "" : "lg:col-span-3"}>
            {profile.audits.length === 0 ? (
              <p className="text-sm text-muted">No published audits found.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {profile.audits.map((a) => (
                  <li key={`${a.firm}-${a.date}`} className="flex justify-between gap-4">
                    <span>{a.firm}</span>
                    <span className="text-muted">{a.date ? month(a.date) : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </Tile>
        </div>
      )}

      <p className="mt-4 text-xs text-muted">
        Researched {longDate(profile.researchedAt)} with AI tools from public information. Collected automatically, awaiting validation.
      </p>
    </>
  );
}
