import { START, type Pose } from "./sim/layout";

/** Per-frame state lives outside React; the scene reads it in useFrame. */
export const player = { x: START.x, z: START.z, yaw: START.yaw, pitch: 0, vx: 0, vz: 0 };

export const input = { keys: new Set<string>(), btnFwd: 0, btnTurn: 0 };

export function teleport(pose: Pose): void {
  player.x = pose.x;
  player.z = pose.z;
  player.yaw = pose.yaw;
  player.pitch = -0.04;
  player.vx = 0;
  player.vz = 0;
}

/** Merged -1..1 axes from keyboard and on-screen buttons. Turn is positive to the left. */
export function readAxes(): { fwd: number; strafe: number; turn: number; run: boolean } {
  const k = input.keys;
  const on = (code: string) => (k.has(code) ? 1 : 0);
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    fwd: clamp(on("KeyW") + on("ArrowUp") - on("KeyS") - on("ArrowDown") + input.btnFwd),
    strafe: clamp(on("KeyD") - on("KeyA")),
    turn: clamp(on("ArrowLeft") - on("ArrowRight") + input.btnTurn),
    run: k.has("ShiftLeft") || k.has("ShiftRight"),
  };
}
