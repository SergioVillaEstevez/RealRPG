/**
 * What the spirits are made of, instead of skin and cloth. `hideOf` gives the colour and how far each
 * point stands out, and leaves in `kindle` how much of the light inside is seen there.
 */
export const HIDE_GLSL = /* glsl */ `
float kindle = 0.;
/** Cells of stone or of a shell: how far the nearest crack is, and a number for each cell. */
vec2 cells(vec2 q){
  vec2 c = floor(q), f = fract(q); float a = 9., b = 9., id = 0.;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 g = vec2(i, j), w = fract(sin((c + g) * mat2(127.1, 311.7, 269.5, 183.3)) * 43758.5);
    vec2 r = g + .5 + .42 * sin(6.28 * w) - f; float l = dot(r, r);
    if (l < a) { b = a; a = l; id = w.x; } else if (l < b) b = l;
  }
  return vec2(sqrt(b) - sqrt(a), id);
}
/** A step with an edge as clean as the size of a point allows. */
float cut(float at, float x) { float w = fwidth(x) * .7 + 1e-4; return smoothstep(at - w, at + w, x); }
vec3 hideOf(vec3 p, vec3 o, vec3 v, vec3 n){
  vec2 q = flat2(p, o);
  vec4 t = texture2D(nMap, q * 1.1);
  float f = 1. - max(dot(n, v), 0.);
  vec3 a = uCloth.rgb, b = uTrim.rgb;
  bool arm = onArm(p);
  // Along each limb: at the arms, from the shoulder to the hand; at the rest, up and down.
  float way = arm ? abs(p.x) : p.y;
  // From 0 at the body to 1 at the hands and the feet.
  float far = arm ? smoothstep(uReach.x, uReach.z, abs(p.x)) : smoothstep(uFrame.x, uFrame.w, p.y);
  kindle = 0.;
  if (uCurse.a < 2.5) {
    // Big flat stones; the fire between them is orange at the edge and yellow inside.
    vec2 c = cells(q * 9.5 + (t.rg - .5) * .9);
    float hot = .05 + .1 * smoothstep(.35, .65, t.g) + .07 * far;
    float gap = 1. - cut(hot, c.x);
    kindle = gap * (.55 + .45 * (1. - cut(hot * .45, c.x)));
    return mix(mix(a, b, cut(.5, c.y) * .75), vec3(.13, .012, .006), (1. - cut(hot + .06, c.x)) * (1. - gap));
  }
  if (uCurse.a < 3.5) {
    // Cut glass: planes of three blues, white lines, and snow on the hands and the feet.
    vec2 c = cells(q * 5.5);
    vec3 ice = mix(a, b, c.y < .4 ? .0 : c.y < .75 ? .3 : .75);
    ice = mix(ice, vec3(.72, .9, 1.), (1. - cut(.035, c.x)) * .85);
    // A glint across some of them, always at the same slant.
    float s = fract((q.x + q.y * .6) * 5.5 + c.y * 3. + dot(v.xy, vec2(.8, .4)));
    ice = mix(ice, vec3(.82, .95, 1.), step(.6, c.y) * cut(.8, s) * (1. - step(.94, s)) * .8);
    return mix(ice, vec3(.86, .93, 1.), cut(.62, far + (t.r - .5) * .5));
  }
  if (uCurse.a < 4.5) {
    // A coat of one colour with a pale belly, that ends in points, and a few drawn tufts.
    float zig = abs(fract(p.y * 13.) - .5) * .5;
    float belly = arm ? 0. : cut(.86, o.z + zig * .55 - .18 * smoothstep(0., .1, abs(p.x) - .06));
    vec2 w = arm ? vec2(o.y * 1.6 + o.z, way * 15.) : vec2(atan(p.x, p.z + .02) * 3.4, -way * 13.);
    vec2 id = floor(w); w.x += mod(id.y, 2.) * .5; id = floor(w);
    vec2 g = fract(w) - .5;
    float tuft = step(.62, fract(sin(dot(id, vec2(12.9, 78.2))) * 437.5)) * cut(0., .3 * (g.y + .5) - abs(abs(g.x) - .02 - .28 * (.5 - g.y))) * step(-.3, g.y);
    vec3 fur = mix(a, b, belly * .95);
    return mix(fur, fur * .5, tuft * .7);
  }
  if (uCurse.a < 5.5) {
    // Rings of a shell: each one with its line and its own shine.
    float x = way * (arm ? 13. : 15.), band = fract(x);
    float line = 1. - cut(.1, band);
    kindle = line * .5 * step(.5, fract(floor(x) * .5));
    vec3 oil = mix(a, b, cut(.55, f + .2 * sin(way * 31. + q.x * 6.)));
    oil = mix(oil, oil * 2.1 + .02, cut(.62, band) * (1. - cut(.76, band)) * cut(.3, o.z + o.y * .4));
    return mix(oil, a * .15, line);
  }
  if (uCurse.a < 6.5) {
    // Nothing but light: white in the middle, golden at its edge, and slow waves inside.
    float w = texture2D(nMap, vec2(q.x * .6 + uTime * .02, q.y * .6 - uTime * .06)).r;
    float ring = cut(.45, f) , wave = cut(.56, w);
    kindle = mix(.62, .3, ring);
    return mix(mix(b, vec3(1.), .4), a, max(ring, wave * .55));
  }
  // Feathers so black that only their edges are seen.
  vec2 w = arm ? vec2((o.y * 1.3 + o.z) * 1.6, way * 13.) : vec2(atan(p.x, p.z + .02) * 3.6, -way * 12.);
  float row = floor(w.y); w.x += mod(row, 2.) * .5;
  vec2 g = fract(w) - vec2(.5, 0.);
  float quill = g.y - (1. - 3.4 * g.x * g.x) * .92;
  float edge = cut(-.13, quill) * (1. - cut(.0, quill));
  return mix(mix(a, a * 2.2 + .006, cut(.0, quill)), b, edge * .8);
}
`;
