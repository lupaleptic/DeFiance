import { useId } from "react";

/**
 * The DeFiance team emblem: a gold monogram built on the D, shown at emoji
 * size next to the names of DeFiants who belong to the team (the Special
 * Squad). Hover or tap shows what it means.
 */
export function TeamEmblem({ size = "1.1em", className = "" }: { size?: number | string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const gold = `${id}-gold`, star = `${id}-star`;
  // k scales the stroke widths: 1 for the body, thinner for the highlight.
  const strokes = (k: number) => (
    <>
      {/* The O, interlaced with the D */}
      <ellipse cx="32" cy="32" rx="10" ry="20" strokeWidth={2.6 * k} />
      {/* The D: stem with curled spurs, and its bowl */}
      <path d="M21 13.5V50.5" strokeWidth={3.2 * k} />
      <path d="M12.5 16.5C15.5 12.5 18.5 12 21 13.5C23.5 12 26.5 12.5 29.5 16.5" strokeWidth={2 * k} />
      <path d="M12.5 47.5C15.5 51.5 18.5 52 21 50.5C23.5 52 26.5 51.5 29.5 47.5" strokeWidth={2 * k} />
      <path d="M21 13.5C42 13.5 53.5 21 53.5 32C53.5 43 42 50.5 21 50.5" strokeWidth={2.7 * k} />
      {/* Crossbar */}
      <path d="M14.5 32H49.5" strokeWidth={1.3 * k} />
    </>
  );
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="DeFiance team member"
      className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      data-team-emblem
    >
      <title>DeFiance team member</title>
      <defs>
        <linearGradient id={gold} gradientUnits="userSpaceOnUse" x1="18" y1="10" x2="40" y2="56">
          <stop offset="0" stopColor="#fff4c8" />
          <stop offset="0.28" stopColor="#e9c96f" />
          <stop offset="0.55" stopColor="#b98f38" />
          <stop offset="0.78" stopColor="#8a6822" />
          <stop offset="1" stopColor="#dcb95e" />
        </linearGradient>
        <radialGradient id={star} gradientUnits="userSpaceOnUse" cx="30.5" cy="29.5" r="9">
          <stop offset="0" stopColor="#fff6d2" />
          <stop offset="0.5" stopColor="#d9b55a" />
          <stop offset="1" stopColor="#8a6822" />
        </radialGradient>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Depth: a dark copy below and to the right */}
        <g stroke="#4a3610" opacity="0.45" transform="translate(0.6 0.8)">{strokes(1)}</g>
        {/* Gold body */}
        <g stroke={`url(#${gold})`}>{strokes(1)}</g>
        {/* Bevel highlight along the top-left edges */}
        <g stroke="#fff7da" opacity="0.55" transform="translate(-0.5 -0.6)">
          {strokes(0.28)}
        </g>
      </g>
      {/* Four-point star at the centre */}
      <path d="M32 25.5Q33.2 30.8 38.5 32Q33.2 33.2 32 38.5Q30.8 33.2 25.5 32Q30.8 30.8 32 25.5Z" fill="#4a3610" opacity="0.45" transform="translate(0.5 0.7)" />
      <path d="M32 25.5Q33.2 30.8 38.5 32Q33.2 33.2 32 38.5Q30.8 33.2 25.5 32Q30.8 30.8 32 25.5Z" fill={`url(#${star})`} />
      <path d="M32 29.6L33.4 32L32 34.4L30.6 32Z" fill="#6b4f17" />
    </svg>
  );
}
