import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TetrahedronGeometry,
  Texture,
  Vector3,
} from 'three';
import { Skill } from '../core/data';
import { Anim } from './actor';
import { facet, loft } from './kit';
import { claws, flames, geyser, lightning } from './strike';
import { aura, splash, swirl } from './aura';
import { mineral, moon, stroke, styleOf, TONES } from './fx';
import { arrow } from './doubles';
import { paint, Stage } from './stage';

/** The families of effects a skill can have. */
export type Spell =
  | 'quake'
  | 'blades'
  | 'cut'
  | 'wave'
  | 'ice'
  | 'meteor'
  | 'void'
  | 'holy'
  | 'ward'
  | 'heal'
  | 'arrows'
  | 'pierce'
  | 'wind'
  | 'souls'
  | 'breath';

const BY_NAME: Record<string, Spell> = {
  'Tajo sísmico': 'quake',
  'Grito de guerra': 'ward',
  'Verdugo del abismo': 'cut',
  'Danza de sombras': 'blades',
  'Punto vital': 'cut',
  'Mil cuchillas': 'blades',
  'Lanza glacial': 'ice',
  'Tormenta de fuego': 'meteor',
  'Colapso estelar': 'void',
  'Embate de escudo': 'wave',
  Bastión: 'ward',
  'Juicio del coloso': 'quake',
  'Flecha perforante': 'pierce',
  'Lluvia de flechas': 'arrows',
  'Cometa cazador': 'pierce',
  'Luz sanadora': 'heal',
  'Castigo sagrado': 'holy',
  Amanecer: 'holy',
  'Torbellino carmesí': 'blades',
  Rompetierra: 'quake',
  'Onda rúnica': 'wave',
  Sentencia: 'cut',
  'Paso espectral': 'souls',
  'Lluvia de dagas': 'arrows',
  Meteoro: 'meteor',
  'Prisión de hielo': 'ice',
  Singularidad: 'void',
  Fortaleza: 'ward',
  'Martillo del juicio': 'quake',
  Consagración: 'holy',
  'Disparo al corazón': 'pierce',
  Vendaval: 'wind',
  'Flecha primordial': 'pierce',
  Santuario: 'heal',
  'Lanza del alba': 'holy',
  Eclipse: 'void',
  'Mil batallas': 'blades',
  'Aliento del dragón': 'breath',
  'Legión oscura': 'souls',
  'Última campanada': 'cut',
  'Marcha fúnebre': 'souls',
  'Lluvia de astros': 'meteor',
  'Veredicto de luz': 'holy',
  Derrumbe: 'quake',
  'Cacería salvaje': 'arrows',
  Horizonte: 'pierce',
  // Those of the monsters one turns into.
  'Aullido helado': 'ice',
  'Luna de la manada': 'souls',
  'Saco de bombas': 'meteor',
  'Tela de cristal': 'ice',
  'Lluvia de agujas': 'arrows',
  'Nido de mil hilos': 'void',
  'Puño de cantera': 'quake',
  'Se cae la montaña': 'quake',
  'Horda roja': 'souls',
  'Hachazo bruto': 'cut',
  'Filo del vacío': 'wave',
  'Por un reino vacío': 'blades',
  Llamarada: 'breath',
  'Caen brasas': 'meteor',
  'El último amanecer': 'breath',
  'Carga de hierro': 'cut',
  'Remover la tierra': 'quake',
  'Borrar el sendero': 'quake',
  Aguijón: 'pierce',
  'Hacha de laberinto': 'cut',
  'Pisada de toro': 'quake',
  'Colmillo glacial': 'ice',
  'Invierno entero': 'ice',
  Raíces: 'quake',
  'El bosque se levanta': 'quake',
  'Plumas ardientes': 'arrows',
  'Caída del sol': 'meteor',
  'Cláusula de fuego': 'meteor',
  'Fin del contrato': 'void',
  // Those of the monarchs.
  Levantaos: 'souls',
  'Era glacial': 'ice',
  'Ley del colmillo': 'blades',
  'Sol blanco': 'meteor',
  'Juicio del cielo': 'holy',
};
export function spellOf(k: Pick<Skill, 'name' | 'anim' | 'mult' | 'heal'>): Spell {
  return (
    BY_NAME[k.name] ??
    (!k.mult
      ? k.heal
        ? 'heal'
        : 'ward'
      : k.anim === 'slash'
        ? 'blades'
        : k.anim === 'shoot'
          ? 'arrows'
          : 'holy')
  );
}

/* ---------- materials ---------- */
const NOISE = `float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); }
float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
/** Boiling ball: white heart, coloured flames, ragged edge. `dark` turns it into a hole. */
function boil(color: string, dark = false) {
  return new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: !dark,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { c: { value: new Color(color) }, t: { value: Math.random() * 9 }, o: { value: 1 } },
    vertexShader: `${NOISE} uniform float t; varying vec3 n,v,q;
