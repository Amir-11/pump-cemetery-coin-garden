import { Sparkles, Stars } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";

import { input, player, readAxes } from "../player";
import {
  FENCE_X,
  GATE_HALF,
  PLOTS,
  PLOT_FAR,
  PLOT_HALF_LEN,
  PLOT_NEAR,
  ROAD_HALF,
  ROAD_Z_END,
  ROAD_Z_START,
  step,
} from "../sim/layout";
import type { PlacedGrave } from "../sim/types";
import { clearPlaques, coinTexture, coinsVersion, plaqueTexture, subscribeCoins } from "./coinTextures";
import { KINDS, deadTreeGeometry, kindIndex, type GraveKind } from "./geometry";
import { cobbleTexture, noiseTexture, signTexture } from "./textures";

// Feel
const WALK = 6.5;
const RUN = 11;
const TURN = 1.9;
const ACCEL = 9;
const EYE = 1.7;
const LOOK_YAW = 0.0042;
const LOOK_PITCH = 0.003;
const NEAR_RADIUS = 2.0;

const SKY = "#0a1020";
const LAMP = "#ffb469";

type BoxSpec = { p: [number, number, number]; s: [number, number, number] };

function Boxes({ items, children }: { items: BoxSpec[]; children: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    items.forEach((b, i) => {
      d.position.set(...b.p);
      d.scale.set(...b.s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      <boxGeometry />
      {children}
    </instancedMesh>
  );
}

function fenceRuns(): [number, number][] {
  // z ranges of fence between the gate openings, same on both sides of the avenue.
  const zs = [...new Set(PLOTS.map((p) => p.zc))].sort((a, b) => b - a);
  const runs: [number, number][] = [];
  let from = ROAD_Z_START;
  for (const zc of zs) {
    runs.push([from, zc + GATE_HALF + 0.45]);
    from = zc - GATE_HALF - 0.45;
  }
  runs.push([from, ROAD_Z_END]);
  return runs;
}

function useStatic() {
  return useMemo(() => {
    const stone: BoxSpec[] = [];
    const iron: BoxSpec[] = [];
    const lanterns: BoxSpec[] = [];
    const runs = fenceRuns();
    for (const side of [-1, 1] as const) {
      const x = side * FENCE_X;
      for (const [a, b] of runs) {
        const len = a - b;
        const mid = (a + b) / 2;
        stone.push({ p: [x, 0.25, mid], s: [0.5, 0.5, len] });
        iron.push({ p: [x, 0.95, mid], s: [0.06, 0.06, len] });
        iron.push({ p: [x, 2.1, mid], s: [0.06, 0.06, len] });
        for (let z = a - 0.25; z > b; z -= 0.5) iron.push({ p: [x, 1.45, z], s: [0.05, 1.9, 0.05] });
      }
    }
    for (const p of PLOTS) {
      const s = p.side;
      const depth = PLOT_FAR - FENCE_X;
      stone.push({ p: [s * PLOT_FAR, 0.8, p.zc], s: [0.6, 1.6, PLOT_HALF_LEN * 2 + 0.6] });
      for (const dz of [-PLOT_HALF_LEN, PLOT_HALF_LEN]) {
        stone.push({ p: [s * (FENCE_X + depth / 2), 0.8, p.zc + dz], s: [depth, 1.6, 0.6] });
      }
      for (const dz of [-GATE_HALF - 0.45, GATE_HALF + 0.45]) {
        stone.push({ p: [s * FENCE_X, 2.05, p.zc + dz], s: [0.9, 4.1, 0.9] });
        stone.push({ p: [s * FENCE_X, 4.2, p.zc + dz], s: [1.15, 0.22, 1.15] });
        lanterns.push({ p: [s * (FENCE_X - 0.62), 3.2, p.zc + dz], s: [0.3, 0.46, 0.3] });
      }
      iron.push({ p: [s * FENCE_X, 4.95, p.zc], s: [0.3, 1.3, GATE_HALF * 2 + 1.9] });
    }
    const lamps: [number, number][] = [
      [-5.2, -8],
      [5.2, -46],
      [-5.2, -46],
      [5.2, -92],
    ];
    for (const [x, z] of lamps) {
      iron.push({ p: [x, 2.2, z], s: [0.14, 4.4, 0.14] });
      iron.push({ p: [x - Math.sign(x) * 0.45, 4.3, z], s: [1.0, 0.1, 0.1] });
      lanterns.push({ p: [x - Math.sign(x) * 0.9, 4.0, z], s: [0.36, 0.5, 0.36] });
    }
    const lights: [number, number, number][] = [
      ...lamps.map(([x, z]): [number, number, number] => [x - Math.sign(x) * 0.9, 3.8, z]),
      ...PLOTS.map((p): [number, number, number] => [p.side * (FENCE_X - 1.4), 3.3, p.zc]),
    ];
    return { stone, iron, lanterns, lights };
  }, []);
}

function Signs({ fontsReady }: { fontsReady: boolean }) {
  const textures = useMemo(
    () => PLOTS.map((p) => signTexture(p.title)),
    // Redrawn once the display font has loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fontsReady],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  return (
    <>
      {PLOTS.map((p, i) => {
        const map = textures[i];
        if (!map) return null;
        return [-1, 1].map((face) => (
          <mesh
            key={p.id + face}
            position={[p.side * FENCE_X + face * 0.16, 4.95, p.zc]}
            rotation={[0, face * (Math.PI / 2), 0]}
          >
            <planeGeometry args={[6.4, 1.2]} />
            <meshBasicMaterial map={map} toneMapped={false} />
          </mesh>
        ));
      })}
    </>
  );
}

function Ground() {
  const tex = useMemo(
    () => ({
      grass: noiseTexture("#151d19", ["#22302a", "#0d1310", "#2b3a30", "#1a2520"], [70, 70], 3),
      road: cobbleTexture([2, 28]),
      gravel: noiseTexture("#2a2c31", ["#3c3f46", "#1c1e22", "#4a4d55"], [10, 1], 9),
    }),
    [],
  );
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const roadLen = ROAD_Z_START - ROAD_Z_END;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -45]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial map={tex.grass} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, (ROAD_Z_START + ROAD_Z_END) / 2]}>
        <planeGeometry args={[ROAD_HALF * 2, roadLen]} />
        <meshStandardMaterial map={tex.road} roughness={0.9} />
      </mesh>
      {PLOTS.map((p) => (
        <mesh
          key={p.id}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[p.side * ((ROAD_HALF + PLOT_FAR - 1) / 2), 0.015, p.zc]}
        >
          <planeGeometry args={[PLOT_FAR - 1 - ROAD_HALF, 3.4]} />
          <meshStandardMaterial map={tex.gravel} roughness={1} />
        </mesh>
      ))}
    </>
  );
}

