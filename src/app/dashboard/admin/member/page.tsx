import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { MemberProfile } from "@/components/dashboard/admin/member-profile";

export const metadata: Metadata = { title: "DeFiant profile" };

export default function MemberPage() {
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode" title="DeFiant profile">
        Their profile as members see it, plus the controls and their full record.
      </PageHeader>
      {/* The member number is in the URL (?n=), read in the browser. */}
      <Suspense fallback={<div className="border border-line bg-panel p-8 text-sm text-muted">Loading…</div>}>
        <MemberProfile />
      </Suspense>
    </GodModeGate>
  );
}
