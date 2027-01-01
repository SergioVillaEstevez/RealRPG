import {
  BackSide,
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { Item, Kit, Look, Slot } from '../core/models';
import { buildOf, FLESH_GLSL, sculpt } from './flesh';
import { paletteOf } from './gear';
import { mix } from './ink';
import { GRAIN, Rig } from './kit';
import { Fingers } from './fingers';
import { riseOf } from './limbs';
import type { Fine } from './wear';
import { piecesFor } from '../core/figure';
import { WARRIORS } from './guise';
import { CEL_GLSL } from './cel';
import { HIDE_GLSL } from './hide';
import { reshaper } from './reshape';
import type { Warrior } from './smith';
import { bringMoves } from './moves';
import { DENT_GLSL, NATURE_GLSL } from './nature';
import { level } from './quality';
import { bracerOf, STRAPS } from './straps';
import { armourFor, forging, isFull, Mould, originOf } from './plate';

/**
 * Figures made of pieces from VRoid Studio: a body, a face and some hair that fit on each other.
 * They have no animations of their own. The bones of `hunter.ts` move, and these follow them.
 */

/** Letters of the pieces that each sex can wear. They are made by tools/vroid.py. */
export const SUITS: Record<Look['body'], { id: string; name: string }[]> = {
  a: [
    { id: 'c', name: 'Casaca' },
    { id: 'm', name: 'Jubón' },
    { id: 'o', name: 'Sayo' },
  ],
  b: [
    { id: 'a', name: 'Casaca clara' },
    { id: 'b', name: 'Jubón' },
    { id: 'n', name: 'Abrigo gótico' },
    { id: 'f', name: 'Hechicera' },
    { id: 'd', name: 'Uniforme' },
    { id: 'e', name: 'Vestido verde' },
    { id: 'g', name: 'Vestido rosa' },
    { id: 'h', name: 'Vestido blanco' },
  ],
};
export const FACES: Record<Look['body'], { id: string; name: string }[]> = {
  a: [
    { id: 'c', name: 'Serio' },
    { id: 'm', name: 'Fino' },
    { id: 'o', name: 'Noble' },
    { id: 'p', name: 'Tranquilo' },
  ],
  b: [
    { id: 'a', name: 'Serena' },
    { id: 'b', name: 'Viva' },
    { id: 'd', name: 'Decidida' },
    { id: 'e', name: 'Dulce' },
    { id: 'g', name: 'Tierna' },
    { id: 'h', name: 'Clara' },
    { id: 'i', name: 'Risueña' },
    { id: 'f', name: 'Mística' },
    { id: 'n', name: 'Elfa' },
  ],
};
// New ones go last: characters keep the position.
export const HAIRS = [
  { id: 'c', name: 'Corto desfilado' },
  { id: 'a', name: 'Media melena' },
  { id: 'b', name: 'Largo con lazos' },
  { id: 'm', name: 'Despeinado' },
  { id: 'o', name: 'Corto con mechón' },
  { id: 'd', name: 'Bob recto' },
  { id: 'e', name: 'Bob con moños' },
  { id: 'i', name: 'Largo liso' },
  { id: 'g', name: 'Coleta lateral' },
  { id: 'h', name: 'Coletas y orejas' },
  { id: 'f', name: 'Corto con cuernos' },
];
const pick = <T>(list: T[], i: number) => list[i] ?? list[0];
/** What goes under the plates, and the suit of a hero: the body of these, without their clothes. */
const UNDER = { a: 'cuerpo-o!', b: 'cuerpo-h!' };
const piecesOf = (body: Look['body'], kit: Kit) => ({
  body: 'cuerpo-' + pick(SUITS[body], kit.suit).id,
  face: 'cara-' + pick(FACES[body], kit.face).id,
  hair: 'pelo-' + pick(HAIRS, kit.hair).id,
});

/** Armour can be put on at any moment, so what goes under it comes too. */
const needs = (look: Look) =>
  [...Object.values(piecesOf(look.body, piecesFor(look))), UNDER[look.body]].map(
    (n) => n + tail(look),
  );
/** The same pieces with small paintings have another name. */
const tail = (look: Look) => (look.extra ? '~' : '');

type V3 = [number, number, number];
interface Info {
  spec: Record<string, [number, number]>;
  lo: V3;
  span: V3;
  bones: { n: string; p: number; at: V3 }[];
  /** Triangles that hide what is behind, and those that let it through. */
  runs: [number, number][];
  springs: { k: number; g: number; d: number; r: number; b: [number, number, number, number][] }[];
  balls: [number, number, number, number, number][];
  head: V3;
  flesh?: V3;
  /** Corners of the line where the face is sewn to the head, and how far the head goes up. */
  seam: [V3, V3];
  top: number;
}
interface Piece {
  info: Info;
  geometry: BufferGeometry;
  map: Texture;
  mask: Texture;
  /** How much light gets to each point; only bodies have it. */
  soft?: Texture;
}

/* ---------- loading ---------- */
const asked = new Map<string, Promise<Piece>>();
const here = new Map<string, Piece>();

async function painting(data: ArrayBuffer, color: boolean, small: boolean): Promise<Texture> {
  const blob = new Blob([data], { type: 'image/webp' });
  const size = small ? { resizeWidth: 1024, resizeQuality: 'medium' as const } : {};
  const t = new Texture(
    await createImageBitmap(blob, {
      ...size,
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    }),
  );
  if (color) t.colorSpace = SRGBColorSpace;
  t.flipY = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
/** Tells where a painting covers something: clothes bring pieces that nobody sees. */
function solid(map: Texture): (u: number, v: number) => boolean {
  const n = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(map.image as ImageBitmap, 0, 0, n, n);
  const { data } = g.getImageData(0, 0, n, n);
  const at = (x: number) => Math.min(n - 1, Math.max(0, Math.floor(x * n)));
  return (u, v) => data[(at(v) * n + at(u)) * 4 + 3] > 127;
}
/** Leaves only the body and what it has on its feet. */
function strip(g: BufferGeometry, info: Info) {
  const [what, pos, idx] = [g.attributes['what'], g.attributes['position'], g.index!];
  const boot = info.bones.find((b) => b.n === 'leftFoot')!.at[1] + 0.06;
  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const v = idx.getX(i);
    if (what.getX(v) !== 1 && (what.getX(v) === 7 || pos.getY(v) > boot)) continue;
    kept.push(v, idx.getX(i + 1), idx.getX(i + 2));
  }
  g.setIndex(new BufferAttribute(new Uint16Array(kept), 1));
  g.clearGroups();
  g.addGroup(0, kept.length, 0);
}
async function fetchPiece(id: string): Promise<Piece> {
  const half = id.endsWith('~');
  const bare = id.includes('!');
  const name = id.replace(/[!~]/g, '');
  const r = await fetch(`modelos/${name}.bin`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const raw = await r.arrayBuffer();
  const from = new DataView(raw).getUint32(0, true) + 4;
  const info: Info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, from - 4)));
  const at = (k: string) => from + info.spec[k][0];
  const n = info.spec['pos'][1] / 3;
  const g = new BufferGeometry();
  const small = new Uint16Array(raw, at('pos'), n * 3);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = info.lo[i % 3] + (small[i] / 65535) * info.span[i % 3];
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(raw, at('nor'), n * 3), 3, true));
  g.setAttribute('uv', new BufferAttribute(new Uint16Array(raw, at('uv'), n * 2), 2, true));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(raw, at('joint'), n * 4), 4));
  g.setAttribute(
    'skinWeight',
    new BufferAttribute(new Uint8Array(raw, at('weight'), n * 4), 4, true),
  );
  g.setAttribute('what', new BufferAttribute(new Uint8Array(raw, at('what'), n), 1));
  for (const k of ['blink', 'angry'])
    if (info.spec[k]) {
      const d = new Int16Array(raw, at(k), n * 3);
      g.setAttribute(
        k,
        new BufferAttribute(
          Float32Array.from(d, (v) => v / 100000),
          3,
        ),
      );
    }
  g.setIndex(new BufferAttribute(new Uint16Array(raw, at('index'), info.spec['index'][1]), 1));
  info.runs.forEach(([a, c], i) => c && g.addGroup(a, c, i));
  if (bare) strip(g, info);
  if (name.startsWith('cuerpo')) sculpt(g, info.bones, buildOf(bare ? name + '!' : name));
  const cut = (k: string) => raw.slice(at(k), at(k) + info.spec[k][1]);
  const paint = async () => {
    // The paintings are those of the one with clothes.
    if (bare) return ask(id.replace('!', ''));
    const [map, mask, soft] = await Promise.all([
      painting(cut('map'), true, half),
      painting(cut('mask'), false, half),
      info.spec['soft'] ? painting(cut('soft'), false, false) : undefined,
    ]);
    return { map, mask, soft };
  };
  const { map, mask, soft } = await paint();
  const piece = { info, geometry: g, map, mask, soft };
  here.set(id, piece);
  return piece;
}
function ask(name: string): Promise<Piece> {
  let p = asked.get(name);
  if (!p) {
    asked.set(name, (p = fetchPiece(name)));
    // It can be asked for again later.
    p.catch(() => asked.delete(name));
  }
  return p;
}
/** Brings what a look needs. False when it could not. */
export async function bring(look: Look): Promise<boolean> {
  // A bad connection deserves another try.
  for (const pause of [500, 1500, 0])
    try {
      await Promise.all([bringMoves(), ...needs(look).map(ask)]);
      return true;
    } catch {
      if (pause) await new Promise((r) => setTimeout(r, pause));
    }
  return false;
}
const sent = new Set<string>();
/** Whether it can be built, and if it can not, sends for what it needs. */
export function summon(look: Look): boolean {
  if (isHere(look)) return true;
  const key = needs(look).join();
  if (!sent.has(key)) {
    sent.add(key);
    void bring(look).then((ok) => setTimeout(() => sent.delete(key), ok ? 0 : 5000));
  }
  return false;
}
/** Whether it can be built right now. */
export const isHere = (look: Look) => needs(look).every((n) => here.has(n));

