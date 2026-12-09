import type { Metadata } from "next";
import { getProjects } from "@/lib/projects";
import { allCommunityAlerts } from "@/lib/real-data";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { AlertsAdmin } from "@/components/dashboard/admin/alerts";

export const metadata: Metadata = { title: "Community alerts" };

export default async function AlertsAdminPage() {
  const names = Object.fromEntries(
    (await getProjects()).map((p) => [p.slug, p.name]),
  );
  const alerts = allCommunityAlerts().map((a) => ({
    id: a.id,
    slug: a.slug,
    date: a.date,
    category: a.category,
    severity: a.severity,
    title: a.title,
  }));
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="Community alerts">
        Flags from DeFiants wait here for the AI team to verify the sources and
        the information. Every alert is linked to a DeFiant: change who with the
        menu on each row.
      </PageHeader>
      <AlertsAdmin alerts={alerts} names={names} />
    </GodModeGate>
  );
}
