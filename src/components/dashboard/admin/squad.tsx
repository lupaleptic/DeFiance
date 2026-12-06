"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { defiantName } from "@/lib/me";
import { rankLabel } from "@/lib/ranks";
import { Avatar, TIER_COLOR } from "../avatar";
import { TeamEmblem } from "@/components/team-emblem";
import { inviteMembers, lastActivity, outOfRange, renumberSquad, setSquad, SQUAD_RANGE, useDashboard, useMe, type Role, type TierLevel } from "../store";
import { RankControl, RoleControl, STATUS_NAME, STATUS_STYLE, StatusAction, useMay } from "./controls";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const SQUAD_SIZE = 100;
const [LOW, HIGH] = SQUAD_RANGE;

export function SpecialSquad() {
  const { members, checks, drafts } = useDashboard();
  const me = useMe();
  const may = useMay();
  const founder = me.role === "founder";
  const squad = useMemo(() => members.filter((m) => m.squad).sort((a, b) => a.number - b.number), [members]);
  const others = members.filter((m) => !m.squad && may(m).squad);
  const [query, setQuery] = useState("");
  const [rank, setRank] = useState<"all" | TierLevel>("all");
  const [role, setRole] = useState<"all" | Role>("all");
  const [addCount, setAddCount] = useState(SQUAD_SIZE);
  const [addRank, setAddRank] = useState<TierLevel>(1);
  const [addRole, setAddRole] = useState<Role>("member");
  const [move, setMove] = useState("");

  const misplaced = outOfRange(members);
  const freeInRange = HIGH - LOW + 1 - members.filter((m) => m.number >= LOW && m.number <= HIGH).length;

  const list = squad
    .filter((m) => (rank === "all" || m.tier === rank) && (role === "all" || m.role === role))
    .filter((m) => !query.trim() || String(m.number).includes(query.replace(/\D/g, "")));

  const stats = [
    { label: "Special Squad", value: squad.length, note: `${squad.filter((m) => m.status === "active").length} active` },
    ...([1, 2, 3] as TierLevel[]).map((t) => ({ label: rankLabel(t), value: squad.filter((m) => m.tier === t).length, note: "In the squad", color: TIER_COLOR[t] })),
    { label: "Admins", value: squad.filter((m) => m.role === "admin").length, note: "In the squad" },
    { label: "Invited", value: squad.filter((m) => m.status === "invited").length, note: "Not signed up yet" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className="bg-panel p-5">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted">
              {"color" in s && s.color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />}
              {s.label}
            </div>
            <div className="mt-3 text-4xl font-extralight tabular-nums">{s.value}</div>
            <div className="mt-1 text-xs text-faint">{s.note}</div>
          </div>
        ))}
      </div>

      {misplaced.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-warn/40 bg-warn/10 px-5 py-4 text-sm">
          <p className="text-warn">
            {misplaced.length} squad {misplaced.length === 1 ? "member has a number" : "members have numbers"} outside #{LOW}–#{HIGH}. Shuffling
            gives every squad member who hasn&apos;t joined yet a random number in that range.
          </p>
          <button type="button" onClick={renumberSquad} className="rounded-md bg-ink px-4 py-2 text-bg hover:bg-ink/90">
            Shuffle squad numbers
          </button>
        </div>
      )}

      {/* Add members */}
      <div className="grid gap-6 border border-line bg-panel p-5 sm:p-6 lg:grid-cols-2">
        <div>
          <h3 className="text-lg font-light uppercase tracking-wide">Add to the squad</h3>
          <p className="mt-1 text-sm text-muted">
            Each gets a random free number between #{LOW} and #{HIGH} ({freeInRange} left), so the low numbers stay free. Each one is a
            normal DeFiant profile.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="grid gap-2 text-xs text-muted">
              How many
              <input
                type="number"
                min={1}
                max={SQUAD_SIZE}
                value={addCount}
                onChange={(e) => setAddCount(Math.max(1, Math.min(SQUAD_SIZE, Number(e.target.value) || 1)))}
                className="w-24 rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none"
              />
            </label>
            <label className="grid gap-2 text-xs text-muted">
              Rank
              <select value={addRank} onChange={(e) => setAddRank(Number(e.target.value) as TierLevel)} className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none">
                {([1, 2, 3] as TierLevel[]).map((t) => (
                  <option key={t} value={t}>
                    {rankLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            {founder && (
              <label className="grid gap-2 text-xs text-muted">
                Role
                <select value={addRole} onChange={(e) => setAddRole(e.target.value as Role)} className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            )}
            <button
              type="button"
              disabled={freeInRange === 0}
              onClick={() => inviteMembers(Math.min(addCount, freeInRange), addRank, founder ? addRole : "member", true)}
              className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90 disabled:opacity-40"
            >
              Add {Math.min(addCount, freeInRange)}
            </button>
          </div>
        </div>
        <div>
          <h3 className="text-lg font-light uppercase tracking-wide">Move a DeFiant in</h3>
          <p className="mt-1 text-sm text-muted">Someone already on DeFiance joins the squad and keeps their rank and record.</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <select value={move} onChange={(e) => setMove(e.target.value)} aria-label="DeFiant to add" className="min-w-0 rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none">
              <option value="">{others.length ? "Pick a DeFiant" : "No one else to add"}</option>
              {others.map((m) => (
                <option key={m.number} value={m.number}>
                  {defiantName(m.number)} · {rankLabel(m.tier)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!move}
              onClick={() => {
                setSquad(Number(move), true);
                setMove("");
              }}
              className="rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line disabled:opacity-40"
            >
              Add to squad
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 border border-line bg-panel p-4 sm:flex-row sm:items-center sm:p-5">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find DeFiant #" inputMode="numeric" className="min-w-0 rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none sm:w-44" />
        <select value={rank} onChange={(e) => setRank(e.target.value === "all" ? "all" : (Number(e.target.value) as TierLevel))} aria-label="Rank" className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none">
          <option value="all">All ranks</option>
          {([1, 2, 3] as TierLevel[]).map((t) => (
            <option key={t} value={t}>
              {rankLabel(t)}
            </option>
          ))}
        </select>
        <select value={role} onChange={(e) => setRole(e.target.value as "all" | Role)} aria-label="Role" className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none">
          <option value="all">All roles</option>
          <option value="admin">Admins</option>
          <option value="member">Members</option>
        </select>
        <span className="text-xs text-faint sm:ml-auto">
          {list.length} of {squad.length}
        </span>
      </div>

      {/* The squad */}
      <div className="border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint">
                <th className="px-5 py-3 font-normal">DeFiant</th>
                <th className="px-3 py-3 font-normal">Rank</th>
                <th className="px-3 py-3 font-normal">Role</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-3 py-3 font-normal">Latest activity</th>
                <th className="px-3 py-3 text-right font-normal">Checks</th>
                <th className="px-3 py-3 text-right font-normal">Reports</th>
                <th className="px-5 py-3 text-right font-normal">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((m) => {
                const can = may(m);
                const last = lastActivity(m);
                return (
                  <tr key={m.number} className={m.status === "suspended" ? "opacity-60" : undefined}>
                    <td className="px-5 py-3">
                      <Link href={`/dashboard/admin/member?n=${m.number}`} className="flex items-center gap-3 hover:text-ink">
                        <Avatar id={m.avatar} tier={m.tier} size={32} label={`#${m.number}`} />
                        <span>
                          <span className="block">
                            {defiantName(m.number)}
                            <TeamEmblem className="ml-1.5" />
                          </span>
                          <span className="block text-[11px] text-faint">Profile & activity</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <RankControl m={m} editable={can.tier} />
                    </td>
                    <td className="px-3 py-3">
                      <RoleControl m={m} editable={can.role} />
                    </td>
                    <td className={`px-3 py-3 ${STATUS_STYLE[m.status]}`}>{STATUS_NAME[m.status]}</td>
                    <td className="max-w-[16rem] px-3 py-3 text-xs">
                      {last ? (
                        <>
                          <span className="block truncate text-ink/80">{last.text}</span>
                          <span className="text-faint">{day(last.at)}</span>
                        </>
                      ) : (
                        <span className="text-faint">Nothing yet</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{can.self ? Object.keys(checks).length : 0}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{can.self ? drafts.length : 0}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex justify-end gap-4">
                        <StatusAction m={m} editable={can.suspend} />
                        {can.squad && m.status !== "invited" && (
                          <button type="button" onClick={() => setSquad(m.number, false)} className="text-xs text-faint hover:text-ink">
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {squad.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted">No one in the Special Squad yet. Add {SQUAD_SIZE} above, or move DeFiants in.</p>
        ) : (
          list.length === 0 && <p className="px-5 py-8 text-sm text-muted">No squad member matches.</p>
        )}
        <p className="border-t border-line px-5 py-4 text-xs leading-relaxed text-faint">
          Squad members are normal DeFiants: same ranks, same blind checks, same rules. Their activity shows what they actually do once
          their accounts are live. Until then, changes are saved in this browser and every change is kept on the record.
        </p>
      </div>
    </div>
  );
}
