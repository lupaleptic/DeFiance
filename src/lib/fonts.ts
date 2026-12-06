import { Geist, Geist_Mono, Inter_Tight, Manrope, Onest, Sora, Space_Grotesk } from "next/font/google";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/* Candidate typefaces, loaded on demand for the font preview. */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], preload: false });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], preload: false });
const sora = Sora({ variable: "--font-sora", subsets: ["latin"], preload: false });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"], preload: false });
const onest = Onest({ variable: "--font-onest", subsets: ["latin"], preload: false });

export interface FontOption {
  id: string;
  name: string;
  cssVar: string;
  className: string;
  lightest: number;
  pitch: string;
  feel: string;
}

export const fontOptions: FontOption[] = [
  {
    id: "inter-tight",
    name: "Inter Tight",
    cssVar: "--font-inter-tight",
    className: interTight.variable,
    lightest: 100,
    pitch: "Recommended",
    feel: "Swiss and neutral, closest to the Orion reference. Tight spacing makes the big numbers and uppercase headings look sharp. Reads as serious finance.",
  },
  {
    id: "manrope",
    name: "Manrope",
    cssVar: "--font-manrope",
    className: manrope.variable,
    lightest: 200,
    pitch: "Friendly and modern",
    feel: "Rounded geometric shapes, very clean in light weights. Common in fintech; approachable without losing precision.",
  },
  {
    id: "sora",
    name: "Sora",
    cssVar: "--font-sora",
    className: sora.variable,
    lightest: 100,
    pitch: "Most crypto-native",
    feel: "Wide, technical and futuristic. Designed for a Web3 brand. Strong personality, so it carries a lot of the brand by itself.",
  },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    cssVar: "--font-space-grotesk",
    className: spaceGrotesk.variable,
    lightest: 300,
    pitch: "Most character",
    feel: "Quirky letterforms with a tech edge. Distinctive in headlines, but no ultra-light weight, so the big numbers get heavier.",
  },
  {
    id: "onest",
    name: "Onest",
    cssVar: "--font-onest",
    className: onest.variable,
    lightest: 100,
    pitch: "Calm and readable",
    feel: "A quiet grotesk with open shapes. Very easy to read in long Pulse Reports and small labels; less loud in headlines.",
  },
];

export const fontVariables = [geistSans.variable, geistMono.variable, ...fontOptions.map((f) => f.className)].join(" ");