function Trees() {
  const geo = useMemo(() => deadTreeGeometry(), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const out: [number, number, number, number][] = [];
    let s = 5;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) out.push([side * (12 + rnd() * 32), -46 + (rnd() - 0.5) * 4, rnd() * 6, 0.9 + rnd() * 0.7]);
      for (let i = 0; i < 6; i++) out.push([side * (50 + rnd() * 10), -5 - rnd() * 85, rnd() * 6, 1 + rnd() * 0.9]);
      for (let i = 0; i < 3; i++) out.push([side * (10 + rnd() * 34), 3 + rnd() * 8, rnd() * 6, 0.9 + rnd() * 0.6]);
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    spots.forEach(([x, z, ry, sc], i) => {
      d.position.set(x, 0, z);
      d.rotation.set(0, ry, 0);
      d.scale.setScalar(sc);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [spots]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, spots.length]}>
      <meshStandardMaterial color="#1b1814" roughness={1} vertexColors />
    </instancedMesh>
  );
}

function mintShade(mint: string): number {
  let h = 0;
  for (let i = 0; i < 8; i++) h = (h * 31 + mint.charCodeAt(i)) % 997;
  return h / 997;
}

type Stone = { p: PlacedGrave; kind: GraveKind; s: number; /** Sideways lean of small old stones. */ roll: number };

