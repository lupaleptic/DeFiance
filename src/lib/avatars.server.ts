import { existsSync } from "node:fs";
import path from "node:path";
import { AVATAR_EXTENSIONS, AVATAR_SLOTS, type AvatarOption } from "./avatars";

/** Finds which characters have art in public/avatars, at build time. */
export function avatarOptions(): AvatarOption[] {
  const dir = path.join(process.cwd(), "public", "avatars");
  return AVATAR_SLOTS.map((slot) => {
    const ext = AVATAR_EXTENSIONS.find((e) => existsSync(path.join(dir, `${slot.id}.${e}`)));
    return { ...slot, src: ext ? `/avatars/${slot.id}.${ext}` : null };
  });
}
