import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Actor, Clip, Pose } from './actor';
import { tonesOf } from './fx';
import type { V3 } from './kit';
import { FLAME, WAKE } from './soar-paint';
import { legs, pose } from './poses';
import type { Stage } from './stage';

/**
 * Flying with nothing but one's own strength: upright and calm while it hangs in the air, leaning
 * forward to go, and stretched out with the arms behind when it leaves everything behind.
 */

/** What the body feels in the air, from nothing (0) to everything (1). */
export interface Sky {
  /** How fast it goes, and how much of it is more than needed. */
  go: number;
  fast: number;
  /** Going up or down, and holding back what it had. */
  rise: number;
  brake: number;
}
export const calmSky = (): Sky => ({ go: 0, fast: 0, rise: 0, brake: 0 });

/** Hangs in the air: one knee up, the chest open and the fists loose. */
const HANG = pose(
  {
    body: 0.03,
    t: -0.05,
    h: 0.06,
    ar: [0.16, 0.1, -0.36],
    fr: -0.5,
    al: [0.1, -0.1, 0.4],
    fl: -0.62,
  },
  legs([-0.5, 0, 0.05], 0.95, [0.06, 0, -0.06], 0.22),
);
/** On its way: it leans on the air, with the arms a little behind. */
const CRUISE = pose(
  {
    body: 1.02,
    t: -0.06,
    h: -0.85,
    ar: [0.5, 0, -0.36],
    fr: -0.42,
    al: [0.42, 0, 0.42],
    fl: -0.5,
  },
  legs([-0.34, 0, 0.04], 0.78, [0.04, 0, -0.04], 0.16),
);
/** With everything: an arrow, and the arms are its feathers. */
const ARROW = pose(
  {
    body: 1.52,
    t: -0.3,
    h: -1.25,
    ar: [0.78, 0, -0.3],
    fr: -0.12,
    al: [0.78, 0, 0.3],
    fl: -0.12,
  },
  legs([0.02, 0, 0.03], 0.1, [-0.1, 0, -0.03], 0.34),
);
/** Straight up: fists down, the whole body one line, and the eyes on the sky. */
const UP = pose(
  { body: 0.06, t: -0.14, h: -0.42, ar: [0.34, 0, -0.24], fr: -0.2, al: [0.34, 0, 0.24], fl: -0.2 },
  legs([-0.16, 0, 0.03], 0.42, [0.08, 0, -0.03], 0.12),
);
/** Down on its feet: the air pushes arms and knees up. */
const DOWN = pose(
  { body: 0.02, t: 0.12, h: 0.4, ar: [-0.1, 0, -0.95], fr: -0.5, al: [-0.1, 0, 0.95], fl: -0.5 },
  legs([-0.72, 0, 0.08], 1.05, [-0.24, 0, -0.08], 0.6),
);
/** Holds back: chest behind, legs ahead and arms open against the wind. */
const HALT = pose(
  { body: -0.42, t: 0.16, h: 0.2, ar: [-0.5, 0, -0.95], fr: -0.7, al: [-0.5, 0, 0.95], fl: -0.7 },
  legs([-0.95, 0, 0.1], 1.0, [-0.4, 0, -0.1], 0.7),
);
const PARTS = Object.keys(HANG);

