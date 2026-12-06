"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Design-time font preview. `?font=<id>` (or a choice remembered for this
 * tab) swaps the site's sans-serif font so it can be judged on real pages.
 */
const names: Record<string, string> = {
  "inter-tight": "Inter Tight",
  manrope: "Manrope",
  sora: "Sora",
  "space-grotesk": "Space Grotesk",
  onest: "Onest",
};

function apply(id: string | null) {
  const root = document.documentElement;
  if (id && names[id]) root.style.setProperty("--font-geist-sans", `var(--font-${id})`);
  else root.style.removeProperty("--font-geist-sans");
}

export function FontPreview() {
  const [font, setFont] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("font");
    let id: string | null = fromUrl;
    try {
      if (fromUrl) sessionStorage.setItem("defiance-font", fromUrl);
      else id = sessionStorage.getItem("defiance-font");
    } catch {
      /* storage unavailable */
    }
    apply(id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only state after each navigation
    setFont(id && names[id] ? id : null);
  }, [pathname]);

  if (!font) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-line-strong bg-chip/95 px-4 py-2 text-xs shadow-xl backdrop-blur">
      <span className="text-muted">Previewing</span>
      <span className="text-ink">{names[font]}</span>
      <button
        type="button"
        className="rounded-full bg-line px-3 py-1 text-ink/80 hover:text-ink"
        onClick={() => {
          try {
            sessionStorage.removeItem("defiance-font");
          } catch {}
          apply(null);
          setFont(null);
        }}
      >
        Back to Geist
      </button>
    </div>
  );
}
