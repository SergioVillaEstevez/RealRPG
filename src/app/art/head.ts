import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { Hero, Look } from '../core/models';
import { buildHair, CUTS, FRINGE_CUTS } from './hair';
import { faceOf, JAW_SHAPES, NOSE_SHAPES } from './face-shapes';
import { alpha, mix } from './ink';
import { loft, lock, Paint, Rig, shade, V3 } from './kit';
import { NATURE_GLSL } from './nature';
import { paintFeatures } from './portrait-head';

const pick = <T>(list: T[], i = 0): T => list[i] ?? list[0];

type Ring = [number, number, number, number];
/** Long face, flat cheeks and a jaw with a real corner; girls get a finer one. */
const skull = (girl: boolean): Ring[] => {
  if (girl)
    // Heart-shaped: full cheeks, small pointed chin, no corner in the jaw.
    return [
      [-0.06, 0.008, 0.01, 0.07],
      [-0.052, 0.02, 0.024, 0.064],
      [-0.025, 0.05, 0.058, 0.04],
      [0.004, 0.071, 0.08, 0.022],
      [0.04, 0.0855, 0.095, 0.009],
      [0.08, 0.092, 0.103, 0.002],
      [0.13, 0.098, 0.111, -0.005],
      [0.19, 0.09, 0.105, -0.01],
      [0.235, 0.056, 0.068, -0.012],
      [0.256, 0.008, 0.012, -0.012],
    ];
  return [
    [-0.073, 0.014, 0.014, 0.07],
    [-0.063, 0.03, 0.03, 0.062],
    [-0.032, 0.063, 0.067, 0.034],
    [0.0, 0.077, 0.085, 0.018],
    [0.04, 0.086, 0.097, 0.008],
    [0.08, 0.094, 0.104, 0.002],
    [0.13, 0.1, 0.112, -0.005],
    [0.19, 0.091, 0.105, -0.01],
    [0.235, 0.056, 0.068, -0.012],
    [0.256, 0.008, 0.012, -0.012],
  ];
};
/** Height of the mouth's lower edge: from there down the chin can be longer. */
const lip = (girl: boolean) => (girl ? -0.029 : -0.043);
const jawed = (girl: boolean, look: Look): Ring[] => {
  const { wide, long } = pick(JAW_SHAPES, look.jaw);
  const m = lip(girl);
  return skull(girl).map(([y, rx, rz, dz], i) => [
    y < m ? m + (y - m) * long : y,
    rx * (wide[i] ?? 1),
    rz,
    dz,
  ]);
};
/** Radii of the skull at a height. */
function ringAt(rings: Ring[], y: number): Ring {
  const top = rings[rings.length - 1];
  if (y >= top[0]) return top;
  const i = Math.max(
    0,
    Math.min(
      rings.length - 2,
      rings.findIndex((r, n) => n < rings.length - 1 && rings[n + 1][0] >= y),
    ),
  );
  const [a, b] = [rings[i], rings[i + 1]];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => v + (b[k] - v) * t) as Ring;
}
const frontZ = (rings: Ring[], x: number, y: number) => {
  const [, rx, rz, dz] = ringAt(rings, y);
  return dz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
};

