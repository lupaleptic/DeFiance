import rawReport from "@/data/link-report.json";

/**
 * Links the weekly link check (scripts/check-links.mjs) found broken: 404/410,
 * or a host that no longer exists. They're left off the site until the data
 * that holds them is collected again. Links a site merely blocks robots from
 * are kept.
 */
const report = rawReport as unknown as { problems: { url: string; result: string }[] };
const broken = new Set(report.problems.filter((p) => p.result === "broken").map((p) => p.url));

export const isBroken = (url: string | null | undefined) => !!url && broken.has(url);
export const working = <T extends { url: string }>(items: T[]) => items.filter((i) => !broken.has(i.url));
