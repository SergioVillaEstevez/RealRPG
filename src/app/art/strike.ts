import {
  ShaderMaterial,
  Color,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Vector3,
} from 'three';
import { ElementId, ELEMENTS } from '../core/elements';
import { splash, swirl } from './aura';
import { arc, blaze, column } from './fx';
import { debris, fangs } from './spells';
import { Stage } from './stage';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rand = (n: number) => (Math.random() - 0.5) * n;

/** Seconds that each line of a lightning lasts. */
const FLICKER = 1 / 26;

/** Lightning: a line that breaks again and again, with branches, and that strikes several times. */
export function lightning(
  s: Stage,
  from: Vector3,
  to: Vector3,
  color: string,
  size = 1,
  life = 0.3,
) {
  const N = 33;
  const forks = 5;
  const lines = 1 + forks;
  const g = new BufferGeometry();
  const pos = new Float32Array(lines * N * 6);
  const uv = new Float32Array(lines * N * 4);
  const idx: number[] = [];
  for (let l = 0; l < lines; l++)
    for (let i = 0; i < N; i++) {
      const b = (l * N + i) * 2;
      // Branches are weaker, and they die before they get anywhere.
      const on = l ? 0.75 * (1 - i / (N - 1)) : 1;
      uv.set([on, 0, on, 1], b * 2);
      if (i < N - 1) idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = arc(color);
  const o = new Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 2;
  const far = from.distanceTo(to);
  const [eye, side, p] = [V(), V(), V()];
  const lay = (l: number, pts: Vector3[], w: number) => {
    pts.forEach((q, i) => {
      eye.copy(s.camera.position).sub(q).normalize();
      side
        .subVectors(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)])
        .cross(eye)
        .normalize();
      for (const e of [0, 1])
        p.copy(q)
          .addScaledVector(side, (e ? 1 : -1) * w)
          .toArray(pos, ((l * N + i) * 2 + e) * 3);
    });
  };
  /** Halfway between two points it goes astray, and so does each half. */
  const way = (u: Vector3, v: Vector3, wild: number): Vector3[] => {
    const out: Vector3[] = [];
    out[0] = u.clone();
    out[N - 1] = v.clone();
    for (let gap = N - 1, w = wild; gap > 1; gap /= 2, w *= 0.56)
      for (let i = 0; i < N - 1; i += gap)
        out[i + gap / 2] = out[i]
          .clone()
          .lerp(out[i + gap], 0.5)
          .add(V(rand(w), rand(w * 0.6), rand(w)));
    return out;
  };
  const draw = () => {
    const main = way(from, to, far * 0.3);
    lay(0, main, 0.24 * size);
    for (let f = 0; f < forks; f++) {
      const i = 3 + Math.floor(Math.random() * (N - 8));
      const go = main[i + 3].clone().sub(main[i]).normalize();
      const reach = far * (0.12 + Math.random() * 0.26);
      const out = main[i]
        .clone()
        .addScaledVector(go, reach)
        .add(V(rand(reach), rand(reach * 0.6), rand(reach)));
      lay(f + 1, way(main[i], out, reach * 0.34), 0.13 * size);
    }
    g.attributes['position'].needsUpdate = true;
  };
  if (size > 0.5) s.shed(to, color, 1.6 * size, 5 + size * 3, life);
  let seen = -1;
  s.spawn(o, life, (k) => {
    const n = Math.floor((k * life) / FLICKER);
    // It holds its shape for a moment before it strikes again.
    if (n !== seen && n % 3 !== 1) draw();
    seen = n;
    m.uniforms['o'].value = (1 - k ** 2) * [1.15, 0.5, 0.85][Math.max(0, n) % 3];
  });
}

/** Fire that stands for a while and burns itself out. */
export function flames(s: Stage, base: Vector3, color: string, size: number, life = 0.7, n = 3) {
  const low = s.floor(base.x, base.z);
  s.shed(V(base.x, low + 0.9 * size, base.z), color, 1.1 + size * 0.5, 4 + size * 2, life);
  for (let i = 0; i < n; i++) {
    const m = blaze(color);
    const o = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
    const a = (i / n) * 6.28 + 0.6;
    const r = n > 1 ? size * 0.34 : 0;
    o.position.set(base.x + Math.cos(a) * r, low - 0.05, base.z + Math.sin(a) * r);
    const tall = size * (1.7 + (i % 2) * 0.6);
    s.spawn(o, life * (0.8 + i * 0.12), (k, dt) => {
      const e = s.camera.position;
      o.rotation.y = Math.atan2(e.x - o.position.x, e.z - o.position.z);
      const up = 1 - (1 - Math.min(1, k * 5)) ** 3;
      o.scale.set(size * 1.15, tall * up + 0.01, 1);
      m.uniforms['k'].value = Math.max(0, k - 0.25) / 0.75;
      m.uniforms['t'].value += dt;
    });
  }
}

/** Column of energy that bursts out of the ground. */
export function geyser(s: Stage, base: Vector3, color: string, size: number, tall = 5, life = 0.6) {
  const m = column(color);
  const o = new Mesh(new CylinderGeometry(0.75, 1, 1, 26, 1, true).translate(0, 0.5, 0), m);
  o.position.set(base.x, s.floor(base.x, base.z) - 0.05, base.z);
  s.dust(base, '#a89880', size * 1.1, 5);
  s.shed(V(base.x, base.y + 1, base.z), color, 1.2 + size * 0.6, 5 + size * 2, life);
  s.spawn(o, life, (k, dt) => {
    const up = 1 - (1 - Math.min(1, k * 5)) ** 3;
    const w = size * (0.45 + 0.55 * up) * (1 - k ** 3 * 0.5);
    o.scale.set(w, tall * up + 0.01, w);
    m.uniforms['k'].value = Math.max(0, k - 0.2) / 0.8;
    m.uniforms['t'].value += dt;
  });
}