/* ---------- paint ---------- */
const VERT = /* glsl */ `
attribute float what;
#ifdef BODY
attribute vec4 brawn;
attribute vec2 breath;
uniform vec4 uFlex, uFrame, uReach, uCinch;
uniform float uPalm;
uniform float uBreath;
varying float vFold, vSuit;
varying vec3 vO;
#endif
uniform sampler2D uMask;
uniform float uOutline, uFace, uBlink, uFierce;
uniform vec2 uBrim;
#ifdef FACE
attribute vec3 blink, angry;
#endif
varying vec3 vN, vW;
centroid varying vec2 vM;
varying float vWhat, vHid;
varying vec3 vP;
#include <skinning_pars_vertex>
void main() {
  vM = uv;
  vWhat = what;
  // Under a helmet only the hair that comes out below is seen.
  vHid = position.y - uBrim.x;
  vP = position;
  vec3 p = position;
  #ifndef LOCKS
    // The painted roots stay well under whatever hair is worn.
    if (abs(what - 1.) < .1) p -= normal * .007 * texture2D(uMask, uv).r;
  #endif
  #ifdef BODY
    vO = normal;
    vSuit = breath.y;
    // What works swells, and the chest takes air.
    p += normal * (dot(brawn, uFlex) * .009 + breath.x * uBreath);
    // The cloth gathers where a limb bends.
    float x = abs(p.x);
    if (uCinch.w > 0.) {
      // A bracer gathers the sleeve that it holds.
      float in_ = smoothstep(uCinch.x - .035, uCinch.x, x) * (1. - smoothstep(uCinch.y, uCinch.y + .035, x));
      vec2 c = vec2(uCinch.w, uPalm * .8), r = p.yz - c;
      p.yz = c + r * mix(1., min(1., uCinch.z / max(length(r), .001)), in_ * step(uFrame.x, p.y));
    }
    vFold = p.y > uFrame.x && x > uReach.x
      ? (p.x > 0. ? uFlex.x : uFlex.y) * exp(-pow((x - uReach.y) / .062, 2.))
      : (p.x > 0. ? uFlex.z : uFlex.w) * exp(-pow((p.y - uFrame.z) / .085, 2.));
  #endif
  #ifdef LOCKS
    // Long hair falls over the cape.
    p.z -= .11 * smoothstep(0., .16, uBrim.y - p.y) * step(p.z, -.02);
  #endif
  #ifdef FACE
    p += blink * uBlink + angry * uFierce * (1. - uBlink);
  #endif
  mat4 sk = skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y)
    + skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w);
  mat4 m = modelMatrix * bindMatrixInverse * sk * bindMatrix;
  vec4 w = m * vec4(p, 1.);
  vN = normalize(mat3(m) * normal);
  if (uOutline > 0.) {
    // The features of the face are already drawn.
    if (uFace > .5 && abs(what - 1.) > .1) { gl_Position = vec4(0., 0., 2., 1.); return; }
    w.xyz += vN * uOutline * clamp(length(cameraPosition - w.xyz) * .27, .3, 2.2);
  }
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
${NATURE_GLSL}
${DENT_GLSL}
uniform sampler2D uMap, uMask;
uniform vec3 uKey, uRimA, uRimB, uFlashColor, uFog, uHue, uTone;
uniform vec3 uHair, uTip, uSkin, uFlesh, uIris;
uniform float uTime, uOutline, uFlash, uDissolve, uDim, uHaze, uHole, uGhost, uTinge, uShade, uFade;
uniform vec4 uCloth;
// Second colour of a tight suit, and whether it has a mark on the chest.
uniform vec4 uTrim;
// Light of the spirit that one has turned into, and what it is made of.
uniform vec4 uCurse;
uniform float uHeat;
// Second skin: up to where on the neck, from where the hands, and whether they have gloves.
uniform vec3 uWrap;
uniform float uFace, uLocks, uOver;
// A mask: its colour, and where the eyes are and how much they take.
uniform vec3 uVeil;
uniform vec4 uEyes;
varying vec3 vN, vW;
centroid varying vec2 vM;
varying float vWhat, vHid;
varying vec3 vP;
#ifdef BODY
varying float vFold, vSuit;
varying vec3 vO;
uniform sampler2D uSoft;
// How much sooner the small things go in a phone that has little to spare.
uniform float uFine;
${FLESH_GLSL}
#ifdef HIDE
${CEL_GLSL}
${HIDE_GLSL}
#endif
#endif
${GRAIN}
float h(vec3 p) { return fract(sin(dot(floor(p * 34.), vec3(12.99, 78.23, 37.72))) * 43758.5); }
// Things are eaten in grains; a shadow, in long tongues that go up.
float melt(vec3 p) {
  if (uGhost < .5) return h(p);
  vec3 q = p * vec3(7., 3.2, 7.) + sin(p.yzx * 5.) * .7;
  float n = sin(q.x + q.y) * sin(q.z - q.y * 1.3) + sin(q.x * 2.3 - q.z * 1.7 + q.y * 2.) * .5;
  return clamp(.5 + n * .33, .02, .99);
}
void main() {
  if (uFade < 1. && grain(gl_FragCoord.xy) >= uFade) discard;
  if (vHid > 0.) discard;
  float far = length(cameraPosition - vW) * uHaze;
  float haze = 1. - exp(-far * far);
  if (uHole > 0.) {
    vec3 e = (viewMatrix * vec4(vW, 1.)).xyz;
    if (-e.z < uHole - .7 && (length(e.xy) < 1.5 || -e.z < 1.4) && mod(gl_FragCoord.x + gl_FragCoord.y * 2., 5.) > .9) discard;
  }
  if (uDissolve > 0.) {
    float n = melt(vW);
    if (n < uDissolve) discard;
    if (n < uDissolve + .09) { gl_FragColor = vec4(uGhost > .5 ? uHue * 1.6 : uRimA * 3., 1.); return; }
  }
  vec4 tex = texture2D(uMap, vM);
  if (tex.a < (uOver > .5 ? .02 : .5)) discard;
  vec3 m = texture2D(uMask, vM).rgb;
  #ifdef BODY
  // The nape is shaved when nothing covers it.
  if (uCloth.a > 1.5 && m.r > .5 && vP.y < uFrame.y + .1) { m = vec3(0., 1., 0.); tex.rgb = uFlesh; }
  #endif
  // Hair and iris come in greys, with .214 as the middle one.
  float grey = tex.r / .214;
  float k = pow(grey, .82);
  vec3 lock = mix(uHair, uTip, uLocks > .5 ? smoothstep(.45, 1., vWhat / 255.) : 0.);
  lock = lock * min(k, 1.7) + (lock * .5 + .06) * max(0., k - 1.7);
  vec3 base = tex.rgb;
  if (uCloth.a > .5 && (uCloth.a > 1.5 || abs(vWhat - 7.) < .1) && uLocks < .5 && uFace < .5)
    base = uCloth.rgb * (.2 + .95 * sqrt(dot(tex.rgb, vec3(.3, .55, .15))));
  base = mix(base, lock, m.r);
  base = mix(base, min(tex.rgb / uFlesh, vec3(1.25)) * uSkin, m.g);
  base = mix(base, uIris * min(k, 2.2) + max(0., k - 1.5) * .12, m.b);
  if (uWrap.x > 0. && vP.y < uWrap.x && (m.g > .5 || uCloth.a > 1.5) && (uWrap.z > .5 || abs(vP.x) < uWrap.y)) {
    base = uCloth.rgb;
    m = vec3(0.);
  }
  if (uEyes.z > 0. && vWhat < 1.5) {
    vec2 q = vec2(abs(vP.x) - uEyes.x, vP.y - uEyes.y) / uEyes.zw;
    float wide = q.x > 0. ? 1.75 : 1.5, up = q.y - .3 * max(0., q.x) * q.x;
    float lens = 1. - pow(abs(q.x) / wide, 2.4) - pow(abs(up) / (1.75 - .25 * q.x), 2.);
    float bridge = min(1. - abs(vP.x) / uEyes.x, .62 - abs(q.y + .1));
    float veil = max(lens, bridge);
    if (veil > 0. && m.g > .5) {
      base = uVeil * (veil < .13 ? .35 : .8 + .35 * smoothstep(-1., 1.2, q.y));
      m = vec3(0.);
    }
  }
  bool hair = m.r > .5, skin = m.g > .5, eye = uFace > .5 && vWhat > 1.5;
  if (uOutline > 0.) {
    #ifdef HIDE
    base = uCloth.rgb;
    #endif
    vec3 line = base * (hair ? vec3(.2) : skin ? vec3(.34, .16, .16) : vec3(.18));
    gl_FragColor = vec4(mix(mix((line + vec3(.004, .003, .01)) * uTone, uFlashColor, uFlash), uFog, haze), 1.);
    #include <colorspace_fragment>
    return;
  }
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
  if (dot(n, v) < 0. && !eye) n = -n;
  vec3 whole = n;
  float groove = 1., gloss = 0., open = 1., oil = 0., ember = 0.;
  #ifdef BODY
  if (uCloth.a < 1.5) open = smoothstep(.04, .82, texture2D(uSoft, vM).r);
  if (skin) {
    // Painted by hand: muscles with their edge, colour in the joints and light on what stands out.
    float near = 1. - smoothstep(5., 15., length(cameraPosition - vW) * uFine);
    vec3 o = normalize(vO);
    base = mix(base, base * vec3(1.06, .80, .77), blushOf(vP, o) * .55);
    base *= .965 + .07 * texture2D(nMap, flat2(vP, o) * 2.3).r;
    // From afar nobody sees it, and it is not free.
    if (near > 0.) {
      vec2 body = brawnOf(vP, o);
      float strong = uReach.w * near;
      base *= mix(vec3(1.), vec3(.84, .62, .58), body.y * limbOf(vP) * .8 * strong);
      n = dent(n, vW, body.x, .013 * strong);
      oil = smoothstep(.45, .95, body.x) * near;
    }
  }
  if (!skin && !hair) {
    float away = length(cameraPosition - vW) * uFine;
    float near = 1. - smoothstep(3.5, 11., away), mid = 1. - smoothstep(14., 24., away);
    vec3 o = normalize(vO);
    vec2 q = flat2(vP, o);
    float relief = 0.;
    #ifdef HIDE
    if (true) {
      // Not a person: rock, ice, fur, shell, light or smoke.
      base = hideOf(vP, o, v, whole);
      ember = kindle;
    } else
    #endif
    if (uCloth.a > 1.5) {
      // A suit made to fight: tight over the muscles, in two colours with a line between them.
      vec2 body = brawnOf(vP, o), w = weave(q, 190.);
      vec4 cut = panels(vP, o);
      vec3 dusk = base * .3 + vec3(.004, .004, .009), line = vec3(.78, .53, .17);
      if (uTrim.a < .5) line = base * 1.7 + .02;
      base *= 1.1;
      base = mix(base, dusk, cut.x);
      base = mix(base, uTrim.rgb, cut.y);
      base = mix(base, line, max(cut.z, cut.w * uTrim.a));
      base *= mix(vec3(1.), vec3(.42, .4, .52), body.y * limbOf(vP) * .8 * mix(.5, 1., uReach.w));
      base *= 1. + (w.x - .5) * .3 * w.y;
      base *= .9 + .2 * texture2D(nMap, q * 3.1).r;
      relief = body.x * mix(.7, 2.1, uReach.w) + max(cut.z, cut.w * uTrim.a) * .35;
      gloss = .5 + .4 * cut.y;

      oil = smoothstep(.5, 1., body.x) * .8 * near;
    } else {
      // Cloth: its own threads, and the painted folds as real ones.
      float ink = dot(tex.rgb, vec3(.33)), bright = smoothstep(.04, .4, ink);
      // The folds that the painting has, brought out: what is darker than its surroundings goes down.
      float around = dot(textureLod(uMap, vM, 4.5).rgb, vec3(.33));
      float ply = clamp((ink + .012) / (around + .012), .5, 1.7);
      // Black cloth is never black: it is a dark colour that lets its folds be seen.
      base = mix(pow(base, vec3(.74)) * vec3(.86, .9, 1.08), base, smoothstep(.02, .22, ink));
      base *= mix(1., ply, .55);
      // Broad creases, that go down from where the cloth is held.
      vec3 fold = mid > 0. ? drape(vP, o) * mid : vec3(0.);
      base *= mix(vec3(1.), vec3(.66, .64, .78), fold.x);
      base += base * fold.y * .38;
      relief = ink * .3 + ply * .14 + fold.z * .9;
      float worn = texture2D(nMap, q * 2.7).r;
      base *= .88 + .24 * worn;
      vec2 w = vec2(.5);
      if (near > 0.) {
        w = weave(q, 250.);
        float fuzz = texture2D(nMap, q * 13.).g;
        relief += fuzz * .03 * near;
        base *= 1. + ((w.x - .5) * .22 * w.y + (fuzz - .5) * .16) * near;
      }
      base += (1. - bright) * vec3(.010, .011, .016) * (w.x * w.y + worn);
      gloss = .16;
    }
    // Wrinkles of the elbows and the knees, only while they are bent.
    float way = onArm(vP) ? abs(vP.x) : vP.y;
    if (vFold > .01) {
      float lines = sin(way * 230. + sin(q.y * 60. + q.x * 45.) * 1.3);
      relief += lines * vFold * .55;
      base *= 1. - vFold * .28 * smoothstep(.1, -.8, lines);
    }
    n = dent(n, vW, relief, .006 * near);
    groove = near;
  }
  #endif
  vec3 key = normalize(uKey);
  // Where little light gets, the shadow comes sooner.
  float d = dot(n, key) - (1. - open) * .55, under = uShade > 0. ? shade(vW, uShade) : 0.;
  // The paintings bring their own folds: what is added is one clean shadow with a coloured edge.
  float lit = skin ? smoothstep(-.1, .02, d) : smoothstep(-.12, .1, d);
  if (eye) lit = .75 + .25 * lit;
  vec3 dark = skin ? vec3(.82, .6, .6) : hair ? vec3(.56, .52, .68) : vec3(.55, .54, .68);
  vec3 c = base * mix(dark, vec3(1.), lit);
  float edge = smoothstep(.1, 0., abs(d + .04));
  if (!eye) c += base * edge * (skin ? vec3(.12, -.01, -.02) : vec3(.04, 0., .03));
  if (!skin && !eye) c *= mix(.84, 1., smoothstep(-.8, -.4, d));
  c *= mix(skin ? vec3(.86, .66, .64) : vec3(.5, .5, .64), vec3(1.), open);
  // Relief is seen in the light and in the shadow, as if somebody had shaded it with a brush.
  float brush = dot(n - whole, normalize(key + vec3(0., .7, 0.) + v * .3));
  c *= 1. + clamp(brush * (skin ? 1. : 1.5), -.38, .3);
  if (oil > 0.) c += base * vec3(.16, .13, .12) * oil * smoothstep(.8, .93, dot(n, normalize(v + key))) * lit;
  // The edges are those of the figure, not those of each thread.
  float f = 1. - max(dot(whole, v), 0.);
  if (hair) {
    // A ring of light that goes round the head as one looks.
    float band = dot(normalize(vec3(n.x * .3, n.y, n.z)), normalize(v + key));
    c += smoothstep(.86, .93, band) * lit * (.35 + .65 * clamp(grey, 0., 1.4)) * (base * .5 + .03);
  } else if (!skin && !eye) {
    // Sheen of the cloth where the light only brushes it.
    c += base * .22 * pow(f, 2.) * lit;
    // Leather shines in soft patches that slide over the muscles.
    float shine = pow(max(dot(n, normalize(v + key)), 0.), 22.);
    float sky = smoothstep(.15, .9, reflect(-v, n).y);
    c += gloss * groove * (shine * lit * (base * 1.6 + .045) + sky * (base * .5 + vec3(.008, .010, .016)));
  }
  if (!eye) {
    float rim = smoothstep(.62, .74, f + .06 * (1. - lit)) * smoothstep(.1, .45, abs(whole.x));
    vec3 rc = mix(uRimA, uRimB, smoothstep(-.3, .3, whole.x));
    c += rim * (skin ? base * .18 + rc * .06 : base * .4 + rc * .16) * .8;
  }
  #ifdef HIDE
  c = celOf(base, whole, v, key, uCurse.a == 3. || uCurse.a == 5. ? .7 : 0., uRimA);
  #endif
  c *= mix(vec3(1.), vec3(.56, .6, .76), under);
  vec3 glare = lamps(vW, n);
  c = c * uTone + base * glare * .8;
  c *= uDim * min(1., .84 / max(.001, max(c.r, max(c.g, c.b))));
  if (uCurse.a > .5) {
    float beat = .85 + .15 * sin(uTime * 2.4 + vP.y * 5.) + uHeat * .5;
    // Two flat tones here too: the colour outside, and nearly white inside.
    c = mix(c, mix(uCurse.rgb, pow(uCurse.rgb, vec3(.5)), step(.8, ember)) * beat, step(.4, ember));
  }
  float lum = dot(c, vec3(.3, .55, .15));
  c = mix(c, uHue * (.18 + lum * 1.5), uTinge);
  if (uGhost > 0.) {
    float seam = smoothstep(.45, .95, f) + (uFace > .5 && vWhat > 1.5 && vWhat < 2.5 ? 1.5 : 0.);
    float smoke = .5 + .5 * sin(vW.y * 7. - uTime * 3. + vW.x * 4.);
    c = mix(c, uHue * (.035 + lum * .30 + seam * (.65 + .35 * smoke)), uGhost);
  }
  c = mix(c, uFlashColor, uFlash);
  gl_FragColor = vec4(mix(c, uFog, haze), uOver > .5 ? tex.a : 1.);
  #include <colorspace_fragment>
}`;

