import type { Grave, Tier } from "./types";

/** A coin counts as dead below this market cap (USD). */
export const DEAD_MARKET_CAP_USD = 5000;

export type Holding = { mint: string; balance: number; marketCap: number | null };

/** Pump.fun mints end in "pump". */
export function isPumpMint(mint: string): boolean {
  return mint.endsWith("pump");
}

/**
 * A grave is a Pump.fun coin the wallet still holds whose market cap is under $5K.
 * A coin with no market at all (null) is as dead as it gets.
 */
export function isDeadPumpBag(h: Holding): boolean {
  if (!isPumpMint(h.mint)) return false;
  if (!(h.balance > 0)) return false;
  return h.marketCap === null || h.marketCap < DEAD_MARKET_CAP_USD;
}

/** Biggest remaining bag first: the worst bag leads the list. */
export function sortWorstFirst<T extends { balance: number }>(graves: T[]): T[] {
  return [...graves].sort((a, b) => b.balance - a.balance);
}

export type Sizing = { tier: Tier; scale: number };

/**
 * Monument size by rank of remaining bag inside one cemetery:
 * top 10% get an obelisk, the next 30% a tall headstone, the rest small weathered stones.
 * `rank` is 0 for the biggest bag.
 */
export function sizeForRank(rank: number, total: number): Sizing {
  if (total <= 0) return { tier: 0, scale: 1 };
  const bigCount = Math.max(1, Math.round(total * 0.1));
  const midCount = Math.round(total * 0.3);
  if (rank < bigCount) {
    const t = bigCount > 1 ? rank / (bigCount - 1) : 0;
    return { tier: 2, scale: 1.25 - 0.35 * t };
  }
  if (rank < bigCount + midCount) {
    const t = midCount > 1 ? (rank - bigCount) / (midCount - 1) : 0;
    return { tier: 1, scale: 1.15 - 0.3 * t };
  }
  const rest = total - bigCount - midCount;
  const t = rest > 1 ? (rank - bigCount - midCount) / (rest - 1) : 0;
  return { tier: 0, scale: 1.1 - 0.4 * t };
}

export function fmtCompact(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
  if (abs >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (abs >= 1e3) return (n / 1e3).toFixed(1).replace(/\.?0+$/, "") + "K";
  if (abs >= 1) return n.toFixed(0);
  return n.toPrecision(2);
}

export function fmtMarketCap(mc: number | null): string {
  if (mc === null) return "No market left";
  return "$" + fmtCompact(mc);
}

export function shortMint(mint: string): string {
  return mint.length > 12 ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : mint;
}

export function graveSummary(g: Grave): string {
  return `${g.name} ($${g.ticker})`;
}