void main(){ q=position; float d=noise(position*2.6+vec3(0.,-t*4.,t));
  vec4 m=modelViewMatrix*vec4(position*(1.+(d-.4)*${dark ? '.12' : '.55'}),1.);
  n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${NOISE} uniform vec3 c; uniform float t,o; varying vec3 n,v,q;
void main(){ float f=abs(dot(n,v)); float w=noise(q*4.+vec3(0.,-t*5.,t*2.));
  ${
    dark
      ? 'float r=pow(1.-f,2.2); gl_FragColor=vec4(mix(vec3(.01,.0,.03),c*2.2+.15,smoothstep(.25,.8,r+w*.2)),o);'
      : `${TONES} float g=noise(q*9.+vec3(t,-t*6.,0.)), e=f*(.5+w*.85), a=smoothstep(.06,.5,e);
  // A crust that breaks over something much hotter.
  float h=w*.75+g*.35, open=smoothstep(.32,.8,h);
  vec3 s=mix(deep*.35,neon,open); s=mix(s,pale*1.25,smoothstep(.55,.85,h)); s=mix(s,white*1.5,smoothstep(.78,1.02,h));
  s+=neon*pow(1.-f,2.)*.9;
  gl_FragColor=vec4(s*a*o,a*.85*o);`
  } }`,
  });
}
/** Beam of light, torn by what runs along it. */
function ray(color: string) {
  return new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { c: { value: new Color(color) }, t: { value: 0 }, o: { value: 1 } },
    vertexShader: `varying vec2 p; varying vec3 n,v; void main(){ p=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `${NOISE} uniform vec3 c; uniform float t,o; varying vec2 p; varying vec3 n,v;
void main(){ ${TONES} float f=abs(dot(n,v));
  float w=noise(vec3(sin(p.x*6.283)*2.,cos(p.x*6.283)*2.+t*2.,p.y*7.-t*14.)), th=pow(max(0.,1.-abs(w*2.-1.)),4.);
  float e=f*(.6+w*.6), a=min(1.,o)*(1.-smoothstep(.5,1.,p.y));
  float haze=smoothstep(.05,.7,e), core=smoothstep(.72,1.08,e);
  gl_FragColor=vec4((neon*haze*(.28+th*.55)+pale*th*core*.6+white*core*.7*calm)*calm*a,min(1.,haze*.35+core)*mix(.85,.5,calm)*a); }`,
  });
}
let cracked: Texture | undefined;
const cracks = () =>
  (cracked ??= paint(256, (g) => {
    g.translate(128, 128);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      let [a, r] = [(i / 11) * 6.28 + Math.sin(i * 9) * 0.2, 6];
      g.beginPath();
      g.moveTo(0, 0);
      while (r < 88 + ((i * 37) % 36)) {
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        a += Math.sin(i * 13 + r) * 0.32;
        r += 15;
      }
      for (const [w, o] of [
        [13, 0.2],
        [6, 0.5],
        [2.6, 1],
      ]) {
        g.lineWidth = w;
        g.globalAlpha = o;
        g.stroke();
      }
    }
  }));

const rand = (n: number) => (Math.random() - 0.5) * n;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const UP = V(0, 1, 0);
const inOut = (k: number, a: number, b: number) =>
  Math.min(1, k / a) * Math.min(1, Math.max(0, (1 - k) / b));

