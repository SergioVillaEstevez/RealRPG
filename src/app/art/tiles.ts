import {
  CanvasTexture,
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';
import { Rng } from '../core/rng';
import { Tile } from './kit';

type G = CanvasRenderingContext2D;
/** Side of each painting. They multiply the colour of the piece, so they are nearly white. */
const S = 512;
const grey = (v: number) => `rgb(${v},${v},${v})`;

/** Drawn again on the other sides, so that the joins do not show. */
function wrap(g: G, f: () => void, size = S) {
  for (const x of [-size, 0, size])
    for (const y of [-size, 0, size]) {
      g.save();
      g.translate(x, y);
      f();
      g.restore();
    }
}
/** Loose brush strokes of one tone. */
function dabs(g: G, rng: Rng, n: number, colors: string[], l: [number, number], w: number) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const [x, y, a] = [rng.range(0, S), rng.range(0, S), rng.range(-0.4, 0.4)];
    const d = rng.range(...l);
    const c = rng.pick(colors);
    const t = rng.range(w * 0.5, w);
    wrap(g, () => {
      g.strokeStyle = c;
      g.lineWidth = t;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + d / 2, y - 5, x + d * Math.cos(a), y + d * Math.sin(a));
      g.stroke();
    });
  }
}
/** Corners rounded at random, as if cut by hand. */
function block(g: G, rng: Rng, x: number, y: number, w: number, h: number, r: number) {
  const c = Array.from({ length: 4 }, () => r * rng.range(0.6, 1.6));
  const j = () => rng.range(-1.5, 1.5);
  const p = new Path2D();
  p.moveTo(x + c[0], y + j());
  p.lineTo(x + w - c[1], y + j());
  p.quadraticCurveTo(x + w, y, x + w + j(), y + c[1]);
  p.lineTo(x + w + j(), y + h - c[2]);
  p.quadraticCurveTo(x + w, y + h, x + w - c[2], y + h + j());
  p.lineTo(x + c[3], y + h + j());
  p.quadraticCurveTo(x, y + h, x + j(), y + h - c[3]);
  p.lineTo(x + j(), y + c[0]);
  p.quadraticCurveTo(x, y, x + c[0], y);
  return p;
}
/** A stone: flat tone, light along the top, shade along the bottom, chips. */
function stone(g: G, rng: Rng, p: Path2D, box: number[], tone: string) {
  const [x, y, w, h] = box;
  g.save();
  g.fillStyle = tone;
  g.fill(p);
  g.clip(p);
  g.fillStyle = 'rgba(46,40,52,.26)';
  g.fillRect(x - 4, y + h * 0.78, w + 8, h);
  g.fillRect(x + w - 7, y, 12, h);
  g.fillStyle = 'rgba(255,255,255,.62)';
  g.fillRect(x - 4, y - 3, w + 8, 8);
  g.fillRect(x - 3, y, 7, h * 0.7);
  for (let i = 0; i < 3; i++) {
    const [a, b, r] = [x + rng.range(6, w - 6), y + rng.range(10, h - 8), rng.range(2, 5)];
    g.fillStyle = i ? 'rgba(46,40,52,.2)' : 'rgba(255,255,255,.4)';
    g.beginPath();
    g.ellipse(a, b, r * 1.9, r, 0.4, 0, 7);
    g.fill();
  }
  if (rng.next() < 0.22) {
    g.strokeStyle = 'rgba(38,32,38,.55)';
    g.lineWidth = 2.4;
    g.beginPath();
    let [a, b] = [x + rng.range(0.25, 0.75) * w, y];
    g.moveTo(a, b);
    for (let i = 0; i < 3; i++) g.lineTo((a += rng.range(-14, 14)), (b += h * 0.24));
    g.stroke();
  }
  g.restore();
}

/** What the years leave: soft stains, and a grain that is only seen from close by. */
function aged(g: G, seed: number, size = S, k = 1) {
  const rng = new Rng(seed);
  const layer = (n: number, alpha: number, how: GlobalCompositeOperation) => {
    const c = document.createElement('canvas');
    // One more on each side, the same as the opposite one, so that it joins.
    c.width = c.height = n + 2;
    const q = c.getContext('2d')!;
    const v = Array.from({ length: n * n }, () => rng.int(0, 255));
    for (let y = 0; y < n + 2; y++)
      for (let x = 0; x < n + 2; x++) {
        q.fillStyle = grey(v[((y + n - 1) % n) * n + ((x + n - 1) % n)]);
        q.fillRect(x, y, 1, 1);
      }
    g.save();
    g.globalAlpha = alpha * k;
    g.globalCompositeOperation = how;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 1, 1, n, n, 0, 0, size, size);
    g.restore();
  };
  layer(6, 0.34, 'overlay');
  layer(19, 0.3, 'overlay');
  layer(64, 0.24, 'overlay');
  layer(size / 3, 0.3, 'overlay');
}