function toStones(placed: PlacedGrave[]): { stones: Stone[]; byKind: Stone[][] } {
  const byKind: Stone[][] = KINDS.map(() => []);
  const stones = placed.map((p) => {
    const k = kindIndex(p);
    const kind = KINDS[k] ?? KINDS[0]!;
    const stone = { p, kind, s: p.scale * kind.fit, roll: p.tier === 0 ? (0.5 - mintShade(p.grave.mint)) * 0.16 : 0 };
    byKind[k]?.push(stone);
    return stone;
  });
  return { stones, byKind };
}

/** A point given in a monument's own space (x right, z towards the visitor), in world space. */
function local(st: Stone, lx: number, lz: number): [number, number] {
  const cos = Math.cos(st.p.rotY);
  const sin = Math.sin(st.p.rotY);
  return [st.p.x + (lx * cos + lz * sin) * st.s, st.p.z + (-lx * sin + lz * cos) * st.s];
}

function KindMesh({
  list,
  geometry,
  material,
  onPick,
}: {
  list: Stone[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  onPick: (mint: string) => void;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    list.forEach(({ p, s, roll }, i) => {
      const shade = mintShade(p.grave.mint);
      d.position.set(p.x, 0, p.z);
      d.rotation.set(0, p.rotY, roll);
      d.scale.setScalar(s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      const v = 0.78 + shade * 0.4;
      const mossy = shade > 0.7 ? 0.9 : 1;
      c.setRGB(v * mossy, v * 1.02, v * 1.06 * mossy);
      m.setColorAt(i, c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, list.length]}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        const st = e.instanceId === undefined ? undefined : list[e.instanceId];
        if (st) onPick(st.p.grave.mint);
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    />
  );
}

function Graves({ byKind, onPick }: { byKind: Stone[][]; onPick: (mint: string) => void }) {
  const geos = useMemo(() => KINDS.map((k) => k.geometry()), []);
  const tex = useMemo(() => noiseTexture("#9a9fa9", ["#7b828d", "#b3b8c1", "#666c77", "#86937f", "#55595f"], [1.3, 1.3], 21), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, vertexColors: true }), [tex]);
  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose());
      tex.dispose();
      material.dispose();
    },
    [geos, tex, material],
  );
  return (
    <>
      {byKind.map((list, k) => {
        const geometry = geos[k];
        if (!geometry || list.length === 0) return null;
        return <KindMesh key={`${k}:${list.length}`} list={list} geometry={geometry} material={material} onPick={onPick} />;
      })}
    </>
  );
}

