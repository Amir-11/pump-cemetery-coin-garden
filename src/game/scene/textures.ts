import * as THREE from "three";

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [c, ctx];
}

function finish(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Speckled surface: grass, gravel or stone depending on the colours. */
export function noiseTexture(base: string, specks: string[], repeat: [number, number], seed = 1): THREE.CanvasTexture {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = specks[Math.floor(rnd() * specks.length)] ?? base;
    ctx.globalAlpha = 0.25 + rnd() * 0.5;
    const r = 1 + rnd() * 2.5;
    ctx.fillRect(rnd() * 256, rnd() * 256, r, r * (0.6 + rnd()));
  }
  ctx.globalAlpha = 1;
  return finish(c, repeat);
}

export function cobbleTexture(repeat: [number, number]): THREE.CanvasTexture {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = "#15171c";
  ctx.fillRect(0, 0, 256, 256);
  let s = 77;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const rows = 8;
  const h = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 21;
    for (let x = -off; x < 256; x += 42) {
      const g = 52 + Math.floor(rnd() * 34);
      ctx.fillStyle = `rgb(${g},${g + 3},${g + 10})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, r * h + 2, 38, h - 4, 6);
      ctx.fill();
    }
  }
  return finish(c, repeat);
}

export function signTexture(text: string): THREE.CanvasTexture {
  const [c, ctx] = canvas(1024, 200);
  ctx.fillStyle = "#0b0d13";
  ctx.fillRect(0, 0, 1024, 200);
  ctx.strokeStyle = "#c9a45a";
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 1000, 176);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 976, 152);
  ctx.fillStyle = "#efe6cf";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 92;
  do {
    ctx.font = `700 ${size}px Cinzel, "Times New Roman", serif`;
    size -= 4;
  } while (ctx.measureText(text).width > 920 && size > 30);
  ctx.fillText(text, 512, 106);
  return finish(c);
}
