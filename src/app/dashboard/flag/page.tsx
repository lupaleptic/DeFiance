import type { Metadata } from "next";
import { Suspense } from "react";
import { FlagForm } from "@/components/dashboard/flag-form";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "Flag a risk" };

export default function FlagPage() {
  return (
    <>
      <PageHeader eyebrow="Your work" title="Flag a risk">
        Seen something wrong with a project? Flag it here. The AI team verifies
        the sources and the information, then it goes on Community alerts with
        your DeFiant number.
      </PageHeader>
      <Suspense>
        <FlagForm />
      </Suspense>
    </>
  );
}