/** Drops of poison: clear skins with light at their edge, that swell, climb and burst. */
function bubbles(s: Stage, at: Vector3, color: string, n: number, size: number) {
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { c: { value: new Color(color) }, o: { value: 1 } },
    vertexShader: `varying vec3 n,v; void main(){ vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform vec3 c; uniform float o; varying vec3 n,v;
void main(){ float f=1.-abs(dot(n,v)), s=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.4,.8,.5)))),30.);
  float a=(.10+f*f*.7)*o; gl_FragColor=vec4(c*(a*.9)+vec3(1.)*s*.8*o,a*.7); }`,
  });
  const o = new InstancedMesh(new IcosahedronGeometry(1, 3), m, n);
  o.frustumCulled = false;
  const all = Array.from({ length: n }, () => ({
    p: V(at.x + rand(1.1) * size, at.y + rand(0.8) * size, at.z + rand(1.1) * size),
    r: (0.03 + Math.random() ** 2 * 0.1) * size,
    late: Math.random() * 0.4,
  }));
  const t = new Matrix4();
  s.spawn(o, 0.95, (k) => {
    all.forEach((b, i) => {
      const q = Math.max(0, Math.min(1, (k - b.late) / 0.6));
      const r = q < 1 ? b.r * Math.min(1, q * 3) * (1 + q * 0.5) : 0.0001;
      t.makeScale(r, r, r).setPosition(b.p.x + Math.sin(q * 7 + i) * 0.06, b.p.y + q * 0.9, b.p.z);
      o.setMatrixAt(i, t);
    });
    o.instanceMatrix.needsUpdate = true;
    m.uniforms['o'].value = 1 - k * 0.5;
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
  const near = (n: number) => at.clone().add(V(rand(n), rand(n * 0.5), rand(n)));
  switch (id) {
    case 'rayo':
      lightning(s, at.clone().add(V(rand(2), 6.5, rand(1))), low, color, 1.5, 0.36);
      for (let i = 0; i < 3; i++)
        lightning(s, at, at.clone().add(V(rand(3), rand(2), rand(3))), color, 0.55, 0.26);
      splash(s, base, color, 1.9 * size, 1.5);
      s.puff(V(low.x, low.y + 0.3, low.z), '#8d8a86', 0.6 * size, 1);
      s.burst(low, color, 22, 1.3);
      s.shake = Math.max(s.shake, 0.4);
      break;
    case 'hielo':
      fangs(s, base, color, 8, 0.95 * size, 1.1, true);
      debris(s, at, '#dff8ff', 14, 1.1, 0.05, true);
      // Cold air falls and crawls over the ground.
      for (let i = 0; i < 3; i++)
        s.puff(
          V(base.x + rand(1.2), low.y + 0.3, base.z + rand(0.8)),
          '#d9ecf5',
          0.75 * size,
          1.1,
          0,
          V(rand(1.6), -0.05, rand(1.6)),
        );
      splash(s, base, color, 2.9 * size, 1.8);
      s.shed(at, color, 1.2, 5, 0.6);
      break;
    case 'fuego':
      s.puff(at, color, 1.05 * size, 0.8, 1);
      for (let i = 0; i < 2; i++)
        s.puff(near(0.7), color, 0.7 * size, 1.2, 0.45, V(rand(0.6), 1.7, rand(0.6)));
      flames(s, base, color, 1.25 * size, 1);
      splash(s, base, color, 2.2 * size, 1.8);
      s.burst(at, color, 20, 1.1);
      break;
    case 'veneno':
      for (let i = 0; i < 4; i++)
        s.puff(near(1.1), color, 0.62 * size, 1.15, 0, V(rand(0.8), 0.35, rand(0.8)));
      bubbles(s, at, color, 18, size);
      splash(s, base, color, 1.8 * size, 1.4);
      s.shed(at, color, 0.8, 4, 0.6);
      break;
    case 'luz':
      geyser(s, base, color, 0.6 * size, 4.4, 0.6);
      s.impact(at, color, 1.3 * size);
      s.burst(at, color, 18, 0.8);
      break;
    case 'sombra':
      s.slash(at, color, 1.35 * size, 2.1);
      for (let i = 0; i < 4; i++)
        s.puff(near(0.9), color, 0.75 * size, 1, 0, V(rand(1.4), 0.7, rand(1.4)));
      s.gather(at, color, 24, 1.2);
      s.shed(at, color, 1, 4.5, 0.5);
  }
}
/** The last blow of a chain. */
export function finisher(s: Stage, at: Vector3, base: Vector3, color: string, size = 1) {
  s.slash(at, color, 1.55 * size, 0.7);
  swirl(s, at, color, 1.5 * size, { n: 2, life: 0.5 });
  splash(s, base, color, 3 * size, 1.6);
  s.gash(at, color, 5 * size, -0.75, 0.36);
  s.gash(at, color, 5 * size, 0.6, 0.42);
  s.impact(at, color, 2.6 * size);
  s.shockwave(base, color, 1.3 * size);
  s.dust(base, '#a89880', 1.25 * size);
  s.puff(at, color, 1.15 * size, 0.55);
  s.burst(at, color, 22, 1.6);
  debris(s, V(base.x, base.y + 0.3, base.z), '#8a8078', 9, 1.1, 0.07);
  s.punch(at, color, { smear: 0.7, lines: 0.75, dark: 0.95 });
  s.shake = Math.max(s.shake, 0.55);
}