/** Bronze medallion frame on every grave; the coin picture is drawn on the nearest ones. */
function Medallions({ stones }: { stones: Stone[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 0.05, 28).rotateX(Math.PI / 2), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const off = new THREE.Matrix4();
    const out = new THREE.Matrix4();
    stones.forEach((st, i) => {
      d.position.set(st.p.x, 0, st.p.z);
      d.rotation.set(0, st.p.rotY, st.roll);
      d.scale.setScalar(st.s);
      d.updateMatrix();
      const r = st.kind.medal.r * 1.16;
      off.makeScale(r, r, 1).setPosition(0, st.kind.medal.y, st.kind.medal.z - 0.012);
      m.setMatrixAt(i, out.multiplyMatrices(d.matrix, off));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [stones]);
  if (stones.length === 0) return null;
  return (
    <instancedMesh key={stones.length} ref={ref} args={[geo, undefined, stones.length]}>
      <meshStandardMaterial color="#b98a4a" roughness={0.45} metalness={0.75} emissive="#3a2a12" />
    </instancedMesh>
  );
}

/** Candles at the foot of every proper headstone and monument; the flames flicker together. */
function Candles({ stones }: { stones: Stone[] }) {
  const spots = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const st of stones) {
      if (st.p.tier === 0) continue;
      const n = st.p.tier === 2 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const side = n === 2 ? (i === 0 ? -1 : 1) : mintShade(st.p.grave.mint) > 0.5 ? 1 : -1;
        const [x, z] = local(st, side * (st.p.tier === 2 ? 0.75 : 0.5), st.kind.foot + 0.12);
        out.push([x, z, 0.22 + mintShade(st.p.grave.mint) * 0.12]);
      }
    }
    return out;
  }, [stones]);
  const wax = useRef<THREE.InstancedMesh>(null);
  const flame = useRef<THREE.InstancedMesh>(null);
  const flameMat = useRef<THREE.MeshBasicMaterial>(null);
  const flameGeo = useMemo(() => new THREE.SphereGeometry(0.05, 8, 8).scale(1, 1.9, 1), []);
  useEffect(() => () => flameGeo.dispose(), [flameGeo]);
  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    spots.forEach(([x, z, h], i) => {
      d.position.set(x, h / 2 + 0.1, z);
      d.scale.set(1, h, 1);
      d.updateMatrix();
      wax.current?.setMatrixAt(i, d.matrix);
      d.position.set(x, h + 0.17, z);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      flame.current?.setMatrixAt(i, d.matrix);
    });
    for (const m of [wax.current, flame.current]) {
      if (!m) continue;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }, [spots]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const f = 0.82 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23.7) * 0.06;
    flameMat.current?.color.setRGB(1.6 * f, 0.95 * f, 0.35 * f);
  });
  if (spots.length === 0) return null;
  return (
    <group key={spots.length}>
      <instancedMesh ref={wax} args={[undefined, undefined, spots.length]}>
        <cylinderGeometry args={[0.045, 0.05, 1, 8]} />
        <meshStandardMaterial color="#e9e0c8" roughness={0.6} emissive="#5a3a14" emissiveIntensity={0.7} />
      </instancedMesh>
      <instancedMesh ref={flame} args={[flameGeo, undefined, spots.length]}>
        <meshBasicMaterial ref={flameMat} color="#ffb04a" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

function Flowers({ stones, flowers }: { stones: Stone[]; flowers: Record<string, number> }) {
  const spots = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const st of stones) {
      const n = Math.min(flowers[st.p.grave.mint] ?? 0, 9);
      for (let i = 0; i < n; i++) {
        const [x, z] = local(st, (i - (n - 1) / 2) * 0.16, st.kind.foot + (i % 2) * 0.12);
        out.push([x, z, i]);
      }
    }
    return out;
  }, [stones, flowers]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    const palette = ["#ff7eb6", "#fff1f5", "#ffd166", "#ff9ecf", "#c9a7ff"];
    spots.forEach(([x, z, k], i) => {
      d.position.set(x, 0.2, z);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, c.set(palette[k % palette.length] ?? "#ff7eb6"));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [spots]);
  if (spots.length === 0) return null;
  return (
    <instancedMesh key={spots.length} ref={ref} args={[undefined, undefined, spots.length]}>
      <sphereGeometry args={[0.09, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Detail({ st }: { st: Stone }) {
  const { label, medal } = st.kind;
  // Re-render when a coin's real picture replaces its emblem.
  useSyncExternalStore(subscribeCoins, coinsVersion);
  return (
    <group position={[st.p.x, 0, st.p.z]} rotation={[0, st.p.rotY, st.roll]} scale={st.s}>
      <mesh position={[0, label.y, label.z + 0.006]}>
        <planeGeometry args={[label.w, label.h]} />
        <meshBasicMaterial map={plaqueTexture(st.p.grave)} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, medal.y, medal.z + 0.02]}>
        <circleGeometry args={[medal.r, 32]} />
        <meshBasicMaterial map={coinTexture(st.p.grave)} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Inscriptions and coin pictures are drawn only on the monuments closest to the walker. */
function NearbyDetails({ stones, fontsReady }: { stones: Stone[]; fontsReady: boolean }) {
  const [near, setNear] = useState<Stone[]>([]);
  const keyRef = useRef("");
  const acc = useRef(1);
  useEffect(() => {
    if (fontsReady) clearPlaques();
    keyRef.current = "";
    acc.current = 1;
  }, [stones, fontsReady]);
  useFrame((_, delta) => {
    acc.current += delta;
    if (acc.current < 0.3) return;
    acc.current = 0;
    const list = stones
      .map((st) => ({ st, d: (st.p.x - player.x) ** 2 + (st.p.z - player.z) ** 2 }))
      .filter((e) => e.d < 26 * 26)
      .sort((a, b) => a.d - b.d)
      .slice(0, 26)
      .map((e) => e.st);
    const key = list.map((st) => st.p.grave.mint).join("|");
    if (key !== keyRef.current) {
      keyRef.current = key;
      setNear(list);
    }
  });
  return (
    <>
      {near.map((st) => (
        <Detail key={st.p.grave.mint} st={st} />
      ))}
    </>
  );
}

function SelectedGlow({ selected: st }: { selected: Stone | null }) {
  const selected = st?.p ?? null;
  const light = useRef<THREE.PointLight>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const pulse = 0.75 + Math.sin(state.clock.elapsedTime * 3) * 0.25;
    if (light.current) light.current.intensity = selected ? 14 * pulse : 0;
    if (ring.current) ring.current.visible = selected !== null;
  });
  const x = selected?.x ?? 0;
  const z = selected?.z ?? 0;
  const r = st ? st.kind.ring * st.s : 1;
  return (
    <>
      {/* Always mounted: adding or removing a light recompiles every lit material. */}
      <pointLight ref={light} position={[x, 1.6, z]} color="#7dffa8" distance={9} intensity={0} />
      <mesh ref={ring} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]} scale={r} visible={false}>
        <ringGeometry args={[0.92, 1.05, 40]} />
        <meshBasicMaterial color="#7dffa8" transparent opacity={0.85} toneMapped={false} />
      </mesh>
    </>
  );
}