/* ---------- pieces ---------- */
/** Something flat on the ground that glows and goes. */
function decal(
  s: Stage,
  at: Vector3,
  map: Texture,
  color: string,
  size: number,
  life: number,
  turn = 0,
) {
  const m = s.glow(color);
  m.map = map;
  const o = new Mesh(new PlaneGeometry(1, 1), m);
  o.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
  o.position.set(at.x, s.floor(at.x, at.z) + (s.open ? 0.22 : 0.03), at.z);
  s.spawn(o, life, (k, dt) => {
    o.scale.setScalar(size * (1 - (1 - Math.min(1, k * 6)) ** 3 * 0.7));
    o.rotation.z += turn * dt;
    m.opacity = inOut(k, 0.06, 0.6);
  });
}
/** Line of ink around many equal pieces: the same ones, larger, black and seen from behind. */
export function hull(o: InstancedMesh, wide = 1.3, color = '#0b0714'): InstancedMesh {
  const g = o.geometry.clone().scale(wide, wide, wide);
  const h = new InstancedMesh(
    g,
    new MeshBasicMaterial({ color, side: BackSide, fog: false }),
    o.count,
  );
  h.instanceMatrix = o.instanceMatrix;
  h.frustumCulled = false;
  return h;
}
/** A stone with no two faces alike. */
function shard(): BufferGeometry {
  const g = new IcosahedronGeometry(1.05, 0);
  const p = g.attributes['position'];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.72 + 0.5 * Math.abs(Math.sin(x * 5.1 + y * 7.3 + z * 3.7));
    p.setXYZ(i, x * k * 1.2, y * k * 0.85, z * k);
  }
  return facet(g);
}
/** Narrower the higher it gets, as what the earth pushes up. */
function pointed(g: BufferGeometry): BufferGeometry {
  const p = g.attributes['position'];
  for (let i = 0; i < p.count; i++) {
    const k = 1.25 - Math.max(0, p.getY(i)) * 0.62;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
/** Pieces that fly, spin, bounce and lie on the ground: stones, or embers when they `glow`. */
export function debris(
  s: Stage,
  at: Vector3,
  color: string,
  n = 12,
  power = 1,
  size = 0.09,
  glow = false,
) {
  const m = glow
    ? new MeshBasicMaterial({
        transparent: true,
        fog: false,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    : mineral(color, false, true);
  const o = new InstancedMesh(glow ? new TetrahedronGeometry(0.8) : shard(), m, n);
  o.frustumCulled = false;
  const c = new Color();
  const bits = Array.from({ length: n }, (_, i) => {
    if (glow) {
      c.set(color).lerp(new Color('#ffffff'), i % 3 ? 0.1 : 0.6);
      o.setColorAt(i, c);
    }
    return {
      p: at.clone().add(V(rand(0.3), rand(0.2), rand(0.3))),
      v: V(rand(4), 2 + Math.random() * 3.4, rand(4)).multiplyScalar(power),
      q: V(rand(1), rand(1), rand(1)).normalize(),
      a: Math.random() * 6,
      s: size * (0.35 + Math.random() ** 2 * 1.5),
    };
  });
  const low = s.floor(at.x, at.z);
  const [t, r, z] = [new Matrix4(), new Quaternion(), V()];
  s.spawn(o, glow ? 0.95 : 1.5, (k, dt) => {
    bits.forEach((b, i) => {
      b.v.y -= 11 * dt;
      b.p.addScaledVector(b.v, dt);
      const floor = low + b.s * 0.5;
      if (b.p.y < floor) {
        b.p.y = floor;
        b.v.set(b.v.x * 0.5, Math.abs(b.v.y) > 1 ? -b.v.y * 0.32 : 0, b.v.z * 0.5);
      }
      b.a += dt * Math.min(16, b.v.length() * 4);
      const w = b.s * (glow ? 1 - k ** 2 : 1 - Math.max(0, k - 0.75) * 4);
      t.compose(b.p, r.setFromAxisAngle(b.q, b.a), z.set(w, w, w));
      o.setMatrixAt(i, t);
    });
    o.instanceMatrix.needsUpdate = true;
  });
}
/** Stone or ice that breaks out of the ground, stands for a while and falls to pieces. */
export function fangs(
  s: Stage,
  at: Vector3,
  color: string,
  n: number,
  size: number,
  life: number,
  glow: boolean,
) {
  const o = new Group();
  const mat = mineral(color, glow);
  for (let i = 0; i < n * 2; i++) {
    // Around each large one there are small ones, as crystals grow.
    const small = i >= n;
    const a = (i / n) * 6.28 + rand(0.7);
    const d = size * (small ? 0.35 + Math.random() * 0.75 : 0.36 + (i % 3) * 0.17);
    const tall = size * (small ? 0.2 + Math.random() * 0.35 : 0.7 + Math.random() * 0.85);
    const wide = tall * (glow ? 0.16 : 0.2);
    const g = glow
      ? facet(
          loft(
            [
              [-0.1, wide * 0.8, wide * 0.7],
              [tall * 0.62, wide, wide * 0.85],
              [tall * (0.8 + Math.random() * 0.1), wide * 0.6, wide * 0.4],
              [tall, 0.004, 0.004],
            ],
            6,
            1,
          ),
        )
      : pointed(shard().translate(0, 0.6, 0)).scale(wide, tall * 0.66, wide * 0.85);
    const m = new Mesh(g, mat);
    m.position.set(Math.cos(a) * d, -0.04, Math.sin(a) * d);
    const lean = 0.3 + Math.random() * 0.4;
    m.rotation.set(Math.sin(a) * lean, rand(3), -Math.cos(a) * lean);
    o.add(m);
  }
  o.position.set(at.x, s.floor(at.x, at.z), at.z);
  s.spawn(o, life, (k) => {
    o.children.forEach((c, i) => {
      const up = Math.min(1, Math.max(0, k * life * 8 - (i % n) * 0.1));
      const y = Math.max(0.01, 1 - (1 - up) ** 3);
      c.scale.set(0.6 + y * 0.4, y, 0.6 + y * 0.4);
    });
    mat.uniforms['k'].value = k;
  });
}
/** A ball that flies and bursts. Gives how long it takes. */
export function hurl(
  s: Stage,
  from: Vector3,
  to: Vector3,
  color: string,
  size: number,
  time: number,
  end: () => void,
) {
  const m = boil(color);
  const o = new Mesh(new IcosahedronGeometry(1, 3), m);
  const tail = new Mesh(new CylinderGeometry(0.75, 0.02, 4.2, 14, 1, true), ray(color));
  tail.geometry.translate(0, -2.1, 0).rotateX(Math.PI);
  const g = new Group().add(o, tail);
  g.position.copy(from);
  tail.quaternion.setFromUnitVectors(UP, from.clone().sub(to).normalize());
  let done = false;
  let last = 0;
  s.spawn(g, time, (k, dt) => {
    g.position.lerpVectors(from, to, k);
    s.shed(g.position, color, 1 + size, 5 + size * 4, 0.2);
    // It leaves its smoke in the air.
    if (k - last > 0.22) {
      last = k;
      s.puff(g.position.clone(), color, size * 0.9, 0.9, 0.5, V(rand(0.4), 0.5, rand(0.4)));
    }
    g.scale.setScalar(size);
    m.uniforms['t'].value += dt;
    (tail.material as ShaderMaterial).uniforms['t'].value -= dt;
    if (k < 1 || done) return;
    done = true;
    end();
  });
}
/** Ball of fire that opens and burns out. */
function blast(s: Stage, at: Vector3, color: string, size: number) {
  s.puff(at, color, size * 1.35, 0.62, 1);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + rand(1);
    const way = V(Math.cos(a), 0.55, Math.sin(a) * 0.6);
    s.puff(
      at.clone().addScaledVector(way, size * 0.75),
      color,
      size * 0.6,
      0.75,
      i % 2 ? 0.8 : 0.3,
      way.multiplyScalar(size * 2.4),
    );
  }
  // Smoke that is left when the fire is gone.
  s.puff(at.clone().add(V(0, size * 0.6, 0)), color, size * 1.1, 1.7, 0.2, V(rand(0.4), 1.5, 0));
  s.burst(at, color, 26, 1.2 + size * 0.5);
  s.flash(at, color, size * 2);
  if (size > 0.8) s.press(at, size * 3);
}
/** Beam between two points that thins until it breaks. */
function beam(s: Stage, from: Vector3, to: Vector3, color: string, width: number, life: number) {
  const L = from.distanceTo(to);
  const g = new CylinderGeometry(1, 1, L, 18, 1, true).translate(0, L / 2, 0);
  const a = ray(color);
  const o = new Group().add(new Mesh(g, a));
  s.shed(from.clone().lerp(to, 0.4), color, 1.3 + width * 2, 7, life);
  o.position.copy(from);
  o.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  s.spawn(o, life, (k, dt) => {
    const w = Math.max(0.01, width * Math.min(1, k * 9) * (1 - k ** 2));
    o.scale.set(w, 1, w);
    a.uniforms['t'].value += dt;
    a.uniforms['o'].value = 1.2 * (1 - k);
  });
}
/** Ring that opens facing a direction. */
function halo(
  s: Stage,
  at: Vector3,
  to: Vector3,
  color: string,
  size: number,
  life = 0.4,
  shrink = false,
) {
  s.loop(at, to, color, size, life, shrink);
}
/** Lights that climb in a spiral. */
function motes(s: Stage, at: Vector3, color: string, n = 16, r = 0.7) {
  const m = s.glow(color);
  const o = new InstancedMesh(new OctahedronGeometry(0.05), m, n);
  o.frustumCulled = false;
  const t = new Matrix4();
  const low = s.floor(at.x, at.z);
  s.spawn(o, 1.15, (k) => {
    for (let i = 0; i < n; i++) {
      const q = Math.max(0, Math.min(1, k * 1.5 - (i / n) * 0.5));
      const a = i * 2.4 + q * 4;
      const w = Math.sin(q * Math.PI) * 1.5 + 0.001;
      t.makeScale(w, w * 1.8, w).setPosition(
        at.x + Math.cos(a) * r * (1 - q * 0.4),
        low + q * 2.3,
        at.z + Math.sin(a) * r * (1 - q * 0.4),
      );
      o.setMatrixAt(i, t);
    }
    o.instanceMatrix.needsUpdate = true;
  });
}
/** Bubble of six‑sided plates. */
function dome(s: Stage, at: Vector3, color: string, size: number, life = 1.1) {
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { c: { value: new Color(color) }, k: { value: 0 } },
    vertexShader: `varying vec3 q,n,v; void main(){ q=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform vec3 c; uniform float k; varying vec3 q,n,v;
void main(){ vec2 p=vec2(atan(q.x,q.z)*3.2,q.y*3.6); vec2 r=vec2(1.,1.732);
  vec2 a=mod(p,r)-r*.5,b=mod(p-r*.5,r)-r*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; g=abs(g);
  float e=max(dot(g,vec2(.5,.866)),g.x); float line=smoothstep(.4,.49,e);
  float f=pow(1.-abs(dot(n,v)),2.); float up=smoothstep(q.y-.12,q.y+.12,k*5.-1.2);
  float band=smoothstep(.2,0.,abs(q.y-(k*3.4-1.2)));
  gl_FragColor=vec4(c*.9+band*.2,(line*.4+f*.4+.03+band*.2)*up*min(1.,(1.-k)*3.)); }`,
  });
  const o = new Mesh(new SphereGeometry(1, 32, 24), m);
  o.position.set(at.x, s.floor(at.x, at.z) + 0.85, at.z);
  o.scale.setScalar(size);
  s.spawn(o, life, (k) => (m.uniforms['k'].value = k));
}
/** Column of turning wind. */
function twister(s: Stage, at: Vector3, color: string, life: number) {
  const low = s.floor(at.x, at.z);
  const o = { n: 1, life: life * 0.8, tall: 0.7, turns: 1.6, tilt: 0.3 };
  for (let i = 0; i < 5; i++)
    swirl(s, V(at.x, low + 0.35 + i * 0.55, at.z), color, 0.65 + i * 0.22, o);
}
/** Hole that swallows light until it bursts. */
function hole(s: Stage, at: Vector3, color: string, size: number, life: number) {
  const m = boil(color, true);
  const o = new Group();
  const ball = new Mesh(new SphereGeometry(0.55, 28, 20), m);
  o.add(ball);
  o.position.copy(at).addScaledVector(s.camera.position.clone().sub(at).normalize(), 0.6);
  swirl(s, o.position, color, size * 1.35, { n: 4, life, tall: 0.15, turns: 1.3, tilt: 0.7 });
  let done = false;
  s.spawn(o, life, (k, dt) => {
    const w = k < 0.85 ? 1 - (1 - Math.min(1, k * 3.5)) ** 3 : Math.max(0.02, (1 - k) / 0.15);
    o.scale.setScalar(size * w);
    m.uniforms['t'].value += dt;
    if (k < 1 || done) return;
    done = true;
    s.flash(at, color, size * 2.6);
    s.shockwave(at, color, size * 1.7);
    s.puff(at, color, size * 2, 0.7);
    s.dust(at, color, size * 1.7, 8);
    s.burst(at, color, 34, 2.4);
    s.shake = Math.max(s.shake, 0.9);
  });
}
/** A spirit that leaves the ground and dives into the foe. */
function wisp(s: Stage, from: Vector3, to: Vector3, color: string, time: number) {
  const m = boil(color);
  const o = new Mesh(new IcosahedronGeometry(1, 2), m);
  const mid = from
    .clone()
    .lerp(to, 0.35)
    .add(V(rand(1.2), 1.5, 0.3));
  const [a, b] = [V(), V()];
  s.spawn(o, time, (k, dt) => {
    a.lerpVectors(from, mid, k);
    b.lerpVectors(mid, to, k);
    o.position.lerpVectors(a, b, k);
    o.lookAt(b);
    o.scale.set(0.13, 0.13, 0.4);
    m.uniforms['t'].value += dt;
    if (k >= 1) s.burst(to, color, 8, 1);
  });
}

/* ---------- skills ---------- */
/** How the body moves for each family of skills. */
export const POSE: Record<Spell, (anim: Skill['anim'], hits: number) => Anim> = {
  quake: () => 'slam',
  blades: (_, hits) => (hits > 4 ? 'spin' : 'attack'),
  cut: () => 'thrust',
  wave: () => 'thrust',
  ice: () => 'cast',
  meteor: () => 'cast',
  void: () => 'cast',
  holy: (anim) => (anim === 'slash' ? 'slam' : anim),
  ward: () => 'guard',
  heal: () => 'guard',
  arrows: () => 'shoot',
  pierce: () => 'shoot',
  wind: () => 'shoot',
  souls: (anim) => (anim === 'slash' ? 'spin' : anim),
  breath: () => 'cast',
};

export interface Cast {
  skill: Skill;
  kind: Spell;
  big: boolean;
  /** Chest of the caster and of the foe, and the ground under it. */
  me: Vector3;
  foe: Vector3;
  base: Vector3;
  /** Size of the foe against a person. */
  size: number;
  team: Vector3[];
}
/** Starts a skill. Its first blow lands 170 ms later; what comes back is called on each one. */
export function castSpell(s: Stage, c: Cast): (i: number) => void {
  const { color, hits, mult } = c.skill;
  const { big, foe, me, base } = c;
  const w = (big ? 1.25 : 1) * Math.min(1.35, c.size);
  // Energy comes to the hands before it goes out.
  s.gather(me, color, big ? 46 : 24, big ? 1.5 : 1);
  aura(s, c.team[0], color, big ? 1.35 : 1, big ? 1.3 : 0.7);
  if (big) swirl(s, me, color, 1.5, { n: 3, life: 0.45 });
  if (big) s.punch(foe, color, { dark: 1.35, lines: 0.5 });
  const land = shape(s, c);
  return (i) => {
    land(i);
    if (!mult) return;
    const last = i === hits - 1;
    // Night lasts until the end, so that only the power shines.
    if (big) s.punch(foe, color, { dark: 1.2 });
    s.impact(
      last ? foe : foe.clone().add(V(rand(1), rand(0.9), 0.2)),
      color,
      (last ? 2.7 : 1.4) * w,
      last ? 0.36 : 0.24,
    );
    if (!last) return;
    // The last blow of an ultimate takes the colour of the world for a moment.
    swirl(s, foe, color, (big ? 1.9 : 1.4) * w, { n: big ? 4 : 1, life: big ? 0.75 : 0.45 });
    s.punch(
      foe,
      color,
      big ? { smear: 1.3, lines: 1, flare: 1.7 } : { smear: 0.75, lines: 0.7, dark: 1 },
    );
    if (big) {
      geyser(s, base, color, 1.2 * w, 9, 0.8);
      s.shockwave(base, color, 2.4 * w);
      s.puff(foe, color, 1.2 * w, 0.8, 0.8);
      s.dust(base, '#a89880', 1.05 * w, 7);
      s.burst(foe, color, 40, 2.6);
      debris(s, V(base.x, base.y + 0.3, base.z), '#8a8078', 16, 1.7, 0.1);
    }
    if (styleOf(color) === 'rayo')
      for (let n = 0; n < 4; n++)
        lightning(s, foe, foe.clone().add(V(rand(5), rand(3), rand(5))), color, 0.9, 0.3);
  };
}
function shape(s: Stage, c: Cast): (i: number) => void {
  const { kind, me, foe, base, size, big } = c;
  const { color, hits } = c.skill;
  const w = (big ? 1.25 : 1) * Math.min(1.2, size);
  const last = (i: number) => i === hits - 1;
  const low = s.floor(base.x, base.z);
  const span = 0.2 + hits * 0.09;
  const off = (n: number) => foe.clone().add(V(rand(n), rand(n), 0.2));
  if (big) {
    splash(s, c.team[0], color, 4.2, 1.1);
    s.flash(me, color, 4);
  }
  switch (kind) {
    case 'quake':
      return () => {
        decal(s, base, cracks(), color, 4.4 * w, 1.1);
        splash(s, base, color, 3.6 * w, 2);
        fangs(s, base, color, 9, 1.15 * w, 1.6, false);
        s.dust(base, '#b9a58f', 1.9 * w, 9);
        s.puff(V(base.x, low + 0.7, base.z), '#a08f7c', 1.2 * w, 1.2);
        debris(s, V(base.x, low + 0.4, base.z), '#857a70', 22, 1.35, 0.12);
        s.burst(V(base.x, low + 0.4, base.z), color, 24, 1.5);
        s.shockwave(base, color, 1.7 * w);
        geyser(s, base, color, 1.15 * w, 4.2, 0.55);
        s.shake = Math.max(s.shake, big ? 1.3 : 0.9);
      };
    case 'blades':
      return (i) => {
        s.slash(off(0.9), color, w * (0.75 + Math.random() * 0.4), i * 2.1);
        s.gash(off(0.8), color, 3.6 * w, rand(3), 0.34);
        if (!last(i)) return;
        s.slash(foe, color, 1.6 * w, 0.7);
        s.slash(foe, color, 1.6 * w, 2.4);
        for (let n = 0; n < 6; n++) s.gash(off(0.5), color, 6 * w, n * 0.52 + rand(0.3), 0.5);
        s.puff(foe, color, 1.3 * w, 0.6);
        s.burst(foe, color, 34, 2);
        s.shake = Math.max(s.shake, 0.8);
      };
    case 'cut':
      return (i) => {
        s.gash(foe, color, 9 * w, hits > 1 ? -0.6 + i * 0.75 : -0.5);
        setTimeout(() => {
          s.slash(foe, color, 1.7 * w, i * 1.4);
          s.burst(foe, color, 20, 1.8);
          claws(s, foe, color, 1.9 * w, 0.8 - i * 0.8);
          s.puff(foe, color, 1.05 * w, 0.55);
        }, 130);
        s.shake = Math.max(s.shake, 0.5);
      };
    case 'wave':
      return () => {
        const o = new Group();
        // Two moons, one inside the other, standing across the way they go.
        const tilt = rand(0.9);
        const moons = [1, 0.72].map((k, n) => {
          const m = stroke(n ? '#ffffff' : color, n ? 'puro' : styleOf(color));
          const x = new Mesh(moon(), m);
          x.scale.setScalar(k);
          x.rotation.set(Math.PI / 2, 0, 0);
          x.position.z = n * -0.2;
          o.add(x);
          return m;
        });
        const from = me.clone();
        o.position.copy(from);
        o.lookAt(foe);
        o.rotateZ(tilt);
        let done = false;
        s.spawn(o, 0.24, (k) => {
          moons.forEach((m) => (m.uniforms['k'].value = 0.2 + k * 0.16));
          o.position.lerpVectors(from, foe, k);
          o.scale.setScalar(w * (0.6 + k * 1.1));
          if (k < 1 || done) return;
          done = true;
          s.slash(foe, color, 1.7 * w);
          s.burst(foe, color, 22, 1.7);
          s.shockwave(base, color, 1.1 * w);
          s.dust(base, color, 1.1 * w, 6);
          s.shake = Math.max(s.shake, 0.5);
        });
      };
    case 'ice': {
      const o = new Mesh(facet(new OctahedronGeometry(1)), s.glow('#d8f6ff'));
      s.spawn(o, 0.17, (k) => {
        o.position.lerpVectors(me, foe, k);
        o.lookAt(foe);
        o.scale.set(0.1, 0.1, 0.62);
      });
      halo(s, me, foe, color, 0.9);
      return () => {
        fangs(s, base, color, 11, 1.3 * w, 1.7, true);
        splash(s, base, color, 4 * w, 2.2);
        debris(s, foe, '#bfeeff', 18, 1.1, 0.05, true);
        s.puff(foe, '#d9ecf5', 1.05 * w, 1);
        s.dust(base, '#dcebf2', 1.3 * w, 7);
        s.shed(foe, color, 1.8, 7, 0.8);
        s.burst(foe, '#a9e6ff', 24, 1.5);
        s.shockwave(base, color, 1.4 * w);
        s.shake = Math.max(s.shake, 0.5);
      };
    }
    case 'meteor': {
      const fall = (one: boolean) => {
        const at = one ? foe : V(base.x + rand(1.5), low + 0.5 + rand(0.4), base.z + rand(0.8));
        const r = (one ? 0.75 : 0.36) * w;
        hurl(s, at.clone().add(V(-2.4 + rand(1), 6, 0.6)), at, color, r, one ? 0.24 : 0.17, () => {
          blast(s, at, color, r * 1.55);
          debris(s, at, '#4a403c', one ? 20 : 5, one ? 1.5 : 0.9, one ? 0.12 : 0.07);
          splash(s, at, color, r * 5, one ? 2.2 : 1.2);
          s.shockwave(at, color, r * 2.6);
          flames(s, at, color, r * 2.1, one ? 1.5 : 0.8, one ? 5 : 2);
          s.impact(at, color, r * 3.4);
          if (one) {
            decal(s, base, cracks(), color, 4.4 * w, 1.6);
            s.dust(at, '#a58f86', 1.9 * w, 9);
          }
          s.shake = Math.max(s.shake, one ? 1.2 : 0.4);
        });
      };
      splash(s, base, color, 3.4 * w, span + 0.5);
      if (hits === 1) fall(true);
      return () => hits > 1 && fall(false);
    }
    case 'void':
      hole(s, foe, color, 0.95 * w, span + 0.4);
      splash(s, base, color, 3.4 * w, span + 0.6);
      return () => {
        halo(s, foe, s.camera.position, color, 2.6 * w, 0.3, true);
        wisp(s, foe.clone().add(V(rand(4), rand(3), 0)), foe, color, 0.2);
      };
    case 'holy':
      splash(s, base, color, 3.8 * w, span + 0.9);
      motes(s, base, color, 20, 1.1);
      return (i) => {
        const at = V(base.x + (hits > 1 ? rand(0.9) : 0), low, base.z + rand(0.4));
        beam(s, at, at.clone().add(V(0, 7, 0)), color, (last(i) ? 0.5 : 0.24) * w, 0.55);
        geyser(s, at, color, (last(i) ? 0.95 : 0.5) * w, last(i) ? 7 : 5, 0.5);
        s.burst(foe, color, 14, 1.5);
        s.shockwave(at, color, (last(i) ? 1.5 : 0.8) * w);
        if (last(i)) s.flash(foe, color, 2.4 * w);
        s.shake = Math.max(s.shake, 0.4);
      };
    case 'ward':
    case 'heal':
      c.team.forEach((p, i) => {
        splash(s, p, color, 2.5, 1.3);
        if (kind === 'ward' && !i) {
          dome(s, p, color, 1.15);
          s.shockwave(p, color, 1.6);
        } else beam(s, V(p.x, low, p.z), V(p.x, low + 4, p.z), color, 0.5, 0.8);
        motes(s, p, color, kind === 'heal' ? 24 : 12);
      });
      return () => hits && s.burst(foe, color, 14, 1.3);
    case 'arrows':
      splash(s, base, color, 3 * w, span + 0.5);
      return (i) => {
        const at = off(1.1);
        s.bolt(at.clone().add(V(-1.6 + rand(1), 5, 0.6)), at, color, 2.1 * w, 0.11);
        setTimeout(() => {
          s.burst(at, color, 10, 1.3);
          s.impact(at, color, 1.1 * w, 0.22);
          halo(s, at, s.camera.position, color, 0.6);
        }, 110);
        if (last(i)) s.shockwave(base, color, 1.5 * w);
      };
    case 'pierce':
      for (let i = 0; i < 3; i++)
        setTimeout(() => halo(s, me, foe, i % 2 ? '#ffffff' : color, 1.1 * w, 0.16, true), i * 45);
      return () => {
        const dir = foe.clone().sub(me).normalize();
        beam(s, me, foe.clone().addScaledVector(dir, 7), color, (big ? 0.42 : 0.17) * w, 0.5);
        [0.3, 0.6, 1].forEach((k, i) =>
          halo(s, me.clone().lerp(foe, k), foe.clone().add(dir), color, (0.5 + i * 0.4) * w, 0.45),
        );
        s.burst(foe, color, 34, 2.2);
        s.puff(foe, color, 1.1 * w, 0.8);
        s.shake = Math.max(s.shake, big ? 1.3 : 0.7);
      };
    case 'wind':
      twister(s, base, color, span + 0.5);
      return (i) => {
        s.bolt(me, off(0.9), '#ffffff', 1.5, 0.1);
        s.slash(off(0.9), color, w * 0.8, i * 1.7);
        if (last(i)) s.shockwave(base, color, 1.6 * w);
      };
    case 'souls':
      splash(s, base, color, 3.6 * w, span + 0.8);
      return (i) => {
        const a = i * 2.4;
        wisp(
          s,
          V(base.x + Math.cos(a) * 1.7, low, base.z + Math.sin(a) * 1.3),
          off(0.5),
          color,
          0.3,
        );
        s.slash(off(0.7), color, w, i * 1.9);
        if (last(i)) s.shockwave(base, color, 1.7 * w);
      };
    case 'breath':
      halo(s, me, foe, color, 1.2);
      return (i) => {
        for (let q = 0; q < 2; q++) {
          const at = off(0.7);
          hurl(s, me.clone().add(V(rand(0.3), rand(0.3), 0)), at, color, 0.3 * w, 0.17, () =>
            blast(s, at, color, 0.75 * w),
          );
        }
        flames(s, base, color, 1.3 * w, 0.6, 2);
        if (last(i)) decal(s, base, cracks(), color, 4 * w, 1.4);
        s.shake = Math.max(s.shake, 0.4);
      };
  }
}
/** Builds the shaders out of sight, so that no skill stops the game the first time nor later. */
export function warmUp(s: Stage) {
  const at = V(0, -60, 0);
  const up = V(0, -58, 0);
  const c = '#ffffff';
  s.ready(() => {
    hurl(s, at, up, c, 1, 1, () => 0);
    beam(s, at, up, c, 1, 1);
    dome(s, at, c, 1);
    hole(s, at, c, 1, 1);
    twister(s, at, c, 1);
    motes(s, at, c, 1);
    fangs(s, at, c, 1, 1, 1, true);
    debris(s, at, c, 1);
    debris(s, at, c, 1, 1, 1, true);
    decal(s, at, cracks(), c, 1, 1);
    splash(s, at, c, 1);
    swirl(s, at, c, 1, { n: 1 });
    aura(s, at, c);
    s.slash(at, c);
    s.gash(at, c, 1, 0);
    s.impact(at, c);
    s.puff(at, c);
    s.loop(at, up, c, 1);
    s.burst(at, c, 1);
    s.shockwave(at, c);
    s.pillar(at, c);
    s.flash(at, c);
    s.bolt(at, up, c);
    flames(s, at, c, 1, 1, 1);
    lightning(s, at, up, c);
    arrow(s, at, up, c);
  });
}
