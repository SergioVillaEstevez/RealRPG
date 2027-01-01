import { ELEMENTS } from '../core/elements';
import { FORMS, WARRIOR_IDS } from '../core/forms';

/** What crosses the sky says what is coming, before anybody sees it. */
export const HUES = { 3: '#6fb4ff', 4: '#c07bff', 5: '#ffc93d', 6: '#ff5fd2' } as const;
export type Stars = keyof typeof HUES;
const TAU = Math.PI * 2;
/** Seconds until each thing. */
const [FALL, CRACK] = [0.75, 1.32];
const LAND = { 3: 1.6, 4: 1.6, 5: 1.95, 6: 2.5 } as const;
const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
const rgba = (hex: string, a: number) =>
  hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0'); // prettier-ignore

/**
 * The sky of a wish: the gems go up, a circle opens and something falls. Those who fall for a
 * legend change colour halfway, and a myth breaks the sky. `end` is called once, when all is white.
 */
export function wishSky(c: HTMLCanvasElement, best: Stars, gems: number, end: () => void) {
  const g = c.getContext('2d')!;
  const dense = Math.min(1.5, devicePixelRatio || 1);
  const [w, h] = [c.clientWidth || 1, c.clientHeight || 1];
  [c.width, c.height] = [w * dense, h * dense];
  const [cx, cy] = [w / 2, h * 0.44];
  const r = Math.min(w, h) * 0.34;
  const land = LAND[best];
  const stars = Array.from({ length: 130 }, () => ({
    ...{ x: Math.random() * w, y: Math.random() * h, s: Math.random() ** 2 * 1.6 + 0.4 },
    ...{ k: Math.random() * TAU },
  }));
  const cracks = Array.from({ length: 11 }, (_, i) => {
    let a = (i / 11) * TAU + Math.random() * 0.4;
    let [x, y] = [cx, cy];
    return Array.from({ length: 7 }, () => {
      a += (Math.random() - 0.5) * 0.9;
      const d = Math.max(w, h) * 0.11;
      [x, y] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
      return [x, y] as const;
    });
  });
  const glow = (x: number, y: number, size: number, color: string, a: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, size);
    f.addColorStop(0, rgba(color, a));
    f.addColorStop(0.35, rgba(color, a * 0.35));
    f.addColorStop(1, rgba(color, 0));
    g.fillStyle = f;
    g.fillRect(x - size, y - size, size * 2, size * 2);
  };
  /** A spark with four points. */
  const spark = (x: number, y: number, s: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const [a, d] = [(i / 8) * TAU, i % 2 ? s * 0.2 : s];
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.fill();
  };
  const circle = (t: number, hue: string) => {
    const open = ease(t / 0.8);
    g.save();
    g.translate(cx, cy);
    g.strokeStyle = rgba(hue, 0.85 * open);
    for (const [k, wide, turn] of [
      [1, 2.5, 0.5],
      [0.92, 1, -0.7],
      [0.62, 1.6, 0.9],
      [1.22, 1, -0.3],
    ]) {
      // prettier-ignore
      const d = r * k * (0.6 + 0.4 * open);
      g.lineWidth = wide;
      g.beginPath();
      g.arc(0, 0, d, t * turn, t * turn + TAU * open);
      g.stroke();
      const n = k > 1 ? 48 : 24;
      g.beginPath();
      for (let i = 0; i < n * open; i++) {
        const a = (i / n) * TAU + t * turn * 2;
        const long = i % 4 ? 5 : 11;
        g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        g.lineTo(Math.cos(a) * (d - long), Math.sin(a) * (d - long));
      }
      g.stroke();
    }
    g.lineWidth = 1.5;
    for (const o of [0, Math.PI / 3]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = o + (i / 3) * TAU + t * 0.9;
        g.lineTo(Math.cos(a) * r * 0.92 * open, Math.sin(a) * r * 0.92 * open);
      }
      g.closePath();
      g.stroke();
    }
    g.restore();
    // One light for each of the six, that closes in as the time comes.
    const near = ease((t - FALL) / (land - FALL));
    WARRIOR_IDS.forEach((id, i) => {
      const a = (i / 6) * TAU + t * (0.8 + near * 5);
      const d = r * 1.22 * open * (1 - near * 0.8);
      const { color } = ELEMENTS[FORMS[id].element];
      const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      glow(x, y, 26, color, 0.9 * open);
      spark(x, y, 9 * open, '#ffffff');
    });
  };
  let raf = 0;
  let from = 0;
  let over = false;
  const draw = (now: number) => {
    from ||= now;
    const t = (now - from) / 1000;
    // It looks like any other until halfway.
    const turned = best >= 5 && t > CRACK;
    const hue = turned || best < 5 ? HUES[best] : HUES[3];
    // Before a myth everything stops for a moment.
    const held = best === 6 && t > CRACK ? Math.min(t, CRACK + Math.max(0, t - CRACK - 0.55)) : t;
    g.setTransform(dense, 0, 0, dense, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04050f');
    sky.addColorStop(0.55, '#0b1235');
    sky.addColorStop(1, '#1b1550');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    glow(cx, cy, r * 2.6, hue, 0.3 * ease(t / 0.7));
    const rush = ease((held - FALL) / 0.5);
    for (const s of stars) {
      g.fillStyle = g.strokeStyle = rgba('#dfe8ff', 0.45 + 0.4 * Math.sin(t * 3 + s.k));
      if (rush < 0.05) g.fillRect(s.x, s.y, s.s, s.s);
      else {
        // They stretch towards the edges, as if one went in.
        const [dx, dy] = [(s.x - cx) * 0.16 * rush, (s.y - cy) * 0.16 * rush];
        g.lineWidth = s.s;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x + dx, s.y + dy);
        g.stroke();
      }
    }
    circle(held, hue);
    for (let i = 0; i < gems; i++) {
      const k = (t - i * 0.045) / 0.6;
      if (k <= 0 || k >= 1) continue;
      const a = (i / gems) * TAU;
      const x = cx + Math.cos(a) * w * 0.4 * (1 - k) ** 2;
      const y = h * (1 - ease(k)) + cy * ease(k);
      glow(x, y, 34, '#ff9ad5', 0.8);
      spark(x, y, 15, '#ffffff');
    }
    if (held > FALL) {
      const k = Math.min(1, ((held - FALL) / (land - FALL - (best === 6 ? 0.55 : 0))) ** 1.7);
      const [sx, sy] = [cx + w * 0.75 + h * 0.2, cy - h * 0.62];
      const [x, y] = [sx + (cx - sx) * k, sy + (cy - sy) * k];
      const big = 26 + k * 60;
      const lines = best === 6 && turned ? ['#ff5fd2', '#7fe9ff', '#ffe27a'] : [hue];
      lines.forEach((color, i) => {
        const off = (i - (lines.length - 1) / 2) * 12;
        const tail = g.createLinearGradient(x, y, x + (sx - cx) * 0.7, y + (sy - cy) * 0.7);
        tail.addColorStop(0, rgba(color, 0.95));
        tail.addColorStop(1, rgba(color, 0));
        g.fillStyle = tail;
        const n = Math.hypot(sx - cx, sy - cy);
        const [nx, ny] = [(cy - sy) / n, (sx - cx) / n];
        g.beginPath();
        g.moveTo(x + nx * (big * 0.34 + off), y + ny * (big * 0.34 + off));
        g.lineTo(x + (sx - cx) * 0.7 + nx * off * 3, y + (sy - cy) * 0.7 + ny * off * 3);
        g.lineTo(x - nx * (big * 0.34 - off), y - ny * (big * 0.34 - off));
        g.fill();
      });
      glow(x, y, big * 2.4, hue, 1);
      glow(x, y, big * 0.8, '#ffffff', 1);
      spark(x, y, big * 1.3, '#ffffff');
    }
    if (turned) {
      const k = t - CRACK;
      glow(cx, cy, Math.max(w, h) * (0.4 + k), hue, Math.max(0, 0.9 - k * 1.6));
      if (best === 6) {
        // The sky itself breaks.
        g.lineJoin = 'bevel';
        const grown = Math.min(7, 1 + k * 13);
        for (const [wide, a, color] of [
          [9, 0.35, hue],
          [2.5, 1, '#ffffff'],
        ] as const) {
          // prettier-ignore
          g.strokeStyle = rgba(color, a);
          g.lineWidth = wide;
          for (const l of cracks) {
            g.beginPath();
            g.moveTo(cx, cy);
            l.slice(0, grown).forEach(([x, y]) => g.lineTo(x, y));
            g.stroke();
          }
        }
      }
    }
    if (t > land) {
      const k = (t - land) / 0.42;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + 0.2;
        const wide = 0.05 + (i % 3) * 0.035;
        g.fillStyle = rgba(hue, 0.55 * (1 - k * 0.4));
        g.beginPath();
        g.moveTo(cx, cy);
        const d = Math.max(w, h) * 1.2 * ease(k * 1.6);
        g.lineTo(cx + Math.cos(a - wide) * d, cy + Math.sin(a - wide) * d);
        g.lineTo(cx + Math.cos(a + wide) * d, cy + Math.sin(a + wide) * d);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = rgba('#ffffff', k ** 1.4);
      g.fillRect(0, 0, w, h);
      if (k >= 1 && !over) {
        over = true;
        end();
        return;
      }
    }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(raf);
}
