import { safeImage } from "./images";
import { isDeadPumpBag, isPumpMint } from "./rules";
import type { Grave } from "./types";

/** Free public Solana endpoints, tried in order. */
export const DEFAULT_RPCS = [
  "https://api.mainnet-beta.solana.com",
  "https://solana-rpc.publicnode.com",
];

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
];

/** Most Pump.fun coins priced per scan; keeps the number of lookups bounded. */
export const MAX_PRICED = 600;
const DEX_BATCH = 30;

export const WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export type ScanResult = {
  graves: Grave[];
  /** Pump.fun coins held with a balance. */
  pumpHeld: number;
  /** True when the wallet holds more coins than one scan prices. */
  truncated: boolean;
};

type TokenAccount = {
  account?: {
    data?: { parsed?: { info?: { mint?: string; tokenAmount?: { uiAmount?: number | null; uiAmountString?: string } } } };
  };
};

async function rpcCall(url: string, method: string, params: unknown[]): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`RPC ${res.status}`);
  const json = (await res.json()) as { result?: unknown; error?: { message?: string } };
  if (json.error) throw new Error(json.error.message ?? "RPC error");
  return json.result;
}

async function holdingsFrom(url: string, address: string): Promise<Map<string, number>> {
  const balances = new Map<string, number>();
  const results = await Promise.all(
    TOKEN_PROGRAMS.map((programId) =>
      rpcCall(url, "getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed" }]),
    ),
  );
  for (const result of results) {
    const value = (result as { value?: TokenAccount[] } | null)?.value ?? [];
    for (const acc of value) {
      const info = acc.account?.data?.parsed?.info;
      const mint = info?.mint;
      if (!mint) continue;
      const amount = info?.tokenAmount?.uiAmount ?? Number(info?.tokenAmount?.uiAmountString ?? 0);
      if (!(amount > 0)) continue;
      balances.set(mint, (balances.get(mint) ?? 0) + amount);
    }
  }
  return balances;
}

type DexPair = {
  baseToken?: { address?: string; name?: string; symbol?: string };
  marketCap?: number;
  fdv?: number;
  pairCreatedAt?: number;
  liquidity?: { usd?: number };
  info?: { imageUrl?: string };
};

type Market = {
  name: string;
  ticker: string;
  marketCap: number | null;
  createdAt: number | null;
  liq: number;
  image: string | null;
};

async function marketsFor(mints: string[]): Promise<Map<string, Market>> {
  const out = new Map<string, Market>();
  const batches: string[][] = [];
  for (let i = 0; i < mints.length; i += DEX_BATCH) batches.push(mints.slice(i, i + DEX_BATCH));
  let failures = 0;
  const run = async (batch: string[]) => {
    try {
      const res = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${batch.join(",")}`, {
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`DexScreener ${res.status}`);
      const pairs = (await res.json()) as DexPair[];
      if (!Array.isArray(pairs)) return;
      for (const p of pairs) {
        const mint = p.baseToken?.address;
        if (!mint) continue;
        const liq = p.liquidity?.usd ?? 0;
        const prev = out.get(mint);
        const created = p.pairCreatedAt ?? null;
        const earliest =
          prev?.createdAt != null && created != null ? Math.min(prev.createdAt, created) : (prev?.createdAt ?? created);
        const image = safeImage(p.info?.imageUrl) ?? prev?.image ?? null;
        if (prev && prev.liq >= liq) {
          prev.createdAt = earliest;
          prev.image = prev.image ?? image;
          continue;
        }
        out.set(mint, {
          name: p.baseToken?.name ?? "Unknown coin",
          ticker: p.baseToken?.symbol ?? mint.slice(0, 4).toUpperCase(),
          marketCap: p.marketCap ?? p.fdv ?? null,
          createdAt: earliest,
          liq,
          image,
        });
      }
    } catch {
      failures++;
    }
  };
  for (let i = 0; i < batches.length; i += 5) {
    await Promise.all(batches.slice(i, i + 5).map(run));
  }
  if (batches.length > 0 && failures === batches.length) throw new Error("Market data unavailable");
  return out;
}

type JupToken = {
  id?: string;
  name?: string;
  symbol?: string;
  icon?: string;
  mcap?: number;
  fdv?: number;
  firstPool?: { createdAt?: string };
};

/**
 * Coin artwork for every coin, plus a name (and a market cap, when one exists) for coins
 * DexScreener no longer lists, from Jupiter's free token search. Best effort: a failed batch
 * just leaves those coins with a drawn emblem and no name.
 */
async function enrich(mints: string[], into: Map<string, Market>): Promise<void> {
  const batches: string[][] = [];
  for (let i = 0; i < mints.length; i += 100) batches.push(mints.slice(i, i + 100));
  await Promise.all(
    batches.map(async (batch) => {
      try {
        const res = await fetch(`https://lite-api.jup.ag/tokens/v2/search?query=${batch.join(",")}`, {
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) return;
        const tokens = (await res.json()) as JupToken[];
        if (!Array.isArray(tokens)) return;
        for (const t of tokens) {
          if (!t.id) continue;
          const icon = safeImage(t.icon);
          const known = into.get(t.id);
          if (known) {
            known.image = icon ?? known.image;
            continue;
          }
          if (!t.name) continue;
          const created = t.firstPool?.createdAt ? Date.parse(t.firstPool.createdAt) : NaN;
          into.set(t.id, {
            name: t.name,
            ticker: t.symbol ?? t.id.slice(0, 4).toUpperCase(),
            marketCap: t.mcap ?? t.fdv ?? null,
            createdAt: Number.isFinite(created) ? created : null,
            liq: 0,
            image: icon,
          });
        }
      } catch {
        // Unnamed graves are still graves.
      }
    }),
  );
}

/**
 * Reads a wallet's token holdings and returns its dead Pump.fun bags.
 * Runs in the browser (custom RPC) and on the server (public RPCs). Throws when no RPC answers
 * or market data is unreachable, so the caller can fall back.
 */
export async function scanWallet(address: string, rpcUrls: string[]): Promise<ScanResult> {
  if (!WALLET_RE.test(address)) throw new Error("Not a Solana wallet address");
  let balances: Map<string, number> | null = null;
  let lastError: unknown = null;
  for (const url of rpcUrls) {
    try {
      balances = await holdingsFrom(url, address);
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!balances) throw lastError instanceof Error ? lastError : new Error("No RPC answered");

  const pump = [...balances.entries()].filter(([mint]) => isPumpMint(mint)).sort((a, b) => b[1] - a[1]);
  const priced = pump.slice(0, MAX_PRICED);
  const markets = await marketsFor(priced.map(([mint]) => mint));
  await enrich(
    priced.map(([mint]) => mint),
    markets,
  );

  const graves: Grave[] = [];
  for (const [mint, balance] of priced) {
    const m = markets.get(mint);
    const marketCap = m ? m.marketCap : null;
    if (!isDeadPumpBag({ mint, balance, marketCap })) continue;
    graves.push({
      mint,
      name: m?.name ?? "Forgotten coin",
      ticker: m?.ticker ?? mint.slice(0, 4).toUpperCase(),
      balance,
      marketCap,
      createdAt: m?.createdAt ?? null,
      image: m?.image ?? null,
    });
  }
  return { graves, pumpHeld: pump.length, truncated: pump.length > MAX_PRICED };
}
