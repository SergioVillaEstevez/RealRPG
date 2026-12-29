import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  Mesh,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Layout, tileAt } from '../core/dungeon';
import { Rng } from '../core/rng';
import { facet, lock, loft, Paint, shade, spike, V3 } from './kit';
import { dot, Stage } from './stage';
import type { Theme } from './dungeon-world';

const cave = (
  lamp: string,
  floor: string,
  wall: string,
  trim: string,
  dark: string,
  moss: string,
  cap: string,
): Theme => ({
  lamp,
  floor,
  wall,
  trim,
  dark,
  moss,
  cap,
  rough: true,
  torch: false,
  clutter: 'gruta',
});
/** Colours of the caves, one for each region. */
export const CAVE_THEMES: Theme[] = [
  cave('#5ff0d0', '#7d8174', '#717a7c', '#b9c8b4', '#060d10', '#4f7a48', '#4fc8d8'),
  cave('#86d8ff', '#a4bccf', '#7c98b8', '#eaf8ff', '#060c18', '#d4e8f4', '#a8c0ff'),
  cave('#ffb648', '#a8825a', '#9a6c48', '#f0c890', '#120a05', '#c89a52', '#ff8a4c'),
  cave('#a4ff7a', '#66785c', '#5a6e60', '#b8dca0', '#050e08', '#3f8a42', '#e07aff'),
  cave('#ff6a2c', '#6a5450', '#664844', '#f09a68', '#120504', '#8a4630', '#ffb03c'),
  cave('#c78bff', '#746a98', '#665a92', '#dcc8ff', '#090616', '#8a5ac0', '#7fd0ff'),
];

type Put = (g: BufferGeometry, p: Paint, at: V3, r?: V3, s?: number | V3) => void;
type Lit = (c: string, x: number, z: number, more?: Partial<Paint>) => Paint;

const cap = (r: number, h: number) =>
  loft(
    [
      [0, r * 0.92, r * 0.92],
      [h * 0.18, r, r],
      [h * 0.6, r * 0.7, r * 0.7],
      [h, r * 0.12, r * 0.12],
    ],
    11,
    2,
  );
