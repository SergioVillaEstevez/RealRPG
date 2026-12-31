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
  // With nothing over it, all of it is seen.
  if (id === 'cuerpo-o!') return { arms: 1, chest: 1, legs: 1, wide: 0.024 };
  if (id === 'cuerpo-h!') return { arms: 0.42, chest: 0.14, legs: 0.42, wide: 0.004 };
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
  sew(g, turned);
  g.setAttribute('normal', new BufferAttribute(turned, 3));
  g.setAttribute('brawn', new BufferAttribute(brawn, 4));
  g.setAttribute('breath', new BufferAttribute(breath, 2));
}

/** Corners that are in the same place, with one number for each place. */
function places(g: BufferGeometry): [Int32Array, number] {
  const pos = g.attributes['position'];
  const same = new Map<string, number>();
  const group = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key = [0, 1, 2].map((k) => Math.round(pos.getComponent(i, k) * 20000)).join();
    let j = same.get(key);
    if (j === undefined) same.set(key, (j = same.size));
    group[i] = j;
  }
  return [group, same.size];
}
/** Both sides of a seam look the same way: otherwise it opens as the muscle under it swells. */
export function sew(g: BufferGeometry, nor: Float32Array) {
  const [group, n] = places(g);
  const sum = new Float32Array(n * 3);
  const many = new Uint8Array(n);
  group.forEach((j, i) => {
    many[j]++;
    for (let k = 0; k < 3; k++) sum[j * 3 + k] += nor[i * 3 + k];
  });
  group.forEach((j, i) => {
    const l = Math.hypot(sum[j * 3], sum[j * 3 + 1], sum[j * 3 + 2]);
    // The two faces of a hem look opposite ways, and so they stay.
    if (many[j] > 1 && l > many[j] * 0.6)
      for (let k = 0; k < 3; k++) nor[i * 3 + k] = sum[j * 3 + k] / l;
  });
}
/** Where each corner looks, by the triangles around it, whichever piece of the painting they are of. */
function facing(g: BufferGeometry): Float32Array {
  const pos = g.attributes['position'];
  const idx = g.index!;
  const [group, count] = places(g);
  const sum = new Float32Array(count * 3);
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
 * muscles show; `uPalm` how far forward the hand is.
 */
export const FLESH_GLSL = /* glsl */ `
uniform vec4 uFrame, uReach;
uniform float uPalm;
float hill(vec2 p, vec2 at, vec2 wide){ vec2 q=(p-at)/wide; return exp(-dot(q,q)); }
// How far a point is from the shoulder (0 to 2 at the wrist) or from the hip (0 to 2 at the ankle).
float along(vec3 p){
  float x=abs(p.x);
  if(x>uReach.x+.01 && p.y>uFrame.x) return x<uReach.y?(x-uReach.x)/(uReach.y-uReach.x):1.+(x-uReach.y)/(uReach.z-uReach.y);
  return p.y>uFrame.z?(uFrame.x-p.y)/(uFrame.x-uFrame.z):1.+(uFrame.z-p.y)/(uFrame.z-uFrame.w);
}
bool onArm(vec3 p){ return abs(p.x)>uReach.x+.01 && p.y>uFrame.x; }
// The same on what is round: its second number is an angle.
float knot(vec2 p, vec2 at, vec2 wide){
  vec2 q=p-at; q.y-=6.2832*floor(q.y/6.2832+.5); q/=wide; return exp(-dot(q,q));
}
// One more hill: the highest of all, and the one that comes next to it.
void heap(inout vec2 o, float h){ o=h>o.x?vec2(h,o.x):vec2(o.x,max(o.y,h)); }
// Muscles as soft hills. First their height; then how close one is to another, that is, the line
// that is drawn between them.
vec2 bulk(vec3 p, vec3 n){
  float x=abs(p.x); vec2 o=vec2(0.);
  if(onArm(p)){
    float t=along(p), a=atan(n.y,n.z);
    // Shoulder, with its three parts; biceps, what is under it, and the triceps.
    heap(o,knot(vec2(t+abs(a-1.45)*.07,a),vec2(.13,1.45),vec2(.23,.95)));
    heap(o,knot(vec2(t,a),vec2(.12,-.1),vec2(.2,.7))*.8);
    heap(o,knot(vec2(t,a),vec2(.6,.1),vec2(.24,.72)));
    heap(o,knot(vec2(t,a),vec2(.7,1.32),vec2(.17,.36))*.8);
    heap(o,knot(vec2(t,a),vec2(.47,2.15),vec2(.25,.5)));
    heap(o,knot(vec2(t,a),vec2(.56,-2.75),vec2(.25,.55))*.9);
    // Forearm: the one that goes to the thumb, those of the back and those of the palm.
    heap(o,knot(vec2(t-(a-.9)*.08,a),vec2(1.2,.85),vec2(.25,.46)));
    heap(o,knot(vec2(t,a),vec2(1.32,1.85),vec2(.3,.42))*.95);
    heap(o,knot(vec2(t,a),vec2(1.3,2.75),vec2(.27,.4))*.85);
    heap(o,knot(vec2(t,a),vec2(1.27,-.85),vec2(.28,.8))*.9);
    return o;
  }
  float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
  if(h>0.){
    if(n.z>-.1){
      heap(o,hill(vec2(x,h),vec2(.074,.735),vec2(.056,.115)));
      for(int i=0;i<3;i++) heap(o,hill(vec2(x,h),vec2(.031,.19+float(i)*.145),vec2(.025,.058))*.85);
      float r=h*7.+x*17.;
      heap(o,.75*smoothstep(.055,.09,x)*(1.-smoothstep(.5,.64,h))*(.5+.5*sin(r*3.1)));
      return o;
    }
    heap(o,hill(vec2(x,h),vec2(.085,.6),vec2(.05,.2)));
    heap(o,hill(vec2(x,h),vec2(.05,.9),vec2(.045,.14)));
    heap(o,hill(vec2(x,h),vec2(.026,.25),vec2(.02,.26))*.8);
    return o;
  }
  float t=along(p), a=atan(p.x>0.?n.x:-n.x,n.z);
  heap(o,knot(vec2(t,a),vec2(.45,.05),vec2(.36,.42)));
  heap(o,knot(vec2(t,a),vec2(.5,1.1),vec2(.36,.45)));
  heap(o,knot(vec2(t,a),vec2(.72,-.75),vec2(.18,.42)));
  heap(o,knot(vec2(t,abs(a)),vec2(.5,2.6),vec2(.34,.6)));
  // The kneecap, with a hollow at each side.
  heap(o,knot(vec2(t,a),vec2(1.,.0),vec2(.075,.5))*.8);
  heap(o,knot(vec2(t,a),vec2(1.3,2.3),vec2(.25,.55)));
  heap(o,knot(vec2(t,a),vec2(1.3,-2.3),vec2(.25,.55)));
  heap(o,knot(vec2(t,a),vec2(1.35,.35),vec2(.4,.3))*.7);
  return o;
}
float muscle(vec3 p, vec3 n){ return bulk(p,n).x; }
// The same on bare skin, where there is nothing above the neck nor past the wrists.
vec2 brawnOf(vec3 p, vec3 n){
  vec2 m=bulk(p,n);
  float line=(1.-smoothstep(.02,.2,m.x-m.y))*smoothstep(.1,.42,m.y);
  if(onArm(p)){
    float t=along(p), live=1.-smoothstep(1.6,1.95,t);
    // Tendons at the back of the hand, open like a fan up to the knuckles.
    float u=(abs(p.x)-uReach.z)/.085, z=(p.z-uPalm)/mix(.5,1.,clamp(u,0.,1.));
    float back=smoothstep(.3,.8,n.y)*smoothstep(.1,.6,u)*(1.-smoothstep(1.05,1.25,u));
    float cord=pow(.5+.5*cos(z*300.),3.)*back;
    cord=max(cord,hill(vec2(u,z*300./6.2832-floor(z*300./6.2832+.5)),vec2(1.02,0.),vec2(.12,.32))*back*1.4);
    return vec2(m.x*live+cord*.2,line*live);
  }
  // Collarbones, and the hollow between them.
  float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x), x=abs(p.x), low=1.-smoothstep(.94,1.02,h);
  float bone=n.z>0.?exp(-pow((h-.93-x*.55)/.022,2.))*smoothstep(.012,.03,x)*(1.-smoothstep(.09,.13,x)):0.;
  return vec2(max(m.x*low,bone),line*low);
}
// How much of a limb it is: hands, feet and neck are left as they are.
float limbOf(vec3 p){
  if(onArm(p)) return smoothstep(.02,.2,along(p))*(1.-smoothstep(1.55,1.85,along(p)));
  float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
  return h>0.?1.-smoothstep(.86,.95,h):1.-smoothstep(1.6,1.9,along(p));
}
// Blood close to the skin: shoulders, elbows, knuckles, fingertips and knees.
float blushOf(vec3 p, vec3 n){
  if(onArm(p)){
    float t=along(p), a=atan(n.y,n.z);
    float o=exp(-pow((t-1.)/.13,2.))*(.35+.65*smoothstep(.6,2.4,abs(a)));
    o=max(o,exp(-pow((t-.02)/.16,2.))*.7);
    return max(o,smoothstep(2.12,2.34,t)*.9);
  }
  float t=along(p);
  return p.y<uFrame.x?exp(-pow((t-1.)/.1,2.))*(.4+.6*smoothstep(-.2,.8,n.z)):0.;
}
// Pattern of a tight suit: how much of it is the dark colour, how much the second one, the line
// between them, and the mark of the chest.
vec4 panels(vec3 p, vec3 n){
  float x=abs(p.x), dark, two=-1., t=along(p);
  if(onArm(p)){
    float a=atan(n.y,n.z);
    dark=(cos(a+1.75)-.3)*.04;
    // Gloves that end in a point over the forearm.
    two=(t-1.38+.16*max(0.,cos(a-1.45)))*(uReach.z-uReach.y);
  } else {
    float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
    if(h>.0){
      // The sides, from the armpits to the waist, and the neck.
      dark=x-mix(.052,.108,smoothstep(.1,.78,h))+.12*smoothstep(.8,.95,h);
      // Further back where there is a bust.
      dark-=(1.-uReach.w)*.07*smoothstep(.3,.5,h)*(1.-smoothstep(.8,.95,h));
      dark=max(dark,(h-1.)*.4);
    } else {
      float a=atan(p.x>0.?n.x:-n.x,n.z);
      dark=(cos(a+1.75)-.25)*.07;
      // Boots, higher in front.
      two=(t-1.42+.16*max(0.,cos(a)))*(uFrame.z-uFrame.w);
    }
  }
  float w=.0021, soft=clamp(fwidth(dark),.0008,.012), soft2=clamp(fwidth(two),.0008,.012);
  // No line where two parts of the body meet.
  float meet=1.-step(.03,fwidth(dark));
  float b=smoothstep(-soft2,soft2,two), d=smoothstep(-soft,soft,dark)*(1.-b);
  float line=(1.-smoothstep(w,w+soft,abs(dark)))*(1.-b)*meet;
  line=max(line,1.-smoothstep(w*1.5,w*1.5+soft2,abs(two)));
  // Two wings and a point between them.
  float h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
  vec2 u=vec2(x/.07,(h-.72)/.13);
  float wing=max(abs(u.y-u.x*.75+.1)-.26*(1.-u.x),u.x-1.);
  wing=min(wing,max(u.x*2.6+abs(u.y+.42)-.62,-1.));
  float mark=n.z>.2 && h>.45 && !onArm(p)?1.-smoothstep(-.02,.03,wing):0.;
  return vec4(d,b,line*(1.-mark),mark);
}
// Creases of the cloth: how much shadow, how much light on their edge, and their height.
vec3 drape(vec3 p, vec3 n){
  vec2 q; float k;
  if(onArm(p)){
    float t=along(p);
    q=vec2(abs(p.x)*7.5,atan(n.y,n.z)*.34+abs(p.x)*1.8);
    k=.35+.65*max(exp(-pow((t-1.)/.3,2.)),exp(-pow((t-1.85)/.25,2.)));
  } else {
    float a=atan(n.x,n.z), h=(p.y-uFrame.x)/(uFrame.y-uFrame.x);
    if(h>.03){
      // From under the arms to the waist.
      q=vec2(p.y*4.6+abs(p.x)*5.2,a*.42);
      k=.3+.7*max(exp(-pow((h-.12)/.2,2.)),exp(-pow((h-.62)/.2,2.))*smoothstep(.05,.13,abs(p.x)));
    } else {
      float t=along(p);
      q=vec2(p.y*5.6-abs(p.x)*3.4,a*.4+p.y*.7);
      k=.3+.7*max(max(exp(-pow((t-1.)/.22,2.)),exp(-pow((t-.08)/.16,2.))),exp(-pow((t-1.75)/.22,2.)));
    }
  }
  vec3 bend=texture2D(nMap,q*.21).rgb;
  q+=(bend.rg-.5)*.5;
  // Two looks at the paper: here, and a little to the side to know where the edge is.
  float v=texture2D(nMap,q*.23).b*.65+bend.r*.35, side=texture2D(nMap,q*.23+vec2(.012,0.)).b*.65+bend.r*.35;
  float deep=smoothstep(.3,.5,v)*k;
  return vec3(deep,smoothstep(.02,.1,v-side)*k,(1.-v)*k);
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
