import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { ElementId, ELEMENTS } from '../core/elements';
import { splash, swirl } from './aura';
import { blaze, column, DRAWING } from './fx';
import { debris, fangs, hull } from './spells';
import { Stage } from './stage';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rand = (n: number) => (Math.random() - 0.5) * n;

/** Flat colour that covers what is behind, unlike light. */
const ink = (color: string) =>
  new MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  });

/** Lightning: a broken line that is drawn anew several times before it goes out. */
export function lightning(
  s: Stage,
  from: Vector3,
  to: Vector3,
  color: string,
  size = 1,
  life = 0.3,
) {
  const N = 13;
  const forks = 3;
  const lines = 1 + forks;
  const make = () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(lines * N * 6), 3));
    const idx: number[] = [];
    for (let l = 0; l < lines; l++)
      for (let i = 0; i < N - 1; i++) {
        const b = (l * N + i) * 2;
        idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    g.setIndex(idx);
    return g;
  };
  // Black lightning: its light outside, ink, and a thread that shines in the middle.
  const [edge, glow, core] = [make(), make(), make()];
  const [z, a, b] = [ink(color), ink('#07050f'), ink('#ffffff')];
  const o = new Group().add(new Mesh(edge, z), new Mesh(glow, a), new Mesh(core, b));
  o.children.forEach((c, i) => {
    (c as Mesh).frustumCulled = false;
    c.renderOrder = 1 + i;
  });
  const far = from.distanceTo(to);
  const [eye, side, p] = [V(), V(), V()];
  const lay = (l: number, pts: Vector3[], w: number) => {
    eye.copy(s.camera.position).sub(from).normalize();
    pts.forEach((q, i) => {
      side
        .subVectors(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)])
        .cross(eye)
        .normalize();
      // The hand presses more in some corners than in others.
      const k =
        w *
        (0.65 + Math.random() * 0.7) *
        (l ? 1 - i / (N - 1) : 0.55 + 0.45 * Math.sin((i / (N - 1)) * Math.PI));
      for (const [g, m] of [
        [edge, 1.6],
        [glow, 1],
        [core, 0.36],
      ] as const)
        for (const e of [0, 1])
          p.copy(q)
            .addScaledVector(side, (e ? 1 : -1) * k * m)
            .toArray(g.attributes['position'].array, ((l * N + i) * 2 + e) * 3);
    });
  };
  const draw = () => {
    const way = (u: Vector3, v: Vector3, wild: number) =>
      Array.from({ length: N }, (_, i) => {
        const k = i / (N - 1);
        const j = Math.sin(k * Math.PI) ** 0.5 * wild;
        return u
          .clone()
          .lerp(v, k)
          .add(V(rand(j), rand(j * 0.5), rand(j)));
      });
    const main = way(from, to, far * 0.17);
    lay(0, main, 0.085 * size);
    for (let f = 0; f < forks; f++) {
      const at = main[3 + f * 3];
      const out = at
        .clone()
        .add(V(rand(far * 0.6), -far * 0.12 + rand(far * 0.3), rand(far * 0.6)));
      lay(f + 1, way(at, out, far * 0.1), 0.05 * size);
    }
    for (const g of [edge, glow, core]) g.attributes['position'].needsUpdate = true;
  };
  let seen = -1;
  s.spawn(o, life, (k) => {
    const n = Math.floor((k * life) / DRAWING);
    if (n !== seen) draw();
    seen = n;
    // Goes out for a moment between one line and the next.
    z.opacity = a.opacity = b.opacity = k > 0.85 ? 0 : 1;
  });
}

/** Fire that stands for a while and burns itself out. */
export function flames(s: Stage, base: Vector3, color: string, size: number, life = 0.7, n = 3) {
  const low = s.floor(base.x, base.z);
  for (let i = 0; i < n; i++) {
    const m = blaze(color);
    const o = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
    const a = (i / n) * 6.28 + 0.6;
    const r = n > 1 ? size * 0.34 : 0;
    o.position.set(base.x + Math.cos(a) * r, low - 0.05, base.z + Math.sin(a) * r);
    const tall = size * (1.5 + (i % 2) * 0.5);
    s.spawn(
      o,
      life * (0.8 + i * 0.12),
      (k, dt) => {
        const e = s.camera.position;
        o.rotation.y = Math.atan2(e.x - o.position.x, e.z - o.position.z);
        const up = 1 - (1 - Math.min(1, k * 5)) ** 3;
        o.scale.set(size * 1.15, tall * up + 0.01, 1);
        m.uniforms['k'].value = Math.max(0, k - 0.25) / 0.75;
        m.uniforms['t'].value += dt;
      },
      { hold: DRAWING },
    );
  }
}

/** Column of energy that bursts out of the ground. */
export function geyser(s: Stage, base: Vector3, color: string, size: number, tall = 5, life = 0.6) {
  const m = column(color);
  const o = new Mesh(new CylinderGeometry(0.75, 1, 1, 26, 1, true).translate(0, 0.5, 0), m);
  o.position.set(base.x, s.floor(base.x, base.z) - 0.05, base.z);
  s.dust(base, color, size * 1.2, 5);
  s.spawn(
    o,
    life,
    (k, dt) => {
      const up = 1 - (1 - Math.min(1, k * 5)) ** 3;
      const w = size * (0.45 + 0.55 * up) * (1 - k ** 3 * 0.5);
      o.scale.set(w, tall * up + 0.01, w);
      m.uniforms['k'].value = Math.max(0, k - 0.2) / 0.8;
      m.uniforms['t'].value += dt;
    },
    { hold: DRAWING },
  );
}