/** Some mushrooms that give light. */
function fungi(put: Put, lit: Lit, t: Theme, x: number, z: number, k: number, rng: Rng) {
  const n = rng.int(2, 4);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.28);
    const d = i ? rng.range(0.18, 0.42) * k : 0;
    const h = (i ? rng.range(0.2, 0.42) : rng.range(0.5, 0.75)) * k;
    const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
    const lean: V3 = [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2];
    put(
      loft(
        [
          [0, 0.07 * k, 0.07 * k],
          [h * 0.5, 0.04 * k, 0.04 * k],
          [h, 0.05 * k, 0.05 * k],
        ],
        7,
        1,
      ),
      lit('#e8e2d2', px, pz),
      [px, 0, pz],
      lean,
    );
    const r = h * 0.52;
    const at: V3 = [px + Math.cos(a) * h * 0.2, h * 0.96, pz + Math.sin(a) * h * 0.2];
    put(cap(r, r * 0.8), { color: t.cap!, glow: 0.42 }, at, lean);
    // Light comes out from under the cap.
    put(
      new CylinderGeometry(r * 0.86, r * 0.5, 0.03, 11),
      { color: shade(t.cap!, 1.35), glow: 1, ink: false },
      at,
      lean,
    );
    for (let j = 0; j < 3; j++)
      put(new IcosahedronGeometry(r * 0.13, 0), { color: '#ffffff', glow: 0.8, ink: false }, [
        at[0] + Math.cos(j * 2.1 + a) * r * 0.55,
        at[1] + r * 0.52,
        at[2] + Math.sin(j * 2.1 + a) * r * 0.55,
      ]);
  }
}
/** Crystals that come out of the ground in a bunch. */
function geode(put: Put, lit: Lit, t: Theme, x: number, z: number, k: number, rng: Rng) {
  const n = rng.int(4, 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rng.range(-0.3, 0.3);
    const h = (i ? rng.range(0.35, 0.7) : 1) * k;
    const lean = i ? 0.45 : 0.05;
    const p: V3 = [x + (i ? Math.cos(a) * 0.16 * k : 0), 0, z + (i ? Math.sin(a) * 0.16 * k : 0)];
    const g = facet(
      loft(
        [
          [-0.05, h * 0.13, h * 0.13],
          [h * 0.72, h * 0.15, h * 0.15],
          [h, 0.005, 0.005],
        ],
        6,
        1,
      ),
    );
    put(
      g,
      i % 3 === 1
        ? lit(t.trim, x, z, { metal: 1 })
        : { color: i ? shade(t.lamp, 0.72) : t.lamp, glow: i ? 0.3 : 0.6, metal: 1 },
      p,
      [Math.sin(a) * lean, a, -Math.cos(a) * lean],
    );
  }
  for (let i = 0; i < 3; i++)
    put(facet(new IcosahedronGeometry(0.17 * k, 0)), lit(t.wall, x, z), [
      x + Math.cos(i * 2.1 + 1) * 0.3 * k,
      0.05,
      z + Math.sin(i * 2.1 + 1) * 0.3 * k,
    ]);
}
/** Stone that has been growing drop by drop. */
function tooth(put: Put, lit: Lit, t: Theme, x: number, z: number, h: number, rng: Rng) {
  const w = 0.16 + h * 0.13;
  put(
    loft(
      [
        [-0.05, w * 1.5, w * 1.4],
        [h * 0.16, w, w],
        [h * 0.4, w * 0.72, w * 0.74, 0, 0.02],
        [h * 0.45, w * 0.8, w * 0.8, 0, 0.02],
        [h * 0.75, w * 0.4, w * 0.42],
        [h, 0.015, 0.015, 0, 0.03],
      ],
      9,
      2,
    ),
    lit(t.wall, x, z, { metal: 0.3 }),
    [x, 0, z],
    [0, rng.range(0, 6), 0],
  );
}
/** A rock with something shining in its cracks. */
export function vein(put: Put, t: Theme, rare: boolean, seed: number) {
  const rng = new Rng(seed);
  for (let i = 0; i < 4; i++)
    put(
      facet(new IcosahedronGeometry(1, 1)),
      { color: shade(t.wall, 0.9 + i * 0.06), metal: 0.1 },
      [i ? Math.cos(i * 2.1) * 0.32 : 0, i ? 0.14 : 0.32, i ? Math.sin(i * 2.1) * 0.3 : 0],
      [i, i * 2, 0],
      i ? 0.28 : [0.46, 0.5, 0.44],
    );
  const c = rare ? '#7fdcff' : '#ff9a4c';
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const y = 0.25 + (i % 4) * 0.14;
    const r = 0.42 - y * 0.2;
    put(
      rare ? spike(rng.range(0.25, 0.45), 0.07) : facet(new OctahedronGeometry(0.1)),
      { color: c, glow: 0.65, metal: 1 },
      [Math.cos(a) * r, y, Math.sin(a) * r],
      [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
      rare ? 1 : [1.2, 0.8, 1],
    );
  }
}

