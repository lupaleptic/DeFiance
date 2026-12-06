import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { Members } from "@/components/dashboard/admin/members";

export const metadata: Metadata = { title: "DeFiants" };

export default function MembersPage() {
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="DeFiants">
        Every DeFiant by number, with their rank and role. Promote or move people down a rank, appoint admins and suspend accounts.
        Every change is kept on the record.
      </PageHeader>
      <Members />
    </GodModeGate>
  );
}
