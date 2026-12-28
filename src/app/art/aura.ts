import { BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { blaze, DRAWING, ribbon, stain } from './fx';
import { Stage } from './stage';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rand = (n: number) => (Math.random() - 0.5) * n;

/** A band that turns around an axis: `turns` of it, from the ground up and opening as it goes. */
function helix(turns: number, tall: number, wide: number): BufferGeometry {
  const N = 56;
  const pos = new Float32Array((N + 1) * 6);
  const uv = new Float32Array((N + 1) * 4);
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * turns * Math.PI * 2;
    const r = 0.62 + 0.38 * t;
    // Thin at both ends, as the brush lands and leaves.
    const w = wide * Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.7 + 0.004;
    for (const e of [0, 1]) {
      const h = (e ? -1 : 1) * w;
      const out = r + h * 0.45;
      pos.set([Math.cos(a) * out, tall * (t - 0.5) + h, Math.sin(a) * out], (i * 2 + e) * 3);
      uv.set([t, e], (i * 2 + e) * 2);
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Bands of ink that wrap something, each one with its own tilt. */
export function swirl(
  s: Stage,
  at: Vector3,
  color: string,
  size: number,
  o: { n?: number; life?: number; tall?: number; turns?: number; tilt?: number } = {},
) {
  const { n = 2, life = 0.5, tall = 0.5, turns = 1.15, tilt = 0.9 } = o;
  for (let i = 0; i < n; i++) {
    const m = ribbon(color);
    const b = new Mesh(
      helix(turns, tall, (0.035 + Math.random() * 0.06) / Math.max(1, size * 0.7)),
      m,
    );
    b.position.copy(at);
    b.rotation.set(rand(tilt), Math.random() * 6.28, rand(tilt));
    b.renderOrder = 1;
    const way = i % 2 ? -1 : 1;
    const big = size * (0.8 + (i / n) * 0.5);
    s.spawn(
      b,
      life * (0.85 + Math.random() * 0.3),
      (k, dt) => {
        b.scale.set(big * way * (0.85 + k * 0.3), big, big * (0.85 + k * 0.3));
        b.rotation.y -= dt * way * 5;
        m.uniforms['k'].value = k;
      },
      { hold: DRAWING },
    );
  }
}

/** The aura of someone: black flames behind the body, taller than it. */
export function aura(s: Stage, base: Vector3, color: string, size = 1, life = 0.7) {
  const low = s.floor(base.x, base.z);
  for (const [wide, tall, back] of [
    [3.1, 3.5, 0.6],
    [2.1, 2.6, 0.4],
  ]) {
    const m = blaze(color);
    const o = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
    const from = V();
    s.spawn(
      o,
      life,
      (k, dt) => {
        // Always on the far side, so that it never covers the one who wears it.
        from.subVectors(base, s.camera.position).setY(0).normalize();
        o.position.set(base.x, low - 0.12 * size, base.z).addScaledVector(from, back * size);
        o.rotation.y = Math.atan2(-from.x, -from.z);
        const up = 1 - (1 - Math.min(1, k * 6)) ** 3;
        o.scale.set(wide * size * (0.7 + 0.3 * up), tall * size * up + 0.01, 1);
        m.uniforms['k'].value = Math.max(0, k - 0.4) / 0.6;
        m.uniforms['t'].value += dt;
      },
      { hold: DRAWING },
    );
  }
}

/** Splash of ink under a blow. */
export function splash(s: Stage, at: Vector3, color: string, size: number, life = 0.9) {
  const m = stain(color);
  const o = new Mesh(new PlaneGeometry(1, 1), m);
  o.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
  o.position.set(at.x, s.floor(at.x, at.z) + (s.open ? 0.2 : 0.03), at.z);
  o.scale.setScalar(size);
  s.spawn(o, life, (k) => (m.uniforms['k'].value = k), { hold: DRAWING });
}
