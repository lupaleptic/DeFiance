"use client";

import { useState } from "react";

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((c) => /\p{L}/u.test(c))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

/** Round avatar: the person's X profile picture when they have one, otherwise their initials. */
export function PersonAvatar({ name, x }: { name: string; x?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-chip text-sm font-medium tracking-wide text-ink/80">
      {initials(name)}
      {x && !failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://unavatar.io/x/${x}?fallback=false`}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}
