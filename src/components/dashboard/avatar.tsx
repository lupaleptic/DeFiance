"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AvatarOption } from "@/lib/avatars";

const AvatarContext = createContext<AvatarOption[]>([]);

export function AvatarProvider({ options, children }: { options: AvatarOption[]; children: ReactNode }) {
  return <AvatarContext.Provider value={options}>{children}</AvatarContext.Provider>;
}

export const useAvatars = () => useContext(AvatarContext);

/** Colour of each tier, used for avatar rings and placeholders. */
export const TIER_COLOR: Record<1 | 2 | 3, string> = { 1: "#1fe07a", 2: "#6c8cff", 3: "#c056ff" };

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * A member's picture: their chosen character, or a placeholder in their
 * tier's colour until they pick one (or until the art exists).
 */
export function Avatar({
  id,
  tier,
  size = 40,
  label,
}: {
  id: string | null;
  tier: 1 | 2 | 3;
  size?: number;
  /** Shown inside the placeholder, e.g. "#1" or "S1". */
  label?: string;
}) {
  const options = useAvatars();
  const option = id ? options.find((o) => o.id === id) : undefined;
  const color = TIER_COLOR[(option?.tier ?? tier) as 1 | 2 | 3];
  const style = { width: size, height: size, boxShadow: `0 0 0 1.5px ${color}66` };

  if (option?.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`${base}${option.src}`} alt="" style={style} className="shrink-0 rounded-full bg-chip object-cover" />;
  }
  return (
    <span
      aria-hidden
      style={{ ...style, background: `radial-gradient(circle at 30% 25%, ${color}55, ${color}14 60%, #141414)` }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-light text-ink/90"
    >
      <span style={{ fontSize: Math.max(10, size * 0.32) }}>{label ?? ""}</span>
    </span>
  );
}
