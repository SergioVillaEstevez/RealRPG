import {
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  ShaderMaterial,
  Vector3,
} from 'three';
import { Actor } from './actor';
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
