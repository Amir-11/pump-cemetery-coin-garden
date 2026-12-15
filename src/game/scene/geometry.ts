import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { PlacedGrave } from "../sim/types";

type RGB = [number, number, number];
const STONE: RGB = [1, 1, 1];
const PALE: RGB = [1.12, 1.1, 1.06];
const MOSS: RGB = [0.72, 0.86, 0.7];
const EARTH: RGB = [0.34, 0.25, 0.19];
const DARK: RGB = [0.1, 0.1, 0.12];
const BRONZE: RGB = [0.95, 0.72, 0.4];

/** Tints one part of a monument; the stone texture and the per-grave shade multiply it. */
function part(g: THREE.BufferGeometry, color: RGB = STONE): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(n.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "uv") n.deleteAttribute(name);
  }
  n.clearGroups();
  const count = n.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set(color, i * 3);
  n.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return n;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(parts, false);
  if (!out) throw new Error("could not merge geometry");
  parts.forEach((p) => p.dispose());
  return out;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const BEVEL = 0.025;

function extrude(shape: THREE.Shape, d: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 2,
    curveSegments: 12,
  });
  g.translate(0, 0, -d / 2);
  return g;
}

function roundSlab(w: number, h: number, d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  s.lineTo(w / 2, 0);
  s.closePath();
  return extrude(s, d);
}

function gothicSlab(w: number, h: number, d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const sh = h - w * 0.75;
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, sh);
  s.quadraticCurveTo(-w / 2, h - w * 0.2, 0, h);
  s.quadraticCurveTo(w / 2, h - w * 0.2, w / 2, sh);
  s.lineTo(w / 2, 0);
  s.closePath();
  return extrude(s, d);
}

function shoulderSlab(w: number, sh: number, r: number, d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, sh);
  s.lineTo(-r - 0.06, sh);
  s.lineTo(-r, sh + 0.1);
  s.absarc(0, sh + 0.1, r, Math.PI, 0, true);
  s.lineTo(r + 0.06, sh);
  s.lineTo(w / 2, sh);
  s.lineTo(w / 2, 0);
  s.closePath();
  return extrude(s, d);
}

/** Earth bed with a low stone kerb in front of a monument. */
function bed(w: number, len: number, z0: number): THREE.BufferGeometry[] {
  const zc = z0 + len / 2;
  return [
    part(box(w - 0.16, 0.12, len - 0.1, 0, 0.06, zc), EARTH),
    part(box(0.1, 0.18, len, -w / 2, 0.09, zc), MOSS),
    part(box(0.1, 0.18, len, w / 2, 0.09, zc), MOSS),
    part(box(w + 0.1, 0.18, 0.1, 0, 0.09, z0 + len), MOSS),
  ];
}

function mound(w: number, len: number, z0: number): THREE.BufferGeometry {
  return part(new THREE.SphereGeometry(1, 10, 6).scale(w / 2, 0.14, len / 2).translate(0, 0.02, z0 + len / 2), EARTH);
}

function cross(shaftH: number, y0: number, armW: number, t: number, ring: number): THREE.BufferGeometry[] {
  const armY = y0 + shaftH * 0.72;
  const parts = [
    part(box(t * 1.25, shaftH, t, 0, y0 + shaftH / 2, 0), PALE),
    part(box(armW, t * 1.2, t, 0, armY, 0), PALE),
  ];
  if (ring > 0) parts.push(part(new THREE.TorusGeometry(ring, t * 0.28, 6, 24).translate(0, armY, 0), PALE));
  return parts;
}

export type GraveKind = {
  geometry: () => THREE.BufferGeometry;
  /** Inscription plaque: centre height, distance in front of centre, width, height. */
  label: { y: number; z: number; w: number; h: number };
  /** Coin medallion: centre height, distance in front, radius. */
  medal: { y: number; z: number; r: number };
  /** Where flowers and candles sit, in front of the monument. */
  foot: number;
  /** Radius of the selection ring. */
  ring: number;
  /** Shrinks wide monuments so neighbours never touch. */
  fit: number;
};

const F = 0.1 + BEVEL + 0.004;

