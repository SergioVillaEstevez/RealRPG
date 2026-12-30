/** Aiming by hand: what a straight line meets first. */
export interface P3 {
  x: number;
  y: number;
  z: number;
}
/** Somebody standing: where the feet are, how tall and thick, and the head if it is known. */
export interface Target {
  at: P3;
  tall: number;
  r: number;
  head?: P3;
}
export interface Met {
  /** Metres along the line. */
  t: number;
  weak: boolean;
}
/** Seconds to draw the bow all the way, and metres that an arrow reaches. */
export const DRAWN = 0.8;
export const FLIGHT = 32;
/** What an aimed arrow does, from hardly drawn to all the way. */
export const force = (draw: number) => 0.55 + 1.55 * Math.max(0, Math.min(1, draw)) ** 1.4;

/** How the line from `o` along `d` (of length one) meets a body. `help` widens it. */
export function meets(o: P3, d: P3, who: Target, help = 0): Met | null {
  const { at, tall, r, head } = who;
  if (head) {
    const [x, y, z] = [head.x - o.x, head.y - o.y, head.z - o.z];
    const t = x * d.x + y * d.y + z * d.z;
    const off = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
    if (t > 0 && off < Math.max(0.17, tall * 0.1) + help * 0.45) return { t, weak: true };
  }
  const flat = Math.hypot(d.x, d.z);
  if (flat < 1e-3) return null;
  const [x, z] = [at.x - o.x, at.z - o.z];
  const t = (x * d.x + z * d.z) / (flat * flat);
  if (t <= 0 || Math.hypot(x - d.x * t, z - d.z * t) > r + help) return null;
  const y = o.y + d.y * t - at.y;
  return y > -0.1 - help && y < tall + help ? { t, weak: false } : null;
}
/** Seen from above only the side matters: how far the line passes from the middle of someone. */
export function passes(
  o: { x: number; z: number },
  way: number,
  r: { x: number; z: number },
): { t: number; off: number } {
  const [x, z] = [r.x - o.x, r.z - o.z];
  const [sx, sz] = [Math.sin(way), Math.cos(way)];
  return { t: x * sx + z * sz, off: Math.abs(x * sz - z * sx) };
}