function Rig({
  placed,
  onNear,
  onReady,
}: {
  placed: PlacedGrave[];
  onNear: (mint: string | null) => void;
  onReady: () => void;
}) {
  const { camera } = useThree();
  const acc = useRef(0);
  const lastNear = useRef<string | null>(null);
  const bob = useRef(0);
  const ready = useRef(false);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const a = readAxes();
    player.yaw += a.turn * TURN * dt;
    const speed = a.run ? RUN : WALK;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    // Forward is where the camera looks; strafe is screen right.
    const tx = (-sin * a.fwd + cos * a.strafe) * speed;
    const tz = (-cos * a.fwd - sin * a.strafe) * speed;
    const k = 1 - Math.exp(-ACCEL * dt);
    player.vx += (tx - player.vx) * k;
    player.vz += (tz - player.vz) * k;
    const next = step(player.x, player.z, player.vx * dt, player.vz * dt);
    bob.current += Math.hypot(next.x - player.x, next.z - player.z) * 1.7;
    player.x = next.x;
    player.z = next.z;
    camera.position.set(player.x, EYE + Math.sin(bob.current) * 0.04, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");

    acc.current += dt;
    if (acc.current > 0.2) {
      acc.current = 0;
      let best: string | null = null;
      let bestD = NEAR_RADIUS * NEAR_RADIUS;
      for (const p of placed) {
        const dx = p.x - player.x;
        const dz = p.z - player.z;
        const d = dx * dx + dz * dz;
        if (d >= bestD) continue;
        const len = Math.sqrt(d) || 1;
        const facing = (dx * -sin + dz * -cos) / len;
        if (facing < 0.45) continue;
        bestD = d;
        best = p.grave.mint;
      }
      if (best !== lastNear.current) {
        lastNear.current = best;
        onNear(best);
      }
    }
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });
  return null;
}

