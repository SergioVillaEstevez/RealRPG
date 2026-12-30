import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import { ELEMENTS } from '../core/elements';
import { swirl } from './aura';
import { blaze, NOISE, tonesOf, TONES } from './fx';
import { cracks } from './spells';
import { Stage } from './stage';
import { lightning } from './strike';

/* What the gifts and the signs of the hands bring out, each drawn in its own way. */
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rand = (n: number) => (Math.random() - 0.5) * n;
const ease = (k: number) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
const OWN = NOISE + 'float ridge(vec2 q){ return max(0.,1.-abs(n2(q)*2.-1.)); }';

let edge: BufferGeometry | undefined;
/** A thin blade that curls as it goes out, lying on the ground: from the middle to one metre. */
function hook(): BufferGeometry {
  if (edge) return edge;
  const g = new BufferGeometry();
  const [pos, idx, n]: [number[], number[], number] = [[], [], 14];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const [r, a] = [0.3 + 0.7 * k, k * 1.5];
    const w = 0.11 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)) ** 0.8 * (1 - k * 0.4);
    for (const e of [1, -1]) pos.push(Math.cos(a) * (r + w * e), 0, Math.sin(a) * (r + w * e));
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return (edge = g);
}
let sickle: BufferGeometry | undefined;
/** A thin crescent, ahead along +z. */
function sliver(): BufferGeometry {
  if (sickle) return sickle;
  const g = new BufferGeometry();
  const [pos, idx, n]: [number[], number[], number] = [[], [], 18];
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * 2.3;
    const w = 0.15 * Math.cos((a / 2.3) * Math.PI);
    for (const r of [1, 1 - w]) pos.push(Math.sin(a) * r, 0, Math.cos(a) * r - 0.6);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return (sickle = g);
}

/* ---------- the sphere in the palm ---------- */
/** Threads of light that go round one another without ever getting out. */
function whirl(color: string) {
  return new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...tonesOf(color), t: { value: 0 }, o: { value: 1 } },
    vertexShader: `varying vec3 q,n,v; void main(){ q=position; vec4 m=modelViewMatrix*vec4(position,1.);
  n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${TONES} uniform float t,o; varying vec3 q,n,v;
float band(vec3 p,float a,float w,float s){ float h=atan(p.z,p.x)*a+p.y*w+t*s; return pow(.5+.5*sin(h),7.); }
void main(){ float f=abs(dot(n,v));
  vec3 r=vec3(q.y,q.z,q.x);
  float l=max(band(q,2.,7.,26.),max(band(r,3.,-6.,-31.)*.9,band(q.zyx,2.,9.,22.)*.7));
  float rim=pow(1.-f,2.4), core=smoothstep(.55,1.,f);
  vec3 c0=mix(mix(cA,cB,.75),cC,rim*.7+l*.45); c0=mix(c0,cD,min(1.,smoothstep(.45,1.,l)*.8+core*core*.55));
  float a=clamp(.3+l*.6+rim*.75+core*.55,0.,1.)*o;
  gl_FragColor=vec4(c0*a,a*.92); }`,
  });
}
/** It is made in the hand, taken to the foe, and there it grinds until it lets go. */
export function sphere(
  s: Stage,
  hand: () => Vector3,
  foe: Vector3,
  color: string,
  size: number,
  hold: number,
  blades = false,
) {
  const m = whirl(color);
  const o = new Mesh(new IcosahedronGeometry(1, 5), m);
  const g = new Group().add(o);
  const edge: Mesh[] = [];
  if (blades)
    for (let i = 0; i < 8; i++) {
      // Four, each with its core of light.
      const b = new Mesh(hook(), s.glow(i % 2 ? '#ffffff' : color, i % 2 ? 0.5 : 0.75));
      b.rotation.y = (Math.floor(i / 2) / 4) * Math.PI * 2;
      b.scale.set(2.5, 1, 2.5).multiplyScalar(i % 2 ? 0.94 : 1);
      edge.push(b);
      g.add(b);
    }
  const life = 0.34 + hold;
  s.spawn(g, life, (k, dt) => {
    const t = k * life;
    // With the arm first; it only stays where the foe is once it has got there.
    const near = ease((t - 0.2) / 0.14);
    g.position.lerpVectors(hand(), foe, near);
    const grow = 0.35 + 0.65 * ease(t / 0.3) + Math.max(0, t - 0.34) * 1.1;
    g.scale.setScalar(size * grow * (1 + Math.sin(t * 70) * 0.03));
    edge.forEach((b) => (b.rotation.y -= dt * 21));
    m.uniforms['t'].value += dt;
    m.uniforms['o'].value = Math.min(1, (1 - k) * 9);
    s.shed(g.position, color, 0.9 * size + 0.4, 6 + size * 3, 0.16);
  });
}