/** The pose of this instant, between all of those. */
export function soar(a: Actor, t: number, out: Pose) {
  const { go, fast, rise, brake } = a.sky;
  const up = Math.max(0, rise) * (1 - go);
  const down = Math.max(0, -rise) * (1 - go);
  const weights: [Pose, number][] = [
    [HANG, (1 - go) * (1 - Math.min(1, up + down))],
    [UP, up],
    [DOWN, down],
    [CRUISE, go * (1 - fast)],
    [ARROW, go * fast],
  ];
  for (const b of PARTS) {
    const v: V3 = [0, 0, 0];
    for (const [p, w] of weights) for (let i = 0; i < 3; i++) v[i] += p[b][i] * w;
    for (let i = 0; i < 3; i++) v[i] += (HALT[b][i] - v[i]) * brake;
    out[b] = v;
  }
  const add = (b: string, x: number, y = 0, z = 0) => {
    out[b][0] += x;
    out[b][1] += y;
    out[b][2] += z;
  };
  // It goes where the body points: less flat when it climbs, head first when it dives.
  add('body', -rise * go * (rise > 0 ? 0.75 : 0.5));
  add('head', rise * go * 0.3);
  // It leans into the turn, more the faster it goes: upright on its side, flat around its own axis.
  const bank = a.lean * (1.4 + fast * 1.5);
  const flat = out['body'][0];
  add('body', 0, bank * Math.sin(flat), bank * Math.cos(flat));
  add('torso', 0, 0, bank * 0.3);
  add('head', 0, -bank * 0.5, -bank * 0.25);
  add('armR', 0, 0, -Math.max(0, -bank) * 0.7);
  add('armL', 0, 0, Math.max(0, bank) * 0.7);
  // Never still: it breathes and floats, and at full speed the air shakes it.
  const calm = 1 - go;
  const [slow, late] = [Math.sin(t * 1.7), Math.sin(t * 1.7 - 0.9)];
  add('torso', slow * 0.035 * calm);
  add('armR', late * 0.05 * calm, 0, -slow * 0.05 * calm);
  add('armL', -late * 0.04 * calm, 0, slow * 0.05 * calm);
  add('thighL', late * 0.08 * calm);
  add('shinL', -late * 0.1 * calm);
  add('thighR', -slow * 0.06 * calm);
  add('shinR', slow * 0.09 * calm);
  const kick = Math.sin(t * 4.6) * 0.06 * go;
  add('thighL', kick);
  add('thighR', -kick);
  add('shinL', Math.abs(kick) * 0.9);
  const wind = Math.sin(t * 27) * 0.018 * fast * go;
  add('armR', wind, 0, wind);
  add('armL', -wind, 0, wind);
  out['at'] = [0, slow * 0.07 * calm, 0];
}

/** Gathers itself into a ball for an instant, and opens at once: the air breaks around it. */
export const TAKEOFF: Clip = {
  keys: [
    [
      0.13,
      pose(
        {
          body: 0.16,
          t: 0.55,
          h: 0.35,
          ar: [-0.75, 0, -0.1],
          fr: -1.9,
          al: [-0.75, 0, 0.1],
          fl: -1.9,
          at: [0, -0.1, 0],
        },
        legs([-1.15, 0, 0.08], 1.7, [-0.85, 0, -0.08], 1.5),
      ),
      34,
    ],
    [
      0.2,
      pose(
        {
          body: -0.1,
          t: -0.36,
          h: -0.5,
          ar: [0.62, 0, -0.75],
          fr: -0.35,
          al: [0.62, 0, 0.75],
          fl: -0.35,
          at: [0, 0.1, 0],
        },
        legs([-0.2, 0, 0.1], 0.5, [0.22, 0, -0.1], 0.2),
      ),
      38,
    ],
    [0.22, UP, 13],
  ],
};
/** Once around its own axis, without losing the way. `side` is 1 to its left. */
export const barrel = (side: number): Clip => {
  const at = (turn: number, tuck: number): Pose => {
    const p: Pose = {};
    for (const b of PARTS) p[b] = [...ARROW[b]];
    p['body'] = [1.34, turn * Math.PI * 2 * side, 0];
    p['armR'] = [0.5 - tuck * 0.9, 0, -0.12];
    p['armL'] = [0.5 - tuck * 0.9, 0, 0.12];
    p['foreR'] = p['foreL'] = [-0.12 - tuck * 1.6, 0, 0];
    p['footL'] = p['footR'] = [0.6, 0, 0];
    return p;
  };
  return {
    tumble: true,
    keys: [
      [0.13, at(0.18, 0.7)],
      [0.13, at(0.5, 1)],
      [0.13, at(0.82, 0.7)],
      [0.15, at(1, 0)],
    ],
  };
};
/** Comes down like a stone: a knee and a fist in the ground, the other arm behind, and only then it
 * looks up and rises. */
