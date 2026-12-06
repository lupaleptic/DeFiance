import { Geist_Mono, Sora } from "next/font/google";

/** Site typeface. */
export const sora = Sora({ variable: "--font-sora", subsets: ["latin"] });
/** Addresses, hashes and other code-like text. */
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const fontVariables = `${sora.variable} ${geistMono.variable}`;
