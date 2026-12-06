import { projects } from "./mock-data";
import type { Project } from "./types";

/** Swap these for database queries once the backend exists. */
export async function getProjects(): Promise<Project[]> {
  return projects;
}

export async function getProject(slug: string): Promise<Project | undefined> {
  return projects.find((p) => p.slug === slug);
}

export { recentActivity, topValidators } from "./mock-data";
export type { ActivityItem, ValidatorStat } from "./mock-data";
