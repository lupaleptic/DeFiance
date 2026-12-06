import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { Members } from "@/components/dashboard/admin/members";

export const metadata: Metadata = { title: "DeFiants" };

export default function MembersPage() {
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="DeFiants">
        Everyone on DeFiance by number, with their tier and role. Promote or move people down, appoint admins and suspend accounts.
        Every change is kept on the record.
      </PageHeader>
      <Members />
    </GodModeGate>
  );
}
