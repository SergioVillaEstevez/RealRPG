import { BufferAttribute, BufferGeometry } from 'three';
import type { V3 } from './kit';

/**
 * Gives the borrowed bodies the build of someone who fights. Everything is done once, on the figure
 * with its arms open: what is worn over it takes its measures from there.
 */

/** How much of a warrior each one is, from none to one. */
interface Build {
  arms: number;
  chest: number;
  legs: number;
  /** Metres that each shoulder goes out. */
  wide: number;
}
export const buildOf = (id: string): Build => {
  // The clothes that are already loose need less.
  if (id === 'cuerpo-m') return { arms: 1, chest: 1, legs: 1, wide: 0.022 };
  if (id === 'cuerpo-c' || id === 'cuerpo-o')
    return { arms: 0.6, chest: 0.75, legs: 0.6, wide: 0.02 };
  if (id === 'cuerpo-n') return { arms: 0.5, chest: 0.12, legs: 0.5, wide: 0.004 };
  return { arms: 0.36, chest: 0.08, legs: 0.36, wide: 0 };
};
interface Joint {
  n: string;
  at: V3;
}
const { max, min, sign, abs, exp } = Math;
const clamp = (x: number) => max(0, min(1, x));
const step = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hill = (x: number, at: number, wide: number) => exp(-(((x - at) / wide) ** 2));

/** Thickness of an arm along the way: shoulder, biceps, elbow, forearm and wrist. Two is the hand. */
const ARM = (t: number) =>
  0.5 * hill(t, 0.1, 0.26) +
  0.46 * hill(t, 0.55, 0.26) +
  0.16 +
  0.42 * hill(t, 1.26, 0.27) -
  0.14 * step(1.55, 1.95, t);
/** And of a leg: thigh, knee and calf. */
const LEG = (t: number) =>
  0.2 * hill(t, 0.32, 0.36) + 0.05 + 0.24 * hill(t, 1.3, 0.26) - 0.05 * step(1.6, 2, t);

/** Moves what goes out with the shoulders. */
const out = (x: number, y: number, from: number, joint: V3, wide: number) =>
  sign(x) * wide * step(from, joint[0], abs(x)) * step(joint[1] - 0.3, joint[1] - 0.05, y);