/* ---------- the paintings ---------- */
/** Lime wash worn by the years: bricks show where it has fallen. */
function plaster(g: G) {
  const rng = new Rng(31);
  g.fillStyle = grey(236);
  g.fillRect(0, 0, S, S);
  dabs(g, rng, 190, ['rgba(255,255,255,.5)', 'rgba(196,188,182,.32)'], [30, 90], 17);
  dabs(g, rng, 60, ['rgba(255,255,255,.7)', 'rgba(150,140,130,.3)'], [8, 26], 4);
  for (const [cx, cy, r] of [
    [110, 380, 58],
    [396, 128, 42],
  ]) {
    const p = new Path2D();
    for (let i = 0; i <= 13; i++) {
      const a = (i / 13) * 6.283;
      const d = r * (0.72 + 0.34 * Math.abs(Math.sin(i * 2.3)));
      p.lineTo(cx + Math.cos(a) * d * 1.35, cy + Math.sin(a) * d * 0.85);
    }
    p.closePath();
    g.save();
    g.fillStyle = '#85766c';
    g.fill(p);
    g.clip(p);
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 7; x++) {
        const [a, b] = [cx - 100 + x * 34 + (y % 2) * 17, cy - 66 + y * 16];
        g.fillStyle = rng.pick(['#dc9c82', '#d08a72', '#e6ae92']);
        g.fillRect(a, b, 31, 13);
        g.fillStyle = 'rgba(255,240,225,.5)';
        g.fillRect(a, b, 31, 3);
      }
    g.restore();
    // Thickness of the plaster around the hole.
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(84,74,68,.75)';
    g.lineWidth = 5;
    g.stroke(p);
    g.save();
    g.translate(-1, 4);
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 3;
    g.stroke(p);
    g.restore();
  }
  g.strokeStyle = 'rgba(92,82,76,.6)';
  g.lineWidth = 2;
  for (const [x, y] of [
    [250, 60],
    [330, 400],
    [40, 170],
  ]) {
    g.beginPath();
    let [a, b] = [x, y];
    g.moveTo(a, b);
    for (let i = 0; i < 5; i++) g.lineTo((a += rng.range(-14, 20)), (b += rng.range(8, 20)));
    g.stroke();
  }
}
/** Four boards with their grain, knots and nails. */
function boards(g: G) {
  const rng = new Rng(32);
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    const v = [232, 212, 242, 220][i];
    g.save();
    g.beginPath();
    g.rect(x, 0, 128, S);
    g.clip();
    g.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
    g.fillRect(x, 0, 128, S);
    const knot = [x + rng.range(40, 88), rng.range(120, 400)];
    for (let k = 0; k < 13; k++) {
      const a = x + 8 + k * 9.4;
      const dark = k % 3 === 0;
      g.strokeStyle = dark ? 'rgba(66,44,30,.5)' : 'rgba(255,248,235,.42)';
      g.lineWidth = dark ? rng.range(2, 4.4) : rng.range(1.5, 4);
      g.beginPath();
      for (let y = 0; y <= S; y += 16) {
        // The grain goes around the knot, and ends where it began.
        const d = (y - knot[1]) / 46;
        const push = 20 * Math.exp(-d * d) * Math.sign(a - knot[0]);
        g.lineTo(a + push + Math.sin((y / S) * 6.283 + k) * 3, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(66,44,30,.75)';
    g.beginPath();
    g.ellipse(knot[0], knot[1], 7, 13, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(40,28,22,.85)';
    g.fillRect(x + 122, 0, 6, S);
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.fillRect(x, 0, 5, S);
    for (const y of [26, 282])
      for (const a of [24, 100]) {
        g.fillStyle = 'rgba(42,36,38,.8)';
        g.beginPath();
        g.arc(x + a, y, 5, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.beginPath();
        g.arc(x + a - 1.5, y - 1.5, 1.8, 0, 7);
        g.fill();
      }
    g.restore();
  }
}
/** Rows of round tiles, each one over the next. */
function slates(g: G) {
  const rng = new Rng(33);
  g.fillStyle = grey(110);
  g.fillRect(0, 0, S, S);
  const [w, h] = [64, 64];
  // From the bottom up, or the upper rows would not cover the lower ones.
  for (let row = 8; row >= -1; row--) {
    const n = (row + 8) % 8;
    const line = new Rng(330 + n);
    for (let i = 0; i < 8; i++) {
      const x = i * w + (n % 2) * 32;
      const y = row * h;
      const v = line.int(200, 246);
      const warm = line.range(-9, 9);
      for (const o of [0, -S]) {
        const p = new Path2D();
        p.moveTo(x + o + 1, y - 8);
        p.lineTo(x + o + 1, y + 46);
        p.quadraticCurveTo(x + o + 3, y + 80, x + o + 32, y + 84);
        p.quadraticCurveTo(x + o + 61, y + 80, x + o + 63, y + 46);
        p.lineTo(x + o + 63, y - 8);
        p.closePath();
        g.save();
        // Shadow over the row below.
        g.translate(0, 8);
        g.fillStyle = 'rgba(26,22,34,.55)';
        g.fill(p);
        g.translate(0, -8);
        g.fillStyle = `rgb(${v + warm},${v},${v - warm})`;
        g.fill(p);
        g.clip(p);
        g.fillStyle = 'rgba(40,34,54,.3)';
        g.fillRect(x + o, y - 8, 64, 28);
        g.fillStyle = 'rgba(40,34,54,.16)';
        g.fillRect(x + o + 46, y, 18, 90);
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(x + o + 7, y + 50);
        g.quadraticCurveTo(x + o + 10, y + 73, x + o + 32, y + 77);
        g.stroke();
        g.restore();
        g.strokeStyle = 'rgba(32,26,38,.8)';
        g.lineWidth = 2.5;
        g.stroke(p);
      }
    }
  }
  dabs(g, rng, 24, ['rgba(255,255,255,.22)', 'rgba(48,40,56,.2)'], [10, 30], 6);
}
/** Cut stone in uneven rows, with a little moss. */
function ashlar(g: G) {
  const rng = new Rng(34);
  g.fillStyle = '#77726c';
  g.fillRect(0, 0, S, S);
  const rows = [0, 104, 190, 300, 392, S];
  for (let r = 0; r < 5; r++) {
    const [y, h] = [rows[r], rows[r + 1] - rows[r]];
    const cuts = [0];
    while (S - cuts[cuts.length - 1] > 190) cuts.push(cuts[cuts.length - 1] + rng.int(88, 160));
    const shift = rng.int(0, 128);
    cuts.forEach((x, i) => {
      const w = (cuts[i + 1] ?? S) - x;
      const v = rng.int(202, 246);
      const cool = rng.range(-8, 10);
      const seed = rng.int(0, 9999);
      for (const o of [0, -S]) {
        const q = new Rng(seed);
        const box = [x + shift + o + 4, y + 4, w - 8, h - 8];
        const p = block(g, q, box[0], box[1], box[2], box[3], 10);
        stone(g, q, p, box, `rgb(${v - cool},${v},${v + cool})`);
      }
    });
  }
  for (let i = 0; i < 16; i++) {
    const [x, y] = [rng.range(0, S), rows[rng.int(1, 4)]];
    const r = rng.range(5, 15);
    wrap(g, () => {
      g.fillStyle = i % 3 ? 'rgba(126,176,104,.8)' : 'rgba(168,208,120,.85)';
      g.beginPath();
      g.ellipse(x, y, r * 1.8, r * 0.7, 0, 0, 7);
      g.fill();
    });
  }
}

/** What each surface is made of; the size is in metres. */
export const PLASTER: Tile = { layer: 0, size: 3.3 };
export const WOOD: Tile = { layer: 1, size: 1.15, along: true };
export const SLATE: Tile = { layer: 2, size: 2.3 };
export const STONE: Tile = { layer: 3, size: 2.7 };

let all: DataArrayTexture | undefined;
/** Everything a town is built with, painted once. */
export function tiles(): DataArrayTexture {
  if (all) return all;
  const jobs = [plaster, boards, slates, ashlar];
  const data = new Uint8Array(S * S * 4 * jobs.length);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  jobs.forEach((draw, i) => {
    g.setTransform(1, 0, 0, -1, 0, S);
    draw(g);
    aged(g, 500 + i);
    data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  all = new DataArrayTexture(data, S, S, jobs.length);
  all.format = RGBAFormat;
  all.wrapS = all.wrapT = RepeatWrapping;
  all.magFilter = LinearFilter;
  all.minFilter = LinearMipmapLinearFilter;
  all.generateMipmaps = true;
  all.anisotropy = 8;
  all.needsUpdate = true;
  return all;
}

function ground(size: number, draw: (g: G) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g);
  aged(g, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 16;
  return t;
}
/** Round stones of every size set in the earth, as in the squares of old towns. */
export function cobbles(seed: number): CanvasTexture {
  const size = 1024;
  return ground(size, (g) => {
    const rng = new Rng(seed);
    g.fillStyle = '#7c746c';
    g.fillRect(0, 0, size, size);
    const N = 13;
    const cell = size / N;
    // Centres moved out of a grid; each stone fills what is closer to it than to the rest.
    const at = Array.from({ length: N * N }, (_, i) => [
      ((i % N) + 0.5 + (Math.floor(i / N) % 2) * 0.5 + rng.range(-0.2, 0.2)) * cell,
      (Math.floor(i / N) + 0.5 + rng.range(-0.2, 0.2)) * cell,
    ]);
    const near = (v: number) => v - Math.round(v / size) * size;
    at.forEach(([x, y], n) => {
      const v = rng.int(196, 246);
      const cool = rng.range(-10, 12);
      let ring: [number, number][] = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * 6.283;
        const [dx, dy] = [Math.cos(a), Math.sin(a)];
        let d = cell * 0.78;
        at.forEach(([u, w], m) => {
          if (m === n) return;
          const [ex, ey] = [near(u - x), near(w - y)];
          const l = Math.hypot(ex, ey);
          const c = (dx * ex + dy * ey) / l;
          if (l < cell * 2.4 && c > 0.05) d = Math.min(d, (l / 2 - 4) / c);
        });
        ring.push([dx * d, dy * d]);
      }
      // Worn corners.
      ring = ring.map((p, i) => {
        const [a, b] = [ring[(i + 21) % 22], ring[(i + 1) % 22]];
        return [(p[0] * 2 + a[0] + b[0]) / 4, (p[1] * 2 + a[1] + b[1]) / 4];
      });
      const path = (k: number, ox = 0, oy = 0) => {
        const p = new Path2D();
        ring.forEach(([a, b]) => p.lineTo(x + a * k + ox, y + b * k + oy));
        p.closePath();
        return p;
      };
      wrap(
        g,
        () => {
          g.fillStyle = '#544e4a';
          g.fill(path(1, 2, 4));
          g.fillStyle = `rgb(${v - cool - 34},${v - 36},${v + cool - 22})`;
          g.fill(path(1));
          g.fillStyle = `rgb(${v - cool},${v},${v + cool})`;
          g.fill(path(0.9, -2, -4));
          g.fillStyle = 'rgba(255,255,255,.5)';
          g.fill(path(0.5, -cell * 0.12, -cell * 0.16));
          g.fillStyle = `rgb(${v - cool},${v},${v + cool})`;
          g.fill(path(0.48, -cell * 0.07, -cell * 0.1));
        },
        size,
      );
    });
    // Grass that grows between them.
    const seen = g.getImageData(0, 0, size, size).data;
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const [x, y] = [rng.int(0, size - 1), rng.int(0, size - 1)];
      const k = (y * size + x) * 4;
      if (seen[k] + seen[k + 1] + seen[k + 2] > 440) continue;
      g.strokeStyle = i % 2 ? '#8fbf78' : '#6ea367';
      g.lineWidth = 4;
      for (const o of [-1, 0, 1]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + o * 7, y - 13);
        g.stroke();
      }
    }
  });
}
/** Big slabs for the ways across the square. */
export function slabs(seed: number): CanvasTexture {
  return ground(S, (g) => {
    const rng = new Rng(seed);
    g.fillStyle = '#6f6861';
    g.fillRect(0, 0, S, S);
    for (let row = 0; row < 3; row++) {
      const y = (row * S) / 3;
      const cut = [0.5, 0.38, 0.62][row] * S;
      for (const [x, w] of [
        [0, cut],
        [cut, S - cut],
      ]) {
        const v = rng.int(214, 248);
        const box = [x + 5, y + 5, w - 10, S / 3 - 10];
        stone(g, rng, block(g, rng, box[0], box[1], box[2], box[3], 12), box, grey(v));
      }
    }
  });
}
/** Road of a city: worn tar with patches, cracks and little stones. */
export function asphalt(seed: number): CanvasTexture {
  const size = 1024;
  return ground(size, (g) => {
    const rng = new Rng(seed);
    g.fillStyle = '#8b8b90';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 9000; i++) {
      const v = rng.int(90, 205);
      g.fillStyle = `rgba(${v},${v},${v},.55)`;
      const r = rng.range(1, 3);
      g.fillRect(rng.range(0, size), rng.range(0, size), r, r);
    }
    for (const [x, y, w, h] of [
      [120, 200, 260, 170],
      [620, 610, 190, 300],
    ]) {
      g.fillStyle = 'rgba(58,58,64,.5)';
      g.fill(block(g, rng, x, y, w, h, 14));
    }
    g.strokeStyle = 'rgba(28,28,32,.8)';
    g.lineJoin = 'round';
    for (let i = 0; i < 9; i++) {
      let [x, y] = [rng.range(80, 900), rng.range(80, 900)];
      let a = rng.range(0, 6);
      g.lineWidth = rng.range(1.5, 4);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 14; k++) {
        a += rng.range(-0.6, 0.6);
        g.lineTo((x += Math.cos(a) * 16), (y += Math.sin(a) * 16));
      }
      g.stroke();
    }
  });
}
