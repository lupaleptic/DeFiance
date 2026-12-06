import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { SpecialSquad } from "@/components/dashboard/admin/squad";

export const metadata: Metadata = { title: "Special Squad" };

export default function SquadPage() {
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="Special Squad">
        Your squad of DeFiants. See each member&apos;s rank and role, change them, open their profile and follow their activity.
      </PageHeader>
      <SpecialSquad />
    </GodModeGate>
  );
}