export function sculpt(g: BufferGeometry, joints: Joint[], build: Build) {
  const at = (n: string) => joints.find((b) => b.n === n)!.at;
  const [arm, elbow, hand] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => at('left' + n));
  const [leg, knee, foot] = ['UpperLeg', 'LowerLeg', 'Foot'].map((n) => at('left' + n));
  const [hips, neck] = [at('hips'), at('neck')];
  const pos = g.attributes['position'] as BufferAttribute;
  const n = pos.count;
  const before = facing(g);
  /** What swells when a limb bends, and the part of the chest that breathes. */
  const brawn = new Float32Array(n * 4);
  const breath = new Float32Array(n * 2);
  // Skirts and coat tails hang free: there is no muscle in them.
  const hung = joints.map((b) => /Skirt|Coat|Hood|Sleeve/.test(b.n));
  const [who, much] = [g.attributes['skinIndex'], g.attributes['skinWeight']];
  const lerp = (a: V3, b: V3, t: number, k: number) => a[k] + (b[k] - a[k]) * t;
  for (let i = 0; i < n; i++) {
    let [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const s = sign(x) || 1;
    const ax = abs(x);
    const isArm = step(arm[0] - 0.035, arm[0] + 0.02, ax) * step(leg[1] + 0.12, leg[1] + 0.2, y);
    const isLeg = step(leg[1] + 0.04, leg[1] - 0.1, y);
    if (isArm > 0) {
      const upper = ax < elbow[0];
      const t = upper
        ? (ax - arm[0]) / (elbow[0] - arm[0])
        : 1 + (ax - elbow[0]) / (hand[0] - elbow[0]);
      const [a, b, u] = upper ? [arm, elbow, t] : [elbow, hand, t - 1];
      const [cy, cz] = [lerp(a, b, min(1, u), 1), lerp(a, b, min(1, u), 2)];
      if (t < 2.15) {
        const k = ARM(t) * build.arms * isArm * step(2.15, 1.9, t);
        const [dy, dz] = [y - cy, z - cz];
        const r = Math.hypot(dy, dz) || 1;
        // Loose sleeves do not grow more than the arm in them.
        const grow = (k * min(r, 0.06)) / r;
        // Biceps ahead, triceps behind: an arm is not a pipe.
        y += dy * grow;
        z += dz * grow * (1 + 0.22 * hill(t, 0.55, 0.3));
      }
      const side = s > 0 ? 0 : 1;
      brawn[i * 4 + side] = (hill(t, 0.55, 0.22) + 0.5 * hill(t, 1.22, 0.18)) * isArm;
    }
    if (isLeg > 0) {
      const upper = y > knee[1];
      const t = upper ? (leg[1] - y) / (leg[1] - knee[1]) : 1 + (knee[1] - y) / (knee[1] - foot[1]);
      const [a, b, u] = upper ? [leg, knee, t] : [knee, foot, t - 1];
      if (t < 2) {
        const [cx, cz] = [s * abs(lerp(a, b, clamp(u), 0)), lerp(a, b, clamp(u), 2)];
        const [dx, dz] = [x - cx, z - cz];
        const r = Math.hypot(dx, dz) || 1;
        const grow = (LEG(t) * build.legs * isLeg * min(r, 0.09)) / r;
        // Between both legs there is little room.
        x += dx * grow * (dx * s < 0 ? 0.35 : 1);
        z += dz * grow * (t > 1.05 && dz < 0 ? 1.35 : 1);
      }
      brawn[i * 4 + (s > 0 ? 2 : 3)] =
        (0.8 * hill(t, 0.4, 0.3) + 0.7 * hill(t, 1.3, 0.2)) * isLeg * (ax < 0.17 ? 1 : 0);
    }
    // The trunk is a wedge: wide above, narrow at the waist.
    const h = (y - hips[1]) / (neck[1] - hips[1]);
    if (h > -0.15 && h < 1.05) {
      const own = 1 - isArm;
      const c = build.chest * own;
      const front = z > hips[2] ? 1 : 0;
      x *= 1 + c * (0.13 * hill(h, 0.68, 0.24) - 0.035 * hill(h, 0.22, 0.16));
      const pec = hill(ax, 0.072, 0.062) * hill(h, 0.74, 0.15);
      z += front * c * 0.02 * pec;
      z -= (1 - front) * c * 0.018 * hill(h, 0.7, 0.24) * hill(ax, 0.075, 0.07);
      // The slope from the neck to the shoulder.
      y += c * 0.016 * hill(ax, 0.105, 0.035) * step(0.85, 0.98, h);
      breath[i * 2] = own * hill(h, 0.68, 0.26) * (0.4 + 0.6 * front);
    }
    x += out(x, y, 0.09, arm, build.wide);
    pos.setXYZ(i, x, y, z);
    let free = 0;
    for (let k = 0; k < 4; k++) if (hung[who.getComponent(i, k)]) free += much.getComponent(i, k);
    breath[i * 2 + 1] = 1 - min(1, free * 3);
  }
  // The joints of the arms go out with them.
  const wide = joints.map((b) => out(b.at[0], b.at[1], 0.09, arm, build.wide));
  joints.forEach((b, i) => (b.at[0] += wide[i]));

  const nor = g.attributes['normal'];
  const after = facing(g);
  const turned = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = [0, 1, 2].map((k) => nor.getComponent(i, k) + after[i * 3 + k] - before[i * 3 + k]);
    const l = Math.hypot(...v) || 1;
    for (let k = 0; k < 3; k++) turned[i * 3 + k] = v[k] / l;
  }
  g.setAttribute('normal', new BufferAttribute(turned, 3));
  g.setAttribute('brawn', new BufferAttribute(brawn, 4));
  g.setAttribute('breath', new BufferAttribute(breath, 2));
}

/** Where each corner looks, by the triangles around it, whichever piece of the painting they are of. */
function facing(g: BufferGeometry): Float32Array {
  const pos = g.attributes['position'];
  const idx = g.index!;
  const same = new Map<string, number>();
  const group = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key = [0, 1, 2].map((k) => Math.round(pos.getComponent(i, k) * 20000)).join();
    let j = same.get(key);
    if (j === undefined) same.set(key, (j = same.size));
    group[i] = j;
  }
  const sum = new Float32Array(same.size * 3);
  const p = (i: number, k: number) => pos.getComponent(i, k);
  for (let t = 0; t < idx.count; t += 3) {
    const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    const u = [0, 1, 2].map((k) => p(b, k) - p(a, k));
    const w = [0, 1, 2].map((k) => p(c, k) - p(a, k));
    for (let k = 0; k < 3; k++) {
      const [q, r] = [(k + 1) % 3, (k + 2) % 3];
      const v = u[q] * w[r] - u[r] * w[q];
      for (const i of [a, b, c]) sum[group[i] * 3 + k] += v;
    }
  }
  const res = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const j = group[i] * 3;
    const l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1;
    for (let k = 0; k < 3; k++) res[i * 3 + k] = sum[j + k] / l;
  }
  return res;
}

