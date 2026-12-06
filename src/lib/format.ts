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

type ChainStyle = { name: string; color: string; explorer?: (a: string) => string };

export const chains: Record<string, ChainStyle> = {
  ethereum: { name: "Ethereum", color: "#8a92b2", explorer: (a) => `https://etherscan.io/address/${a}` },
  arbitrum: { name: "Arbitrum", color: "#2d9cdb", explorer: (a) => `https://arbiscan.io/address/${a}` },
  base: { name: "Base", color: "#2f6bff", explorer: (a) => `https://basescan.org/address/${a}` },
  optimism: { name: "Optimism", color: "#ff0420", explorer: (a) => `https://optimistic.etherscan.io/address/${a}` },
  bnb: { name: "BNB Chain", color: "#f3ba2f", explorer: (a) => `https://bscscan.com/address/${a}` },
  polygon: { name: "Polygon", color: "#8247e5", explorer: (a) => `https://polygonscan.com/address/${a}` },
  solana: { name: "Solana", color: "#14f195", explorer: (a) => `https://solscan.io/account/${a}` },
  avalanche: { name: "Avalanche", color: "#e84142", explorer: (a) => `https://snowtrace.io/address/${a}` },
  tron: { name: "Tron", color: "#ff060a", explorer: (a) => `https://tronscan.org/#/address/${a}` },
  bitcoin: { name: "Bitcoin", color: "#f7931a", explorer: (a) => `https://mempool.space/address/${a}` },
  litecoin: { name: "Litecoin", color: "#bfbbbb", explorer: (a) => `https://litecoinspace.org/address/${a}` },
  dogecoin: { name: "Dogecoin", color: "#c2a633", explorer: (a) => `https://blockchair.com/dogecoin/address/${a}` },
  "bitcoin-cash": { name: "Bitcoin Cash", color: "#0ac18e", explorer: (a) => `https://blockchair.com/bitcoin-cash/address/${a}` },
  xrp: { name: "XRP Ledger", color: "#d9d9d9", explorer: (a) => `https://livenet.xrpl.org/accounts/${a}` },
  cardano: { name: "Cardano", color: "#0033ad", explorer: (a) => `https://cardanoscan.io/address/${a}` },
  sui: { name: "Sui", color: "#4da2ff", explorer: (a) => `https://suivision.xyz/coin/${a}` },
  ton: { name: "TON", color: "#0098ea", explorer: (a) => `https://tonviewer.com/${a}` },
  hyperevm: { name: "HyperEVM", color: "#97fce4", explorer: (a) => `https://hyperevmscan.io/address/${a}` },
  sonic: { name: "Sonic", color: "#fe9a4c", explorer: (a) => `https://sonicscan.org/address/${a}` },
  berachain: { name: "Berachain", color: "#a0522d", explorer: (a) => `https://berascan.com/address/${a}` },
  aptos: { name: "Aptos", color: "#d9d9d9", explorer: (a) => `https://explorer.aptoslabs.com/coin/${a}` },
  near: { name: "NEAR", color: "#d9d9d9", explorer: (a) => `https://nearblocks.io/address/${a}` },
  stellar: { name: "Stellar", color: "#d9d9d9", explorer: (a) => `https://stellar.expert/explorer/public/search?term=${a}` },
  linea: { name: "Linea", color: "#61dfff", explorer: (a) => `https://lineascan.build/address/${a}` },
  zksync: { name: "zkSync", color: "#8c8dfc", explorer: (a) => `https://explorer.zksync.io/address/${a}` },
  mantle: { name: "Mantle", color: "#65b3ae", explorer: (a) => `https://mantlescan.xyz/address/${a}` },
  sei: { name: "Sei", color: "#9b1c2e", explorer: (a) => `https://seitrace.com/address/${a}` },
  monad: { name: "Monad", color: "#836ef9", explorer: (a) => `https://monadscan.com/address/${a}` },
  blast: { name: "Blast", color: "#fcfc03", explorer: (a) => `https://blastscan.io/address/${a}` },
  scroll: { name: "Scroll", color: "#ffeeda", explorer: (a) => `https://scrollscan.com/address/${a}` },
  gnosis: { name: "Gnosis", color: "#3e6957", explorer: (a) => `https://gnosisscan.io/address/${a}` },
  unichain: { name: "Unichain", color: "#f50db4", explorer: (a) => `https://uniscan.xyz/address/${a}` },
  celo: { name: "Celo", color: "#fcff52", explorer: (a) => `https://celoscan.io/address/${a}` },
  cronos: { name: "Cronos", color: "#002d74", explorer: (a) => `https://cronoscan.com/address/${a}` },
  moonbeam: { name: "Moonbeam", color: "#e1147b", explorer: (a) => `https://moonscan.io/address/${a}` },
  moonriver: { name: "Moonriver", color: "#f2b705", explorer: (a) => `https://moonriver.moonscan.io/address/${a}` },
  opbnb: { name: "opBNB", color: "#f3ba2f", explorer: (a) => `https://opbnb.bscscan.com/address/${a}` },
  "polygon-zkevm": { name: "Polygon zkEVM", color: "#8247e5", explorer: (a) => `https://zkevm.polygonscan.com/address/${a}` },
  taiko: { name: "Taiko", color: "#e81899", explorer: (a) => `https://taikoscan.io/address/${a}` },
  fraxtal: { name: "Fraxtal", color: "#9a9a9a", explorer: (a) => `https://fraxscan.com/address/${a}` },
  "world-chain": { name: "World Chain", color: "#bdbdbd", explorer: (a) => `https://worldscan.org/address/${a}` },
  abstract: { name: "Abstract", color: "#41f09c", explorer: (a) => `https://abscan.org/address/${a}` },
  apechain: { name: "ApeChain", color: "#0054fa", explorer: (a) => `https://apescan.io/address/${a}` },
  starknet: { name: "Starknet", color: "#ec796b", explorer: (a) => `https://voyager.online/contract/${a}` },
  mode: { name: "Mode", color: "#dffe00", explorer: (a) => `https://explorer.mode.network/address/${a}` },
  "metis-andromeda": { name: "Metis", color: "#00dacc", explorer: (a) => `https://andromeda-explorer.metis.io/address/${a}` },
  rootstock: { name: "Rootstock", color: "#ff9100", explorer: (a) => `https://explorer.rootstock.io/address/${a}` },
  "x-layer": { name: "X Layer", color: "#cfcfcf", explorer: (a) => `https://www.oklink.com/xlayer/address/${a}` },
};

const titleCase = (s: string) => s.replace(/(^|[-_ ])(\w)/g, (_m, sep: string, c: string) => (sep ? " " : "") + c.toUpperCase());

/** Style for any chain key; unknown chains get a neutral style and no explorer link. */
export function chainInfo(id: ChainId): ChainStyle {
  return chains[id] ?? { name: titleCase(id), color: "#6b6b6b" };
}

/** Price with sensible precision, including sub-cent meme prices. */
export function price(n: number) {
  if (n >= 1) return usd(n);
  if (n === 0) return "$0";
  const digits = Math.max(4, -Math.floor(Math.log10(n)) + 3);
  return `$${n.toFixed(Math.min(digits, 12))}`;
}
