import * as THREE from "three";

import { proxiedImage } from "../sim/images";
import { fmtCompact, fmtMarketCap } from "../sim/rules";
import type { Grave } from "../sim/types";
import { emblemCanvas } from "../ui/emblem";

const MAX = 160;

type Entry = { tex: THREE.Texture; loading: boolean };
const coins = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;

export function subscribeCoins(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function coinsVersion(): number {
  return version;
}

function evict<T extends { tex: THREE.Texture }>(map: Map<string, T>): void {
  while (map.size > MAX) {
    const first = map.keys().next().value;
    if (first === undefined) return;
    map.get(first)?.tex.dispose();
    map.delete(first);
  }
}

function prepare(t: THREE.Texture): THREE.Texture {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Medallion texture for a coin: its emblem at once, swapped for the real artwork when it loads.
 * Subscribers are told when a swap happens.
 */
export function coinTexture(g: Grave): THREE.Texture {
  const hit = coins.get(g.mint);
  if (hit) return hit.tex;
  const entry: Entry = { tex: prepare(new THREE.CanvasTexture(emblemCanvas(g))), loading: g.image !== null };
  coins.set(g.mint, entry);
  evict(coins);
  if (g.image) {
    new THREE.TextureLoader().load(
      proxiedImage(g.image),
      (loaded) => {
        if (coins.get(g.mint) !== entry) {
          loaded.dispose();
          return;
        }
        entry.tex.dispose();
        entry.tex = prepare(loaded);
        entry.loading = false;
        version++;
        listeners.forEach((fn) => fn());
      },
      undefined,
      () => {
        entry.loading = false;
      },
    );
  }
  return entry.tex;
}

const plaques = new Map<string, { tex: THREE.Texture }>();

/** Engraved plaque: R.I.P., ticker, name, and what is left of the bag. */
export function plaqueTexture(g: Grave): THREE.Texture {
  const hit = plaques.get(g.mint);
  if (hit) return hit.tex;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const serif = (w: number, s: number) => `${w} ${s}px Cinzel, "Times New Roman", serif`;
    ctx.fillStyle = "rgba(10,12,16,0.42)";
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 244, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(226,196,138,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 228, 10);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(226,196,138,0.9)";
    ctx.font = serif(500, 26);
    ctx.fillText("✝   R . I . P   ✝", 256, 46);
    ctx.fillStyle = "rgba(248,244,232,0.98)";
    const ticker = "$" + g.ticker.slice(0, 12);
    let size = 84;
    do {
      ctx.font = serif(700, size);
      size -= 4;
    } while (ctx.measureText(ticker).width > 450 && size > 24);
    ctx.fillText(ticker, 256, 116);
    ctx.fillStyle = "rgba(222,226,236,0.85)";
    let name = g.name;
    ctx.font = serif(500, 26);
    while (ctx.measureText(name).width > 440 && name.length > 4) name = name.slice(0, -2);
    ctx.fillText(name === g.name ? name : name + "…", 256, 172);
    ctx.fillStyle = "rgba(150,255,190,0.85)";
    ctx.font = `500 22px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillText(`${fmtCompact(g.balance)} held · ${g.marketCap === null ? "no market" : fmtMarketCap(g.marketCap)}`, 256, 214);
  }
  const tex = prepare(new THREE.CanvasTexture(c));
  plaques.set(g.mint, { tex });
  evict(plaques);
  return tex;
}

/** Plaques are redrawn after the display font loads. */
export function clearPlaques(): void {
  for (const p of plaques.values()) p.tex.dispose();
  plaques.clear();
}