/* ---------- what is seen from up close ---------- */
/**
 * Relief of the muscles under a tight suit, its weave and its seams. `uFrame` has the heights of
 * hips, neck, knees and ankles; `uReach` where shoulder, elbow and wrist are, and how strong the
 * muscles show.
 */
export const FLESH_GLSL = /* glsl */ `
uniform vec4 uFrame, uReach;
float hill(vec2 p, vec2 at, vec2 wide){ vec2 q=(p-at)/wide; return exp(-dot(q,q)); }
// How far a point is from the shoulder (0 to 2 at the wrist) or from the hip (0 to 2 at the ankle).
float along(vec3 p){
  float x=abs(p.x);
  if(x>uReach.x+.01 && p.y>uFrame.x) return x<uReach.y?(x-uReach.x)/(uReach.y-uReach.x):1.+(x-uReach.y)/(uReach.z-uReach.y);
  return p.y>uFrame.z?(uFrame.x-p.y)/(uFrame.x-uFrame.z):1.+(uFrame.z-p.y)/(uFrame.z-uFrame.w);
}
bool onArm(vec3 p){ return abs(p.x)>uReach.x+.01 && p.y>uFrame.x; }
// Muscles as soft hills: nothing between them, one on their backs.
float muscle(vec3 p, vec3 n){
  float x=abs(p.x), o=0.;
  if(onArm(p)){
    float t=along(p), a=atan(n.y,n.z);
    o=hill(vec2(t,a),vec2(.12,1.2),vec2(.24,1.5));
    o=max(o,hill(vec2(t,a),vec2(.58,.15),vec2(.25,.75)));
    o=max(o,hill(vec2(t,abs(a)),vec2(.55,2.7),vec2(.27,.8))*.9);
    o=max(o,hill(vec2(t,a),vec2(1.24,.9),vec2(.26,.62)));
    return max(o,hill(vec2(t,a),vec2(1.26,-.9),vec2(.28,.72))*.9);
  }
  float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
  if(h>0.){
    if(n.z>-.1){
      o=hill(vec2(x,h),vec2(.074,.735),vec2(.056,.115));
      for(int i=0;i<3;i++) o=max(o,hill(vec2(x,h),vec2(.031,.19+float(i)*.145),vec2(.025,.058))*.85);
      float r=h*7.+x*17.;
      return max(o,.75*smoothstep(.055,.09,x)*(1.-smoothstep(.5,.64,h))*(.5+.5*sin(r*3.1)));
    }
    o=hill(vec2(x,h),vec2(.085,.6),vec2(.05,.2));
    o=max(o,hill(vec2(x,h),vec2(.05,.9),vec2(.045,.14)));
    return max(o,hill(vec2(x,h),vec2(.026,.25),vec2(.02,.26))*.8);
  }
  float t=along(p), a=atan(p.x>0.?n.x:-n.x,n.z);
  o=hill(vec2(t,a),vec2(.45,.05),vec2(.36,.42));
  o=max(o,hill(vec2(t,a),vec2(.5,1.1),vec2(.36,.45)));
  o=max(o,hill(vec2(t,a),vec2(.72,-.75),vec2(.18,.42)));
  o=max(o,hill(vec2(t,abs(a)),vec2(.5,2.6),vec2(.34,.6)));
  o=max(o,hill(vec2(t,a),vec2(1.3,2.3),vec2(.25,.55)));
  o=max(o,hill(vec2(t,a),vec2(1.3,-2.3),vec2(.25,.55)));
  return max(o,hill(vec2(t,a),vec2(1.35,.35),vec2(.4,.3))*.7);
}
// Threads: across in one row and along in the next. Gone before they flicker.
vec2 weave(vec2 q, float n){
  vec2 c=q*n; float w=max(fwidth(c.x),fwidth(c.y));
  float odd=mod(floor(c.x)+floor(c.y),2.);
  vec2 f=fract(c)-.5;
  float bump=odd>.5?1.-abs(f.x)*1.7:1.-abs(f.y)*1.7;
  return vec2(bump,1.-smoothstep(.22,.6,w));
}
vec2 flat2(vec3 p, vec3 n){
  if(onArm(p)) return vec2(abs(p.x),atan(n.y,n.z)*.042);
  return abs(n.z)>abs(n.x)?p.xy:p.zy;
}`;