export type WorldProps = {
  placed: PlacedGrave[];
  flowers: Record<string, number>;
  selectedMint: string | null;
  onPick: (mint: string) => void;
  onNear: (mint: string | null) => void;
};

function Scene({ placed, flowers, selectedMint, onPick, onNear, onReady, fontsReady }: WorldProps & { onReady: () => void; fontsReady: boolean }) {
  const st = useStatic();
  const { stones, byKind } = useMemo(() => toStones(placed), [placed]);
  const selected = useMemo(() => stones.find((st) => st.p.grave.mint === selectedMint) ?? null, [stones, selectedMint]);
  return (
    <>
      <color attach="background" args={[SKY]} />
      <fogExp2 attach="fog" args={["#0c1426", 0.017]} />
      <ambientLight intensity={0.5} color="#8ea0c8" />
      <hemisphereLight args={["#6b82b8", "#101510", 0.9]} />
      <directionalLight position={[-60, 70, -120]} intensity={1.3} color="#a9bfee" />
      <mesh position={[-70, 85, -210]}>
        <sphereGeometry args={[9, 24, 16]} />
        <meshBasicMaterial color="#e6edff" fog={false} toneMapped={false} />
      </mesh>
      <Stars radius={150} depth={40} count={1800} factor={5} saturation={0} fade speed={0.4} />
      <Sparkles count={70} scale={[90, 3, 110]} position={[0, 1.6, -45]} size={3} speed={0.25} color="#a8ffc0" opacity={0.55} />

      <Ground />
      <Boxes items={st.stone}>
        <meshStandardMaterial color="#565b66" roughness={0.95} />
      </Boxes>
      <Boxes items={st.iron}>
        <meshStandardMaterial color="#14161b" roughness={0.6} metalness={0.5} />
      </Boxes>
      <Boxes items={st.lanterns}>
        <meshBasicMaterial color="#ffc98a" toneMapped={false} />
      </Boxes>
      {st.lights.map((p, i) => (
        <pointLight key={i} position={p} color={LAMP} intensity={38} distance={26} decay={1.8} />
      ))}
      <Signs fontsReady={fontsReady} />
      <Trees />

      <Graves byKind={byKind} onPick={onPick} />
      <Medallions stones={stones} />
      <Candles stones={stones} />
      <Flowers stones={stones} flowers={flowers} />
      <NearbyDetails stones={stones} fontsReady={fontsReady} />
      <SelectedGlow selected={selected} />
      <Rig placed={placed} onNear={onNear} onReady={onReady} />
    </>
  );
}

function WorldImpl(props: WorldProps) {
  const [ready, setReady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    void document.fonts
      .load('700 64px "Cinzel"')
      .catch(() => undefined)
      .then(() => {
        if (alive) setFontsReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey) return;
      if (e.code.startsWith("Arrow")) e.preventDefault();
      input.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    const clear = () => input.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <div
      className="fixed inset-0 touch-none select-none"
      data-scene-ready={ready ? "true" : undefined}
      onPointerDown={(e) => {
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        player.yaw -= (e.clientX - d.x) * LOOK_YAW;
        player.pitch = Math.max(-1, Math.min(1, player.pitch - (e.clientY - d.y) * LOOK_PITCH));
        d.x = e.clientX;
        d.y = e.clientY;
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onPointerLeave={() => {
        drag.current = null;
      }}
    >
      <Canvas dpr={[1, 1.5]} camera={{ fov: 68, near: 0.1, far: 500, position: [0, EYE, 10] }} gl={{ antialias: true }}>
        <Scene {...props} fontsReady={fontsReady} onReady={() => setReady(true)} />
      </Canvas>
    </div>
  );
}

export const World = memo(WorldImpl);