/** Everything that grows in a cave, all in the same mesh. */
export function grow(map: Layout, t: Theme, put: Put, lit: Lit, seed: number) {
  const rng = new Rng(seed);
  const at = (x: number, z: number) => tileAt(map, x, z);
  const busy = [...map.solids, map.exit, map.portal, ...map.packs];
  const free = (x: number, z: number, d: number) =>
    !busy.some((q) => Math.hypot(q.x - x, q.z - z) < d);
  for (const s of map.solids) {
    if (s.kind === 'pilar') {
      tooth(put, lit, t, s.x, s.z, rng.range(1.3, 2.1), rng);
      for (let i = 0; i < 3; i++) {
        const a = rng.range(0, 6);
        tooth(
          put,
          lit,
          t,
          s.x + Math.cos(a) * 0.45,
          s.z + Math.sin(a) * 0.4,
          rng.range(0.35, 0.8),
          rng,
        );
      }
    }
    if (s.kind === 'fuente') {
      // A bowl of stone that the water has made, with light at the bottom.
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * 6.28;
        put(
          facet(new IcosahedronGeometry(1, 0)),
          lit(i % 2 ? t.trim : t.wall, s.x, s.z),
          [s.x + Math.cos(a) * 0.82, 0.24, s.z + Math.sin(a) * 0.82],
          [i, i * 2, 0],
          [0.3, 0.36, 0.26],
        );
      }
      geode(put, lit, t, s.x, s.z - 0.75, 1.5, rng);
    }
  }
  for (let z = 1; z < map.depth - 1; z++)
    for (let x = 1; x < map.width - 1; x++) {
      if (!at(x, z)) continue;
      const [w, e, n, s] = [!at(x - 1, z), !at(x + 1, z), !at(x, z - 1), !at(x, z + 1)];
      const wall = w || e || n;
      if (s || !free(x, z, 1.15)) continue;
      const roll = rng.next();
      const [a, b] = [x + (e ? 0.25 : w ? -0.25 : 0), z - (n ? 0.3 : 0)];
      if (wall) {
        if (roll < 0.13) fungi(put, lit, t, a, b, rng.range(0.8, 1.35), rng);
        else if (roll < 0.22) geode(put, lit, t, a, b, rng.range(0.5, 1.15), rng);
        else if (roll < 0.42) tooth(put, lit, t, a, b, rng.range(0.4, 1.3), rng);
        else if (roll < 0.56) {
          const r = rng.range(0.2, 0.36);
          put(
            facet(new IcosahedronGeometry(1, 1)),
            lit(t.wall, x, z),
            [a, r * 0.4, b],
            [roll * 9, x, z],
            [r * 1.3, r * 0.8, r],
          );
          put(
            new IcosahedronGeometry(1, 1),
            lit(t.moss!, x, z),
            [a, r * 0.95, b],
            [0, x, 0],
            [r * 0.8, r * 0.28, r * 0.7],
          );
        }
        // Roots and moss that hang from the edge of the wall.
        if (n && !w && !e && rng.next() < 0.4)
          for (let i = 0; i < 4; i++) {
            const [hx, l] = [x + (i - 1.5) * 0.22, rng.range(0.35, 1)];
            put(
              lock(
                [
                  [hx, 2.75, z - 0.42],
                  [hx + 0.05, 2.6 - l * 0.5, z - 0.26],
                  [hx - 0.04, 2.55 - l, z - 0.34],
                ],
                0.05,
                0.014,
                6,
                4,
              ),
              lit(shade(t.moss!, 0.8 + i * 0.12), x, z, { sway: 0.3 }),
              [0, 0, 0],
            );
          }
      } else if (roll < 0.05) {
        // Small stones and blades on the floor. Nobody trips over them.
        for (let i = 0; i < 4; i++)
          put(
            facet(new IcosahedronGeometry(1, 0)),
            lit(t.floor, x, z),
            [x + rng.range(-0.4, 0.4), 0.02, z + rng.range(-0.4, 0.4)],
            [i, i, 0],
            rng.range(0.05, 0.12),
          );
      } else if (roll < 0.1)
        for (let i = 0; i < 6; i++) {
          const q = i * 1.05;
          put(
            spike(rng.range(0.12, 0.26), 0.022, 0.05),
            lit(t.moss!, x, z, { sway: 0.2 }),
            [x + Math.cos(q) * 0.09, 0, z + Math.sin(q) * 0.09],
            [Math.sin(q) * 0.5, 0, -Math.cos(q) * 0.5],
          );
        }
    }
}

