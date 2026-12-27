import { shade } from './kit';

export type G = CanvasRenderingContext2D;
export type P = [number, number];
export const INK = '#0b0912';

/* ---------- colour ---------- */
export const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
export const mix = (a: string, b: string, k: number) => {
  const y = rgb(b);
  return (
    '#' +
    rgb(a)
      .map((v, i) =>
        Math.round(v + (y[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
export const alpha = (h: string, a: number) => `rgba(${rgb(h).join()},${a})`;
export const light = (h: string) =>
  rgb(h).reduce((s, v, i) => s + (v / 255) * [0.3, 0.59, 0.11][i], 0);
/** Shadows lean to violet instead of going grey. */
export const dusk = (h: string, k = 0.45) => mix(shade(h, 0.78), '#1c1038', k);

/* ---------- strokes ---------- */
/** Pen line: thin at both ends, thick in the middle. */
export function pen(g: G, a: P, c: P, b: P, w: number, color = INK, tail = 0) {
  const at = (t: number): P => [
    (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0],
    (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1],
  ];
  const l: P[] = [];
  const r: P[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.01));
    const [x1, y1] = at(Math.max(0, t - 0.01));
    const m = Math.hypot(x2 - x1, y2 - y1) || 1;
    const k = (w / 2) * Math.max(tail * (1 - t), Math.sin(Math.PI * t) ** 0.7);
    l.push([x - ((y2 - y1) / m) * k, y + ((x2 - x1) / m) * k]);
    r.unshift([x + ((y2 - y1) / m) * k, y - ((x2 - x1) / m) * k]);
  }
  g.fillStyle = color;
  g.beginPath();
  [...l, ...r].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}
/** Flat colour, hard shadows clipped inside, and the ink outline on top. */
export function cel(
  g: G,
  d: string | Path2D,
  fill: string | CanvasGradient,
  inside?: () => void,
  line = 3.4,
) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  g.fillStyle = fill;
  g.fill(p);
  if (inside) {
    g.save();
    g.clip(p);
    inside();
    g.restore();
  }
  if (line) {
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.lineJoin = 'round';
    g.stroke(p);
  }
}
export const blot = (g: G, d: string, color: string) => {
  g.fillStyle = color;
  g.fill(new Path2D(d));
};
export const both = (g: G, f: (side: 1 | -1) => void) => {
  for (const s of [-1, 1] as const) {
    g.save();
    g.scale(s, 1);
    f(s);
    g.restore();
  }
};
export function glow(g: G, color: string, blur: number, f: () => void) {
  g.save();
  g.shadowColor = color;
  // Canvas shadows ignore the scale of the drawing.
  const m = g.getTransform();
  g.shadowBlur = blur * Math.hypot(m.a, m.b);
  f();
  g.restore();
}
/** Light from the upper left: metal goes from pale to dark with a hard break. */
export function steel(g: G, x0: number, y0: number, x1: number, y1: number, c: string) {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  l.addColorStop(0, mix(c, '#ffffff', 0.5));
  l.addColorStop(0.2, mix(c, '#ffffff', 0.16));
  l.addColorStop(0.5, c);
  l.addColorStop(0.52, dusk(c, 0.4));
  l.addColorStop(1, dusk(c, 0.66));
  return l;
}

/** Metal edging: ink on both sides, colour in the middle, a spark of light. */
export const edging = (g: G, d: string, w: number, c: string) => {
  const p = new Path2D(d);
  g.lineJoin = 'miter';
  g.strokeStyle = INK;
  g.lineWidth = w + 5;
  g.stroke(p);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke(p);
  g.save();
  g.translate(0, -w * 0.22);
  g.strokeStyle = alpha(mix(c, '#ffffff', 0.75), 0.7);
  g.lineWidth = w * 0.24;
  g.stroke(p);
  g.restore();
};

/** Repeatable noise, so the same hunter is always drawn the same. */
export const rnd = (i: number) => {
  const v = Math.sin(i * 91.7 + 1.3) * 43758.5453;
  return v - Math.floor(v);
};
