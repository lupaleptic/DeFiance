"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { defiantName } from "@/lib/me";
import { rankedTitle } from "@/lib/ranks";
import { Avatar, useAvatars } from "../avatar";
import { TeamEmblem } from "@/components/team-emblem";
import { ROLE_NAMES, setSquad, useDashboard, type HistoryEntry } from "../store";
import { RankControl, RoleControl, STATUS_NAME, STATUS_STYLE, StatusAction, useMay } from "./controls";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** One DeFiant's profile, as god mode sees it: who they are, controls, and everything they've done. */
export function MemberProfile() {
  const n = Number(useSearchParams().get("n"));
  const { members, checks, drafts } = useDashboard();
  const may = useMay();
  const avatars = useAvatars();
  const m = members.find((x) => x.number === n);

  if (!m)
    return (
      <div className="border border-line bg-panel p-8 text-sm text-muted">
        No DeFiant #{Number.isFinite(n) ? n : "?"} on record.{" "}
        <Link href="/dashboard/admin/members" className="text-ink underline-offset-4 hover:underline">
          All DeFiants
        </Link>
      </div>
    );

  const can = may(m);
  // Checks and drafts are recorded per account; until accounts go live only yours are in this browser.
  const own: HistoryEntry[] = can.self
    ? [
        ...Object.entries(checks).map(([id, c]) => ({ at: c.at, by: m.number, text: `Checked ${id.split(":").slice(1).join(" ") || id}: ${c.verdict}` })),
        ...drafts.map((d) => ({ at: d.savedAt, by: m.number, text: `Pulse Report draft: ${d.title || d.project}` })),
      ]
    : [];
  const activity = [...m.history, ...own].sort((a, b) => (a.at < b.at ? 1 : -1));
  const character = avatars.find((o) => o.id === m.avatar);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="flex min-w-0 flex-col items-center border border-line bg-panel p-8 text-center xl:col-span-4">
        <Avatar id={m.avatar} tier={m.tier} size={128} label={`#${m.number}`} />
        <div className="mt-6 text-2xl font-light uppercase tracking-wide">
          {defiantName(m.number)}
          {m.squad && <TeamEmblem className="ml-2" />}
        </div>
        <div className="mt-1 text-sm text-muted">
          {m.squad ? "Special Squad" : rankedTitle(m.tier)} · {ROLE_NAMES[m.role]}
        </div>
        {m.squad && (
          <p className="mt-3 text-xs text-muted">
            <TeamEmblem className="mr-1" /> Special Squad · belongs to the DeFiance team
          </p>
        )}
        <dl className="mt-8 w-full divide-y divide-line border-t border-line text-left text-sm">
          <Row label="Status">
            <span className={STATUS_STYLE[m.status]}>{STATUS_NAME[m.status]}</span>
          </Row>
          <Row label="Member since">{day(m.joined)}</Row>
          <Row label="Character">{character ? character.name : "None picked"}</Row>
          <Row label="Checks">{can.self ? Object.keys(checks).length : 0}</Row>
          <Row label="Pulse Reports">{can.self ? drafts.length : 0}</Row>
        </dl>
      </div>

      <div className="min-w-0 space-y-6 xl:col-span-8">
        <div className="border border-line bg-panel p-5 sm:p-6">
          <h2 className="text-lg font-light uppercase tracking-wide">Manage</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Rank">
              <RankControl m={m} editable={can.tier} />
            </Field>
            <Field label="Role">
              <RoleControl m={m} editable={can.role} />
            </Field>
            <Field label="Status">
              <StatusAction m={m} editable={can.suspend} />
            </Field>
            <Field label="Special Squad">
              {can.squad ? (
                <button type="button" onClick={() => setSquad(m.number, !m.squad)} className="rounded bg-chip px-3 py-1 text-xs text-ink/80 hover:bg-line">
                  {m.squad ? "Remove from squad" : "Add to squad"}
                </button>
              ) : (
                <span className="text-xs text-faint">{m.squad ? "In the squad" : "—"}</span>
              )}
            </Field>
          </div>
        </div>

        <div className="border border-line bg-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-lg font-light uppercase tracking-wide">Activity</h2>
            <span className="text-xs text-faint">{activity.length} on the record</span>
          </div>
          <ol className="mt-5 space-y-4 border-l border-line pl-5">
            {activity.map((h, i) => (
              <li key={i} className="relative text-sm">
                <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-line-strong" />
                <div className="text-ink/85">{h.text}</div>
                <div className="mt-0.5 text-xs text-faint">
                  {day(h.at)}, {time(h.at)} UTC{h.by !== m.number ? ` · by ${defiantName(h.by)}` : ""}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs leading-relaxed text-faint">
            Rank, role, status and squad changes are recorded here now. Checks and Pulse Reports join the timeline as they happen, once
            accounts are live.
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-xs uppercase tracking-wider text-muted">{label}</div>
      {children}
    </div>
  );
}
