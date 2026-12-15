import { Download, Link2, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import { fmtCompact, sortWorstFirst } from "../sim/rules";
import type { Grave } from "../sim/types";
import { CARD_H, CARD_W, canvasBlob, downloadBlob, drawFuneralCard, loadCoinArt } from "./card";

export const EPITAPH_MAX = 120;

const PRESETS = [
  "He said it was going to a billion.",
  "Bought the top. Held the bottom.",
  "Dev sold. I didn't.",
  "Diamond hands, paper brain.",
  "It was a community takeover of my savings.",
  "Gone but still in my wallet.",
];

type Props = {
  open: boolean;
  graves: Grave[];
  initialMint: string | null;
  onClose: () => void;
  shareUrl: (grave: Grave, epitaph: string) => string;
};

export function FuneralDialog({ open, graves, initialMint, onClose, shareUrl }: Props) {
  const sorted = useMemo(() => sortWorstFirst(graves).slice(0, 300), [graves]);
  const [mint, setMint] = useState<string | null>(initialMint);
  const [epitaph, setEpitaph] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (open) setMint(initialMint);
  }, [open, initialMint]);

  const grave = sorted.find((g) => g.mint === mint) ?? graves.find((g) => g.mint === mint) ?? sorted[0] ?? null;

  useEffect(() => {
    if (!open || !grave) return;
    let alive = true;
    let art: HTMLImageElement | null = null;
    const draw = () => {
      if (alive && canvasRef.current) drawFuneralCard(canvasRef.current, grave, epitaph, art);
    };
    void loadCoinArt(grave).then((img) => {
      art = img;
      draw();
    });
    // The dialog mounts its content a tick after opening.
    const id = window.requestAnimationFrame(draw);
    void document.fonts.ready.then(draw);
    return () => {
      alive = false;
      window.cancelAnimationFrame(id);
    };
  }, [open, grave, epitaph]);

  const fileName = grave ? `pump-cemetery-${grave.ticker.toLowerCase().replace(/[^a-z0-9]/g, "") || "rip"}.png` : "card.png";

  const copyLink = () => {
    if (!grave) return;
    void navigator.clipboard.writeText(shareUrl(grave, epitaph)).then(
      () => toast.success("Share link copied — send it to a friend"),
      () => toast.error("Couldn't copy the link"),
    );
  };

  const download = async () => {
    if (!canvasRef.current) return;
    try {
      downloadBlob(await canvasBlob(canvasRef.current), fileName);
    } catch {
      toast.error("Couldn't create the card image");
    }
  };

  const share = async () => {
    if (!canvasRef.current || !grave) return;
    try {
      const blob = await canvasBlob(canvasRef.current);
      const file = new File([blob], fileName, { type: "image/png" });
      const data = { files: [file], title: `RIP $${grave.ticker}`, text: epitaph, url: shareUrl(grave, epitaph) };
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
        await navigator.share(data);
      } else {
        downloadBlob(blob, fileName);
        toast("Sharing isn't available here, so the card was downloaded instead.");
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("Couldn't share the card");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Hold a bag funeral</DialogTitle>
          <DialogDescription>Pick your worst dead bag, write its epitaph and share the tombstone.</DialogDescription>
        </DialogHeader>

        {!grave ? (
          <p className="text-sm text-muted-foreground">No graves here yet. Paste a wallet or load a demo first.</p>
        ) : (
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-sm">
              <span className="text-muted-foreground">Bag to bury</span>
              <select
                aria-label="Bag to bury"
                value={grave.mint}
                onChange={(e) => setMint(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 font-mono text-sm text-foreground"
              >
                {sorted.map((g, i) => (
                  <option key={g.mint} value={g.mint}>
                    {i === 0 ? "Worst bag · " : ""}${g.ticker} — {g.name} · {fmtCompact(g.balance)} held
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-1.5 text-sm">
              <label htmlFor="epitaph" className="text-muted-foreground">
                Epitaph <span className="font-mono text-xs">({epitaph.length}/{EPITAPH_MAX})</span>
              </label>
              <Textarea
                id="epitaph"
                value={epitaph}
                maxLength={EPITAPH_MAX}
                rows={2}
                placeholder="Here lies a bag I swore I would sell."
                onChange={(e) => setEpitaph(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setEpitaph(p)}
                    className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={CARD_W}
              height={CARD_H}
              aria-label={`Tombstone funeral card for ${grave.name}`}
              className="w-full rounded-md border border-border"
            />

            <div className="grid gap-2 sm:grid-cols-3">
              <Button onClick={copyLink}>
                <Link2 /> Copy Share Link
              </Button>
              <Button variant="secondary" onClick={() => void download()}>
                <Download /> Download Card
              </Button>
              <Button variant="secondary" onClick={() => void share()}>
                <Share2 /> Share Card
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