/** Middle of the left eye and half its size, from what moves when it shuts. */
const seen = new WeakMap<BufferGeometry, Vector4>();
function eyesOf(g: BufferGeometry): Vector4 {
  const old = seen.get(g);
  if (old) return old;
  const [at, shut] = [g.getAttribute('position'), g.getAttribute('blink')];
  const lo = new Vector2(9, 9);
  const hi = new Vector2(-9, -9);
  for (let i = 0; i < at.count; i++) {
    if (at.getX(i) <= 0 || Math.abs(shut.getY(i)) < 0.004) continue;
    lo.set(Math.min(lo.x, at.getX(i)), Math.min(lo.y, at.getY(i)));
    hi.set(Math.max(hi.x, at.getX(i)), Math.max(hi.y, at.getY(i)));
  }
  const out = new Vector4(
    (lo.x + hi.x) / 2,
    (lo.y + hi.y) / 2,
    (hi.x - lo.x) / 2,
    (hi.y - lo.y) / 2,
  );
  seen.set(g, out);
  return out;
}

/* ---------- the figure ---------- */
/** One lock, ribbon or fold: where its tip is and where it was. */
interface Strand {
  bone: Bone;
  axis: Vector3;
  long: number;
  k: number;
  g: number;
  d: number;
  r: number;
  now: Vector3;
  old: Vector3;
  /** How far it can turn from its place, as a cosine. */
  most?: number;
}
const SIDES = [
  ['L', 'left', 1],
  ['R', 'right', -1],
] as const;
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const BENT = new Quaternion();
const NUDGE = new Quaternion();
/** From arms open to arms down. */
const DROP = { L: new Quaternion(), R: new Quaternion() };
DROP.L.setFromAxisAngle(Z, -Math.PI / 2);
DROP.R.setFromAxisAngle(Z, Math.PI / 2);
/** The hands of the old bones were turned forwards. */
const PALM = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2).invert();
/** What each copy keeps for itself, as in `Rig.twin`. */
const OWN = new Set(
  'uTime uWind uFlash uDissolve uBlink uGhost uHue uRimA uFierce uOutline uOver uFlex uBreath'.split(
    ' ',
  ),
);
const NONE = new Quaternion();

