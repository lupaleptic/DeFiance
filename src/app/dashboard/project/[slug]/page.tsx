import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject, getProjects } from "@/lib/projects";
import { voteProject } from "@/lib/report-votes";
import { ProjectWorkspace } from "@/components/dashboard/project-workspace";

export async function generateStaticParams() {
  return (await getProjects()).filter((p) => !p.demo).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/dashboard/project/[slug]">): Promise<Metadata> {
  const project = await getProject((await params).slug);
  return { title: project ? `${project.name} tasks` : "Project tasks" };
}

/** Everything a project needs from you, in one place. */
export default async function ProjectTasksPage({ params }: PageProps<"/dashboard/project/[slug]">) {
  const project = await getProject((await params).slug);
  if (!project || project.demo) notFound();
  return <ProjectWorkspace slug={project.slug} voting={voteProject(project)} />;
}
