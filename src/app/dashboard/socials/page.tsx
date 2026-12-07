import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { CheckFlow } from "@/components/dashboard/check-flow";

export const metadata: Metadata = { title: "Social accounts" };

export default function SocialsPage() {
  return (
    <>
      <PageHeader eyebrow="Validate" title="Social accounts">
        Check each account is the real one: the project&apos;s official website has to link to exactly this handle. Fake accounts
        are how most scams start.
      </PageHeader>
      <Suspense>
        <CheckFlow kind="account" />
      </Suspense>
    </>
  );
}
