import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { STYLES, Style, SURE, tonesOf, TONES } from './fx';
import { sow } from './nature';

/** What shines, burns or smokes on somebody, and the seat that it goes with. */
export interface Light {
  seat: string;
  geometry: BufferGeometry;
  material: ShaderMaterial;
}
const make = (style: Style, vertexShader: string, fragmentShader: string, more = {}) =>
  new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      ...tonesOf('#ffffff', style),
      nMap: sow().nMap,
      e: { value: STYLES.indexOf(style) },
      seed: { value: Math.random() * 9 },
      ...more,
    },
    vertexShader: 'uniform float uTime, uHeat, seed;\n' + vertexShader,
    fragmentShader: `uniform sampler2D nMap; ${TONES} ${SURE}
uniform float uTime, uFade, uDissolve, uHeat, seed;
${fragmentShader}`,
  });

/**
 * A tongue of the element along a curve: flat, always facing the eye, and alive. Fire climbs, smoke
 * drags itself, and a bolt jumps from one end to the other.
 */
export function tongue(
  seat: string,
  points: Vector3[],
  width: number,
  style: Style,
  how: { root?: number; wave?: number; pace?: number; thin?: number } = {},
): Light {
  // prettier-ignore
  const curve = new CatmullRomCurve3(points);
  const n = 18;
  const pos: number[] = [];
  const way: number[] = [];
  const own: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [p, t] = [curve.getPoint(i / n), curve.getTangent(i / n)];
    for (const s of [-1, 1]) {
      pos.push(p.x, p.y, p.z);
      way.push(t.x, t.y, t.z);
      own.push(s, i / n);
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('way', new BufferAttribute(new Float32Array(way), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(own), 2));
  geometry.setIndex(idx);
  const material = make(
    style,
    `attribute vec3 way; varying vec2 p; uniform float wide, wave;
void main(){
  p = uv; float t = uTime * 2.2 + seed * 7.;
  vec3 q = position + vec3(sin(t + uv.y * 5.), 0., cos(t * .8 + uv.y * 4.)) * wave * uv.y * uv.y;
  vec3 o = (modelMatrix * vec4(q, 1.)).xyz, axis = normalize(mat3(modelMatrix) * way);
  vec3 side = cross(axis, cameraPosition - o); side /= max(length(side), 1e-4);
  gl_Position = projectionMatrix * viewMatrix * vec4(o + side * uv.x * wide * (1. + .35 * uHeat) * length(modelMatrix[1].xyz), 1.);
}`,
    `varying vec2 p; uniform float span, root, pace, thin;
void main(){
  float t = uTime * pace + seed, x = p.x, y = p.y * span, far = abs(x), s, a;
  float n = tx(vec2(x * .16 + seed, y * .55 - t * .55)) * .66 + tx(vec2(x * .34 - seed, y * 1.25 - t * 1.05)) * .34;
  vec3 o;
  if (e == 3) {
    // Two bolts that never stay where they are.
    s = -1.;
    for (int i = 0; i < 2; i++) {
      float j = float(i), beat = floor(t * (11. + j * 4.)), c = y * (15. + 7. * j);
      float a0 = h2(vec2(floor(c), beat + j)) - .5, b0 = h2(vec2(floor(c) + 1., beat + j)) - .5;
      float line = mix(a0, b0, fract(c)) * 1.1, on = step(.25, h2(vec2(beat, j + seed)));
      s = max(s, on * (thin * (1.1 - .7 * p.y) - abs(x - line)) + on - 1.);
    }
    a = cutout(s * 2.); o = mix(cB, cD, smoothstep(0., thin * .7, s)); a *= smoothstep(1., .9, p.y);
  } else {
    float body = smoothstep(0., .10, p.y + root) * (1. - p.y);
    s = body * 1.05 + (n - .55) * (.9 + 1.1 * p.y) - far * (.75 + .5 * p.y) - .05;
    s = min(s, (1. - far) * 1.6);
    a = cutout(s * .5);
    if (e == 6) { o = mix(cB * .8, vec3(.012, .004, .03), smoothstep(.03, .12, s)); a *= .92 * (1. - .6 * p.y); }
    else { o = ramp(.1 + s * 1.05); a *= mix(.9, 1., smoothstep(.0, .3, s)); }
  }
  a *= uFade * (1. - uDissolve);
  if (a < .004) discard;
  gl_FragColor = vec4(o * a, a * .95);
}`,
    {
      wide: { value: width },
      wave: { value: how.wave ?? 0.03 },
      span: { value: curve.getLength() * 2.4 },
      root: { value: how.root ?? 0 },
      pace: { value: how.pace ?? 1 },
      thin: { value: how.thin ?? 0.14 },
    },
  );
  return { seat, geometry, material };
}

/** Something drawn with light on a plate of air: a seal, a crown, the feathers of a wing. */
export function drawn(
  seat: string,
  geometry: BufferGeometry,
  style: Style,
  size: [number, number],
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  shine = 1.15,
): Light {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  draw(canvas.getContext('2d')!, ...size);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const material = make(
    style,
    `varying vec2 p; void main(){ p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `uniform sampler2D map; uniform float shine; varying vec2 p;
void main(){
  vec4 t = texture2D(map, p); float a = min(1., t.a * 2.2) * uFade * (1. - uDissolve);
  if (a < .004) discard;
  vec3 o = t.rgb * shine * (.92 + .08 * sin(uTime * 3. + seed) + .25 * uHeat);
  gl_FragColor = vec4(min(o, vec3(1.)) * a, a);
}`,
    { map: { value: map }, shine: { value: shine } },
  );
  material.addEventListener('dispose', () => map.dispose());
  return { seat, geometry, material };
}
/** A plate that looks ahead. */
export const plane = (at: Vector3, w: number, h = w) =>
  new PlaneGeometry(w, h).translate(at.x, at.y, at.z);

/** Wing of an insect: cells of glass between its veins, with the colours of oil. */
export function glass(seat: string, geometry: BufferGeometry, style: Style): Light {
  const material = make(
    style,
    `varying vec2 p; varying vec3 w, m; void main(){ p = uv; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; m = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * q; }`,
    `varying vec2 p; varying vec3 w, m;
void main(){
  // Along it, and from the front edge to the back one.
  float x = p.x, y = p.y;
  vec2 q = vec2(x * 9., y * 5.) , c = floor(q), f = fract(q);
  float a = 9., b = 9.;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 g = vec2(i, j), r = g + .5 + .4 * sin(6.28 * vec2(h2(c + g), h2(c + g + 9.))) - f; float l = dot(r, r);
    if (l < a) { b = a; a = l; } else if (l < b) b = l;
  }
  float gap = sqrt(b) - sqrt(a), line = 1. - smoothstep(.03, .1, gap);
  float rib = 1. - smoothstep(.0, .018, abs(y - .06 - .10 * x));
  for (int i = 1; i < 4; i++) { float k = float(i); rib = max(rib, 1. - smoothstep(.0, .010, abs(y - (.08 + k * .22) * smoothstep(-.05, .7, x) - .02))); }
  float rim = 1. - smoothstep(.0, .035, min(min(y, 1. - y), 1. - x));
  float bend = abs(dot(normalize(cameraPosition - w), normalize(m)));
  vec3 oil = mix(mix(cA * 1.3, cB, smoothstep(.1, .6, bend + .2 * sin(x * 7. + y * 5.))), vec3(.52, .12, .85), smoothstep(.45, .95, bend * .7 + y * .4 + .12 * sin(x * 11.)));
  float ink = max(max(line * .7, rib), rim);
  float al = mix(.34 + .16 * x, .96, ink) * uFade * (1. - uDissolve);
  vec3 o = mix(oil * (.6 + .6 * bend), cC, ink) + cD * .35 * pow(bend, 14.) * (1. - ink);
  gl_FragColor = vec4(o * al, al);
}`,
  );
  return { seat, geometry, material };
}
