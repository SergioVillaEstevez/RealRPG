import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  Object3D,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three';
import type { MonsterId } from '../core/models';
import { NATURE_GLSL } from './nature';

/**
 * Monsters sculpted in one piece and painted, like the figure of the player. They are made by
 * `tools/forja`, over the bones that `monsters.ts` and company put up and move.
 */

type V3 = [number, number, number];
interface Info {
  lo: V3;
  span: V3;
  bones: string[];
  spec: Record<string, [number, number]>;
}
export interface Mould {
  name: string;
  info: Info;
  geometry: BufferGeometry;
  map: Texture;
}

/* ---------- loading ---------- */
const asked = new Map<string, Promise<Mould>>();
const here = new Map<string, Mould>();
/** Those that could not come, and when. */
const lost = new Map<string, number>();
export const mouldName = (id: MonsterId, boss: boolean) => (boss ? id + '-j' : id);

async function fetchMould(name: string): Promise<Mould> {
  const r = await fetch(`monstruos/${name}.bin`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const raw = await new Response(
    r.body!.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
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
  g.setAttribute('fx', new BufferAttribute(new Uint8Array(raw, at('fx'), n * 3), 3, true));
  g.setIndex(new BufferAttribute(new Uint16Array(raw, at('index'), info.spec['index'][1]), 1));
  const pic = new Blob([raw.slice(at('map'), at('map') + info.spec['map'][1])], {
    type: 'image/webp',
  });
  const map = new Texture(
    await createImageBitmap(pic, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
  );
  map.colorSpace = SRGBColorSpace;
  map.flipY = false;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  // Everyone of its kind shares it: nobody may throw it away.
  g.userData['lent'] = true;
  const mould = { name, info, geometry: g, map };
  here.set(name, mould);
  return mould;
}
function ask(name: string): Promise<Mould> {
  let p = asked.get(name);
  if (!p) {
    asked.set(name, (p = fetchMould(name)));
    // It can be asked for again later.
    p.catch(() => {
      asked.delete(name);
      lost.set(name, performance.now());
    });
  }
  return p;
}
/** Brings the figures of some monsters. It never fails, and does not wait forever. */
export async function bringMonsters(
  who: readonly (readonly [MonsterId, boolean])[],
  most = 6000,
): Promise<void> {
  await Promise.race([
    Promise.allSettled(who.map(([id, boss]) => ask(mouldName(id, boss)))),
    new Promise((r) => setTimeout(r, most)),
  ]);
}
/**
 * Whether it can be built already. When it is not here it is sent for; and if it cannot come, the
 * answer is yes too: there is a body of pieces for it.
 */
export function drawn(id: MonsterId, boss: boolean): boolean {
  const name = mouldName(id, boss);
  if (here.has(name)) return true;
  if (performance.now() - (lost.get(name) ?? -1e9) < 20_000) return true;
  void ask(name).catch(() => null);
  return false;
}
/** A view that closes gives back what they took on the graphics card; the next one asks again. */
export function restMoulds() {
  here.forEach((m) => {
    m.map.dispose();
    m.geometry.dispose();
  });
}
export const mouldOf = (id: MonsterId, boss: boolean) => here.get(mouldName(id, boss));

/* ---------- paint ---------- */
const VERT = /* glsl */ `
attribute vec3 fx;
uniform float uTime, uOutline, uWind;
varying vec3 vN, vW;
centroid varying vec2 vM;
varying float vMetal;
#include <skinning_pars_vertex>
void main() {
  vM = uv;
  vMetal = fx.x;
  if (uOutline > 0. && fx.z < .5) { gl_Position = vec4(0., 0., 2., 1.); return; }
  vec3 p = position;
  float s = fx.y;
  p.z -= s * (.5 + .5 * sin(uTime * 2.1 + p.y * 5. + p.x * 3.)) * (.10 + uWind * .5);
  p.x += s * sin(uTime * 1.6 + p.y * 6.) * .05;
  mat4 at = modelMatrix * bindMatrixInverse * (skinWeight.x * getBoneMatrix(skinIndex.x)
    + skinWeight.y * getBoneMatrix(skinIndex.y) + skinWeight.z * getBoneMatrix(skinIndex.z)
    + skinWeight.w * getBoneMatrix(skinIndex.w)) * bindMatrix;
  vec4 w = at * vec4(p, 1.);
  vN = normalize(mat3(at) * normal);
  // Line of constant weight on screen, whatever the size of the beast.
  if (uOutline > 0.) w.xyz += vN * uOutline * clamp(length(cameraPosition - w.xyz) * .27, .3, 2.2);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
${NATURE_GLSL}
uniform sampler2D uMap;
uniform vec3 uKey, uRimA, uRimB, uFlashColor, uFog, uHue, uTone;
uniform float uTime, uOutline, uFlash, uDissolve, uDim, uHaze, uHole, uGhost, uTinge, uShade, uFade;
varying vec3 vN, vW;
centroid varying vec2 vM;
varying float vMetal;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }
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
  vec3 base = tex.rgb;
  // What shines comes written in the transparency.
  float glow = clamp((1. - tex.a) * 1.4 - .03, 0., 1.);
  if (uOutline > 0.) {
    vec3 line = base * vec3(.19, .17, .2) + vec3(.004, .003, .01);
    if (uGhost > 0.) line = mix(line, uHue * .03, uGhost);
    gl_FragColor = vec4(mix(mix(line * uTone, uFlashColor, uFlash), uFog, haze), 1.);
    #include <colorspace_fragment>
    return;
  }
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN), key = normalize(uKey);
  if (dot(n, v) < 0.) n = -n;
  float d = dot(n, key), under = uShade > 0. ? shade(vW, uShade) : 0.;
  // The painting brings its own folds: what is added is one clean shadow with a coloured edge.
  float lit = smoothstep(-.1, .13, d);
  vec3 c = base * mix(vec3(.53, .5, .66), vec3(1.), lit);
  c += base * smoothstep(.1, 0., abs(d + .03)) * vec3(.07, 0., .03);
  c *= mix(.82, 1., smoothstep(-.8, -.4, d));
  float f = 1. - max(dot(n, v), 0.);
  // Sheen where the light brushes it, and the window of light of what is polished.
  c += base * .25 * f * f * lit;
  vec3 r = reflect(-v, n);
  float sky = r.y + r.x * .22;
  c += vMetal * lit * smoothstep(.78, .84, dot(r, key)) * (base * 1.4 + .05);
  c += vMetal * smoothstep(.02, .08, sky) * (1. - smoothstep(.1, .6, sky)) * (base * .9 + .02);
  c *= mix(1., mix(.62, 1., smoothstep(-.42, 0., sky)), vMetal);
  float rim = smoothstep(.62, .74, f + .06 * (1. - lit)) * smoothstep(.1, .45, abs(n.x));
  vec3 rc = mix(uRimA, uRimB, smoothstep(-.3, .3, n.x));
  c += rim * (base * .45 + rc * .09) * .7;
  c *= mix(vec3(1.), vec3(.56, .6, .76), under);
  vec3 glare = lamps(vW, n);
  c = c * uTone + base * glare * .8;
  c *= uDim * min(1., .85 / max(.001, max(c.r, max(c.g, c.b))));
  c = mix(c, base * (1.45 + .35 * sin(uTime * 2.6)) + .04, glow);
  float lum = dot(c, vec3(.3, .55, .15));
  c = mix(c, uHue * (.18 + lum * 1.5), uTinge * (1. - glow));
  // A shadow: ink inside, cold light on the edges and in the eyes.
  if (uGhost > 0.) {
    float smoke = .5 + .5 * sin(vW.y * 7. - uTime * 3. + vW.x * 4.);
    c = mix(c, uHue * (.035 + lum * .3 + (smoothstep(.45, .95, f) + glow * 1.5) * (.65 + .35 * smoke)), uGhost);
  }
  c = mix(c, uFlashColor, uFlash);
  gl_FragColor = vec4(mix(c, uFog, haze), 1.);
  #include <colorspace_fragment>
}`;

/** The two materials of a figure, over the list of values of its skin. */
export function coats(u: Record<string, { value: unknown }>, mould: Mould): ShaderMaterial[] {
  const uMap = { value: mould.map };
  return [0.003, 0].map(
    (line) =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: line ? BackSide : DoubleSide,
        polygonOffset: !!line,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 4,
        uniforms: { ...u, uMap, uOutline: { value: line } },
      }),
  );
}

/** Hangs it from the bones, that have to be at rest. */
export function dress(mould: Mould, bones: Record<string, Object3D>, coat: ShaderMaterial[]) {
  const { geometry, info } = mould;
  const list = info.bones.map((n) => bones[n]);
  const frame = new Skeleton(
    list as never[],
    list.map((b) => new Matrix4().copy(b.matrixWorld).invert()),
  );
  return coat.map((m, i) => {
    const mesh = new SkinnedMesh(geometry, m);
    mesh.bind(frame, new Matrix4());
    mesh.userData['ink'] = !i;
    mesh.userData['lent'] = true;
    // Room for any gesture, so that what is behind one's back is not drawn.
    const mid = new Vector3(...info.lo).addScaledVector(new Vector3(...info.span), 0.5);
    mesh.boundingSphere = new Sphere(mid, new Vector3(...info.span).length() * 0.95);
    return mesh;
  });
}
/** The same mesh, moved by other bones. */
export function redress(mesh: SkinnedMesh, bones: Record<string, Object3D>, names: string[]) {
  const old = mesh.skeleton;
  mesh.skeleton = new Skeleton(names.map((n) => bones[n]) as never[], old.boneInverses);
}
export const isSculpted = (o: Object3D): o is SkinnedMesh =>
  (o as Mesh).isMesh && !!(o as Mesh).geometry.userData['lent'];
