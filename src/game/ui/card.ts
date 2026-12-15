import { fmtCompact, fmtMarketCap } from "../sim/rules";
import { proxiedImage } from "../sim/images";
import type { Grave } from "../sim/types";
import { drawEmblem } from "./emblem";

export const CARD_W = 1200;
export const CARD_H = 630;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = (kept[maxLines - 1] ?? "").replace(/.{0,3}$/, "…");
    return kept;
  }
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, start: number, maxWidth: number): void {
  let size = start;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxWidth && size > 18) {
    size -= 2;
    ctx.font = font(size);
  }
}

const artCache = new Map<string, Promise<HTMLImageElement | null>>();

/** Loads a coin's artwork through the app's own address, so the card can still be saved. */
export function loadCoinArt(g: Grave): Promise<HTMLImageElement | null> {
  if (!g.image) return Promise.resolve(null);
  const hit = artCache.get(g.image);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = proxiedImage(g.image ?? "");
  });
  if (artCache.size > 200) artCache.clear();
  artCache.set(g.image, p);
  return p;
}

/** Draws the shareable tombstone funeral card. `art` is the coin's picture, when it has one. */
export function drawFuneralCard(canvas: HTMLCanvasElement, g: Grave, epitaph: string, art: HTMLImageElement | null = null): void {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const serif = (weight: number, size: number) => `${weight} ${size}px Cinzel, "Times New Roman", serif`;
  const mono = (size: number) => `500 ${size}px "IBM Plex Mono", ui-monospace, monospace`;

  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, "#0d1528");
  bg.addColorStop(1, "#05070c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Moon and fog
  const moon = ctx.createRadialGradient(1110, 62, 10, 1110, 62, 200);
  moon.addColorStop(0, "rgba(220,232,255,0.55)");
  moon.addColorStop(1, "rgba(220,232,255,0)");
  ctx.fillStyle = moon;
  ctx.fillRect(860, -150, 500, 420);
  ctx.fillStyle = "#e6edff";
  ctx.beginPath();
  ctx.arc(1110, 62, 34, 0, Math.PI * 2);
  ctx.fill();
  const fog = ctx.createLinearGradient(0, 430, 0, CARD_H);
  fog.addColorStop(0, "rgba(120,150,190,0)");
  fog.addColorStop(1, "rgba(120,150,190,0.16)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, 430, CARD_W, 200);

  // Tombstone
  const sx = 80;
  const sw = 330;
  const top = 120;
  const base = 540;
  const stone = ctx.createLinearGradient(sx, top, sx + sw, base);
  stone.addColorStop(0, "#9aa1ad");
  stone.addColorStop(1, "#5a606b");
  ctx.fillStyle = "#0a0d12";
  ctx.beginPath();
  ctx.ellipse(sx + sw / 2, base + 6, sw * 0.72, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(sx, base);
  ctx.lineTo(sx, top + sw / 2);
  ctx.arc(sx + sw / 2, top + sw / 2, sw / 2, Math.PI, 0);
  ctx.lineTo(sx + sw, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(20,24,32,0.55)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(22,26,34,0.82)";
  // Coin medallion
  const mx = sx + sw / 2;
  const my = 238;
  const mr = 74;
  ctx.fillStyle = "#b98a4a";
  ctx.beginPath();
  ctx.arc(mx, my, mr + 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.clip();
  if (art) {
    const side = Math.min(art.naturalWidth, art.naturalHeight);
    ctx.drawImage(art, (art.naturalWidth - side) / 2, (art.naturalHeight - side) / 2, side, side, mx - mr, my - mr, mr * 2, mr * 2);
  } else drawEmblem(ctx, g, mx - mr, my - mr, mr * 2);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(22,26,34,0.82)";
  ctx.font = serif(700, 34);
  ctx.fillText("R . I . P", mx, 362);
  const tick = "$" + g.ticker;
  fit(ctx, tick, (s) => serif(700, s), 58, sw - 60);
  ctx.fillText(tick, mx, 420);
  ctx.font = serif(500, 22);
  ctx.fillText("gone to zero", mx, 478);

  // Text block
  const x = 480;
  const maxW = CARD_W - x - 60;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#e9b765";
  ctx.font = mono(22);
  ctx.fillText("IN LOVING MEMORY OF", x, 110);
  ctx.fillStyle = "#f4f1e8";
  fit(ctx, g.name, (s) => serif(700, s), 68, maxW);
  ctx.fillText(g.name, x, 185);
  ctx.fillStyle = "#6ef2a0";
  ctx.font = mono(34);
  ctx.fillText(tick, x, 235);

  const stat = (label: string, value: string, sxx: number) => {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath();
    ctx.roundRect(sxx, 270, 300, 104, 12);
    ctx.fill();
    ctx.fillStyle = "#9aa6bf";
    ctx.font = mono(18);
    ctx.fillText(label, sxx + 20, 305);
    ctx.fillStyle = "#f4f1e8";
    fit(ctx, value, mono, 34, 260);
    ctx.fillText(value, sxx + 20, 350);
  };
  stat("STILL HOLDING", `${fmtCompact(g.balance)} ${g.ticker}`, x);
  stat("MARKET CAP  (< $5K)", fmtMarketCap(g.marketCap), x + 320);

  ctx.fillStyle = "#dfe5f2";
  ctx.font = `italic 400 34px Georgia, "Times New Roman", serif`;
  const lines = wrap(ctx, `“${epitaph.trim() || "Here lies a bag I swore I would sell."}”`, maxW, 3);
  lines.forEach((l, i) => ctx.fillText(l, x, 440 + i * 44));

  ctx.fillStyle = "#9aa6bf";
  ctx.font = mono(20);
  ctx.fillText("PUMP CEMETERY  ·  dig up your own dead bags", x, 590);
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not render the card"))), "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