const bump = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
/** How far the features stand out from the plain skull, seen from the front. */
function relief(x: number, y: number, look: Look): number {
  const girl = look.body === 'b';
  const shape = pick(NOSE_SHAPES, look.nose);
  const ax = Math.abs(x);
  const k = girl ? 0.58 : 1;
  // Nose: rises along the bridge and ends abruptly under the tip.
  const jaw = pick(JAW_SHAPES, look.jaw);
  const m = lip(girl);
  // Same place of the chin, however long it is.
  const low = y < m ? m + (y - m) / jaw.long : y;
  const t = (0.064 - y) / ((girl ? 0.052 : 0.062) * shape.len);
  const nose =
    t > 0 && t < 1.22
      ? t < 1
        ? 0.002 + 0.0165 * Math.pow(t, 1.35)
        : 0.0185 * (1 - (t - 1) / 0.22)
      : 0;
  return (
    (nose * shape.out + shape.hump * bump(t, 0.45, 0.25)) *
      k *
      bump(x, 0, (0.0055 + 0.004 * Math.max(0, Math.min(1, t))) * shape.wide) +
    0.0035 * k * bump(y, 0.088, 0.012) * bump(ax, 0.034, 0.034) -
    0.0055 * bump(y, 0.062, 0.015) * bump(ax, 0.04, 0.02) +
    0.003 * bump(y, 0.03, 0.014) * bump(ax, 0.056, 0.016) +
    0.0036 * bump(y, girl ? -0.021 : -0.034, 0.0042) * bump(x, 0, 0.012) +
    0.0036 * bump(y, girl ? -0.029 : -0.043, 0.0042) * bump(x, 0, 0.011) -
    0.003 * bump(low, girl ? -0.038 : -0.052, 0.005) * bump(x, 0, 0.016) +
    0.006 * k * bump(low, girl ? -0.052 : -0.063, 0.011) * bump(x, 0, 0.014 * jaw.wide[1]) -
    0.006 * (jaw.cleft ?? 0) * bump(low, girl ? -0.052 : -0.064, 0.009) * bump(x, 0, 0.0035) -
    0.005 * (jaw.hollow ?? 0) * bump(y, 0.0, 0.02) * bump(ax, 0.056, 0.014)
  );
}
/** Point of the head at a height and an angle; 0 looks forward. */
function headAt(rings: Ring[], a: number, y: number, look: Look): V3 {
  const [, rx, rz, dz] = ringAt(rings, y);
  const x = Math.sin(a) * rx;
  const c = Math.cos(a);
  // The back of the skull is rounder and longer than the face.
  const back = c < 0 ? 1 + 0.1 * bump(y, 0.14, 0.07) : 1;
  return [x, y, dz + c * rz * back + (c > 0 ? relief(x, y, look) * Math.min(1, c * 2) : 0)];
}
function headGeo(rings: Ring[], look: Look): BufferGeometry {
  const cols = 46;
  const rows = 44;
  const pos: number[] = [];
  const idx: number[] = [];
  const y0 = rings[0][0];
  const y1 = rings[rings.length - 1][0];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++)
      pos.push(
        ...headAt(rings, (c / cols) * Math.PI * 2 - Math.PI, y0 + ((y1 - y0) * r) / rows, look),
      );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Anime light ignores small features: lean the normals towards a plain ball.
  const p = g.attributes['position'];
  const n = g.attributes['normal'];
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) / 0.1, (p.getY(i) - 0.09) / 0.22, p.getZ(i) / 0.11).normalize();
    v.multiplyScalar(0.72).add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.28));
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/* ---------- face: painted like a cel, open and closed eyes side by side ---------- */
const W = 512;
const H = 640;
const UNIT = W / 0.176;
const PX = (x: number) => (x + 0.088) * UNIT;
const PY = (y: number) => (0.16 - y) * UNIT;

function paintFace(look: Look): CanvasTexture {
  const canvas = document.createElement('canvas');
  const Q = 1.6;
  canvas.width = W * 2 * Q;
  canvas.height = H * Q;
  const g = canvas.getContext('2d')!;
  g.scale(Q, Q);
  for (const closed of [false, true]) {
    g.save();
    g.translate(closed ? W : 0, 0);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    drawFace(g, look, closed);
    g.restore();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

type Pt = [number, number];
/** Straight-edged shape: the shadows are cut hard, like ink on a page. */
function cut(g: CanvasRenderingContext2D, color: string, pts: Pt[]) {
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(PX(x), PY(y)) : g.moveTo(PX(x), PY(y))));
  g.fill();
}

/** Pixels per unit of the illustration, whose eyes are 8 units under its origin. */
const INKED = 1.95;

function drawFace(g: CanvasRenderingContext2D, look: Look, closed: boolean) {
  const girl = look.body === 'b';
  const dark = alpha(mix(shade(look.skin, 0.62), '#8a3a4c', 0.3), 0.6);

  // Jagged shadow of the fringe; none where the forehead is bare.
  const cutOf = CUTS[look.hair] ?? CUTS[0];
  const split = (FRINGE_CUTS[look.fringe ?? cutOf.fringe] ?? FRINGE_CUTS[0]).split;
  const teeth: Pt[] = [
    [-0.09, 0.165],
    [-0.09, 0.088],
  ];
  for (let i = 0; i <= 8; i++) {
    const x = -0.084 + i * 0.021;
    const open = split === undefined ? 0 : Math.max(0, 1 - Math.abs(x - split * 0.09) / 0.034);
    teeth.push([x, (i % 2 ? 0.116 : 0.088 + (i % 4) * 0.003) + open * 0.05]);
  }
  teeth.push([0.09, 0.088], [0.09, 0.165]);
  if (cutOf.flow === 'fall' || cutOf.flow === 'tie') cut(g, dark, teeth);
  const jaw = pick(JAW_SHAPES, look.jaw);
  const [plain, own] = [skull(girl), jawed(girl, look)];
  // The shadow keeps its place on the cheek when the jaw is wider or narrower.
  const fit = ([x, y]: Pt): Pt =>
    x < -0.08 ? [x, y] : [(x * ringAt(own, y)[1]) / ringAt(plain, y)[1], y];
  // One hard shadow from temple to chin, away from the light.
  cut(
    g,
    dark,
    (girl
      ? [
          [-0.09, 0.1],
          [-0.069, 0.07],
          [-0.066, 0.03],
          [-0.054, -0.008],
          [-0.03, -0.044],
          [-0.012, -0.062],
          [-0.09, -0.062],
        ]
      : [
          [-0.09, 0.11],
          [-0.066, 0.08],
          [-0.064, 0.036],
          [-0.052, 0.008],
          [-0.05, -0.02],
          [-0.03, -0.05],
          [-0.014, -0.062],
          [-0.09, -0.062],
        ]
    ).map((p) => fit(p as Pt)),
  );
  if (jaw.hollow)
    // On the lit side; the other one is already in the shade.
    cut(g, dark, [
      [0.088, 0.04],
      [0.044, -0.014],
      [0.088, 0.012],
    ]);
  if (jaw.cleft)
    cut(g, dark, [
      [-0.0014, girl ? -0.043 : -0.052],
      [0.0016, girl ? -0.043 : -0.052],
      [0.0008, -0.0595],
      [-0.0006, -0.0595],
    ]);
  g.save();
  g.translate(PX(0), PY(girl ? 0.058 : 0.062) - 10 * INKED);
  g.scale(INKED, INKED);
  paintFeatures(g, look, { turn: 0, closed, flip: true });
  g.restore();
}

