import { projects as sampleProjects } from "./mock-data";
import { realProjects } from "./real-data";
import type { Project } from "./types";

/** The fictional, fully populated project that shows every section of the design. */
const demo: Project = { ...sampleProjects[0], demo: true };

/** Swap these for database queries once the backend exists. */
export async function getProjects(): Promise<Project[]> {
  return realProjects;
}

export async function getProject(slug: string): Promise<Project | undefined> {
  return slug === demo.slug ? demo : realProjects.find((p) => p.slug === slug);
}

/** Every page that should be prerendered, including the demo. */
export async function getAllSlugs(): Promise<string[]> {
  return [...realProjects.map((p) => p.slug), demo.slug];
}

export const demoSlug = demo.slug;
export { marketSnapshot } from "./real-data";
