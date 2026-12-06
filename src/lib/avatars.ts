/**
 * Profile characters, grouped by rank. A DeFiant can pick any character from
 * their own rank or below.
 *
 * To add the art: put an image in public/avatars/ named after the slot id,
 * e.g. public/avatars/rank1-1.png (.png, .webp, .jpg or .svg). Slots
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
const RANKS = [1, 2, 3] as const;

export const AVATAR_SLOTS: AvatarSlot[] = RANKS.flatMap((tier) =>
  Array.from({ length: PER_TIER }, (_, i) => ({ id: `rank${tier}-${i + 1}`, tier, name: `Character ${i + 1}` })),
);

export const AVATAR_EXTENSIONS = ["png", "webp", "jpg", "svg"];
