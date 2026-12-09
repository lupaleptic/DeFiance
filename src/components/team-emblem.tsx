import { useId } from "react";
import { GUEST_NAME } from "@/lib/me";

/**
 * The Special Squad emblem: a gold monogram built on the D, shown at emoji
 * size next to the names of DeFiants in the Special Squad, the DeFiance team.
 * Hover shows "Special Squad"; the About page and profiles say who they are.
 */
export function TeamEmblem({
  size = "1.25em",
  className = "",
}: {
  size?: number | string;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const gold = `${id}-gold`,
    star = `${id}-star`;
  // k scales the stroke widths: 1 for the body, thinner for the highlight.
  // The D's stem and a second bar, joined top and bottom by a crossed band,
  // with the O running through both.
  if (GUEST_NAME) return null;
  const strokes = (k: number) => (
    <>
      <ellipse cx="32" cy="35.5" rx="15.5" ry="20.5" strokeWidth={2.5 * k} />
      {/* The two bars, each with a fine inner line */}
      <path d="M23 7V57M41 7V57" strokeWidth={3 * k} />
      <path
        d="M26 14C27.6 24 27.6 46 26 52M38 14C36.4 24 36.4 46 38 52"
        strokeWidth={1.1 * k}
      />
      {/* Crossed bands top and bottom */}
      <path d="M20.5 7H43.5M20.5 57H43.5" strokeWidth={1.6 * k} />
      <path
        d="M23 7L41 13.5M41 7L23 13.5M23 57L41 50.5M41 57L23 50.5"
        strokeWidth={1.2 * k}
      />
    </>
  );
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="Special Squad"
      className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      data-team-emblem
    >
      <title>Special Squad</title>
      <defs>
        <linearGradient
          id={gold}
          gradientUnits="userSpaceOnUse"
          x1="20"
          y1="8"
          x2="42"
          y2="58"
        >
          <stop offset="0" stopColor="#fff4c8" />
          <stop offset="0.28" stopColor="#e9c96f" />
          <stop offset="0.55" stopColor="#b98f38" />
          <stop offset="0.78" stopColor="#8a6822" />
          <stop offset="1" stopColor="#dcb95e" />
        </linearGradient>
        <radialGradient
          id={star}
          gradientUnits="userSpaceOnUse"
          cx="31"
          cy="32"
          r="7"
        >
          <stop offset="0" stopColor="#fff6d2" />
          <stop offset="0.5" stopColor="#d9b55a" />
          <stop offset="1" stopColor="#8a6822" />
        </radialGradient>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Depth: a dark copy below and to the right */}
        <g stroke="#4a3610" opacity="0.45" transform="translate(0.6 0.8)">
          {strokes(1)}
        </g>
        {/* Gold body */}
        <g stroke={`url(#${gold})`}>{strokes(1)}</g>
        {/* Bevel highlight along the top-left edges */}
        <g stroke="#fff7da" opacity="0.55" transform="translate(-0.5 -0.6)">
          {strokes(0.28)}
        </g>
      </g>
      {/* Four-point star at the centre */}
      <path
        d="M32 28Q33 33 37 34Q33 35 32 40Q31 35 27 34Q31 33 32 28Z"
        fill="#4a3610"
        opacity="0.45"
        transform="translate(0.5 0.7)"
      />
      <path
        d="M32 28Q33 33 37 34Q33 35 32 40Q31 35 27 34Q31 33 32 28Z"
        fill={`url(#${star})`}
      />
      <path d="M32 32.4L32.9 34L32 35.6L31.1 34Z" fill="#6b4f17" />
    </svg>
  );
}