/** Still water, or fire in the hottest one, with rings where the drops fall. */
export function pools(stage: Stage, map: Layout, t: Theme, hot: boolean): ShaderMaterial {
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 }, c: { value: new Color(t.lamp) }, hot: { value: hot ? 1 : 0 } },
    vertexShader: `attribute vec3 bowl; varying vec3 b; varying vec3 w; void main(){ b=bowl; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t,hot; uniform vec3 c; varying vec3 b,w;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  float a=atan(b.y,b.x), r=length(b.xy)+(n(w.xz*1.3)-.5)*.34;
  if(r>.96) discard;
  float deep=smoothstep(.96,.35,r), rim=smoothstep(.86,.95,r);
  vec2 p=w.xz*1.7;
  float q=n(p+vec2(t*.22,-t*.15)), v=n(p*1.7-vec2(t*.3,t*.1));
  float net=1.-abs(q-v)*3.2; net=pow(clamp(net,0.,1.),5.);
  // A drop every few seconds, in another place each time.
  float beat=t*.45+b.z, id=floor(beat), f=fract(beat);
  vec2 at=(vec2(h(vec2(id,b.z)),h(vec2(b.z,id)))-.5)*.9;
  float d=length(b.xy-at), ring=smoothstep(.05,.0,abs(d-f*.7))*(1.-f);
  if(hot>.5){
    float k=n(p*.8+vec2(t*.1,0.))*.6+q*.4, crust=smoothstep(.42,.6,k);
    vec3 o=mix(vec3(1.5,.62,.12),vec3(.17,.05,.04),crust*.92)+vec3(.7,.2,.02)*net*.4;
    gl_FragColor=vec4(o,smoothstep(.96,.9,r)); return;
  }
  vec3 o=mix(c*.34,c*vec3(.03,.10,.13),deep)+c*net*.32+c*rim*.35+vec3(.8,1.,1.)*ring*.55;
  gl_FragColor=vec4(o,.55+.35*deep);
}`,
  });
  const list = (map.pools ?? []).map((p, i) => {
    const g = new PlaneGeometry(p.r * 2.3, p.r * 2.3, 1, 1).rotateX(-Math.PI / 2);
    g.translate(p.x, 0.02, p.z);
    const pos = g.attributes['position'];
    const bowl = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++)
      bowl.set([(pos.getX(k) - p.x) / p.r, (pos.getZ(k) - p.z) / p.r, i * 1.37], k * 3);
    g.setAttribute('bowl', new BufferAttribute(bowl, 3));
    return g;
  });
  if (list.length) stage.scene.add(new Mesh(mergeGeometries(list), m));
  return m;
}

/** Light that comes in through a hole of the roof, and dust that floats in it. */
export function shafts(stage: Stage, map: Layout, t: Theme, seed: number): ShaderMaterial[] {
  const rng = new Rng(seed);
  const beam = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, c: { value: new Color(t.lamp).lerp(new Color('#fff4dc'), 0.55) } },
    vertexShader: `varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float t; uniform vec3 c; varying vec2 u; varying vec3 n,v;
void main(){ float k=pow(abs(dot(n,v)),2.2); float s=.7+.3*sin(u.x*50.+t*.4)*sin(u.x*23.-t*.3); gl_FragColor=vec4(c,k*s*.17*smoothstep(0.,.25,u.y)*smoothstep(1.,.55,u.y)); }`,
  });
  map.rooms.forEach((r, i) => {
    if (i % 2 && r.kind !== 'jefe') return;
    const m = new Mesh(new CylinderGeometry(0.7, r.half * 0.32, 8, 20, 1, true), beam);
    m.position.set(r.x + rng.range(-1, 1), 3.6, r.z - r.half * 0.25);
    m.rotation.set(0.12, 0, rng.range(-0.16, 0.16));
    stage.scene.add(m);
  });
  const n = 420;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = map.rooms[i % map.rooms.length];
    const [a, d] = [rng.range(0, 6.28), Math.sqrt(rng.next()) * r.half];
    pos.set([r.x + Math.cos(a) * d, rng.range(0.2, 3), r.z + Math.sin(a) * d], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  const dust = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, c: { value: new Color(t.lamp) }, map: { value: dot() } },
    vertexShader: `uniform float t; varying float a; void main(){ vec3 p=position; float s=p.x*7.3+p.z*3.1; p+=vec3(sin(t*.35+s),sin(t*.27+s*1.7)*.6,cos(t*.31+s))*.45; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; a=.35+.65*pow(.5+.5*sin(t*1.1+s),3.); gl_PointSize=(fract(s)*50.+38.)/-m.z*2.; }`,
    fragmentShader: `uniform vec3 c; uniform sampler2D map; varying float a; void main(){ gl_FragColor=vec4(c*1.2,texture2D(map,gl_PointCoord).a*a*.8); }`,
  });
  const p = new Points(g, dust);
  p.frustumCulled = false;
  stage.scene.add(p);
  return [beam, dust];
}