/* ---------- lightning in the hand ---------- */
/** It screams between the fingers and scratches the ground on its way. */
export function spark(s: Stage, hand: () => Vector3, foe: Vector3, color: string, size: number) {
  const o = new Group();
  let [n, was] = [0, hand()];
  s.spawn(o, 0.36, (k) => {
    const at = hand();
    if (k * 13 < n) return;
    n++;
    for (let i = 0; i < 3; i++) lightning(s, at, at.clone().add(V(rand(1.9), rand(1.5), rand(1.9))), color, 0.42 * size, 0.1); // prettier-ignore
    const low = V(at.x + rand(0.8), s.floor(at.x, at.z), at.z + rand(0.8));
    lightning(s, at, low, color, 0.5 * size, 0.14);
    if (was.distanceTo(at) > 0.4) s.bolt(was, at, color, 2.4 * size, 0.12);
    s.shed(at, color, 1.1, 7, 0.14);
    was = at;
  });
  setTimeout(() => {
    const way = foe.clone().sub(hand()).setY(0).normalize();
    // It does not stop at the foe.
    for (let i = 0; i < 5; i++) {
      const end = foe.clone().addScaledVector(way, 2.5 + Math.random() * 2.5);
      lightning(s, foe, end.add(V(rand(3), rand(2.4), rand(3))), color, 0.75 * size, 0.34);
    }
    s.gash(foe, '#ffffff', 5 * size, rand(0.5), 0.3);
  }, 330);
}