/** How much longer some bones are in who is played: tall because of the legs, with the same head. */
const LONG: [RegExp, number][] = [
  [/(Upper|Lower)Leg$/, 1.12],
  [/^(spine|chest|upperChest)$/, 1.04],
  [/(Upper|Lower)Arm$/, 1.05],
];
/** The cape grows with the back and the legs. */
const LONG_CLOTH = 1.09;
/** From how far the skin and the cloth are drawn in full, that depends on the quality chosen. */
const FINE = {
  get value() {
    return { baja: 3, media: 1.6, alta: 1, ultra: 0.8 }[level()];
  },
};
/** Passers-by have the build that they came with. */
const grows = (look: Look) => !look.extra || !!look.tall;
/** Makes something longer along the arm, or along the rest of the body. */
const stretch = (v: Vector3, k: number, arm: boolean) => (arm ? (v.x *= k) : (v.y *= k), v);
/** What takes the points of a bone to where it is, made longer from its joint on. */
const homeOf = (at: Vector3, k = 1, arm = false) =>
  new Matrix4()
    .makeScale(arm ? k : 1, arm ? 1 : k, 1)
    .multiply(new Matrix4().makeTranslation(-at.x, -at.y, -at.z));
const others = new Map<string, Piece>();
/** The same body with the measures of who it has turned into, and without what will not be seen. */
/** Makes little by little what takes longest of one of the warriors, so that it is ready to wear. */
export function* rousing(look: Look): Generator<void> {
  const who = WARRIORS.find((w) => w.id === look.guise);
  if (!who) return;
  const name = UNDER[look.body];
  const body = changed(here.get(name + tail(look))!, who);
  yield;
  const { bones } = body.info;
  const joint = (n: string) => new Vector3(...bones.find((b) => b.n === n)!.at);
  yield* forging({}, name, look.body === 'b', () => mouldOf(body, joint), -1, undefined, who);
}
const mouldOf = ({ geometry, info, map }: Piece, joint: (n: string) => Vector3) =>
  new Mould(geometry, info.bones.map((b) => b.n), joint, solid(map)); // prettier-ignore