export const KINDS: GraveKind[] = [
  // 0-2: small weathered stones for dust bags
  {
    geometry: () => merged([part(roundSlab(0.85, 1.15, 0.2)), mound(0.8, 1.5, 0.2)]),
    label: { y: 0.42, z: F, w: 0.72, h: 0.36 },
    medal: { y: 0.83, z: F, r: 0.17 },
    foot: 0.45,
    ring: 1.0,
    fit: 1,
  },
  {
    geometry: () => merged([part(gothicSlab(0.82, 1.35, 0.2)), mound(0.8, 1.5, 0.2)]),
    label: { y: 0.42, z: F, w: 0.7, h: 0.35 },
    medal: { y: 0.86, z: F, r: 0.17 },
    foot: 0.45,
    ring: 1.0,
    fit: 1,
  },
  {
    geometry: () =>
      merged([part(box(0.9, 0.5, 0.5, 0, 0.25, 0), STONE), ...cross(1.25, 0.5, 0.8, 0.2, 0), mound(0.8, 1.5, 0.3)]),
    label: { y: 0.25, z: 0.255, w: 0.8, h: 0.4 },
    medal: { y: 1.4, z: 0.105, r: 0.15 },
    foot: 0.55,
    ring: 1.0,
    fit: 1,
  },
  // 3-4: tall headstones for real bags
  {
    geometry: () =>
      merged([
        part(box(1.7, 0.2, 0.75, 0, 0.1, 0), MOSS),
        part(box(1.42, 0.2, 0.58, 0, 0.3, 0)),
        part(shoulderSlab(1.2, 1.2, 0.42, 0.26).translate(0, 0.4, 0)),
        ...bed(1.5, 2.0, 0.4),
      ]),
    label: { y: 0.98, z: 0.13 + BEVEL + 0.004, w: 1.0, h: 0.5 },
    medal: { y: 1.72, z: 0.13 + BEVEL + 0.004, r: 0.27 },
    foot: 0.75,
    ring: 1.45,
    fit: 1,
  },
  {
    geometry: () =>
      merged([
        part(box(1.6, 0.2, 0.8, 0, 0.1, 0), MOSS),
        part(box(1.2, 0.2, 0.6, 0, 0.3, 0)),
        part(box(1.0, 0.7, 0.42, 0, 0.75, 0)),
        ...cross(2.0, 1.1, 1.15, 0.24, 0.42),
        ...bed(1.5, 2.0, 0.42),
      ]),
    label: { y: 0.75, z: 0.215, w: 0.9, h: 0.45 },
    medal: { y: 2.54, z: 0.125, r: 0.2 },
    foot: 0.75,
    ring: 1.45,
    fit: 1,
  },
  // 5-6: monuments for the worst bags
  {
    geometry: () =>
      merged([
        part(box(2.2, 0.22, 2.2, 0, 0.11, 0), MOSS),
        part(box(1.8, 0.22, 1.8, 0, 0.33, 0)),
        part(box(1.3, 1.15, 1.3, 0, 1.02, 0)),
        part(box(1.5, 0.14, 1.5, 0, 1.66, 0), PALE),
        part(new THREE.CylinderGeometry(0.3, 0.5, 3.3, 4).rotateY(Math.PI / 4).translate(0, 3.38, 0)),
        part(new THREE.ConeGeometry(0.3, 0.55, 4).rotateY(Math.PI / 4).translate(0, 5.3, 0), PALE),
        ...[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => part(box(0.18, 0.75, 0.18, sx * 1.25, 0.37, sz * 1.25), DARK)),
        ),
      ]),
    label: { y: 0.82, z: 0.655, w: 1.1, h: 0.55 },
    medal: { y: 1.33, z: 0.655, r: 0.19 },
    foot: 1.3,
    ring: 1.9,
    fit: 0.88,
  },
  {
    geometry: () => {
      const roof = new THREE.Shape();
      roof.moveTo(-1.4, 0);
      roof.lineTo(1.4, 0);
      roof.lineTo(0, 0.85);
      roof.closePath();
      return merged([
        part(box(2.8, 0.2, 2.6, 0, 0.1, 0), MOSS),
        part(box(2.5, 0.16, 2.3, 0, 0.28, 0)),
        part(box(2.1, 1.9, 1.9, 0, 1.31, -0.1)),
        part(box(2.6, 0.18, 2.4, 0, 2.35, 0), PALE),
        part(new THREE.ExtrudeGeometry(roof, { depth: 2.4, bevelEnabled: false }).translate(0, 2.44, -1.2)),
        part(box(0.85, 1.4, 0.06, 0, 1.06, 0.86), DARK),
        part(box(1.05, 0.12, 0.1, 0, 1.82, 0.88), BRONZE),
        ...[-0.95, 0.95].map((x) =>
          part(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 10).translate(x, 1.31, 1.02), PALE),
        ),
      ]);
    },
    label: { y: 2.08, z: 0.856, w: 1.0, h: 0.36 },
    medal: { y: 2.74, z: 1.205, r: 0.24 },
    foot: 1.45,
    ring: 2.1,
    fit: 0.74,
  },
];

function pickHash(mint: string): number {
  let h = 7;
  for (let i = 0; i < 12; i++) h = (h * 33 + mint.charCodeAt(i)) % 9973;
  return h;
}

/** Which monument a grave gets: its size tier picks the family, its mint picks the design. */
export function kindIndex(p: PlacedGrave): number {
  const h = pickHash(p.grave.mint);
  if (p.tier === 2) return 5 + (h % 2);
  if (p.tier === 1) return 3 + (h % 2);
  return h % 3;
}

export function deadTreeGeometry(): THREE.BufferGeometry {
  const branch = (len: number, y: number, rz: number, ry: number) =>
    new THREE.CylinderGeometry(0.04, 0.1, len, 5)
      .translate(0, len / 2, 0)
      .rotateZ(rz)
      .rotateY(ry)
      .translate(0, y, 0);
  return merged(
    [
      new THREE.CylinderGeometry(0.14, 0.34, 5.5, 6).translate(0, 2.75, 0),
      branch(2.6, 3.2, 0.9, 0.3),
      branch(2.2, 4.0, -0.8, 1.4),
      branch(1.9, 4.6, 0.6, 3.2),
      branch(1.6, 5.2, -0.5, 4.6),
      branch(1.4, 5.4, 0.3, 2.2),
    ].map((g) => part(g)),
  );
}
