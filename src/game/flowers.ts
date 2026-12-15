import { supabase } from "@/integrations/supabase/client";

/** Shared flower counts for the given coins. Missing coins have no flowers yet. */
export async function fetchFlowers(mints: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 100) chunks.push(mints.slice(i, i + 100));
  await Promise.all(
    chunks.map(async (chunk) => {
      const { data, error } = await supabase
        .from("grave_flowers")
        .select("mint, flower_count")
        .in("mint", chunk);
      if (error) throw error;
      for (const row of data ?? []) out[row.mint] = row.flower_count;
    }),
  );
  return out;
}

/** Adds one flower and returns the new shared count. */
export async function leaveFlower(mint: string): Promise<number> {
  const { data, error } = await supabase.rpc("leave_flower", { p_mint: mint });
  if (error) throw error;
  return data;
}

const KEY = "pump-cemetery:flowers-left";

export function readMyFlowers(): Set<string> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function rememberMyFlower(mint: string): void {
  try {
    const set = readMyFlowers();
    set.add(mint);
    window.localStorage.setItem(KEY, JSON.stringify([...set].slice(-2000)));
  } catch {
    // Private mode: the flower still counts, it just is not remembered on this device.
  }
}
