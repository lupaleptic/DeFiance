import type { VoteProject } from "@/components/dashboard/report-voting";
import type { Project, ReportItem } from "./types";

const excerpt = (b: string) => (b.length > 160 ? `${b.slice(0, 157).trimEnd()}…` : b);

/** A project's published Pulse Reports, newest first, shaped for voting on the best one. */
export function voteProject(p: Project): VoteProject {
  return {
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
    reports: p.feed
      .filter((i): i is ReportItem => i.type === "report")
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .map((r) => ({
        id: r.id,
        title: r.title,
        excerpt: excerpt(r.body ?? ""),
        score: r.score,
        author: r.author.handle,
        choice: Boolean(r.choice),
      })),
  };
}
