"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { AvatarOption } from "@/lib/avatars";
import type { QueueProject } from "@/lib/dashboard";
import { myName } from "@/lib/me";
import { Avatar, AvatarProvider } from "./avatar";
import { QueueProvider } from "./queue-context";
import { rankLabel } from "@/lib/ranks";
import { canUseGodMode, ROLE_NAMES, useDashboard, useMe } from "./store";
import { useProjectTasks } from "./tasks";

interface NavItem {
  href: string;
  label: string;
  count?: number;
}

/** The dashboard frame: a sidebar that sorts everything into sections, and the page beside it. */
export function DashboardShell({
  queue,
  avatars,
  children,
}: {
  queue: QueueProject[];
  avatars: AvatarOption[];
  children: ReactNode;
}) {
  return (
    <QueueProvider queue={queue}>
      <AvatarProvider options={avatars}>
        <div className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
          <div className="grid grid-cols-1 gap-8 pt-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
            <Sidebar />
            <div className="min-w-0">
              <p className="mb-8 border border-[#c056ff]/30 bg-[#c056ff]/[0.06] px-5 py-2.5 text-xs leading-relaxed text-[#d68cff]">
                Preview. Everything you do here is saved in this browser until
                member accounts go live.
              </p>
              {children}
            </div>
          </div>
        </div>
      </AvatarProvider>
    </QueueProvider>
  );
}

function Sidebar() {
  const pathname = usePathname().replace(/\/$/, "");
  const { members, risks = [] } = useDashboard();
  const me = useMe();
  const tasks = useProjectTasks();
  const pendingProjects = tasks.filter((t) => t.pending > 0).length;

  const groups: {
    title: string;
    heading?: boolean;
    god?: boolean;
    items: NavItem[];
  }[] = [
    {
      title: "My work",
      // Overview and Task center sit at the top without a heading.
      heading: false,
      items: [
        { href: "/dashboard", label: "Overview" },
        {
          href: "/dashboard/tasks",
          label: "Task center",
          count: pendingProjects,
        },
        { href: "/dashboard/flag", label: "Flag a risk" },
      ],
    },
    {
      title: "Account",
      items: [{ href: "/dashboard/profile", label: "Profile & avatar" }],
    },
  ];
  if (canUseGodMode(me)) {
    groups.push({
      title: "God mode",
      god: true,
      items: [
        {
          href: "/dashboard/admin/members",
          label: "DeFiants",
          count: members.length,
        },
        {
          href: "/dashboard/admin/squad",
          label: "Special Squad",
          count: members.filter((m) => m.squad).length || undefined,
        },
        { href: "/dashboard/admin/listings", label: "Listings" },
        {
          href: "/dashboard/admin/alerts",
          label: "Community alerts",
          count:
            risks.filter((r) => (r.status ?? "pending") === "pending").length ||
            undefined,
        },
        { href: "/dashboard/admin/data", label: "Aggregated data" },
      ],
    });
  }

  return (
    <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
      <Link
        href="/dashboard/profile"
        className="flex items-center gap-3 border border-line bg-panel p-4 hover:border-line-strong"
      >
        <Avatar
          id={me.avatar}
          tier={me.tier}
          size={44}
          label={`#${me.number}`}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm">{myName(me.number)}</span>
          <span className="block text-xs text-muted">
            {rankLabel(me.tier)} · {ROLE_NAMES[me.role]}
          </span>
        </span>
      </Link>

      {/* Phones and tablets: one scrollable row. Desktop: grouped list. */}
      <nav aria-label="Dashboard" className="mt-4 lg:mt-6">
        <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:hidden">
          {groups.flatMap((g) =>
            g.items.map((item) => (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs ${
                    pathname === item.href
                      ? "bg-ink text-bg"
                      : g.god
                        ? "bg-[#c056ff]/12 text-[#d68cff]"
                        : "bg-chip text-ink/80"
                  }`}
                >
                  {item.label}
                  {item.count !== undefined && (
                    <span className="tabular-nums opacity-60">
                      {item.count}
                    </span>
                  )}
                </Link>
              </li>
            )),
          )}
        </ul>

        <div className="hidden space-y-7 lg:block">
          {groups.map((g) => (
            <div key={g.title}>
              {g.heading !== false && (
                <div
                  className={`mb-2 px-3 text-[11px] uppercase tracking-[0.18em] ${g.god ? "text-[#c056ff]" : "text-faint"}`}
                >
                  {g.title}
                </div>
              )}
              <ul className="space-y-0.5">
                {g.items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm transition ${
                          active
                            ? "bg-chip text-ink"
                            : "text-ink/70 hover:bg-chip/60 hover:text-ink"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${active ? (g.god ? "bg-[#c056ff]" : "bg-ink") : "bg-transparent"}`}
                          />
                          {item.label}
                        </span>
                        {item.count !== undefined && (
                          <span className="text-xs tabular-nums text-faint">
                            {item.count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </aside>
  );
}
