import { Copy, Loader2, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

import { fmtMarketCap, isPumpMint, shortMint } from "../sim/rules";

type Match = { mint: string; name: string; symbol: string; createdAt: number | null; marketCap: number | null; liq: number };

type Pair = {
  chainId?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  pairCreatedAt?: number;
  marketCap?: number;
  fdv?: number;
  liquidity?: { usd?: number };
};

async function lookup(q: string): Promise<Match[]> {
  const res = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`, {
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error("lookup failed");
  const json = (await res.json()) as { pairs?: Pair[] | null };
  const byMint = new Map<string, Match>();
  for (const p of json.pairs ?? []) {
    const mint = p.baseToken?.address;
    if (p.chainId !== "solana" || !mint) continue;
    const liq = p.liquidity?.usd ?? 0;
    const created = p.pairCreatedAt ?? null;
    const prev = byMint.get(mint);
    if (!prev) {
      byMint.set(mint, {
        mint,
        name: p.baseToken?.name ?? "Unknown",
        symbol: p.baseToken?.symbol ?? "?",
        createdAt: created,
        marketCap: p.marketCap ?? p.fdv ?? null,
        liq,
      });
      continue;
    }
    if (created !== null && (prev.createdAt === null || created < prev.createdAt)) prev.createdAt = created;
    if (liq > prev.liq) {
      prev.liq = liq;
      prev.marketCap = p.marketCap ?? p.fdv ?? prev.marketCap;
    }
  }
  return [...byMint.values()].sort((a, b) => (a.createdAt ?? Infinity) - (b.createdAt ?? Infinity));
}

function daysAfter(a: number | null, og: number | null): string {
  if (a === null || og === null) return "launch date unknown";
  const d = Math.round((a - og) / 86400000);
  if (d <= 0) return "same day as the OG";
  return `${d} day${d === 1 ? "" : "s"} after the OG`;
}

export function OgDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ status: "idle" | "loading" | "error" | "done"; matches: Match[] }>({
    status: "idle",
    matches: [],
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setState({ status: "loading", matches: [] });
    lookup(q).then(
      (matches) => setState({ status: "done", matches }),
      () => setState({ status: "error", matches: [] }),
    );
  };

  const og = state.matches[0] ?? null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-[min(26rem,94vw)] flex-col gap-4 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">OG / Clone lookup</SheetTitle>
          <SheetDescription>Search a coin name, ticker or mint to see which token launched first and which are copies.</SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="flex gap-2">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, ticker or mint address" aria-label="Coin to look up" />
          <Button type="submit" disabled={state.status === "loading"}>
            {state.status === "loading" ? <Loader2 className="animate-spin" /> : <Search />} Search
          </Button>
        </form>

        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          {state.status === "idle" && <p className="text-sm text-muted-foreground">Results show the earliest launch as the OG and later matches as clones.</p>}
          {state.status === "error" && (
            <p className="text-sm text-destructive">The lookup service didn't answer. Wait a moment and try again.</p>
          )}
          {state.status === "done" && state.matches.length === 0 && (
            <p className="text-sm text-muted-foreground">No Solana tokens match that search.</p>
          )}
          <ul className="grid gap-2">
            {state.matches.map((m, i) => (
              <li key={m.mint} className="rounded-md border border-border bg-muted p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{m.name}</p>
                    <p className="truncate font-mono text-xs text-primary">${m.symbol}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                      i === 0 ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {i === 0 ? "OG" : "Clone"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {m.createdAt ? `Launched ${new Date(m.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}` : "Launch date unknown"}
                  {i > 0 && og ? ` · ${daysAfter(m.createdAt, og.createdAt)}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  Market cap {fmtMarketCap(m.marketCap)}
                  {isPumpMint(m.mint) ? " · Pump.fun" : ""}
                </p>
                <button
                  type="button"
                  className="mt-2 flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    void navigator.clipboard.writeText(m.mint).then(
                      () => toast.success("Mint address copied"),
                      () => toast.error("Couldn't copy the address"),
                    );
                  }}
                >
                  <Copy className="size-3.5" /> {shortMint(m.mint)}
                </button>
              </li>
            ))}
          </ul>
          {state.status === "done" && state.matches.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">Launch dates come from each token's earliest trading pair on DexScreener.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