const KNEEL = legs([-1.8, 0.1, 0.2], 2.0, [0.1, -0.1, -0.14], 1.62);
export const METEOR: Clip = {
  loose: 0.42,
  keys: [
    [
      0.07,
      pose(
        {
          t: [1.12, 0.3, 0],
          h: [0.1, -0.2, 0],
          ar: [-1.2, 0, -0.22],
          fr: -0.12,
          al: [0.95, 0, 0.62],
          fl: -0.25,
          at: [0, -0.68, 0.02],
        },
        KNEEL,
      ),
      42,
    ],
    [
      0.42,
      pose(
        {
          t: [1.05, 0.26, 0],
          h: [-0.35, -0.2, 0],
          ar: [-1.13, 0, -0.22],
          fr: -0.16,
          al: [0.8, 0, 0.55],
          fl: -0.35,
          at: [0, -0.66, 0.02],
        },
        KNEEL,
      ),
      12,
    ],
    [
      0.26,
      pose(
        {
          t: [0.45, 0.12, 0],
          h: [-0.5, -0.1, 0],
          ar: [-0.45, 0, -0.16],
          fr: -0.4,
          al: [0.35, 0, 0.35],
          fl: -0.4,
          at: [0, -0.34, 0],
        },
        legs([-1.15, 0.05, 0.12], 1.3, [-0.3, -0.05, -0.12], 1.15),
      ),
      11,
    ],
    [0.3, {}, 9],
  ],
};
/** On the tip of one foot first, and then all its weight. */
export const ALIGHT: Clip = {
  loose: 0.1,
  keys: [
    [
      0.16,
      pose(
        {
          t: 0.24,
          h: -0.05,
          ar: [0.15, 0, -0.5],
          fr: -0.4,
          al: [0.05, 0, 0.55],
          fl: -0.5,
          at: [0, -0.13, 0],
        },
        legs([-0.55, 0, 0.08], 0.95, [-0.15, 0, -0.08], 0.5),
      ),
      20,
    ],
    [0.3, {}, 9],
  ],
};

const N = 34;
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const turned = new Quaternion();
const paint = (color: string, fragment: string, vertex: string, more: ShaderMaterial['uniforms']) =>
  new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...tonesOf(color, 'puro'), t: { value: 0 }, o: { value: 0 }, ...more },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
const PASS = `varying vec2 p; varying float far;
void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.); far=-m.z; gl_Position=projectionMatrix*m; }`;

/** The strength of who flies, to be seen: flames around the body that the air drags behind, and the
 * long stroke of light that is left on the way. */
export class Ki {
  private readonly fire: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly wake: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly path: Vector3[] = [];
  private readonly way = new Vector3(0, 1, 0);
  private lit = 0;
  private long = 0;
  /** What is left of the last burst. */
  private flash = 0;

