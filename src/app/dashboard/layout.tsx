import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getProjects } from "@/lib/projects";
import { buildQueue } from "@/lib/dashboard";
import { avatarOptions } from "@/lib/avatars.server";
import { DashboardShell } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Dashboard · DeFiance" } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const queue = buildQueue(await getProjects());
  return (
    <DashboardShell queue={queue} avatars={avatarOptions()}>
      {children}
    </DashboardShell>
  );
}
