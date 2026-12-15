import { Copy, Flower2, Shovel, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { fmtCompact, fmtMarketCap, shortMint } from "../sim/rules";
import type { Grave } from "../sim/types";
import { CoinImage } from "./CoinImage";

type Props = {
  grave: Grave;
  plotTitle: string;
  flowers: number;
  flowerLeft: boolean;
  epitaph?: string | undefined;
  onClose: () => void;
  onFlower: () => void;
  onFuneral: () => void;
  onDigOwn?: (() => void) | undefined;
};

export function GraveCard({ grave, plotTitle, flowers, flowerLeft, epitaph, onClose, onFlower, onFuneral, onDigOwn }: Props) {
  return (
    <aside
      aria-label="Grave details"
      className="hud-panel pointer-events-auto fixed right-3 top-[8.5rem] z-20 w-[min(22rem,calc(100vw-1.5rem))] p-4 lg:top-20"
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <CoinImage grave={grave} size={56} className="mt-0.5" />
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-widest text-accent">{plotTitle}</p>
          <h2 className="truncate font-display text-xl font-bold text-foreground">{grave.name}</h2>
          <p className="font-mono text-sm text-primary">${grave.ticker}</p>
        </div>
        <button
          type="button"
          aria-label="Close grave details"
          onClick={onClose}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      {epitaph !== undefined && (
        <blockquote className="mt-3 border-l-2 border-accent pl-3 font-display text-sm italic text-foreground">
          “{epitaph || "Here lies a bag I swore I would sell."}”
        </blockquote>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-md bg-muted p-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Still holding</dt>
          <dd className="truncate font-mono text-foreground">{fmtCompact(grave.balance)}</dd>
        </div>
        <div className="rounded-md bg-muted p-2">
          <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Market cap</dt>
          <dd className="truncate font-mono text-foreground">
            {fmtMarketCap(grave.marketCap)} <span className="text-[11px] text-destructive">&lt; $5K</span>
          </dd>
        </div>
      </dl>

      <button
        type="button"
        className="mt-2 flex w-full items-center justify-between gap-2 rounded-md bg-muted px-2 py-1.5 text-left font-mono text-xs text-muted-foreground hover:text-foreground"
        onClick={() => {
          void navigator.clipboard.writeText(grave.mint).then(
            () => toast.success("Mint address copied"),
            () => toast.error("Couldn't copy the address"),
          );
        }}
      >
        <span className="truncate">Mint {shortMint(grave.mint)}</span>
        <Copy className="size-3.5 shrink-0" />
      </button>

      <p className="mt-3 flex items-center gap-1.5 text-sm text-foreground">
        <Flower2 className="size-4 text-accent" />
        <span data-testid="flower-count">{flowers}</span> {flowers === 1 ? "flower" : "flowers"} left here
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onFlower} disabled={flowerLeft}>
          <Flower2 /> {flowerLeft ? "Flower left" : "Leave a Flower"}
        </Button>
        <Button onClick={onFuneral}>Hold a Funeral</Button>
      </div>
      {onDigOwn && (
        <Button className="mt-2 w-full" size="lg" variant="outline" onClick={onDigOwn}>
          <Shovel /> Dig up your own
        </Button>
      )}
    </aside>
  );
}