/** A patch hugging the front of the skull, with the drawing projected flat onto it. */
function faceMesh(rig: Rig, look: Look, rings: Ring[]): Mesh {
  const cols = 56,
    rows = 60;
  const pos: number[] = [],
    uv: number[] = [],
    nor: number[] = [],
    idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const y = -0.058 + (r / rows) * 0.212;
    for (let c = 0; c <= cols; c++) {
      const a = ((c / cols) * 2 - 1) * 1.25;
      const [x, , z] = headAt(rings, a, y, look);
      pos.push(x + Math.sin(a) * 0.0014, y, z + Math.cos(a) * 0.0018);
      nor.push(Math.sin(a), 0, Math.cos(a));
      uv.push((x + 0.088) / 0.176, 1 - (0.16 - y) / 0.22);
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c,
        b = a + cols + 1;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const u = rig.skin.u;
  const map = paintFace(look);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...u, map: { value: map } },
    vertexShader: `varying vec2 vUv; varying vec3 vN,vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uKey,uFlashColor; uniform float uBlink,uFlash,uDissolve,uDim; varying vec2 vUv; varying vec3 vN,vW;
      ${NATURE_GLSL}
      void main(){ if(uDissolve>.12||vUv.x<0.||vUv.x>1.||vUv.y<0.||vUv.y>1.) discard;
        vec4 t=texture2D(map,vec2(vUv.x*.496+.002+uBlink*.5,vUv.y)); if(t.a<.01) discard;
        // The drawn shadow of the cheek goes away when the light is on that side.
        float k=dot(vN,normalize(uKey));
        if(vUv.y<.62) t.a*=1.-smoothstep(.62,.72,k)*(1.-smoothstep(.62,.7,t.a));
        // Saturated ink is the iris: push it over the bloom threshold.
        float sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b)); t.rgb*=1.+.55*smoothstep(.42,.7,sat);
        float l=smoothstep(-.15,.15,dot(vN,normalize(uKey)));
        gl_FragColor=vec4(mix(t.rgb*(mix(vec3(.78,.7,.82),vec3(1.),l)+lamps(vW,vN)*.5)*uDim,uFlashColor,uFlash),t.a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new Mesh(g, mat);
  m.renderOrder = 2;
  rig.skin.extra.push(mat, map);
  return m;
}

export function buildHead(rig: Rig, hero: Hero) {
  const look = faceOf(hero);
  const girl = look.body === 'b';
  const rings = jawed(girl, look);
  rig.add('head', headGeo(rings, look), { color: look.skin, kind: 'skin' });
  // Ear: a rolled rim around a darker shell, with a lobe.
  const ear = { p: [0.093, 0.045, -0.006] as V3, r: [-0.16, 0.42, -0.1] as V3 };
  const skin: Paint = { color: look.skin, kind: 'skin' };
  rig.pair(
    'head',
    loft(
      [
        [-0.024, 0.004, 0.008],
        [0.0, 0.007, 0.016],
        [0.028, 0.008, 0.022],
        [0.044, 0.004, 0.012],
      ],
      10,
      3,
    ),
    { color: shade(look.skin, 0.72), kind: 'skin', ink: false },
    ear,
  );
  rig.pair(
    'head',
    lock(
      [
        [0.002, -0.022, 0.004],
        [0.007, -0.02, -0.008],
        [0.013, 0.012, -0.023],
        [0.015, 0.04, -0.017],
        [0.012, 0.05, 0.003],
        [0.006, 0.036, 0.017],
        [0.003, 0.016, 0.014],
      ],
      0.0062,
      0.0055,
      18,
      6,
      0.55,
    ),
    skin,
    ear,
  );
  rig.bones['head'].add(faceMesh(rig, look, rings));
  buildHair(rig, hero, (x, y) => frontZ(rings, x, y));
}