  constructor(
    private readonly stage: Stage,
    color: string,
  ) {
    this.fire = new Mesh(
      new PlaneGeometry(2, 2),
      paint(color, FLAME, PASS, {
        way: { value: new Vector3(0, 1, 0) },
        fast: { value: 0 },
        burst: { value: 0 },
      }),
    );
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(N * 6), 3));
    const uv = new Float32Array(N * 4);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.wake = new Mesh(g, paint(color, WAKE, PASS, {}));
    for (const m of [this.fire, this.wake]) {
      m.frustumCulled = false;
      m.visible = false;
      stage.scene.add(m);
    }
    // Behind the flames, that are drawn over it.
    this.wake.renderOrder = -1;
  }
  /** All of it at once: taking off, or breaking away. */
  burst(k = 1) {
    this.flash = Math.max(this.flash, k);
  }
  /** `on` while it flies. `at` is the middle of the body and `v` how it moves. */
  update(dt: number, on: boolean, at: Vector3, v: Vector3, sky: Sky) {
    this.flash = Math.max(0, this.flash - dt * 1.9);
    this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * (on ? 9 : 6)));
    const speed = v.length();
    this.flames(dt, at, v, speed, sky);
    this.stroke(dt, on, at, speed);
  }
  private flames(dt: number, at: Vector3, v: Vector3, speed: number, sky: Sky) {
    const { fire, stage } = this;
    fire.visible = this.lit > 0.02;
    if (!fire.visible) return;
    const u = fire.material.uniforms;
    // Fire goes up, unless the wind takes it.
    const wind = Math.min(1, speed / 11);
    v1.set(0, 1 - wind, 0).addScaledVector(v2.copy(v).normalize(), -wind);
    if (v1.lengthSq() < 0.01) v1.set(0, 1, 0);
    this.way.lerp(v1.normalize(), 1 - Math.exp(-dt * 8)).normalize();
    const { camera } = stage;
    v2.copy(this.way).applyQuaternion(turned.copy(camera.quaternion).invert());
    // Seen from behind there is no tail, only a crown.
    u['way'].value.copy(v2);
    u['fast'].value = Math.min(1, sky.go * 0.35 + sky.fast * 0.65);
    u['burst'].value = this.flash;
    u['t'].value += dt * (1 + sky.fast * 0.9);
    u['o'].value = this.lit * Math.min(1, 0.62 + sky.go * 0.1 + sky.fast * 0.28 + this.flash * 0.6);
    fire.quaternion.copy(camera.quaternion);
    fire.scale.setScalar(2.35 + sky.fast * 0.35 + this.flash * 0.7);
    // A little beyond the body: it never hides who burns.
    v3.subVectors(at, camera.position).normalize();
    fire.position.copy(at).addScaledVector(v3, 0.45);
  }
  private stroke(dt: number, on: boolean, at: Vector3, speed: number) {
    const { wake, path } = this;
    const want = on ? Math.max(0, Math.min(1, (speed - 10) / 13)) : 0;
    this.long += (want - this.long) * (1 - Math.exp(-dt * (want > this.long ? 6 : 3)));
    wake.visible = this.long > 0.02;
    if (!wake.visible) return void (path.length = 0);
    if (path.length && path[0].distanceTo(at) > 9) path.length = 0;
    // One point every so many metres, and the first one always on the body.
    if (path.length < 2 || path[1].distanceTo(at) > 0.62) path.unshift(at.clone());
    else path[0].copy(at);
    if (path.length > N) path.pop();
    const pos = wake.geometry.attributes['position'];
    const eye = this.stage.camera.position;
    for (let i = 0; i < N; i++) {
      const a = path[Math.min(i, path.length - 1)];
      const b = path[Math.min(i + 1, path.length - 1)];
      const c = path[Math.max(0, Math.min(i, path.length - 1) - 1)];
      v1.subVectors(c, b);
      v2.subVectors(eye, a);
      v3.crossVectors(v1, v2);
      const l = v3.length();
      const k = i / (N - 1);
      v3.multiplyScalar(l > 1e-4 ? (0.34 * (1 - k * 0.5)) / l : 0);
      pos.setXYZ(i * 2, a.x + v3.x, a.y + v3.y, a.z + v3.z);
      pos.setXYZ(i * 2 + 1, a.x - v3.x, a.y - v3.y, a.z - v3.z);
    }
    pos.needsUpdate = true;
    const u = wake.material.uniforms;
    u['t'].value += dt;
    u['o'].value = this.long;
  }
  dispose() {
    for (const m of [this.fire, this.wake]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