/* ---------- crows ---------- */
let bird: BufferGeometry | undefined;
/** Two wings, a tail and a beak, ahead along +z. */
function crow(): BufferGeometry {
  if (bird) return bird;
  const g = new BufferGeometry();
  const tri: number[] = [];
  const put = (...p: number[]) => tri.push(...p);
  for (const e of [1, -1]) {
    put(0, 0, 0.2, e * 0.62, 0, 0.1, 0, 0, -0.16);
    put(e * 0.62, 0, 0.1, e * 1.12, 0, -0.26, e * 0.4, 0, -0.1);
    put(e * 0.62, 0, 0.1, e * 0.82, 0, -0.38, e * 0.3, 0, -0.14);
    put(0, 0.09, 0.2, e * 0.085, 0, 0.1, 0, 0.02, -0.4);
    put(0, 0.09, 0.2, e * 0.06, 0.02, 0.24, 0, 0.02, 0.5);
    put(0, 0, -0.3, e * 0.17, 0, -0.66, 0, 0, -0.58);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(tri), 3));
  return (bird = g);
}
/** A flock: from where it is born, round the one it goes for, and away. */
export function crows(
  s: Stage,
  from: Vector3,
  to: Vector3,
  color: string,
  n = 22,
  life = 1.1,
  size = 1,
) {
  const m = new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    uniforms: { t: { value: 0 }, o: { value: 1 }, c: { value: new Color(color) } },
    vertexShader: `uniform float t; attribute float seed; varying float w,tip; void main(){
  vec3 p=position; float l=abs(p.x); p.y+=l*sin(t*(17.+seed*7.)+seed*40.)*.85; p.x*=1.-.18*l; w=l; tip=p.z;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`,
    // Ink, with an edge that still burns at the end of the wings.
    fragmentShader: `uniform vec3 c; uniform float o; varying float w,tip; void main(){
  gl_FragColor=vec4(mix(vec3(.018,.01,.022),c,smoothstep(.62,1.05,w)*.9+step(.34,tip)*.0),o); }`,
  });
  const g = crow().clone();
  const o = new InstancedMesh(g, m, n);
  o.instanceMatrix.setUsage(DynamicDrawUsage);
  o.frustumCulled = false;
  const seeds = Float32Array.from({ length: n }, () => Math.random());
  g.setAttribute('seed', new InstancedBufferAttribute(seeds, 1));
  const each = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.28 * 3 + rand(1);
    const out = V(Math.cos(a), 0.25 + Math.random() * 0.8, Math.sin(a)).normalize();
    return {
      a: from.clone().add(V(rand(0.7), rand(1.3), rand(0.7))),
      b: from
        .clone()
        .lerp(to, 0.4)
        .addScaledVector(out, 1.6 + Math.random() * 1.4),
      c: to.clone().add(V(rand(0.7), rand(1), rand(0.7))),
      d: to.clone().addScaledVector(out, 4.5 + Math.random() * 3),
      late: Math.random() * 0.16,
      k: size * (0.24 + Math.random() * 0.22),
    };
  });
  const [t, q, scale, p, was, up] = [new Matrix4(), new Quaternion(), V(), V(), V(), V(0, 1, 0)];
  const look = new Matrix4();
  s.spawn(o, life, (k, dt) => {
    m.uniforms['t'].value += dt;
    m.uniforms['o'].value = Math.min(1, (1 - k) * 4);
    each.forEach((e, i) => {
      const go = (x: number, v: Vector3) => {
        const j = Math.max(0, Math.min(1, (x - e.late) / (1 - e.late)));
        // Two halves: to the one it goes for, and away from there.
        if (j < 0.55) {
          const u = j / 0.55;
          return v
            .copy(e.a)
            .multiplyScalar((1 - u) ** 2)
            .addScaledVector(e.b, 2 * u * (1 - u))
            .addScaledVector(e.c, u * u);
        }
        return v.lerpVectors(e.c, e.d, ((j - 0.55) / 0.45) ** 0.85);
      };
      go(k, p);
      go(k + 0.02, was);
      look.lookAt(was, p, up);
      q.setFromRotationMatrix(look);
      o.setMatrixAt(i, t.compose(p, q, scale.setScalar(e.k * Math.min(1, k * 9))));
    });
    o.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- black fire ---------- */
/** Flames of ink with a line of red: they take no hurry. */
export function blackFire(s: Stage, base: Vector3, color: string, size: number, life = 1.6, n = 4) {
  const low = s.floor(base.x, base.z);
  s.shed(V(base.x, low + 0.8, base.z), color, 0.7 * size, 5 * size, life);
  for (let i = 0; i < n; i++) {
    const m = blaze(ELEMENTS.sombra.color);
    m.uniforms['cA'].value = new Color('#1a0206');
    m.uniforms['cB'].value = new Color(color);
    m.uniforms['cC'].value = new Color('#ff9a8c');
    const o = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), m);
    const a = (i / n) * 6.28 + 0.4;
    const r = n > 1 ? size * 0.42 : 0;
    o.position.set(base.x + Math.cos(a) * r, low - 0.05, base.z + Math.sin(a) * r);
    const tall = size * (1.7 + (i % 2) * 0.8);
    s.spawn(o, life * (0.85 + i * 0.05), (k, dt) => {
      const e = s.camera.position;
      o.rotation.y = Math.atan2(e.x - o.position.x, e.z - o.position.z);
      o.scale.set(size * 1.25, tall * ease(k * 4) + 0.01, 1);
      m.uniforms['k'].value = Math.max(0, k - 0.6) / 0.4;
      m.uniforms['t'].value += dt * 0.75;
    });
  }
}

