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
