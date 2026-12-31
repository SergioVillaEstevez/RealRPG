/**
 * The light of a cartoon, for the spirits: flat colours, a shadow with a colour of its own and a
 * clean edge, sparks with the shape that somebody would draw, and a thin line of light behind.
 */
export const CEL_GLSL = /* glsl */ `
vec3 celOf(vec3 base, vec3 n, vec3 v, vec3 key, float metal, vec3 back) {
  float l = dot(base, vec3(.3, .55, .15));
  vec3 rich = max(vec3(0.), mix(vec3(l), base, 1.22));
  float d = dot(n, key), w = fwidth(d) * .7 + .004;
  float lit = smoothstep(-w, w, d - .06), deep = smoothstep(-w, w, d + .5);
  // What is warm goes to wine in the shadow, what is cold to violet, and what is white to lilac.
  float warm = smoothstep(-.02, .12, base.r - base.b), pale = smoothstep(.3, .65, l);
  vec3 shade = mix(mix(vec3(.38, .36, .66), vec3(.56, .27, .36), warm), vec3(.52, .53, .84), pale * (1. - warm * .6));
  vec3 c = rich * mix(shade * mix(.62, 1., deep), vec3(1.08), lit) + vec3(.004, .003, .012) * (1. - lit);
  vec3 r = reflect(-v, n);
  if (metal > .2) {
    // One big spark, and a second line parallel to it.
    float a = dot(r, key), wa = fwidth(a) + .004;
    float spark = smoothstep(.80 - wa, .80 + wa, a);
    float line = smoothstep(.62 - wa, .62 + wa, a) * (1. - smoothstep(.70 - wa, .70 + wa, a));
    c += (spark * .85 + line * .3) * metal * (rich * 1.1 + vec3(.035, .035, .05));
    // Light that comes back from the ground.
    float low = smoothstep(.35, .4, -r.y) * (1. - lit);
    c += low * (rich * .3 + back * .035);
  }
  float f = 1. - max(dot(n, v), 0.), wf = fwidth(f) + .01;
  float rim = smoothstep(.70 - wf, .70 + wf, f) * smoothstep(-.1, .1, dot(n, normalize(vec3(-key.x, .55, -key.z))));
  c = mix(c, rich * .55 + back * .55 + .03, rim * .75);
  return c * min(1., .78 / max(.001, max(c.r, max(c.g, c.b))));
}
/** The line around it: never black, but the darkest that its own colour can be. */
vec3 celInk(vec3 base) { return base * base * .10 + base * .035 + vec3(.0035, .0015, .008); }
`;