/* ---------- what falls apart ---------- */
/** Cracks as black as what is under them, that open along the ground. */
export function rot(s: Stage, at: Vector3, size: number, life: number) {
  const m = new MeshBasicMaterial({ map: cracks(), color: '#0d0810', transparent: true, depthWrite: false, fog: false }); // prettier-ignore
  const lit = s.glow('#d9c4ee', 0.8);
  lit.map = cracks();
  const o = new Group();
  const turn = Math.random() * 6;
  [m, lit].forEach((x, i) => {
    const p = new Mesh(new PlaneGeometry(1, 1), x);
    p.rotation.set(-Math.PI / 2, 0, turn);
    p.position.y = i * 0.02;
    p.scale.setScalar(i ? 1.04 : 1);
    p.renderOrder = 1 - i;
    o.add(p);
  });
  o.position.set(at.x, s.floor(at.x, at.z) + (s.open ? 0.22 : 0.04), at.z);
  s.spawn(o, life, (k) => {
    o.scale.setScalar(size * (0.25 + 0.75 * ease(k * 3.4)));
    m.opacity = Math.min(1, (1 - k) * 2.4);
    lit.opacity = Math.max(0, 0.75 - k * 2.6);
  });
}
/** Flakes that come off something and go up, as paper does when it burns. */
export function flakes(s: Stage, at: Vector3, color: string, n: number, wide: number, life = 1.4) {
  const m = new MeshBasicMaterial({ color, side: DoubleSide, transparent: true });
  const o = new InstancedMesh(new PlaneGeometry(1, 0.7), m, n);
  o.frustumCulled = false;
  const dark = new Color(color).multiplyScalar(0.35);
  const each = Array.from({ length: n }, (_, i) => {
    o.setColorAt(i, new Color('#ffffff').lerp(dark, Math.random()));
    return {
      p: at.clone().add(V(rand(wide), rand(wide * 1.3), rand(wide))),
      v: V(rand(1.4), 0.7 + Math.random() * 1.9, rand(1.4)),
      a: Math.random() * 6,
      w: rand(9),
      r: V(rand(1), rand(1), rand(1)).normalize(),
      k: 0.05 + Math.random() * 0.1,
    };
  });
  const [t, q, z] = [new Matrix4(), new Quaternion(), V()];
  s.spawn(o, life, (k, dt) => {
    m.opacity = Math.min(1, (1 - k) * 3);
    each.forEach((e, i) => {
      e.p.addScaledVector(e.v, dt);
      e.p.x += Math.sin(e.a) * dt * 0.7;
      e.a += e.w * dt;
      o.setMatrixAt(i, t.compose(e.p, q.setFromAxisAngle(e.r, e.a), z.setScalar(e.k * (1 - k * 0.7)))); // prettier-ignore
    });
    o.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- dragons ---------- */
/** A body that swims through the air: only the stretch behind the head is seen. */
function scales(color: string) {
  return new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    side: DoubleSide,
    uniforms: { ...tonesOf(color), head: { value: 0 }, t: { value: 0 }, o: { value: 1 } },
    vertexShader: `uniform float head,t; varying vec2 p; varying vec3 n,v; varying float w; void main(){ p=uv;
  float d=head-uv.x; w=smoothstep(0.,.06,d)*(1.-smoothstep(.16,.62,d));
  float k=.12+.88*w; vec3 q=position-normal*(1.-k)*.34;
  q+=normal*sin(uv.x*90.-t*14.)*.018;
  vec4 m=modelViewMatrix*vec4(q,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${OWN} ${TONES} uniform float head,t,o; varying vec2 p; varying vec3 n,v; varying float w;
void main(){ float d=head-p.x; if(d<0.||d>.62) discard; float f=abs(dot(n,v));
  // Scales in rows, and a mane of light on the back.
  vec2 g=vec2(p.x*64.,p.y*9.); g.y+=.5*mod(floor(g.x),2.); vec2 c0=fract(g)-.5; float sc=smoothstep(.62,.2,length(c0*vec2(.9,1.)+vec2(.18,0.)));
  float flow=f2(vec2(p.x*26.+t*3.,p.y*5.)); float back=pow(max(0.,cos((p.y-.25)*6.283)),4.);
  float s=.1+f*.3+sc*.1+(flow-.5)*.42+back*.42; float a=smoothstep(.0,.16,w-(1.-flow)*.28)*o; if(a<.01) discard;
  gl_FragColor=vec4(ramp(min(1.,s))*a,a*.96); }`,
  });
}
function muzzle(s: Stage, color: string): Group {
  const { cA, cB, cD } = tonesOf(color);
  const flat = (c: Color) => new MeshBasicMaterial({ color: c, fog: false });
  const [deep, body, light] = [cA, cB, cD].map((c) => flat(c.value as Color));
  const g = new Group();
  const put = (m: MeshBasicMaterial, p: number[], k: number[], r = [0, 0, 0], cone = false) => {
    const o = new Mesh(cone ? new ConeGeometry(1, 1, 5) : new OctahedronGeometry(1, 1), m);
    o.position.set(p[0], p[1], p[2]);
    o.scale.set(k[0], k[1], k[2]);
    o.rotation.set(r[0], r[1], r[2]);
    g.add(o);
  };
  put(body, [0, 0.05, 0], [0.36, 0.3, 0.42]);
  put(body, [0, 0.08, 0.5], [0.22, 0.13, 0.46], [0.1, 0, 0]);
  // The jaw, wide open.
  put(deep, [0, -0.17, 0.4], [0.18, 0.08, 0.42], [0.42, 0, 0]);
  for (const e of [1, -1]) {
    put(light, [e * 0.24, 0.17, 0.2], [0.055, 0.05, 0.1], [0, e * 0.4, 0]);
    put(light, [e * 0.2, 0.52, -0.34], [0.06, 0.8, 0.06], [-0.95, 0, e * -0.3], true);
    put(light, [e * 0.12, -0.03, 0.8], [0.03, 0.18, 0.03], [Math.PI, 0, 0], true);
    put(body, [e * 0.38, 0.02, -0.2], [0.06, 0.62, 0.16], [-1.25, 0, e * -0.7], true);
  }
  const lamp = s.glow(cB.value.getStyle(), 0.5);
  g.add(new Mesh(new SphereGeometry(0.5, 12, 8), lamp));
  return g;
}
/** It gets up behind whoever calls it, turns in the air and comes down on the foe. */
export function dragon(
  s: Stage,
  me: Vector3,
  foe: Vector3,
  color: string,
  size: number,
  time: number,
) {
  const way = foe.clone().sub(me).setY(0);
  const far = way.length();
  way.normalize();
  const side = V(-way.z, 0, way.x);
  const at = (f: number, r: number, h: number) =>
    me
      .clone()
      .addScaledVector(way, f)
      .addScaledVector(side, r)
      .setY(s.floor(me.x, me.z) + h);
  const low = foe.y - s.floor(me.x, me.z);
  const curve = new CatmullRomCurve3([
    at(1.1, 2.6, -1.6),
    at(0.9, 2.5, 0.6),
    at(0.7, 1.9, 2.3 * size),
    at(0.8, 0.5, 3.5 * size),
    at(far * 0.3 + 0.6, -1.1, 3.9 * size),
    at(far * 0.6 + 0.5, -1.5, 2.9 * size),
    at(far * 0.85, -0.5, 1.5 * size),
    at(far + 0.1, 0.1, low + 0.1),
    at(far + 1.6, 0.9, low + 0.7),
    at(far + 2, 2.2, low + 2.6),
    at(far + 0.4, 2.4, low + 4.8),
  ]);
  const m = scales(color);
  const body = new Mesh(new TubeGeometry(curve, 150, 0.27 * size, 10), m);
  const face = muzzle(s, color);
  const o = new Group().add(body, face);
  body.frustumCulled = false;
  const [p, q] = [V(), V()];
  let left = 0;
  s.spawn(o, time * 2.5, (k, dt) => {
    const t = k * 2.5;
    // The mouth is on the foe when the first blow lands, and it goes through.
    const h = t < 1 ? 0.7 * t ** 1.15 : 0.7 + (t - 1) * 0.62;
    m.uniforms['head'].value = h;
    m.uniforms['t'].value += dt;
    m.uniforms['o'].value = Math.min(1, (1 - k) * 5);
    face.visible = h < 1;
    if (!face.visible) return;
    curve.getPoint(h, p);
    curve.getPoint(Math.min(1, h + 0.012), q);
    face.position.copy(p);
    face.lookAt(q);
    face.scale.setScalar(size * 0.95 * Math.min(1, t * 6) * Math.min(1, (1 - h) * 7));
    s.shed(p, color, 1.3 * size, 8, 0.15);
    if ((left -= dt) < 0) {
      left = 0.07;
      s.strew(p, color, 2, 0.8, 1.2 * size, 0.7);
    }
  });
}

/** A tail of living fire: thick where it is born, and it lashes the more the further it goes. */
export function tail(points: Vector3[], color: string, r: number, seed: number) {
  const m = new ShaderMaterial({
    ...{ transparent: true, premultipliedAlpha: true, side: DoubleSide },
    uniforms: { ...tonesOf(color), t: { value: 0 }, seed: { value: seed } },
    vertexShader: `uniform float t,seed; varying vec2 p; varying vec3 n,v; void main(){ p=uv; float x=uv.x;
  float w=.55+.75*sin(min(1.,x*1.25)*2.6); vec3 q=position-normal*(1.-w*(1.-pow(x,3.)))*${r.toFixed(3)};
  float a=t*3.1+seed-x*3.4; q+=vec3(sin(a)*.2,cos(a*.8)*.09,sin(a*.7+1.)*.12)*x*x;
  vec4 m=modelViewMatrix*vec4(q,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${OWN} ${TONES} uniform float t,seed; varying vec2 p; varying vec3 n,v;
void main(){ float f=abs(dot(n,v)), x=p.x;
  float fl=f2(vec2(x*7.-t*2.6+seed,p.y*6.))*.65+f2(vec2(x*15.-t*4.2,p.y*12.+seed))*.35;
  float s=f*1.05+(fl-.5)*1.1-x*.55; float a=cutout(s-.12)*.93; if(a<.01) discard;
  gl_FragColor=vec4(ramp(clamp(s*.85-x*.1,.0,1.))*a,a*.9); }`,
  });
  const o = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 36, r, 9), m);
  o.frustumCulled = false;
  return o;
}

