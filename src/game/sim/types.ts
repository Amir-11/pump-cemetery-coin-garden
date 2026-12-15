export type Grave = {
  mint: string;
  name: string;
  ticker: string;
  /** Tokens still held. */
  balance: number;
  /** USD market cap, or null when the coin no longer trades anywhere. */
  marketCap: number | null;
  /** Launch time in ms, when known. */
  createdAt: number | null;
  /** Coin artwork address, or null when the coin has none (an emblem is drawn instead). */
  image: string | null;
};

export type PlotId = "cupsey" | "alon" | "ansem" | "yours";

export type Tier = 0 | 1 | 2;

export type PlacedGrave = {
  grave: Grave;
  plot: PlotId;
  x: number;
  z: number;
  rotY: number;
  tier: Tier;
  scale: number;
};
