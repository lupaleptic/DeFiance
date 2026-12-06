import type { Metadata } from "next";
import { getProjects } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/page-header";
import { ReportComposer } from "@/components/dashboard/report-composer";

export const metadata: Metadata = { title: "Pulse Reports" };

export default async function ReportsPage() {
  const options = (await getProjects()).filter((p) => !p.demo).map((p) => ({ slug: p.slug, name: p.name, ticker: p.ticker }));
  return (
    <>
      <PageHeader eyebrow="Rank 2+" title="Pulse Reports">
        Your take on a project, with a score out of 10. Reports aren&apos;t verified; members can flag them, and your track record
        weights your score.
      </PageHeader>
      <ReportComposer projects={options} />
    </>
  );
}
