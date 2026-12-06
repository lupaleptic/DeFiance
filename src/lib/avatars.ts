/**
 * Profile characters, grouped by tier. A DeFiant can pick any character from
 * their own tier or below.
 *
 * To add the art: put an image in public/avatars/ named after the slot id,
 * e.g. public/avatars/securer-1.png (.png, .webp, .jpg or .svg). Slots
 * without a file show a placeholder. Rename a slot by changing its `name`.
 */
export interface AvatarSlot {
  id: string;
  tier: 1 | 2 | 3;
  name: string;
}

export interface AvatarOption extends AvatarSlot {
  /** Image path under the site root, or null until the art is added. */
  src: string | null;
}

const PER_TIER = 4;
const TIERS = [
  { tier: 1, key: "securer", label: "Securer" },
  { tier: 2, key: "analyst", label: "Analyst" },
  { tier: 3, key: "steward", label: "Steward" },
] as const;

export const AVATAR_SLOTS: AvatarSlot[] = TIERS.flatMap(({ tier, key, label }) =>
  Array.from({ length: PER_TIER }, (_, i) => ({ id: `${key}-${i + 1}`, tier, name: `${label} ${i + 1}` })),
);

export const AVATAR_EXTENSIONS = ["png", "webp", "jpg", "svg"];
