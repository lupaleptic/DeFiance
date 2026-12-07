/**
 * Everyone on DeFiance is a DeFiant, shown only by number. DeFiants are
 * ranked: everyone starts at Rank 1 and moves up. Ranks have numbers, not
 * names.
 */
export type Rank = 1 | 2 | 3;

export const RANKS: { rank: Rank; can: string }[] = [
  { rank: 1, can: "Validates contract addresses and official accounts, blind and independently." },
  { rank: 2, can: "Also writes Pulse Reports. Reports aren't verified; anyone can flag them." },
  { rank: 3, can: "Also lists and delists projects. Listing a scam costs reputation." },
];

/** "Rank 2" */
export const rankLabel = (r: number) => `Rank ${r}`;
/** "Rank 2 DeFiant" */
export const rankedTitle = (r: number) => `Rank ${r} DeFiant`;

/**
 * What it takes to move up. Validations count only checks you've finished;
 * Pulse Reports open at Rank 2, so Rank 3 also asks for reports.
 */
export const RANK_UP: Record<2 | 3, { validations: number; reports: number; days: number }> = {
  2: { validations: 50, reports: 0, days: 14 },
  3: { validations: 250, reports: 20, days: 60 },
};

export interface RankProgress {
  next: 2 | 3;
  need: { validations: number; reports: number; days: number };
  have: { validations: number; reports: number; days: number };
  /** Rough days left at your current pace, or null when you haven't started. */
  eta: number | null;
}

/**
 * How far you are from the next rank. `pace` is validations per day lately;
 * the estimate is whichever takes longer: the work or the waiting time.
 */
export function rankProgress(
  rank: Rank,
  have: { validations: number; reports: number; days: number },
  pace: { validations: number; reports: number },
): RankProgress | null {
  if (rank >= 3) return null;
  const next = (rank + 1) as 2 | 3;
  const need = RANK_UP[next];
  const left = (n: number, h: number, p: number) => (h >= n ? 0 : p > 0 ? Math.ceil((n - h) / p) : Infinity);
  const waits = [
    Math.max(0, need.days - have.days),
    left(need.validations, have.validations, pace.validations),
    left(need.reports, have.reports, pace.reports),
  ];
  const eta = Math.max(...waits);
  return { next, need, have, eta: Number.isFinite(eta) ? eta : null };
}
