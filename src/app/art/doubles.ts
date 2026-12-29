import {
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { ELEMENTS } from '../core/elements';
import { Actor } from './actor';
import { gloom } from './fx';
import { Stage } from './stage';

/** The hunter as it was for an instant, in one flat colour, like a drawing left behind. */
export function echo(s: Stage, a: Actor, color: string, life = 0.34) {
  const m = new MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false });
  const o = a.root.clone(true);
  const extra: Mesh[] = [];
  o.traverse((c) => {
    const p = c as Mesh;
    if (!p.isMesh) return;
    // One of the two layers of each piece is enough, and neither the tools nor the shadow.
    const own = p.material as ShaderMaterial;
    if (!own.isShaderMaterial || own.polygonOffset) extra.push(p);
    else p.material = m;
  });
  extra.forEach((p) => p.removeFromParent());
  o.userData['lent'] = true;
  const [from, to] = [new Color(color), new Color('#12081f')];
  s.spawn(o, life, (k) => {
    // Three drawings: whole, darker, and nearly gone.
    const n = Math.floor(k * 3);
    m.color.lerpColors(from, to, n * 0.4);
    m.opacity = [0.85, 0.6, 0.3][Math.min(2, n)];
  });
}

/** While it lasts the hunter is only smoke. */
export function veil(a: Actor, color: string | null) {
  const { u } = a.rig.skin;
  u.uGhost.value = color ? 1 : 0;
  if (color) u.uHue.value.set(color);
}

const DARK = ELEMENTS.sombra.color;
/** A tongue of shadow as tall as who leaves it. Born whole or, with `come`, out of nothing. */
export function wisp(s: Stage, at: Vector3, size = 1, life = 0.4, come = false, whom?: Actor) {
  const m = gloom(DARK);
  const o = new Mesh(new PlaneGeometry(2, 2), m);
  o.position.copy(at);
  o.renderOrder = 1;
  s.spawn(
    o,
    life,
    (k, dt) => {
      const early = come ? Math.max(0, 1 - k / 0.3) : 0;
      m.uniforms['k'].value = Math.max(early * 0.85, (k - (come ? 0.3 : 0)) / (come ? 0.7 : 1));
      const grow = come ? 1.15 - 0.3 * Math.min(1, k * 2) : 0.85 + k * 0.45;
      o.scale.set(size * grow * (1 - k * 0.25), size * (grow + k * 0.3), 1);
      // The one that puts somebody together goes along.
      if (whom) {
        o.position.copy(whom.root.position).y += whom.tall * 0.5;
        // Behind, so that whoever comes out of it is seen.
        o.position.addScaledVector(s.camera.getWorldDirection(new Vector3()), 0.6);
      } else o.position.y += dt * 0.5;
    },
    0,
  );
}
/** What is left on the ground between where it sank and where it comes out. */
function streak(s: Stage, from: Vector3, to: Vector3) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return;
  const m = gloom(DARK, true);
  const o = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m);
  o.position.set((from.x + to.x) / 2, 0, (from.z + to.z) / 2);
  const [a, b] = [s.floor(from.x, from.z), s.floor(to.x, to.z)];
  o.position.y = (a + b) / 2 + 0.12;
  o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(b - a, l), 'YXZ');
  o.scale.set(l / 2 + 0.5, 1, 0.55);
  s.spawn(o, 0.55, (k) => (m.uniforms['k'].value = k));
}
/**
 * Comes apart into shadow, is nowhere for an instant, and the shadow puts it together again further
 * on. Lasts `time` seconds; `later` is the clock of whoever asks.
 */
export function vanish(
  s: Stage,
  a: Actor,
  later: (ms: number, fn: () => void) => void,
  time = 0.3,
) {
  const { u } = a.rig.skin;
  const mid = () => a.root.position.clone().add(new Vector3(0, a.tall * 0.5, 0));
  const from = a.root.position.clone();
  const [out, back] = [time * 0.24, time * 0.7];
  veil(a, DARK);
  u.uDissolve.value = 0;
  // One dash right after another: the first has no more to say.
  const me = (a.root.userData['dash'] = (a.root.userData['dash'] ?? 0) + 1);
  const mine = () => a.root.userData['dash'] === me;
  wisp(s, mid(), a.tall * 0.62, 0.46);
  wisp(s, mid().add(new Vector3(0, -a.tall * 0.22, 0)), a.tall * 0.42, 0.6);
  // Its life is that of an effect, so it stops with everything else.
  const clock = new Group();
  s.spawn(clock, time * 1.5, (k) => {
    if (!mine()) return;
    const t = k * time * 1.5;
    const gone = t < back ? Math.min(1, t / out) : 1 - Math.min(1, (t - back) / (time * 0.7));
    u.uDissolve.value = gone >= 1 ? 1.01 : gone;
  });
  for (let i = 1; i < 3; i++)
    later((out + ((back - out) * i) / 3) * 1000, () =>
      wisp(s, mid().add(new Vector3(0, -a.tall * 0.16, 0)), a.tall * 0.4, 0.36),
    );
  later(back * 1000, () => {
    streak(s, from, a.root.position);
    wisp(s, mid(), a.tall * 0.62, 0.4, true, a);
  });
  later(time * 1520, () => {
    if (!mine()) return;
    u.uDissolve.value = 0;
    veil(a, null);
  });
}

/** Another one of the same, half made of light. */
export function double(a: Actor, color: string): Actor {
  const b = a.double();
  veil(b, color);
  // Much brighter than a shadow, or it would look like one.
  b.rig.skin.u.uHue.value.multiplyScalar(3.4);
  b.rig.skin.u.uRimA.value.set('#ffffff');
  return b;
}

/** An arrow with its line of speed. */
export function arrow(s: Stage, from: Vector3, to: Vector3, color: string, size = 1, time = 0.14) {
  const flat = (c: string, opacity = 1) => {
    const m = s.glow(c, opacity);
    m.blending = NormalBlending;
    return m;
  };
  // Along z, with the point ahead.
  const rod = (r: number, l: number, z: number, tip: number) =>
    new ConeGeometry(r, l, 5).rotateX(tip * (Math.PI / 2)).translate(0, 0, z);
  const parts: [Mesh, number][] = [
    [new Mesh(rod(0.075, 2.6, -1.5, -1), flat(color, 0.85)), 0],
    [new Mesh(rod(0.06, 1.15, -0.1, 1), flat('#0b0714')), 1],
    [new Mesh(rod(0.032, 1, -0.08, 1), flat('#fffbea')), 2],
  ];
  const g = new Group();
  for (const [m, order] of parts) {
    m.renderOrder = order;
    g.add(m);
  }
  g.position.copy(from);
  g.lookAt(to);
  g.scale.setScalar(size);
  s.spawn(g, time, (k) => {
    g.position.lerpVectors(from, to, k);
    parts[0][0].scale.z = Math.min(1, 0.3 + k * 2);
  });
}
