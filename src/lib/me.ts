/**
 * The signed-in DeFiant. Until member accounts exist, the preview is always
 * DeFiant #1, the founder, at the top rank.
 */
export const ME = {
  number: 1,
  rank: 3 as const,
  joined: "2026-11-01",
};

export const defiantName = (n: number) => `DeFiant #${n}`;
