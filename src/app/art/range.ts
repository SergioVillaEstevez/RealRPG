import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { PEAKS, peakAt, trailGap } from '../core/peaks';
import { heights, SIDE, smooth, SPAN, STEP, WATER } from '../core/realm';
import { NATURE_GLSL, sow } from './nature';

/** What lies on the top of the mountains of each region: snow, red sand, mist, ash or crystal. */
const CAPS = ['#dbe4ef', '#dfe9f4', '#e6a56e', '#d6e2dc', '#3a3236', '#c4b2ec'].map(
  (c) => new Color(c),
);
/** Bare rock halfway up. */
export const ROCKS = ['#a59c92', '#9db0c8', '#c47a50', '#8a9682', '#66545a', '#8478b0'];
const STONES = ROCKS.map((c) => new Color(c));
/** Earth of the trails. */
const TRAILS = ['#a98f6c', '#a39c98', '#d6a77a', '#8f8160', '#83706a', '#9a86b4'].map(
  (c) => new Color(c),
);
export interface Crest {
  /** How much rock there is instead of soil, and how much snow over it, from 0 to 1. */
  rock: number;
  cap: number;
  /** Trodden by those who climb. */
  way: number;
  rank: number;
}
const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** What a mountain is made of at a point, or null out of them. */
export function crestAt(x: number, z: number, h: number): Crest | null {
  const n = peakAt(x, z);
  if (n < 0) return null;
  const p = PEAKS[n];
  const t = h / p.high + (smooth(x / 13 + n, z / 13) - 0.5) * 0.22;
  // Where it is always winter, the snow comes down almost to the foot.
  const low = p.rank === 1 ? 0.3 : 0.52;
  const way = 1 - step(1.4, 3.2, trailGap(n, x, z) + (smooth(x / 4, z / 4) - 0.5) * 1.6);
  return {
    rock: step(0.12, 0.36, t) * (1 - way),
    cap: step(low, low + 0.16, t) * (1 - way * 0.62),
    ...{ way, rank: p.rank },
  };
}
export function paintCrest(c: Color, k: Crest): Color {
  return c
    .lerp(TRAILS[k.rank], k.way * 0.8)
    .lerp(STONES[k.rank], k.rock * 0.8)
    .lerp(CAPS[k.rank], k.cap);
}

/** Corners of the land that are left out between two of the ones drawn far away. */
const CUTS = 6;
/**
 * The whole world as it is seen from afar, with one corner out of each six: the mountains on the
 * horizon, and what there is below when one is on the top. It is always behind all the rest.
 */
export class Range {
  readonly group = new Group();
  private readonly paint: ShaderMaterial;
  constructor(turf: Uint8Array, haze: Color, k: { value: number }, tone: { value: Color }) {
    this.paint = new ShaderMaterial({
      uniforms: { ...sow(), fog: { value: haze }, k, tone },
      vertexShader: `attribute vec3 color; varying vec3 c,w,m;
void main(){
  c=color; m=normal; w=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  // Pressed against the bottom of the scene, but still in order.
  float far=distance(cameraPosition,w);
  gl_Position.z=gl_Position.w*(.9997+.00029*min(1.,far/2300.));
}`,
      fragmentShader: `uniform vec3 fog,tone; uniform float k; varying vec3 c,w,m;
${NATURE_GLSL}
void main(){
  if(distance(cameraPosition,w)<90.) discard;
  vec3 n=normalize(m); float bare=smoothstep(.13,.3,1.-n.y);
  vec4 big=texture2D(nMap,w.xz/83.), mid=texture2D(nMap,vec2(w.x+w.z,w.y*2.)/37.);
  vec3 o=mix(c*mix(.8,1.02,big.r),mix(vec3(dot(c,vec3(.3,.55,.15))),c,.42)*mix(.62,1.,mid.g),bare)*.95;
  o*=daylight(n,sSun,0.)*tone;
  gl_FragColor=vec4(airy(min(o,vec3(.86)),w,fog,k),1.);
}`,
    });
    this.group.name = 'range';
    const h = heights();
    const n = Math.floor((SIDE - 1) / CUTS) + 1;
    const up = (i: number, j: number) =>
      h[Math.min(n - 1, Math.max(0, j)) * CUTS * SIDE + Math.min(n - 1, Math.max(0, i)) * CUTS];
    const [pos, nor, tint] = [
      new Float32Array(n * n * 3),
      new Int8Array(n * n * 4),
      new Uint8Array(n * n * 3),
    ];
    const D = CUTS * STEP * 2;
    for (let j = 0, q = 0; j < n; j++)
      for (let i = 0; i < n; i++, q++) {
        const k = (j * SIDE + i) * CUTS;
        pos.set([i * CUTS * STEP - SPAN / 2, Math.max(WATER, h[k]) - 1, j * CUTS * STEP - SPAN / 2], q * 3); // prettier-ignore
        const [sx, sz] = [up(i - 1, j) - up(i + 1, j), up(i, j - 1) - up(i, j + 1)];
        const l = 127 / Math.hypot(sx, D, sz);
        nor.set([sx * l, D * l, sz * l, 0], q * 4);
        tint.set(turf.subarray(k * 4, k * 4 + 3), q * 3);
      }
    const all = {
      position: new BufferAttribute(pos, 3),
      normal: new BufferAttribute(nor, 4, true),
      color: new BufferAttribute(tint, 3, true),
    };
    // In squares, so that what is behind the camera costs nothing.
    const S = 23;
    for (let b = 0; b < n - 1; b += S)
      for (let a = 0; a < n - 1; a += S) {
        const index: number[] = [];
        let top = 0;
        for (let j = b; j < Math.min(n - 1, b + S); j++)
          for (let i = a; i < Math.min(n - 1, a + S); i++) {
            const q = j * n + i;
            top = Math.max(top, pos[q * 3 + 1]);
            index.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
          }
        const g = new BufferGeometry();
        for (const [name, v] of Object.entries(all)) g.setAttribute(name, v);
        g.setIndex(index);
        const mid = (v: number) => (v + S / 2) * CUTS * STEP - SPAN / 2;
        g.boundingSphere = new Sphere(
          new Vector3(mid(a), top / 2, mid(b)),
          S * CUTS * STEP * 0.75 + top / 2,
        );
        const m = new Mesh(g, this.paint);
        // After everything that hides it.
        m.renderOrder = 5;
        this.group.add(m);
      }
  }
  dispose() {
    this.group.children.forEach((m) => (m as Mesh).geometry.dispose());
    this.paint.dispose();
  }
}
