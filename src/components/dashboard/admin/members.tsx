"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { CopyButton } from "@/components/project/copy-button";
import { defiantName, ME } from "@/lib/me";
import { rankLabel } from "@/lib/ranks";
import { Avatar, TIER_COLOR } from "../avatar";
import { TeamEmblem } from "@/components/team-emblem";
import {
  changeMember,
  inviteMember,
  removeInvite,
  ROLE_NAMES,
  useDashboard,
  useMe,
  type MemberRecord,
  type Role,
  type TierLevel,
} from "../store";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const STATUS_STYLE = { active: "text-up", invited: "text-warn", suspended: "text-down" } as const;
const STATUS_NAME = { active: "Active", invited: "Invited", suspended: "Suspended" } as const;

export function Members() {
  const { members, checks, drafts } = useDashboard();
  const me = useMe();
  const founder = me.role === "founder";
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<"all" | TierLevel>("all");
  const [role, setRole] = useState<"all" | Role>("all");
  const [open, setOpen] = useState<number | null>(null);
  const [inviting, setInviting] = useState(false);

  const list = useMemo(
    () =>
      members
        .filter((m) => (tier === "all" || m.tier === tier) && (role === "all" || m.role === role))
        .filter((m) => !query.trim() || String(m.number).includes(query.replace(/\D/g, "")))
        .sort((a, b) => a.number - b.number),
    [members, tier, role, query],
  );

  /** What the signed-in DeFiant may do to this member. Founders can't be changed; only the founder appoints admins. */
  const may = (m: MemberRecord) => {
    const self = m.number === me.number;
    const protectedRow = m.role === "founder" || (m.role === "admin" && !founder);
    return {
      tier: !protectedRow && !self,
      admin: founder && !self && m.role !== "founder",
      suspend: !protectedRow && !self && m.status !== "invited",
    };
  };

  const counts = {
    total: members.length,
    active: members.filter((m) => m.status === "active").length,
    tiers: ([1, 2, 3] as TierLevel[]).map((t) => members.filter((m) => m.tier === t).length),
    admins: members.filter((m) => m.role === "admin" || m.role === "founder").length,
  };

  return (
    <div className="space-y-6">
      {/* Who's on DeFiance */}
      <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "DeFiants", value: counts.total, note: `${counts.active} active` },
          { label: "Rank 1", value: counts.tiers[0], note: "DeFiants", color: TIER_COLOR[1] },
          { label: "Rank 2", value: counts.tiers[1], note: "DeFiants", color: TIER_COLOR[2] },
          { label: "Rank 3", value: counts.tiers[2], note: "DeFiants", color: TIER_COLOR[3] },
          { label: "Admins", value: counts.admins, note: "Including the founder" },
          { label: "Invited", value: members.filter((m) => m.status === "invited").length, note: "Not signed up yet" },
        ].map((s) => (
          <div key={s.label} className="bg-panel p-5">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted">
              {s.color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />}
              {s.label}
            </div>
            <div className="mt-3 text-4xl font-extralight tabular-nums">{s.value}</div>
            <div className="mt-1 text-xs text-faint">{s.note}</div>
          </div>
        ))}
      </div>

      {/* Find and invite */}
      <div className="flex flex-col gap-3 border border-line bg-panel p-4 sm:flex-row sm:items-center sm:p-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find DeFiant #"
          inputMode="numeric"
          className="min-w-0 rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none sm:w-44"
        />
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value === "all" ? "all" : (Number(e.target.value) as TierLevel))}
          aria-label="Rank"
          className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none"
        >
          <option value="all">All ranks</option>
          {([1, 2, 3] as TierLevel[]).map((t) => (
            <option key={t} value={t}>
              {rankLabel(t)}
            </option>
          ))}
        </select>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as "all" | Role)}
          aria-label="Role"
          className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none"
        >
          <option value="all">All roles</option>
          <option value="founder">Founder</option>
          <option value="admin">Admins</option>
          <option value="member">Members</option>
        </select>
        <button
          type="button"
          onClick={() => setInviting((v) => !v)}
          className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90 sm:ml-auto"
        >
          {inviting ? "Close" : "Invite a DeFiant"}
        </button>
      </div>

      {inviting && <InviteForm founder={founder} />}

      {/* Everyone */}
      <div className="border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint">
                <th className="px-5 py-3 font-normal">DeFiant</th>
                <th className="px-3 py-3 font-normal">Rank</th>
                <th className="px-3 py-3 font-normal">Role</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-3 py-3 font-normal">Joined</th>
                <th className="px-3 py-3 text-right font-normal">Checks</th>
                <th className="px-3 py-3 text-right font-normal">Reports</th>
                <th className="px-5 py-3 text-right font-normal">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((m) => {
                const can = may(m);
                const self = m.number === me.number;
                return (
                  <Fragment key={m.number}>
                    <tr className={m.status === "suspended" ? "opacity-60" : undefined}>
                      <td className="px-5 py-3">
                        <button type="button" onClick={() => setOpen(open === m.number ? null : m.number)} className="flex items-center gap-3 text-left">
                          <Avatar id={m.avatar} tier={m.tier} size={32} label={`#${m.number}`} />
                          <span>
                            <span className="block">
                              {defiantName(m.number)}
                              {m.squad && <TeamEmblem className="ml-1.5" />}
                            </span>
                            <span className="block text-[11px] text-faint">{self ? "You" : open === m.number ? "Hide history" : "History"}</span>
                          </span>
                        </button>
                        <div className="mt-1 flex items-center gap-2 pl-11 text-[11px]">
                          <Link href={`/dashboard/admin/member?n=${m.number}`} className="text-muted hover:text-ink">
                            Profile
                          </Link>
                          {m.squad && <span className="text-[#d6b25e]">Special Squad</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_COLOR[m.tier] }} />
                          <span className="w-14">{rankLabel(m.tier)}</span>
                          {can.tier && (
                            <span className="flex gap-1">
                              <button
                                type="button"
                                disabled={m.tier === 3}
                                onClick={() => changeMember(m.number, { tier: (m.tier + 1) as TierLevel }, `Promoted to ${rankLabel(m.tier + 1)}`)}
                                className="rounded bg-chip px-2 py-0.5 text-xs text-up hover:bg-line disabled:opacity-30"
                                title="Promote"
                                aria-label={`Promote ${defiantName(m.number)}`}
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={m.tier === 1}
                                onClick={() => changeMember(m.number, { tier: (m.tier - 1) as TierLevel }, `Moved down to ${rankLabel(m.tier - 1)}`)}
                                className="rounded bg-chip px-2 py-0.5 text-xs text-down hover:bg-line disabled:opacity-30"
                                title="Demote"
                                aria-label={`Demote ${defiantName(m.number)}`}
                              >
                                ▼
                              </button>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className={m.role === "member" ? "text-ink/70" : "text-[#d68cff]"}>{ROLE_NAMES[m.role]}</span>
                          {can.admin && (
                            <button
                              type="button"
                              onClick={() => {
                                if (m.role === "admin" && !window.confirm(`Remove admin rights from ${defiantName(m.number)}?`)) return;
                                changeMember(m.number, { role: m.role === "admin" ? "member" : "admin" }, m.role === "admin" ? "Admin rights removed" : "Made an admin");
                              }}
                              className="rounded bg-chip px-2 py-0.5 text-[11px] text-ink/70 hover:bg-line"
                            >
                              {m.role === "admin" ? "Remove admin" : "Make admin"}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className={`px-3 py-3 ${STATUS_STYLE[m.status]}`}>{STATUS_NAME[m.status]}</td>
                      <td className="px-3 py-3 text-muted">{day(m.joined)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{self ? Object.keys(checks).length : 0}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{self ? drafts.length : 0}</td>
                      <td className="px-5 py-3 text-right">
                        {m.status === "invited" ? (
                          <button type="button" onClick={() => removeInvite(m.number)} className="text-xs text-faint hover:text-down">
                            Cancel invite
                          </button>
                        ) : can.suspend ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (m.status === "active" && !window.confirm(`Suspend ${defiantName(m.number)}? Their checks stop counting.`)) return;
                              changeMember(m.number, { status: m.status === "active" ? "suspended" : "active" }, m.status === "active" ? "Suspended" : "Restored");
                            }}
                            className={`text-xs ${m.status === "active" ? "text-faint hover:text-down" : "text-muted hover:text-up"}`}
                          >
                            {m.status === "active" ? "Suspend" : "Restore"}
                          </button>
                        ) : (
                          <span className="text-xs text-faint">{m.role === "founder" ? "Protected" : "—"}</span>
                        )}
                      </td>
                    </tr>
                    {open === m.number && (
                      <tr>
                        <td colSpan={8} className="bg-bg/60 px-5 py-4">
                          <div className="text-[11px] uppercase tracking-wider text-faint">On the record</div>
                          <ul className="mt-2 space-y-1.5 text-xs">
                            {m.history.map((h, i) => (
                              <li key={i} className="flex flex-wrap gap-x-3">
                                <span className="tabular-nums text-faint">{day(h.at)}</span>
                                <span className="text-ink/80">{h.text}</span>
                                <span className="text-faint">by {defiantName(h.by)}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {list.length === 0 && <p className="px-5 py-8 text-sm text-muted">No DeFiant matches.</p>}
        <p className="border-t border-line px-5 py-4 text-xs leading-relaxed text-faint">
          Everyone who signs up appears here with their number. Until accounts go live, only you and the people you invite are
          listed, and changes are saved in this browser. Every change is kept on the record.
        </p>
      </div>
    </div>
  );
}

function InviteForm({ founder }: { founder: boolean }) {
  const [tier, setTier] = useState<TierLevel>(1);
  const [admin, setAdmin] = useState(false);
  const [made, setMade] = useState<number | null>(null);
  const base = typeof window === "undefined" ? "" : `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;

  return (
    <div className="border border-line bg-panel p-5 sm:p-6">
      <h3 className="text-lg font-light uppercase tracking-wide">Invite a DeFiant</h3>
      <p className="mt-1 text-sm text-muted">Give someone their number and starting rank before they join, e.g. a teammate.</p>
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end">
        <label className="grid gap-2 text-xs text-muted">
          Starting rank
          <select
            value={tier}
            onChange={(e) => setTier(Number(e.target.value) as TierLevel)}
            className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:outline-none"
          >
            {([1, 2, 3] as TierLevel[]).map((t) => (
              <option key={t} value={t}>
                {rankLabel(t)}
              </option>
            ))}
          </select>
        </label>
        {founder && (
          <label className="flex items-center gap-2 pb-2 text-sm text-ink/80">
            <input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} className="accent-[#c056ff]" />
            Make them an admin
          </label>
        )}
        <button
          type="button"
          onClick={() => setMade(inviteMember(tier, admin ? "admin" : "member"))}
          className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90"
        >
          Create invite
        </button>
      </div>
      {made !== null && (
        <div className="mt-5 rounded-md bg-chip p-4 text-sm">
          <div>
            {defiantName(made)} is reserved at {rankLabel(tier)}
            {admin ? ", admin" : ""}.
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="break-all font-mono text-xs text-muted">{`${base}/?invite=${made}`}</span>
            <CopyButton value={`${base}/?invite=${made}`} label="Copy invite link" />
          </div>
          <p className="mt-2 text-xs text-faint">Invite links start working when accounts go live.</p>
        </div>
      )}
      {!founder && <p className="mt-3 text-xs text-faint">Only the founder ({defiantName(ME.number)}) can appoint admins.</p>}
    </div>
  );
}
