import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { CheckFlow } from "@/components/dashboard/check-flow";

export const metadata: Metadata = { title: "Contract addresses" };

export default function ContractsPage() {
  return (
    <>
      <PageHeader eyebrow="Validate" title="Contract addresses">
        A blind check: you find the address on the project&apos;s own site, paste it, and only then see whether it matches what we
        collected. An address goes live once 5 DeFiants match it.
      </PageHeader>
      <Suspense>
        <CheckFlow kind="contract" />
      </Suspense>
    </>
  );
}