function changed(p: Piece, who: Warrior): Piece {
  const old = others.get(who.id);
  if (old) return old;
  const home = new Map(p.info.bones.map((b) => [b.n, b.at]));
  const to = reshaper((n) => home.get(n)!, who.build);
  const geometry = p.geometry.clone();
  const at = geometry.attributes['position'] as BufferAttribute;
  // Its feet are its own.
  const boot = home.get('leftFoot')![1] + 0.03;
  const all = [...(geometry.index!.array as Uint16Array)];
  const kept: number[] = [];
  for (let i = 0; i < all.length; i += 3)
    if (Math.max(at.getY(all[i]), at.getY(all[i + 1]), at.getY(all[i + 2])) > boot)
      kept.push(all[i], all[i + 1], all[i + 2]);
  geometry.setIndex(kept);
  for (let i = 0; i < at.count; i++) at.setXYZ(i, ...to([at.getX(i), at.getY(i), at.getZ(i)]));
  const bones = p.info.bones.map((b) => ({ ...b, at: to(b.at) }));
  const made = { ...p, geometry, info: { ...p.info, bones, springs: [] } };
  others.set(who.id, made);
  return made;
}
export class Puppet {
  readonly group = new Group();
  private readonly bones: Record<string, Bone> = {};
  private readonly rest: Record<string, Vector3> = {};
  private readonly turn: Record<string, Quaternion> = {};
  private readonly spot: Record<string, Vector3> = {};
  private readonly strands: Strand[] = [];
  private readonly balls: { bone: Bone; at: Vector3; r: number }[] = [];
  private readonly made: ShaderMaterial[] = [];
  /** Plates between two bones: they turn only a part of what the second does. */
  private readonly loose: [Bone, Bone, number][] = [];
  private readonly mood = { value: 0 };
  /** How bent elbows and knees are, left and right, and the air in the chest. */
  private readonly flex = { value: new Vector4() };
  private readonly air = { value: 0 };
  /** From where to where on the forearm a bracer goes, how thick, and at what height the arm is. */
  private readonly cinch = { value: new Vector4(0, 0, 0, 0) };
  /** How tired it is, and where it goes in its breath. */
  private toil = 0;
  private lung = 0;
  fingers!: Fingers;
  /** Who it has turned into, if it is not itself. */
  readonly guise?: Warrior;
  /** What turns or floats by itself, and where it rests. */
  private readonly alive: Record<string, { bone: Bone; home: Vector3 }> = {};
  private readonly heat = { value: 0 };
  private age = Math.random() * 40;
  /** Which hands hold something. */
  readonly full = { L: false, R: false };
  /** Where each joint is once it has grown; `rest` is where the model was drawn. */
  private readonly grown: Record<string, Vector3> = {};
  /** How many times taller it is than the ones that do not grow. */
  readonly stature: number;
  /** From the size of the model to the one of the game. */
  private readonly size: number;
  /** From the middle of the legs to the joint of the hips. */
  private readonly sit: Vector3;
  private readonly was = new Vector3(1e9, 0, 0);

  constructor(
    private readonly rig: Rig,
    private readonly look: Look,
    /** Whether the weapon asks for both hands. */
    readonly both = false,
    private readonly equip: Partial<Record<Slot, Item>> = {},
  ) {
    const names = piecesOf(look.body, piecesFor(look));
    this.guise = WARRIORS.find((w) => w.id === look.guise);
    if (isFull(equip.pecho) || look.masked || this.guise) names.body = UNDER[look.body];
    const [plain, face, hair] = [names.body, names.face, names.hair].map((n) =>
      here.get(n + tail(look))!,
    );
    const body = this.guise ? changed(plain, this.guise) : plain;
    const { info } = body;
    info.bones.forEach((b) => {
      const bone = (this.bones[b.n] = new Bone());
      this.rest[b.n] = new Vector3(...b.at);
      bone.position.copy(this.rest[b.n]);
      if (b.p < 0) this.group.add(bone);
      else {
        const up = info.bones[b.p].n;
        this.reach(up, bone.position.sub(this.rest[up]));
        this.bones[up].add(bone);
      }
      const at = (this.grown[b.n] = bone.position.clone());
      if (b.p >= 0) at.add(this.grown[info.bones[b.p].n]);
    });
    const { rest, grown } = this;
    // The feet stay on the ground, and all the rest goes up.
    const rise = rest['leftFoot'].y - grown['leftFoot'].y;
    Object.values(grown).forEach((v) => (v.y += rise));
    const top = info.head[1] + info.top;
    this.stature = 1 + (grown['head'].y - rest['head'].y) / top;
    this.size = (look.body === 'b' ? 1.7 : 1.82) / top;
    this.group.scale.setScalar(this.size);
    const legs = rest['leftUpperLeg'].clone().add(rest['rightUpperLeg']).multiplyScalar(0.5);
    this.sit = rest['hips'].clone().sub(legs);

    this.dress(
      body,
      info.bones.map((b) => this.bones[b.n]),
      new Vector2(equip.casco || this.guise ? this.rest['head'].y - 0.01 : 9, -9),
    );
    this.hang(
      body,
      info.bones.map((b) => this.bones[b.n]),
      1,
    );
    for (const p of this.guise ? [] : [face, hair]) {
      // It is stretched until its seam falls on that of this head.
      const [mine, its] = [info.seam, p.info.seam];
      const seat = new Bone();
      const fit = [0, 1, 2].map((i) => (mine[1][i] - mine[0][i]) / (its[1][i] - its[0][i]));
      // Hair made for another head goes a little loose, so that nothing comes through.
      const loose = p === hair && names.hair.at(-1) !== names.body.at(-1) ? 1.035 : 1;
      const [sx, sy, sz] = fit.map((k) => k * loose);
      seat.scale.set(sx, sy, sz);
      // From the middle of the head, that is where it grows from.
      const mid = (s: [V3, V3], i: number) => (s[0][i] + s[1][i]) / 2;
      seat.position.set(0, mid(mine, 1) - mid(its, 1) * sy, mid(mine, 2) - mid(its, 2) * sz);
      const k = (sx + sy + sz) / 3;
      this.bones['head'].add(seat);
      const own = p.info.bones.map((b) => (b.n === 'head' ? seat : this.bones[b.n]));
      p.info.bones.forEach((b, i) => {
        if (own[i]) return;
        const up = p.info.bones[b.p];
        own[i] = new Bone();
        own[i].position.set(b.at[0] - up.at[0], b.at[1] - up.at[1], b.at[2] - up.at[2]);
        own[b.p].add(own[i]);
      });
      const locks = p === hair;
      const brim = new Vector2(
        !equip.casco ? 9 : locks && !equip.capa ? p.info.head[1] - 0.045 : -9,
        equip.capa ? p.info.head[1] - 0.06 : -9,
      );
      this.dress(p, own, brim);
      this.hang(p, own, k);
    }
    for (const [i, x, y, z, r] of info.balls) {
      const n = info.bones[i].n;
      this.balls.push({ bone: this.bones[n], at: this.reach(n, new Vector3(x, y, z)), r });
    }
    this.arm(names.body, body);
    this.lend();
    this.clench();
    rig.root.add(this.group);
  }