/** Bubbles that swell, climb and burst. */
function bubbles(s: Stage, at: Vector3, color: string, n: number, size: number) {
  const m = ink(color);
  const o = new InstancedMesh(new IcosahedronGeometry(1, 2), m, n);
  o.frustumCulled = false;
  const all = Array.from({ length: n }, () => ({
    p: V(at.x + rand(1.1) * size, at.y + rand(0.8) * size, at.z + rand(1.1) * size),
    r: (0.05 + Math.random() * 0.13) * size,
    late: Math.random() * 0.4,
  }));
  const t = new Matrix4();
  const g = new Group().add(hull(o, 1.22), o);
  s.spawn(g, 0.95, (k) => {
    all.forEach((b, i) => {
      const q = Math.max(0, Math.min(1, (k - b.late) / 0.6));
      const r = q < 1 ? b.r * Math.min(1, q * 3) * (1 + q * 0.5) : 0.0001;
      t.makeScale(r, r, r).setPosition(b.p.x + Math.sin(q * 7 + i) * 0.06, b.p.y + q * 0.9, b.p.z);
      o.setMatrixAt(i, t);
    });
    o.instanceMatrix.needsUpdate = true;
    m.opacity = 0.9 - k * 0.3;
  });
}

/** Three cuts side by side, those of a paw. */
export function claws(s: Stage, at: Vector3, color: string, size: number, angle = -0.7) {
  const side = V(Math.cos(angle + Math.PI / 2), Math.sin(angle + Math.PI / 2), 0).applyQuaternion(
    s.camera.quaternion,
  );
  for (const i of [-1, 0, 1])
    s.gash(
      at.clone().addScaledVector(side, i * 0.26 * size),
      color,
      size * (i ? 1.7 : 2.2),
      angle + i * 0.07,
      0.34,
    );
}

/** What each element does to the one who has it on. */
export function elemental(s: Stage, id: ElementId, at: Vector3, base: Vector3, size = 1) {
  const { color } = ELEMENTS[id];
  const low = V(base.x, s.floor(base.x, base.z), base.z);
  switch (id) {
    case 'rayo':
      lightning(s, at.clone().add(V(rand(2), 6, rand(1))), low, color, 1.5, 0.34);
      for (let i = 0; i < 2; i++)
        lightning(s, at, at.clone().add(V(rand(3), rand(2), rand(3))), color, 0.7, 0.24);
      s.shockwave(base, color, 0.9 * size);
      s.puff(low, color, 0.7 * size, 0.5);
      s.impact(at, color, 1.5 * size);
      s.shake = Math.max(s.shake, 0.4);
      break;
    case 'hielo':
      fangs(s, base, color, 8, 0.95 * size, 0.9, true);
      debris(s, at, '#dff8ff', 14, 1.1, 0.075, true);
      s.puff(at, '#bfeeff', 0.8 * size, 0.55);
      s.shockwave(base, color, 1.1 * size);
      break;
    case 'fuego':
      s.puff(at, color, 1.05 * size, 0.62, 1);
      flames(s, base, color, 1.25 * size, 0.85);
      debris(s, at, '#ffb347', 8, 0.9, 0.05, true);
      break;
    case 'veneno':
      s.puff(at, color, 0.85 * size, 0.75);
      bubbles(s, at, color, 16, size);
      s.burst(at, color, 10, 0.7);
      break;
    case 'luz':
      geyser(s, base, color, 0.6 * size, 4.4, 0.6);
      s.impact(at, color, 1.3 * size);
      break;
    case 'sombra':
      for (let i = 0; i < 3; i++) s.slash(at, color, (1.1 + i * 0.25) * size, i * 2.1);
      s.puff(at, color, 0.9 * size, 0.6);
      s.gather(at, color, 20, 1.2);
  }
}
/** The last blow of a chain. */
export function finisher(s: Stage, at: Vector3, base: Vector3, color: string, size = 1) {
  s.slash(at, color, 1.55 * size, 0.7);
  swirl(s, at, color, 1.5 * size, { n: 3, life: 0.55 });
  splash(s, base, color, 4.2 * size);
  s.gash(at, color, 5 * size, -0.75, 0.36);
  s.gash(at, color, 5 * size, 0.6, 0.42);
  s.impact(at, color, 2.6 * size);
  s.shockwave(base, color, 1.3 * size);
  s.dust(base, color, 1.25 * size);
  s.puff(at, color, 1.15 * size, 0.55);
  s.burst(at, color, 22, 1.6);
  debris(s, at, color, 9, 1.1, 0.075, true);
  s.punch(at, color, { smear: 0.7, lines: 0.75, dark: 0.95 });
  s.shake = Math.max(s.shake, 0.55);
}
