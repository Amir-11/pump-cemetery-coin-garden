import type { Grave } from "../sim/types";

function hue(mint: string): number {
  let h = 0;
  for (let i = 0; i < mint.length; i++) h = (h * 31 + mint.charCodeAt(i)) % 360;
  return h;
}

/** Draws a coin emblem for a coin that has no artwork: a tinted coin face with its initials. */
export function drawEmblem(ctx: CanvasRenderingContext2D, g: Pick<Grave, "mint" | "ticker">, x: number, y: number, size: number): void {
  const h = hue(g.mint);
  const r = size / 2;
  const grad = ctx.createRadialGradient(x + r * 0.7, y + r * 0.6, r * 0.1, x + r, y + r, r);
  grad.addColorStop(0, `hsl(${h} 70% 62%)`);
  grad.addColorStop(1, `hsl(${(h + 40) % 360} 60% 22%)`);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = size * 0.045;
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(x + r, y + r, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${size * 0.4}px Cinzel, "Times New Roman", serif`;
  ctx.fillText(g.ticker.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?", x + r, y + r + size * 0.03);
  ctx.restore();
}

export function emblemCanvas(g: Pick<Grave, "mint" | "ticker">, size = 128): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) drawEmblem(ctx, g, 0, 0, size);
  return c;
}

const urls = new Map<string, string>();

/** Emblem as an image address for plain <img> tags. Cached per coin. */
export function emblemUrl(g: Pick<Grave, "mint" | "ticker">): string {
  const hit = urls.get(g.mint);
  if (hit) return hit;
  const url = emblemCanvas(g, 96).toDataURL("image/png");
  if (urls.size > 3000) urls.clear();
  urls.set(g.mint, url);
  return url;
}
