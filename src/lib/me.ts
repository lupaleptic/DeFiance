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

/**
 * Guest preview (share links): set NEXT_PUBLIC_GUEST_NAME at build time to show
 * the viewer under that name as a regular member, without God mode.
 */
export const GUEST_NAME = process.env.NEXT_PUBLIC_GUEST_NAME ?? "";
export const myName = (n: number) => GUEST_NAME || defiantName(n);
