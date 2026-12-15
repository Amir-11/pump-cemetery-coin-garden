import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin, Search, Settings, Shovel, Skull } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchFlowers, leaveFlower, readMyFlowers, rememberMyFlower } from "@/game/flowers";
import { teleport } from "@/game/player";
import { World } from "@/game/scene/World";
import { PLOTS, START, gatePose, gravePose, placeGraves, plotById, sectionOf } from "@/game/sim/layout";
import { DEMO_WALLETS, NAMED_COUNTS, isDemoWallet, mockCemetery } from "@/game/sim/mock";
import { shortMint, sortWorstFirst } from "@/game/sim/rules";
import { WALLET_RE, scanWallet } from "@/game/sim/scan";
import type { Grave, PlacedGrave, PlotId } from "@/game/sim/types";
import { FuneralDialog } from "@/game/ui/FuneralDialog";
import { GraveCard } from "@/game/ui/GraveCard";
import { GravesDrawer } from "@/game/ui/GravesDrawer";
import { MoveControls } from "@/game/ui/MoveControls";
import { OgDrawer } from "@/game/ui/OgDrawer";
import { SettingsDialog } from "@/game/ui/SettingsDialog";
import { scanWalletFn } from "@/lib/scan.functions";

type Search = {
  wallet?: string;
  grave?: string;
  epitaph?: string;
  name?: string;
  ticker?: string;
  bal?: string;
  mc?: string;
};
const SEARCH_KEYS = ["wallet", "grave", "epitaph", "name", "ticker", "bal", "mc"] as const;

const DESCRIPTION =
  "Walk a midnight 3D graveyard of dead Pump.fun coins. Paste a Solana wallet, find your bags under $5K and hold a funeral for the worst one.";