  /** How much longer a bone is: the neighbours do not grow. */
  private long(name: string) {
    return (grows(this.look) && LONG.find(([n]) => n.test(name))?.[1]) || 1;
  }
  /** Where something that hangs from a bone goes, when that bone is longer. */
  private reach(name: string, v: Vector3) {
    return stretch(v, this.long(name), name.endsWith('Arm'));
  }

  private dress(p: Piece, bones: Bone[], brim: Vector2) {
    const { look, rig, equip } = this;
    const { u } = rig.skin;
    const face = !!p.geometry.attributes['blink'];
    const flesh = p.info.flesh ?? [1, 1, 1];
    const suit = look.masked && look.hero;
    const { guise } = this;
    const full = isFull(equip.pecho) || !!suit || !!guise;
    const tone = suit
      ? suit.suit
      : guise
        ? guise.suit[0]
        : full
          ? mix(paletteOf(equip.pecho!).dark, paletteOf(equip.pecho!).cloth, 0.4)
          : look.cloth;
    const dye = new Color(tone ?? '#fff');
    const cloth = new Vector4(dye.r, dye.g, dye.b, full ? 2 : tone ? 1 : 0);
    const second = new Color(
      suit
        ? suit.cape
        : guise
          ? guise.suit[1]
          : full
            ? mix(paletteOf(equip.pecho!).dark, '#08080c', 0.35)
            : '#000',
    );
    const trim = new Vector4(second.r, second.g, second.b, suit || guise ? 1 : 0);
    const curse = new Color(guise?.glow ?? '#000');
    const wrap = new Vector3(
      full && p.info.flesh && !face ? this.rest['neck'].y + (equip.casco ? 1 : 0.035) : 0,
      this.rest['leftHand'].x - 0.01,
      equip.guantes || suit || guise ? 1 : 0,
    );
    if (guise) wrap.x = 99;
    const uniforms = {
      ...u,
      uFierce: this.mood,
      uMap: { value: p.map },
      uMask: { value: p.mask },
      uSoft: { value: p.soft ?? null },
      uHair: { value: new Color(look.hairColor) },
      uTip: { value: new Color(look.hairTip ?? look.hairColor) },
      uSkin: { value: new Color(look.skin) },
      uFlesh: { value: new Color().setRGB(flesh[0], flesh[1], flesh[2], SRGBColorSpace) },
      uIris: { value: new Color(look.eyes ?? look.aura) },
      uCloth: { value: cloth },
      uFace: { value: face ? 1 : 0 },
      uBrim: { value: brim },
      uVeil: { value: new Color(suit ? suit.mask : '#000') },
      uEyes: { value: suit && face ? eyesOf(p.geometry) : new Vector4() },
      uWrap: { value: wrap },
      uTrim: { value: trim },
      uLocks: { value: p.info.flesh ? 0 : 1 },
      uFlex: this.flex,
      uBreath: this.air,
      uFrame: {
        value: new Vector4(
          ...['hips', 'neck', 'leftLowerLeg', 'leftFoot'].map((n) => this.rest[n].y),
        ),
      },
      uCinch: this.cinch,
      uCurse: { value: new Vector4(curse.r, curse.g, curse.b, guise ? guise.hide : 0) },
      uHeat: this.heat,
      uFine: FINE,
      uPalm: { value: this.rest['leftHand'].z },
      uReach: {
        value: new Vector4(
          ...['leftUpperArm', 'leftLowerArm', 'leftHand'].map((n) => this.rest[n].x),
          look.body === 'b' ? 0.45 : 1,
        ),
      },
    };
    const make = (o: { over?: boolean; line?: number }) => {
      const m = new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        defines: face
          ? { FACE: '' }
          : p.info.flesh
            ? { BODY: '', ...(guise && { HIDE: '' }) }
            : { LOCKS: '' },
        side: o.line ? BackSide : DoubleSide,
        transparent: !!o.over,
        depthWrite: !o.over,
        polygonOffset: !!o.line || !!o.over,
        polygonOffsetFactor: o.line ? 2 : -1,
        polygonOffsetUnits: o.line ? 4 : -2,
        uniforms: {
          ...uniforms,
          uOutline: { value: o.line ?? 0 },
          uOver: { value: o.over ? 1 : 0 },
        },
      });
      this.made.push(m);
      rig.skin.extra.push(m);
      return m;
    };
    const bind = bones.map((_, i) => {
      const { n, at } = p.info.bones[i];
      return homeOf(new Vector3(...at), this.long(n), n.endsWith('Arm'));
    });
    const frame = new Skeleton(bones, bind);
    const add = (m: ShaderMaterial | ShaderMaterial[], ink: boolean) => {
      const mesh = new SkinnedMesh(p.geometry, m);
      mesh.bind(frame, new Matrix4());
      mesh.frustumCulled = false;
      mesh.userData['ink'] = ink;
      this.group.add(mesh);
    };
    add([make({}), make({ over: true })], false);
    // The second half, what lets the skin through, has no line.
    const none = new ShaderMaterial({ visible: false });
    this.made.push(none);
    add([make({ line: guise ? 0.0046 : look.body === 'b' ? 0.0026 : 0.003 }), none], true);
  }
  /** Plates and cape, over the body and with the materials of the rest of the game. */
  private arm(name: string, body: Piece) {
    const { rig, look, equip } = this;
    const { info, geometry } = body;
    const joint = (n: string) => this.rest[n].clone();
    // Neither the neighbours nor who hides in a suit wear straps.
    const gear = grows(look) && !look.masked ? (piecesFor(look).gear ?? 0) : -1;
    const set = armourFor(
      equip,
      name,
      look.body === 'b',
      () => mouldOf(body, joint),
      gear,
      look.masked ? look.hero : undefined,
      this.guise,
    );
    if (STRAPS[gear]?.of && !equip.guantes && !isFull(equip.pecho)) {
      const { mid, half, most } = bracerOf(look.body === 'b');
      const [el, wr] = [joint('leftLowerArm'), joint('leftHand')];
      const x = (k: number) => el.x + (wr.x - el.x) * (mid + half * k);
      this.cinch.value.set(x(-1), x(1), most - 0.002, (el.y + wr.y) / 2);
    }
    if (!set) return;
    const seats = set.seats.map((s, i) => {
      const seat = new Bone();
      this.reach(s.bone, seat.position.copy(set.homes[i]).sub(joint(s.bone)));
      this.bones[s.bone].add(seat);
      if (s.half) this.loose.push([seat, this.bones[s.half[0]], s.half[1]]);
      if (s.bone === 'head' && this.guise) seat.scale.setScalar(this.guise.build.head);
      if (s.at) this.alive[s.name] = { bone: seat, home: seat.position.clone() };
      return seat;
    });
    const threads: Bone[] = [];
    const cloth = grows(look) ? LONG_CLOTH : 1;
    for (const { up, at, way, give } of set.joints) {
      const bone = new Bone();
      const over = typeof up === 'string';
      bone.position.copy(at).sub(over ? joint(up) : set.joints[up].at);
      if (over) this.reach(up, bone.position);
      else stretch(bone.position, cloth, false);
      (over ? this.bones[up] : threads[up]).add(bone);
      threads.push(bone);
      const far = stretch(way.clone(), cloth, false);
      this.strands.push({
        bone,
        axis: far.clone().normalize(),
        long: far.length(),
        k: 1.1,
        g: 0.5,
        d: 0.36,
        most: over ? 0.8 : 0.93,
        ...give,
        r: 0.02,
        now: new Vector3(),
        old: new Vector3(),
      });
    }
    const frame = new Skeleton(
      [...seats, ...threads],
      [
        ...set.seats.map((s, i) =>
          homeOf(set.homes[i], s.at ? 1 : this.long(s.bone), s.bone.endsWith('Arm')),
        ),
        ...set.joints.map((j) => homeOf(j.at, cloth)),
      ],
    );
    for (const like of [rig.skin.fill, rig.skin.ink]) {
      const m = new ShaderMaterial({
        vertexShader: like.vertexShader,
        fragmentShader: like.fragmentShader,
        defines: { PLATED: '', ...(this.guise && { CEL: '' }) },
        side: like.side,
        polygonOffset: like.polygonOffset,
        polygonOffsetFactor: like.polygonOffsetFactor,
        polygonOffsetUnits: like.polygonOffsetUnits,
        uniforms: {
          ...rig.skin.u,
          uOutline: { value: like === rig.skin.ink ? (this.guise ? 0.0044 : 0.0028) : 0 },
          uMap: { value: set.map },
          uMapSize: { value: set.size },
        },
      });
      this.made.push(m);
      rig.skin.extra.push(m);
      const mesh = new SkinnedMesh(set.geometry, m);
      mesh.bind(frame, new Matrix4());
      mesh.frustumCulled = false;
      mesh.userData['ink'] = like === rig.skin.ink;
      this.group.add(mesh);
    }
    // Fire, light and smoke: each with a material of its own, on the bone that it comes out of.
    if (!this.guise) return;
    const mould = new Mould(geometry, info.bones.map((b) => b.n), joint, solid(body.map)); // prettier-ignore
    for (const { seat, geometry: shape, material } of this.guise.lights(mould)) {
      const i = set.seats.findIndex((s) => s.name === seat);
      Object.assign(material.uniforms, {
        uTime: rig.skin.u.uTime,
        uFade: rig.skin.u.uFade,
        uDissolve: rig.skin.u.uDissolve,
        uHeat: this.heat,
      });
      const mesh = new Mesh(shape, material);
      mesh.position.copy(set.homes[i]).negate();
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      mesh.userData['ink'] = true;
      seats[i].add(mesh);
      this.made.push(material);
    }
  }
  private hang(p: Piece, bones: Bone[], scale: number) {
    for (const s of p.info.springs)
      for (const [i, x, y, z] of s.b) {
        const axis = new Vector3(x, y, z);
        const long = axis.length() * scale;
        this.strands.push({
          bone: bones[i],
          axis: axis.normalize(),
          long,
          k: s.k,
          g: s.g,
          d: s.d,
          r: s.r * scale,
          now: new Vector3(),
          old: new Vector3(),
        });
      }
  }
  /** Gives its measures to the bones that move it, so that feet and weapons are where they are seen. */
  private lend() {
    this.fingers = new Fingers(this.bones, this.rest, this.size);
    const { grown, size, rig } = this;
    const b = rig.bones;
    const at = (n: string) => grown[n].clone().multiplyScalar(size);
    const y = at('leftUpperLeg').y + 0.02;
    rig.rest['bodyPos'] = [0, y, 0];
    b['body'].position.y = y;
    b['head'].scale.setScalar(1);
    b['head'].position.copy(at('head')).y -= y + b['torso'].position.y;
    for (const [s, n] of SIDES) {
      const leg = at(n + 'UpperLeg');
      const [knee, foot] = [at(n + 'LowerLeg'), at(n + 'Foot')];
      b['thigh' + s].position.x = leg.x;
      b['shin' + s].position.set(knee.x - leg.x, knee.y - leg.y, 0);
      // The old soles were six centimetres below the ankle.
      b['foot' + s].position.y = foot.y - knee.y - (foot.y - 0.06);
      const [arm, fore, hand] = [at(n + 'UpperArm'), at(n + 'LowerArm'), at(n + 'Hand')];
      b['arm' + s].position.set(arm.x, arm.y - y - b['torso'].position.y, arm.z);
      b['fore' + s].position.set(0, -arm.distanceTo(fore), 0);
      b['hand' + s].position.set(0, -fore.distanceTo(hand), 0);
      const held = b['arms' + s];
      if (!held) continue;
      const palm = (held.userData['palm'] = this.fingers.palm[s]);
      held.position.set(palm.x, palm.z + riseOf(held), -palm.y);
    }
  }
  /** Closes the fingers around what they hold, or lets them rest. */
  private clench(loose = false) {
    const holds = (n: string) => !!this.rig.bones[n]?.children.length;
    const bow = !!this.rig.bones['string'];
    for (const [s] of SIDES) {
      const has =
        (!loose && holds('arms' + s) && !(bow && s === 'R')) ||
        (s === 'L' && ((this.both && !loose) || holds('shield')));
      this.full[s] = has || this.box;
      const how = has ? 'agarra' : this.box ? 'puno' : 'suelta';
      this.fingers.take(s, how, bow ? 0.02 : undefined);
    }
  }

  /** Lets go of the weapon, or takes it again. */
  grasp(away: boolean) {
    this.slack = away;
    this.clench(away);
  }
  private slack = false;
  private box = false;
  /** With nothing in its hands it closes them to fight, or to fly. */
  spar(on: boolean, soars = false) {
    const { bones } = this.rig;
    on &&= !this.slack && !['armsL', 'armsR'].some((n) => bones[n]?.children.length);
    on ||= soars && this.slack;
    if (on === this.box) return;
    this.box = on;
    this.clench(this.slack);
  }

  /* ---------- moving ---------- */
  private set(name: string, up: string | null, q: Quaternion) {
    const bone = this.bones[name];
    if (!bone) return;
    const t = (this.turn[name] ??= new Quaternion());
    const p = (this.spot[name] ??= new Vector3());
    t.copy(q);
    if (!up) return;
    const above = this.turn[up];
    bone.quaternion.copy(above).invert().multiply(q);
    p.copy(bone.position).applyQuaternion(above).add(this.spot[up]);
  }
  /** Takes the pose of the other bones. */
  follow(dt: number, fierce: boolean, wrist: { L?: Quaternion; R?: Quaternion } = {}, fine?: Fine) {
    const b = this.rig.bones;
    const hip = q1.copy(b['body'].quaternion);
    const chest = q2.copy(hip).multiply(b['torso'].quaternion);
    const head = q3.copy(chest).multiply(b['head'].quaternion);
    this.mood.value += ((fierce ? 0.85 : 0) - this.mood.value) * Math.min(1, dt * 9);

    // Muscles take a moment to tighten, and longer to let go.
    const bent = (n: string, most: number) =>
      Math.min(1, Math.max(0, Math.abs(b[n].rotation.x) - 0.25) / most);
    const goal = [bent('foreL', 1.5), bent('foreR', 1.5), bent('shinL', 1.3), bent('shinR', 1.3)];
    const flex = this.flex.value.toArray();
    this.flex.value.fromArray(
      goal.map((g, i) => flex[i] + (g - flex[i]) * Math.min(1, dt * (g > flex[i] ? 16 : 7))),
    );
    this.toil += ((fierce ? 1 : 0) - this.toil) * Math.min(1, dt * (fierce ? 1.2 : 0.16));
    this.lung += dt * (1.7 + 2.6 * this.toil);
    this.air.value = Math.sin(this.lung) * (0.0035 + 0.0035 * this.toil);

    const root = this.bones['hips'];
    this.set('hips', null, hip);
    root.quaternion.copy(hip);
    root.position
      .copy(v1.set(0, -0.02, 0).applyQuaternion(hip).add(b['body'].position))
      .divideScalar(this.size)
      .add(v2.copy(this.sit).applyQuaternion(hip));
    (this.spot['hips'] ??= new Vector3()).copy(root.position);
    // One bend of the old back is shared between three.
    this.set('spine', 'hips', fine?.spine ?? q4.copy(hip).slerp(chest, 0.34));
    if (this.guise) {
      // It bends forward from the waist, and keeps looking ahead.
      const bent = BENT.setFromAxisAngle(X, this.guise.build.hunch);
      chest.multiply(bent);
    }
    this.set('chest', 'spine', fine?.chest ?? q4.copy(hip).slerp(chest, 0.7));
    const top = this.bones['upperChest'] ? 'upperChest' : 'chest';
    this.set(top, top === 'chest' ? 'spine' : 'chest', chest);
    this.set('neck', top, fine?.neck ?? q4.copy(chest).slerp(head, 0.45));
    this.set('head', 'neck', head);
    for (const [s, n, side] of SIDES) {
      const arm = q4.copy(chest).multiply(b['arm' + s].quaternion);
      // The shoulder goes up with an arm that is raised.
      const lift = Math.max(0, v1.set(0, -1, 0).applyQuaternion(b['arm' + s].quaternion).y + 0.15);
      // And forth or back with one that is thrown or drawn.
      const reach = Math.max(
        -0.7,
        Math.min(1, v1.set(0, -1, 0).applyQuaternion(b['arm' + s].quaternion).z),
      );
      q5.setFromAxisAngle(Y, -side * reach * 0.34);
      q5.multiply(NUDGE.setFromAxisAngle(Z, side * lift * 0.42)).premultiply(chest);
      this.set(n + 'Shoulder', top, fine?.[`collar${s}`] ?? q5);
      this.set(n + 'UpperArm', n + 'Shoulder', q5.copy(arm).multiply(DROP[s]));
      // The weapon goes with the arm that is seen.
      b['arm' + s].position
        .copy(this.spot[n + 'UpperArm'])
        .multiplyScalar(this.size)
        .sub(b['body'].position)
        .applyQuaternion(q5.copy(hip).invert())
        .sub(b['torso'].position)
        .applyQuaternion(q5.copy(b['torso'].quaternion).invert());
      arm.multiply(b['fore' + s].quaternion);
      this.set(n + 'LowerArm', n + 'UpperArm', q5.copy(arm).multiply(DROP[s]));
      // A hand with nothing in it hardly bends.
      if (wrist[s]) q5.copy(wrist[s]);
      else q5.copy(b['hand' + s].quaternion).multiply(PALM);
      if (!this.full[s] && !fine) q5.slerp(NONE, 0.7);
      arm.multiply(q5);
      this.set(n + 'Hand', n + 'LowerArm', q5.copy(arm).multiply(DROP[s]));
      const leg = q4.copy(hip).multiply(b['thigh' + s].quaternion);
      this.set(n + 'UpperLeg', 'hips', leg);
      this.set(n + 'LowerLeg', n + 'UpperLeg', leg.multiply(b['shin' + s].quaternion));
      this.set(n + 'Foot', n + 'LowerLeg', leg.multiply(b['foot' + s].quaternion));
      this.bones[n + 'Toes']?.quaternion.copy(fine?.[`toes${s}`] ?? NONE);
    }
    this.age += dt;
    this.heat.value += ((fierce ? 1 : 0) - this.heat.value) * Math.min(1, dt * 6);
    const { hover } = this.guise ?? {};
    if (hover) this.group.position.y = hover + Math.sin(this.age * 1.7) * 0.035;
    this.guise?.live?.(this.alive, this.age, this.heat.value);
    for (const [seat, bone, k] of this.loose) seat.quaternion.copy(NONE).slerp(bone.quaternion, k);
    this.fingers.update(dt);
    this.sway(Math.min(dt, 0.034));
  }
  /** Hair and cloth: each tip wants to go on where it was going. */
  private sway(dt: number) {
    const { root } = this.rig;
    root.updateWorldMatrix(true, true);
    const scale = root.getWorldScale(v1).x * this.size;
    root.getWorldPosition(v1);
    const fresh = v1.distanceTo(this.was) > 2.5;
    this.was.copy(v1);
    const balls = this.balls.map((s) => ({
      at: s.at.clone().applyMatrix4(s.bone.matrixWorld),
      r: s.r * scale,
    }));
    for (const s of this.strands) {
      const up = s.bone.parent!;
      const at = v1.copy(s.bone.position).applyMatrix4(up.matrixWorld);
      up.getWorldQuaternion(q1);
      const way = v2.copy(s.axis).applyQuaternion(q1);
      const long = s.long * scale;
      if (fresh) {
        s.now.copy(at).addScaledVector(way, long);
        s.old.copy(s.now);
      }
      if (dt > 0) {
        const next = v3
          .copy(s.now)
          .add(
            v4
              .copy(s.now)
              .sub(s.old)
              .multiplyScalar(1 - s.d),
          )
          .addScaledVector(way, s.k * dt * scale);
        next.y -= (s.g * 0.6 + 0.05) * dt * scale;
        next.sub(at).setLength(long).add(at);
        for (const c of balls) {
          const r = c.r + s.r * scale;
          if (next.distanceToSquared(c.at) >= r * r) continue;
          next.sub(c.at).setLength(r).add(c.at);
          next.sub(at).setLength(long).add(at);
        }
        if (s.most) {
          const to = next.sub(at).normalize();
          const c = to.dot(way);
          // Back to the edge of the cone where it can be.
          if (c < s.most) {
            to.addScaledVector(way, -c).normalize();
            to.multiplyScalar(Math.sqrt(1 - s.most ** 2)).addScaledVector(way, s.most);
          }
          next.setLength(long).add(at);
        }
        s.old.copy(s.now);
        s.now.copy(next);
      }
      const to = v3.copy(s.now).sub(at).applyQuaternion(q1.invert()).normalize();
      s.bone.quaternion.setFromUnitVectors(s.axis, to);
      s.bone.updateMatrix();
      s.bone.matrixWorld.multiplyMatrices(up.matrixWorld, s.bone.matrix);
    }
  }
  /** Another one like this, for bones that are a copy of its own. */
  twin(rig: Rig): Puppet {
    const p = new Puppet(rig, this.look, this.both, this.equip);
    // It stands in the same air and light, but shines and fades on its own.
    p.made.forEach((m, i) => {
      const from = this.made[i].uniforms;
      for (const k in from) if (!OWN.has(k)) m.uniforms[k] = from[k];
    });
    return p;
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => (o as SkinnedMesh).skeleton?.dispose());
    this.made.forEach((m) => m.dispose());
  }
}
const [q1, q2, q3, q4, q5] = Array.from({ length: 5 }, () => new Quaternion());
const [v1, v2, v3, v4] = Array.from({ length: 4 }, () => new Vector3());
