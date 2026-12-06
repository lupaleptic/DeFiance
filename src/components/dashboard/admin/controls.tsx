"use client";

/** Rank, role and status controls shared by the god mode tables and member profiles. */
import { defiantName } from "@/lib/me";
import { rankLabel } from "@/lib/ranks";
import { TIER_COLOR } from "../avatar";
import { TeamEmblem } from "@/components/team-emblem";
import { changeMember, removeInvite, ROLE_NAMES, useMe, type MemberRecord, type TierLevel } from "../store";

/** What the signed-in DeFiant may do to this member. Founders can't be changed; only the founder appoints admins. */
export function useMay() {
  const me = useMe();
  const founder = me.role === "founder";
  return (m: MemberRecord) => {
    const self = m.number === me.number;
    const protectedRow = m.role === "founder" || (m.role === "admin" && !founder);
    return {
      self,
      tier: !protectedRow && !self,
      role: founder && !self && m.role !== "founder",
      suspend: !protectedRow && !self && m.status !== "invited",
      squad: !protectedRow && !self,
    };
  };
}

export const STATUS_STYLE = { active: "text-up", invited: "text-warn", suspended: "text-down" } as const;
export const STATUS_NAME = { active: "Active", invited: "Invited", suspended: "Suspended" } as const;

export function RankControl({ m, editable }: { m: MemberRecord; editable: boolean }) {
  // The Special Squad has no rank to move up or down.
  if (m.squad)
    return (
      <span className="flex items-center gap-1.5 whitespace-nowrap text-[#d6b25e]">
        <TeamEmblem /> Special Squad
      </span>
    );
  return (
    <div className="flex items-center gap-2">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_COLOR[m.tier] }} />
      <span className="w-14 whitespace-nowrap">{rankLabel(m.tier)}</span>
      {editable && (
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
  );
}

export function RoleControl({ m, editable }: { m: MemberRecord; editable: boolean }) {
  if (!editable) return <span className={m.role === "member" ? "text-ink/70" : "text-[#d68cff]"}>{ROLE_NAMES[m.role]}</span>;
  return (
    <select
      value={m.role}
      aria-label={`Role of ${defiantName(m.number)}`}
      onChange={(e) => {
        const role = e.target.value as "admin" | "member";
        if (role === "member" && !window.confirm(`Remove admin rights from ${defiantName(m.number)}?`)) return;
        changeMember(m.number, { role }, role === "admin" ? "Made an admin" : "Admin rights removed");
      }}
      className={`rounded-md border border-line bg-bg px-2 py-1 text-xs focus:outline-none ${m.role === "admin" ? "text-[#d68cff]" : "text-ink/80"}`}
    >
      <option value="member">Member</option>
      <option value="admin">Admin</option>
    </select>
  );
}

export function StatusAction({ m, editable }: { m: MemberRecord; editable: boolean }) {
  if (m.status === "invited")
    return (
      <button type="button" onClick={() => removeInvite(m.number)} className="text-xs text-faint hover:text-down">
        Cancel invite
      </button>
    );
  if (!editable) return <span className="text-xs text-faint">{m.role === "founder" ? "Protected" : "—"}</span>;
  return (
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
  );
}
