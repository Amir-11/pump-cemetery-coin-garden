import type { Grave } from "./types";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function seedFrom(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEADS = [
  "Dog", "Pepe", "Cat", "Frog", "Moon", "Giga", "Baby", "Turbo", "Based", "Sigma", "Rug", "Hawk",
  "Wojak", "Bonk", "Chad", "Goat", "Peanut", "Trump", "Elon", "Doge", "Shiba", "Fart", "Skibidi",
  "Retardio", "Mog", "Popcat", "Jeet", "Whale", "Ape", "Banana", "Pnut", "Michi", "Hamster", "Raccoon",
];
const TAILS = [
  "wifhat", "Inu", "Coin", "AI", "2.0", "Classic", "CTO", "Killer", "Season", "Fund", "Token", "GPT",
  "On Sol", "Capital", "Protocol", "Supercycle", "Mania", "Army", "Cult", "DAO", "Party", "Money",
  "wif Knife", "Revenge", "Maxxing", "Szn", "Fren", "Of Wall St", "The Second", "Reborn",
];

function pick<T>(arr: readonly T[], r: () => number): T {
  const v = arr[Math.floor(r() * arr.length)];
  if (v === undefined) throw new Error("empty list");
  return v;
}

/** Deterministic made-up dead coins for a demo or showcase cemetery. */
export function mockCemetery(seed: string, count: number): Grave[] {
  const r = mulberry32(seedFrom(seed));
  const out: Grave[] = [];
  for (let i = 0; i < count; i++) {
    let mint = "";
    for (let k = 0; k < 40; k++) mint += B58[Math.floor(r() * B58.length)] ?? "1";
    mint += "pump";
    const head = pick(HEADS, r);
    const tail = pick(TAILS, r);
    const name = `${head} ${tail}`;
    const ticker = (head + tail.replace(/[^A-Za-z0-9]/g, "")).slice(0, 4 + Math.floor(r() * 3)).toUpperCase();
    const balance = Math.round(Math.pow(10, 3 + r() * 4.7));
    const dead = r() < 0.15;
    out.push({
      mint,
      name,
      ticker,
      balance,
      marketCap: dead ? null : Math.round(250 + r() * 4600),
      createdAt: Date.UTC(2024, 0, 1) + Math.floor(r() * 600) * 86400000,
      image: null,
    });
  }
  return out;
}

export type DemoWallet = { id: string; label: string; count: number };

export const DEMO_WALLETS: DemoWallet[] = [
  { id: "demo-degen", label: "Demo degen", count: 86 },
  { id: "demo-whale", label: "Demo whale", count: 640 },
];

export const NAMED_COUNTS = { cupsey: 64, alon: 48, ansem: 72 } as const;

export function isDemoWallet(id: string): boolean {
  return DEMO_WALLETS.some((d) => d.id === id);
}
