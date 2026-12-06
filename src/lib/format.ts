import type { ChainId } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** 12 / 02 / 26 — the style used across the design. Always UTC so server and client agree. */
export function shortDate(iso: string) {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(d.getUTCFullYear()).slice(2);
  return `${dd} / ${mm} / ${yy}`;
}

export function longDate(iso: string) {
  const d = new Date(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function weekday(iso: string) {
  return DAYS[new Date(iso).getUTCDay()];
}

export function timeUTC(iso: string) {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function relativeDays(from: string, to: string) {
  const d = daysBetween(from, to);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}

export function compact(n: number) {
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${trim(n / 1e12)}T`;
  if (abs >= 1e9) return `${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${trim(n / 1e3)}K`;
  return String(n);
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "");
}

export function usd(n: number) {
  if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(3)}`;
  return `$${n.toFixed(4)}`;
}

export function grouped(n: number) {
  return n.toLocaleString("en-US");
}

export function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export const chains: Record<ChainId, { name: string; color: string; explorer: (a: string) => string }> = {
  ethereum: { name: "Ethereum", color: "#8a92b2", explorer: (a) => `https://etherscan.io/address/${a}` },
  arbitrum: { name: "Arbitrum", color: "#2d9cdb", explorer: (a) => `https://arbiscan.io/address/${a}` },
  base: { name: "Base", color: "#2f6bff", explorer: (a) => `https://basescan.org/address/${a}` },
  optimism: { name: "Optimism", color: "#ff0420", explorer: (a) => `https://optimistic.etherscan.io/address/${a}` },
  bnb: { name: "BNB Chain", color: "#f3ba2f", explorer: (a) => `https://bscscan.com/address/${a}` },
  polygon: { name: "Polygon", color: "#8247e5", explorer: (a) => `https://polygonscan.com/address/${a}` },
  solana: { name: "Solana", color: "#14f195", explorer: (a) => `https://solscan.io/account/${a}` },
  avalanche: { name: "Avalanche", color: "#e84142", explorer: (a) => `https://snowtrace.io/address/${a}` },
};
