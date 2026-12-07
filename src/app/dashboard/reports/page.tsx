import type { Metadata } from "next";
import { Suspense } from "react";
import { getProjects } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/page-header";
import { ReportComposer } from "@/components/dashboard/report-composer";
import {
  ReportVoting,
  type VoteProject,
} from "@/components/dashboard/report-voting";
import { voteProject } from "@/lib/report-votes";

export const metadata: Metadata = { title: "Pulse Reports" };

export default async function ReportsPage() {
  const projects = (await getProjects()).filter((p) => !p.demo);
  const options = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
  }));
  const voting: VoteProject[] = projects.map(voteProject);
  return (
    <>
      <PageHeader eyebrow="Rank 2+" title="Pulse Reports">
        Your take on a project, with a score out of 10. Reports aren&apos;t
        verified; members can flag them, and your track record weights your
        score.
      </PageHeader>
      <Suspense>
        <ReportComposer projects={options} voting={voting} />
      </Suspense>
      <ReportVoting projects={voting} />
    </>
  );
}
