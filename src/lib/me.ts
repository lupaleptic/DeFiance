/**
 * The signed-in DeFiant. Until member accounts exist, the preview is always
 * DeFiant #1, the founder, who holds every tier.
 */
export const ME = {
  number: 1,
  tiers: ["Securer", "Analyst", "Steward"] as const,
  joined: "2026-11-01",
};

export const defiantName = (n: number) => `DeFiant #${n}`;
