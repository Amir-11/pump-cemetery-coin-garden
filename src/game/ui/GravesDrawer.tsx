import { ChevronLeft, ChevronRight, DoorOpen } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

import { GRAVES_PER_SECTION, PLOTS, sectionCount } from "../sim/layout";
import { fmtCompact, fmtMarketCap, sortWorstFirst } from "../sim/rules";
import type { Grave, PlotId } from "../sim/types";
import { CoinImage } from "./CoinImage";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cemeteries: Record<PlotId, Grave[]>;
  section: number;
  onSection: (section: number) => void;
  onJumpGate: (plot: PlotId | "start") => void;
  onJumpGrave: (mint: string) => void;
};

export function GravesDrawer({ open, onOpenChange, cemeteries, section, onSection, onJumpGate, onJumpGrave }: Props) {
  const [tab, setTab] = useState<PlotId>("yours");
  const [query, setQuery] = useState("");
  const all = cemeteries[tab];
  const sections = sectionCount(all.length);
  const current = tab === "yours" ? Math.min(section, sections - 1) : 0;

  const rows = useMemo(() => {
    const sorted = sortWorstFirst(all);
    const q = query.trim().toLowerCase();
    if (q) {
      return sorted
        .filter((g) => g.name.toLowerCase().includes(q) || g.ticker.toLowerCase().includes(q) || g.mint.toLowerCase() === q)
        .slice(0, GRAVES_PER_SECTION);
    }
    return sorted.slice(current * GRAVES_PER_SECTION, (current + 1) * GRAVES_PER_SECTION);
  }, [all, query, current]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="flex w-[min(24rem,92vw)] flex-col gap-4 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Plot jump &amp; graves</SheetTitle>
          <SheetDescription>Teleport to any gate or straight to a grave.</SheetDescription>
        </SheetHeader>

        <div className="grid grid-cols-2 gap-2">
          {PLOTS.map((p) => (
            <Button key={p.id} variant="secondary" size="sm" className="justify-start" onClick={() => onJumpGate(p.id)}>
              <DoorOpen /> <span className="truncate">{p.title.replace(" CEMETERY", "")}</span>
            </Button>
          ))}
          <Button variant="outline" size="sm" className="col-span-2" onClick={() => onJumpGate("start")}>
            Back to the start of Cemetery Avenue
          </Button>
        </div>

        <div className="flex gap-1 rounded-md bg-muted p-1" role="tablist" aria-label="Cemetery">
          {PLOTS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={tab === p.id}
              onClick={() => setTab(p.id)}
              className={`min-w-0 flex-1 truncate rounded px-1.5 py-1 text-xs font-medium ${
                tab === p.id ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.id === "yours" ? "Yours" : p.title.split("'")[0]} · {cemeteries[p.id].length}
            </button>
          ))}
        </div>

        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a grave by name or ticker" aria-label="Find a grave" />

        {tab === "yours" && sections > 1 && !query.trim() && (
          <div className="flex items-center justify-between gap-2 text-sm">
            <Button variant="outline" size="icon" aria-label="Previous section" disabled={current === 0} onClick={() => onSection(current - 1)}>
              <ChevronLeft />
            </Button>
            <span className="text-muted-foreground">
              Section {current + 1} of {sections} · {all.length} graves
            </span>
            <Button variant="outline" size="icon" aria-label="Next section" disabled={current >= sections - 1} onClick={() => onSection(current + 1)}>
              <ChevronRight />
            </Button>
          </div>
        )}

        <ul className="-mx-2 min-h-0 flex-1 overflow-y-auto">
          {rows.length === 0 && (
            <li className="px-2 py-6 text-center text-sm text-muted-foreground">
              {all.length === 0 ? "This plot is empty. Paste a wallet or load a demo to fill it." : "No grave matches that search."}
            </li>
          )}
          {rows.map((g) => (
            <li key={g.mint}>
              <button
                type="button"
                onClick={() => onJumpGrave(g.mint)}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-muted"
              >
                <CoinImage grave={g} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-foreground">{g.name}</span>
                  <span className="block truncate font-mono text-xs text-primary">${g.ticker}</span>
                </span>
                <span className="shrink-0 text-right font-mono text-xs text-muted-foreground">
                  <span className="block">{fmtCompact(g.balance)} held</span>
                  <span className="block">{fmtMarketCap(g.marketCap)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