export const Route = createFileRoute("/")({
  // The 3D canvas needs the browser; nothing here renders on the server.
  ssr: false,
  validateSearch: (search: Record<string, unknown>): Search => {
    const out: Search = {};
    for (const key of SEARCH_KEYS) {
      const v = search[key];
      if (v !== undefined && v !== null && v !== "") out[key] = String(v).slice(0, 200);
    }
    return out;
  },
  head: () => ({
    meta: [
      { title: "Pump Cemetery — walk the graveyard of dead Pump.fun bags" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Pump Cemetery" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Yours = {
  wallet: string | null;
  graves: Grave[];
  status: "empty" | "loading" | "live" | "demo" | "sample";
};

const RPC_KEY = "pump-cemetery:rpc";
const NAMED_IDS = ["cupsey", "alon", "ansem"] as const;

function isNamed(id: string): id is (typeof NAMED_IDS)[number] {
  return (NAMED_IDS as readonly string[]).includes(id);
}

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const scanOnServer = useServerFn(scanWalletFn);

  const named = useMemo(
    () => ({
      cupsey: mockCemetery("cupsey", NAMED_COUNTS.cupsey),
      alon: mockCemetery("alon", NAMED_COUNTS.alon),
      ansem: mockCemetery("ansem", NAMED_COUNTS.ansem),
    }),
    [],
  );
  const [yours, setYours] = useState<Yours>({ wallet: null, graves: [], status: "empty" });
  const [section, setSection] = useState(0);
  const [selected, setSelected] = useState<{ mint: string; via: "near" | "click" } | null>(null);
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const [shared, setShared] = useState<{ mint: string; epitaph: string } | null>(null);
  const [flowers, setFlowers] = useState<Record<string, number>>({});
  const [myFlowers, setMyFlowers] = useState<Set<string>>(() => new Set());
  const [rpc, setRpc] = useState("");
  const [walletInput, setWalletInput] = useState("");
  const [gravesOpen, setGravesOpen] = useState(false);
  const [ogOpen, setOgOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [funeral, setFuneral] = useState<{ mint: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dismissed = useRef<string | null>(null);
  const scanId = useRef(0);
  const fetched = useRef(new Set<string>());
  const rpcRef = useRef("");

  const cemeteries = useMemo<Record<PlotId, Grave[]>>(() => ({ ...named, yours: yours.graves }), [named, yours.graves]);

  const placed = useMemo<PlacedGrave[]>(
    () =>
      PLOTS.flatMap((plot) => placeGraves(plot, cemeteries[plot.id], plot.id === "yours" ? section : 0)),
    [cemeteries, section],
  );
  const placedByMint = useMemo(() => new Map(placed.map((p) => [p.grave.mint, p])), [placed]);
  const owner = useMemo(() => {
    const map = new Map<string, { grave: Grave; plot: PlotId }>();
    for (const plot of PLOTS) for (const grave of cemeteries[plot.id]) map.set(grave.mint, { grave, plot: plot.id });
    return map;
  }, [cemeteries]);

  const loadWallet = useCallback(
    async (id: string, opts: { focus?: string; snapshot?: Grave; fromUser: boolean }) => {
      const run = ++scanId.current;
      const finish = (graves: Grave[], status: Yours["status"]) => {
        if (run !== scanId.current) return;
        const list =
          opts.snapshot && !graves.some((g) => g.mint === opts.snapshot?.mint) ? [opts.snapshot, ...graves] : graves;
        setYours({ wallet: id, graves: list, status });
        const focus = opts.focus && list.some((g) => g.mint === opts.focus) ? opts.focus : null;
        setSection(focus ? Math.max(0, sectionOf(list, focus)) : 0);
        dismissed.current = null;
        if (focus) setPendingFocus(focus);
        else {
          setSelected(null);
          teleport(gatePose(plotById("yours")));
        }
      };

      if (isDemoWallet(id)) {
        const demo = DEMO_WALLETS.find((d) => d.id === id);
        finish(mockCemetery(id, demo?.count ?? 80), "demo");
        if (opts.fromUser) toast.success(`${demo?.label ?? "Demo"} buried in YOUR CEMETERY`);
        return;
      }
      if (!WALLET_RE.test(id)) {
        toast.error("That doesn't look like a Solana wallet address.");
        return;
      }
      setYours({ wallet: id, graves: [], status: "loading" });
      setSelected(null);
      try {
        const custom = rpcRef.current;
        const result = custom ? await scanWallet(id, [custom]) : await scanOnServer({ data: { address: id } }).then((r) => {
          if (!r.ok) throw new Error(r.error);
          return r;
        });
        if (run !== scanId.current) return;
        finish(result.graves, "live");
        if (result.graves.length === 0 && !opts.snapshot) {
          toast("No dead bags found", {
            description: "This wallet holds no Pump.fun coins under $5K market cap. Try a demo wallet to look around.",
          });
        } else if (opts.fromUser) {
          toast.success(`${result.graves.length} dead bag${result.graves.length === 1 ? "" : "s"} buried in YOUR CEMETERY`, {
            description: result.truncated ? "This wallet holds a lot of coins, so only its 600 biggest Pump.fun bags were checked." : undefined,
          });
        }
      } catch {
        if (run !== scanId.current) return;
        finish(mockCemetery("sample:" + id, 60), "sample");
        toast.warning("Couldn't read that wallet right now", {
          description: "The free Solana endpoints are busy, so YOUR CEMETERY shows sample graves. Try again, or add your own RPC in Settings.",
        });
      }
    },
    [scanOnServer],
  );

  // First load: saved settings and any shared link.
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    setMyFlowers(readMyFlowers());
    try {
      const saved = window.localStorage.getItem(RPC_KEY) ?? "";
      rpcRef.current = saved;
      setRpc(saved);
    } catch {
      // Storage blocked: public endpoints are used.
    }
    const { wallet, grave } = search;
    if (grave) setShared({ mint: grave, epitaph: search.epitaph ?? "" });
    if (!wallet) {
      if (grave) setPendingFocus(grave);
      return;
    }
    if (isNamed(wallet)) {
      if (grave) setPendingFocus(grave);
      return;
    }
    setWalletInput(isDemoWallet(wallet) ? "" : wallet);
    const snapshot: Grave | undefined =
      grave && search.ticker
        ? {
            mint: grave,
            name: search.name ?? search.ticker,
            ticker: search.ticker,
            balance: Number(search.bal) > 0 ? Number(search.bal) : 1,
            marketCap: search.mc !== undefined && Number.isFinite(Number(search.mc)) ? Number(search.mc) : null,
            createdAt: null,
            image: null,
          }
        : undefined;
    void loadWallet(wallet, { ...(grave ? { focus: grave } : {}), ...(snapshot ? { snapshot } : {}), fromUser: false });
  }, [search, loadWallet]);

  // Walk to a grave once it is standing in the scene.
  useEffect(() => {
    if (!pendingFocus) return;
    const p = placedByMint.get(pendingFocus);
    if (p) {
      teleport(gravePose(p));
      dismissed.current = null;
      setSelected({ mint: pendingFocus, via: "click" });
    } else {
      setShared((s) => (s?.mint === pendingFocus ? null : s));
    }
    setPendingFocus(null);
  }, [pendingFocus, placedByMint]);

  // Shared flower counts for the graves currently standing.
  useEffect(() => {
    const missing = placed.map((p) => p.grave.mint).filter((m) => !fetched.current.has(m));
    if (missing.length === 0) return;
    missing.forEach((m) => fetched.current.add(m));
    fetchFlowers(missing).then(
      (counts) => setFlowers((prev) => ({ ...counts, ...prev })),
      () => missing.forEach((m) => fetched.current.delete(m)),
    );
  }, [placed]);

  const dig = (id: string) => {
    setShared(null);
    void navigate({ to: ".", search: { wallet: id }, replace: true });
    void loadWallet(id, { fromUser: true });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v = walletInput.trim();
    if (!v) {
      toast.error("Paste a Solana wallet address first.");
      return;
    }
    dig(v);
  };

  const focusGrave = useCallback(
    (mint: string) => {
      const o = owner.get(mint);
      if (!o) return;
      if (o.plot === "yours") setSection(Math.max(0, sectionOf(yours.graves, mint)));
      setPendingFocus(mint);
    },
    [owner, yours.graves],
  );

  const onPick = useCallback((mint: string) => {
    dismissed.current = null;
    setSelected({ mint, via: "click" });
  }, []);

  const onNear = useCallback((mint: string | null) => {
    setSelected((prev) => {
      if (mint === null) {
        dismissed.current = null;
        return prev?.via === "near" ? null : prev;
      }
      if (dismissed.current === mint || prev?.mint === mint) return prev;
      return { mint, via: "near" };
    });
  }, []);

  const onFlower = (mint: string) => {
    if (myFlowers.has(mint)) return;
    setMyFlowers((s) => new Set(s).add(mint));
    setFlowers((f) => ({ ...f, [mint]: (f[mint] ?? 0) + 1 }));
    leaveFlower(mint).then(
      (count) => {
        rememberMyFlower(mint);
        setFlowers((f) => ({ ...f, [mint]: count }));
        toast.success("Flower left. Rest in pieces.");
      },
      () => {
        setMyFlowers((s) => {
          const next = new Set(s);
          next.delete(mint);
          return next;
        });
        setFlowers((f) => ({ ...f, [mint]: Math.max(0, (f[mint] ?? 1) - 1) }));
        toast.error("Couldn't leave the flower. Try again in a moment.");
      },
    );
  };

  const shareUrl = (grave: Grave, epitaph: string) => {
    const plot = owner.get(grave.mint)?.plot ?? "yours";
    const params: [string, string][] = [
      ["wallet", plot === "yours" ? (yours.wallet ?? "demo-degen") : plot],
      ["grave", grave.mint],
      ["epitaph", epitaph.trim()],
      ["name", grave.name],
      ["ticker", grave.ticker],
      ["bal", String(Math.round(grave.balance))],
    ];
    if (grave.marketCap !== null) params.push(["mc", String(Math.round(grave.marketCap))]);
    const qs = params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
    return `${window.location.origin}/?${qs}`;
  };

  const openFuneral = () => {
    const worst = sortWorstFirst(yours.graves)[0];
    if (!worst) {
      toast("YOUR CEMETERY is empty", { description: "Paste a wallet or load a demo wallet, then hold a funeral for your worst bag." });
      inputRef.current?.focus();
      return;
    }
    setFuneral({ mint: worst.mint });
  };

  const sel = selected ? owner.get(selected.mint) : undefined;
  const funeralPlot = funeral ? (owner.get(funeral.mint)?.plot ?? "yours") : "yours";
  const sharedHere = selected && shared && shared.mint === selected.mint ? shared : null;

  const statusText =
    yours.status === "empty"
      ? "YOUR CEMETERY is empty — paste a wallet or try a demo"
      : yours.status === "loading"
        ? "Digging through the wallet…"
        : `YOUR CEMETERY · ${yours.graves.length} dead bag${yours.graves.length === 1 ? "" : "s"} · ${
            yours.status === "live" ? shortMint(yours.wallet ?? "") : yours.status === "demo" ? "demo wallet" : "sample graves"
          }`;

  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      <h1 className="sr-only">Pump Cemetery — a 3D graveyard of dead Pump.fun coins</h1>
      <World placed={placed} flowers={flowers} selectedMint={selected?.mint ?? null} onPick={onPick} onNear={onNear} />

      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 p-3">
        <div className="hud-panel pointer-events-auto grid gap-2 p-2 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:block">
            <p className="flex min-w-0 items-center gap-2 font-display text-lg font-bold tracking-wide text-foreground">
              <Skull className="size-5 shrink-0 text-primary" />
              <span className="truncate">PUMP CEMETERY</span>
            </p>
            <div className="flex shrink-0 gap-1.5 lg:hidden">
              <Button size="icon" variant="secondary" aria-label="Graves" onClick={() => setGravesOpen(true)}>
                <MapPin />
              </Button>
              <Button size="icon" variant="secondary" aria-label="OG / Clone Lookup" onClick={() => setOgOpen(true)}>
                <Search />
              </Button>
              <Button size="icon" variant="secondary" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
                <Settings />
              </Button>
            </div>
          </div>

          <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <form onSubmit={onSubmit} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                ref={inputRef}
                value={walletInput}
                onChange={(e) => setWalletInput(e.target.value)}
                placeholder="Paste a Solana wallet address"
                aria-label="Solana wallet address"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 font-mono text-sm"
              />
              <Button type="submit" disabled={yours.status === "loading"}>
                {yours.status === "loading" ? <Loader2 className="animate-spin" /> : <Shovel />} Dig
              </Button>
            </form>
            <div className="flex gap-1.5">
              {DEMO_WALLETS.map((d) => (
                <Button key={d.id} size="sm" variant="outline" onClick={() => dig(d.id)}>
                  {d.label}
                </Button>
              ))}
              <Button size="sm" className="lg:hidden" onClick={openFuneral}>
                Funeral
              </Button>
            </div>
          </div>

          <div className="hidden gap-1.5 lg:flex">
            <Button variant="secondary" onClick={() => setGravesOpen(true)}>
              <MapPin /> Graves
            </Button>
            <Button variant="secondary" onClick={() => setOgOpen(true)}>
              <Search /> OG / Clone Lookup
            </Button>
            <Button onClick={openFuneral}>Hold a Funeral</Button>
            <Button size="icon" variant="ghost" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
              <Settings />
            </Button>
          </div>
        </div>
        <p role="status" className="hud-panel pointer-events-auto mt-2 inline-flex max-w-full items-center gap-2 px-3 py-1 font-mono text-xs text-muted-foreground">
          {yours.status === "loading" && <Loader2 className="size-3 shrink-0 animate-spin" />}
          <span className="truncate">{statusText}</span>
        </p>
      </header>

      {sel && selected && (
        <GraveCard
          grave={sel.grave}
          plotTitle={plotById(sel.plot).title}
          flowers={flowers[sel.grave.mint] ?? 0}
          flowerLeft={myFlowers.has(sel.grave.mint)}
          epitaph={sharedHere ? sharedHere.epitaph : undefined}
          onClose={() => {
            if (selected.via === "near") dismissed.current = selected.mint;
            setSelected(null);
          }}
          onFlower={() => onFlower(sel.grave.mint)}
          onFuneral={() => setFuneral({ mint: sel.grave.mint })}
          onDigOwn={
            sharedHere
              ? () => {
                  setShared(null);
                  setSelected(null);
                  setWalletInput("");
                  inputRef.current?.focus();
                  toast("Paste your wallet above and press Enter", { description: "Or tap a demo wallet to look around first." });
                }
              : undefined
          }
        />
      )}

      <MoveControls />
      <p className="pointer-events-none fixed bottom-5 left-1/2 z-10 hidden -translate-x-1/2 font-mono text-xs text-muted-foreground lg:block">
        W A S D or arrow keys to walk · drag to look · click a grave to inspect
      </p>

      <GravesDrawer
        open={gravesOpen}
        onOpenChange={setGravesOpen}
        cemeteries={cemeteries}
        section={section}
        onSection={(s) => {
          setSection(s);
          setSelected(null);
          teleport(gatePose(plotById("yours")));
        }}
        onJumpGate={(id) => {
          setSelected(null);
          teleport(id === "start" ? START : gatePose(plotById(id)));
          setGravesOpen(false);
        }}
        onJumpGrave={(mint) => {
          focusGrave(mint);
          setGravesOpen(false);
        }}
      />
      <OgDrawer open={ogOpen} onOpenChange={setOgOpen} />
      <SettingsDialog
        open={settingsOpen}
        rpc={rpc}
        onClose={() => setSettingsOpen(false)}
        onSave={(v) => {
          rpcRef.current = v;
          setRpc(v);
          try {
            if (v) window.localStorage.setItem(RPC_KEY, v);
            else window.localStorage.removeItem(RPC_KEY);
          } catch {
            // Storage blocked: the address is used until the page closes.
          }
          toast.success(v ? "Custom RPC saved" : "Using the free public endpoints");
        }}
      />
      <FuneralDialog
        open={funeral !== null}
        graves={cemeteries[funeralPlot]}
        initialMint={funeral?.mint ?? null}
        onClose={() => setFuneral(null)}
        shareUrl={shareUrl}
      />
    </main>
  );
}