/* ---------- an eye in the sky ---------- */
/** The moon behind the foe: it opens, and it is an eye. */
export function gaze(s: Stage, foe: Vector3, color: string, size: number, life = 1.2) {
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { ...tonesOf(color), k: { value: 0 }, t: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${OWN} ${TONES} uniform float k,t; varying vec2 p;
void main(){ float r=length(p), a=atan(p.y,p.x);
  float open=smoothstep(.0,.16,k)*(1.-smoothstep(.82,1.,k));
  // Lids that part from a line.
  float lid=.86*open*sqrt(max(0.,1.-p.x*p.x/.86)); float in_=smoothstep(.02,-.02,abs(p.y)-lid)*smoothstep(.87,.84,r);
  float glow=exp(-max(0.,r-.8)*7.)*open*.8*step(.8,r);
  float fib=f2(vec2(a*7.,r*3.-t*.4))*.6+f2(vec2(a*19.,r*5.))*.4;
  vec3 iris=mix(cB,cA*.6,smoothstep(.35,.8,r)+(fib-.5)*.9); iris=mix(iris,cC,smoothstep(.62,.8,fib)*.5*step(r,.7));
  // Three feathers that turn around a slit.
  float b=a+t*2.6, w=mod(b,1.2566)-.6283, d=r-.48-w*.16;
  float quill=smoothstep(.03,.0,abs(d)-.06*(1.-pow(abs(w/.5),2.)));
  float slit=smoothstep(.02,.0,abs(p.x)-.07*(1.-pow(abs(p.y/.3),2.)))*step(abs(p.y),.3);
  float ring=smoothstep(.015,.0,abs(r-.27)-.012)+smoothstep(.015,.0,abs(r-.7)-.014)+smoothstep(.02,.0,abs(r-.84)-.02);
  float ink=clamp(quill+slit+ring,0.,1.); vec3 o=mix(iris,vec3(.02,.0,.015),ink);
  float al=clamp(in_+glow,0.,1.); if(al<.005) discard; gl_FragColor=vec4(mix(cB*1.2,o,in_)*al,max(in_*.94,glow*.2)); }`,
  });
  const o = new Mesh(new PlaneGeometry(2, 2), m);
  const back = V();
  s.spawn(o, life, (k, dt) => {
    back.subVectors(foe, s.camera.position).setY(0).normalize();
    o.position.copy(foe).addScaledVector(back, 2.4).y += size * 0.75;
    o.quaternion.copy(s.camera.quaternion);
    o.scale.setScalar(size * (1 + k * 0.12));
    m.uniforms['k'].value = k;
    m.uniforms['t'].value += dt;
  });
  s.shed(foe.clone().add(V(0, 2, 0)), color, 1.6, 12, life);
}

/* ---------- water ---------- */
/** A drop as big as a room, with somebody inside. */
export function bubble(s: Stage, foe: Vector3, color: string, size: number, life: number) {
  const m = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { ...tonesOf(color), t: { value: 0 }, o: { value: 1 } },
    vertexShader: `uniform float t; varying vec3 q,n,v; void main(){ q=position;
  vec3 p=position*(1.+.045*sin(position.y*5.+t*7.)+.035*sin(position.x*6.-t*5.));
  vec4 m=modelViewMatrix*vec4(p,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${OWN} ${TONES} uniform float t,o; varying vec3 q,n,v;
void main(){ float f=max(0.,dot(n,v)), rim=pow(1.-f,2.6);
  float w=ridge(vec2(atan(q.z,q.x)*1.3+t*.25,q.y*1.5-t*.5)); float lines=smoothstep(.72,.96,w);
  float hot=smoothstep(.93,.97,dot(n,normalize(vec3(-.45,.65,.6))));
  vec3 c0=mix(cA,cB,.35+rim*.8+q.y*.2); c0=mix(c0,cC,lines*.55+rim*.3); c0=mix(c0,cD,hot);
  float a=clamp(.3+rim*.62+lines*.22+hot,0.,.96)*o; gl_FragColor=vec4(c0*a,a*.9); }`,
  });
  const o = new Mesh(new SphereGeometry(1, 40, 28), m);
  o.position.copy(foe);
  s.spawn(o, life, (k, dt) => {
    const up = ease(k * life * 6);
    // It closes with a jump, and in the end it squeezes.
    const end = Math.max(0, (k - 0.88) / 0.12);
    o.scale.set(1, 1, 1).multiplyScalar(size * up * (1 + 0.25 * Math.sin(Math.min(1, k * 5) * 3.14)) * (1 - end * 0.35)); // prettier-ignore
    m.uniforms['t'].value += dt;
    m.uniforms['o'].value = 1 - end;
  });
}

/* ---------- air ---------- */
/** One blade of air, seen only by its edge. */
export function scythe(
  s: Stage,
  from: Vector3,
  to: Vector3,
  color: string,
  size: number,
  end: () => void,
) {
  const o = new Group();
  const parts = [1, 0.8].map((k, i) => {
    const m = s.glow(i ? '#ffffff' : color, i ? 0.95 : 0.7);
    m.blending = i ? AdditiveBlending : m.blending;
    const x = new Mesh(sliver(), m);
    x.scale.setScalar(k);
    x.position.z = -i * 0.12;
    o.add(x);
    return m;
  });
  o.position.copy(from);
  o.lookAt(to);
  o.rotateZ(rand(2.6));
  let done = false;
  s.spawn(o, 0.22, (k) => {
    o.position.lerpVectors(from, to, k);
    o.scale.setScalar(size * (0.7 + k * 0.5));
    parts.forEach((m, i) => (m.opacity = (i ? 0.95 : 0.7) * Math.min(1, k * 8)));
    if (k < 1 || done) return;
    done = true;
    end();
  });
}

/* ---------- the signs ---------- */
const STROKES = [
  // Mountain, eye, knot, bird, ladder and wave: our own six.
  'M14 46L32 14 50 46M22 46L32 28 42 46M32 46V56',
  'M8 32C18 16 46 16 56 32 46 48 18 48 8 32M32 24V40M24 32H40',
  'M16 16L48 48M48 16L16 48M32 10V24M32 40V54M10 32H22M42 32H54',
  'M10 26C20 16 28 20 32 32 36 20 44 16 54 26M32 32V54M22 46L32 54 42 46',
  'M20 10V54M44 10V54M20 20H44M20 32H44M20 44H44',
  'M8 24C16 14 24 14 32 24S48 34 56 24M8 42C16 32 24 32 32 42S48 52 56 42',
];
const signs: CanvasTexture[] = [];
function sign(i: number): CanvasTexture {
  return (signs[i] ??= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.scale(2, 2);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#fff';
    const path = new Path2D(STROKES[i]);
    for (const [w, a] of [
      [9, 0.16],
      [5.5, 0.4],
      [3, 1],
    ]) {
      g.globalAlpha = a;
      g.lineWidth = w;
      g.stroke(path);
    }
    g.globalAlpha = 1;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(32, 32, 30, 0, 7);
    g.stroke();
    return new CanvasTexture(c);
  })());
}
/** What the hands have just written stays in the air for a moment, and goes round them. */
export function seal(s: Stage, hands: () => Vector3, color: string, i: number, n: number) {
  const m = new SpriteMaterial({
    ...{ map: sign((i * 5 + n) % STROKES.length), color, transparent: true },
    ...{ depthWrite: false, depthTest: false, blending: AdditiveBlending, fog: false },
  });
  const o = new Sprite(m);
  const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 3.6;
  const [right, up] = [V(), V()];
  s.spawn(o, 0.42 + (n - i) * 0.05, (k) => {
    right.setFromMatrixColumn(s.camera.matrixWorld, 0);
    up.setFromMatrixColumn(s.camera.matrixWorld, 1);
    const r = 0.62 * ease(k * 4) * (1 - Math.max(0, k - 0.75) * 3.6);
    o.position.copy(hands()).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, -Math.sin(a) * r); // prettier-ignore
    o.scale.setScalar(0.4 * (1.7 - 0.7 * ease(k * 5)));
    m.opacity = Math.min(1, (1 - k) * 3);
  });
  if (i === n - 1) swirl(s, hands(), color, 0.9, { n: 2, life: 0.35 });
}
