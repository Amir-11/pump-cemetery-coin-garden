import { sizeForRank, sortWorstFirst } from "./rules";
import type { Grave, PlacedGrave, PlotId } from "./types";

export type Plot = { id: PlotId; title: string; side: -1 | 1; zc: number };

export const PLOTS: Plot[] = [
  { id: "cupsey", title: "CUPSEY'S CEMETERY", side: -1, zc: -24 },
  { id: "alon", title: "ALON'S CEMETERY", side: -1, zc: -68 },
  { id: "yours", title: "YOUR CEMETERY", side: 1, zc: -24 },
  { id: "ansem", title: "ANSEM'S CEMETERY", side: 1, zc: -68 },
];

export function plotById(id: PlotId): Plot {
  const p = PLOTS.find((x) => x.id === id);
  if (!p) throw new Error("unknown plot " + id);
  return p;
}

/** World dimensions, in metres. */
export const FENCE_X = 6.5; // iron fence line on each side of the avenue
export const PLOT_NEAR = 7; // plot starts here (|x|)
export const PLOT_FAR = 47;
export const PLOT_HALF_LEN = 18; // half length along the avenue
export const GATE_HALF = 2.4;
export const ROAD_HALF = 4;
export const ROAD_Z_START = 14;
export const ROAD_Z_END = -100;
export const START = { x: 0, z: 10, yaw: 0 };

/** Graves shown per plot at once; a bigger cemetery is split into sections. */
export const GRAVES_PER_SECTION = 120;
const COLS = 12;
const COL_START = 4.5;
const SPACING = 3;
const ROW_START = 3.5;

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function sectionCount(total: number): number {
  return Math.max(1, Math.ceil(total / GRAVES_PER_SECTION));
}

/**
 * Lays out one section of a cemetery. Graves are ranked worst (biggest bag) first across the
 * whole cemetery, so section 1 holds the biggest monuments, closest to the gate.
 */
export function placeGraves(plot: Plot, graves: Grave[], section: number): PlacedGrave[] {
  const sorted = sortWorstFirst(graves);
  const start = section * GRAVES_PER_SECTION;
  const slice = sorted.slice(start, start + GRAVES_PER_SECTION);
  return slice.map((grave, i) => {
    const col = Math.floor(i / 10);
    const inCol = i % 10;
    const rowSide = inCol % 2 === 0 ? 1 : -1;
    const row = Math.floor(inCol / 2);
    const u = COL_START + (col % COLS) * SPACING + (hash(grave.mint + "u") - 0.5) * 0.5;
    const v = rowSide * (ROW_START + row * SPACING) + (hash(grave.mint + "v") - 0.5) * 0.5;
    const { tier, scale } = sizeForRank(start + i, sorted.length);
    return {
      grave,
      plot: plot.id,
      x: plot.side * (PLOT_NEAR + u),
      z: plot.zc + v,
      rotY: -plot.side * (Math.PI / 2) + (hash(grave.mint + "r") - 0.5) * 0.16,
      tier,
      scale,
    };
  });
}

/** Which section of its cemetery a grave sits in, or -1. */
export function sectionOf(graves: Grave[], mint: string): number {
  const idx = sortWorstFirst(graves).findIndex((g) => g.mint === mint);
  return idx < 0 ? -1 : Math.floor(idx / GRAVES_PER_SECTION);
}

type Rect = { x0: number; x1: number; z0: number; z1: number };

const WALKABLE: Rect[] = [
  { x0: -5.8, x1: 5.8, z0: ROAD_Z_END + 2, z1: ROAD_Z_START - 1 },
  ...PLOTS.flatMap((p): Rect[] => {
    const a = p.side * (PLOT_NEAR + 0.6);
    const b = p.side * (PLOT_FAR - 0.6);
    const g0 = p.side * 5;
    const g1 = p.side * (PLOT_NEAR + 1.2);
    return [
      {
        x0: Math.min(a, b),
        x1: Math.max(a, b),
        z0: p.zc - PLOT_HALF_LEN + 0.6,
        z1: p.zc + PLOT_HALF_LEN - 0.6,
      },
      { x0: Math.min(g0, g1), x1: Math.max(g0, g1), z0: p.zc - 1.6, z1: p.zc + 1.6 },
    ];
  }),
];

export function isWalkable(x: number, z: number): boolean {
  return WALKABLE.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
}

/**
 * Moves by (dx, dz), sliding along walls: when the full step is blocked, each axis is tried
 * alone, so the walker never sticks on a gate post or wall.
 */
export function step(x: number, z: number, dx: number, dz: number): { x: number; z: number } {
  if (isWalkable(x + dx, z + dz)) return { x: x + dx, z: z + dz };
  if (isWalkable(x + dx, z)) return { x: x + dx, z };
  if (isWalkable(x, z + dz)) return { x, z: z + dz };
  return { x, z };
}

export type Pose = { x: number; z: number; yaw: number };

/** Standing on the avenue, facing a plot's gate. */
export function gatePose(plot: Plot): Pose {
  return { x: plot.side * 1.5, z: plot.zc, yaw: -plot.side * (Math.PI / 2) };
}

/** Standing right in front of a grave, facing its inscription. */
export function gravePose(p: PlacedGrave): Pose {
  const plot = plotById(p.plot);
  const dist = p.tier === 2 ? 5.2 : 3;
  let x = p.x - plot.side * dist;
  const min = PLOT_NEAR + 0.7;
  if (Math.abs(x) < min) x = plot.side * min;
  return { x, z: p.z, yaw: -plot.side * (Math.PI / 2) };
}
