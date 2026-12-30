import { ClassId } from '../core/models';
import { Clip, Pose } from './actor';
import { V3 } from './kit';
import { BACK, Brief, flip, legs, LOW, LUNGE, PLANT, pose, STEP, TUCK, WIDE } from './poses';

/* ---------- from drawn poses to a movement ---------- */
const ARM = /^(arm|fore|hand)/;
const WRIST = /^hand/;
const mix = (a: V3, b: V3, k: number): V3 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
/** Part of the way between two poses, and each joint may have its own. */
function toward(a: Pose, b: Pose, k: (bone: string) => number | null): Pose {
  const o: Pose = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const by = k(n);
    if (by !== null) o[n] = mix(a[n] ?? [0, 0, 0], b[n] ?? [0, 0, 0], by);
  }
  return o;
}
/** Of the time to get ready, what goes to the end instead: the curve starts slower than a jump. */
const EAGER = 0.24;

const side = (p: Pose) => {
  const y = p['torso']?.[1] ?? 0;
  return Math.max(-1, Math.min(1, y));
};
const nudge = (p: Pose, by: Record<string, V3>): Pose => {
  const o = { ...p };
  for (const [n, d] of Object.entries(by)) {
    const v = o[n] ?? [0, 0, 0];
    o[n] = [v[0] + d[0], v[1] + d[1], v[2] + d[2]];
  }
  return o;
};
/** Off the ground nothing is pushed with the legs. */
const grounded = (p: Pose) => (p['at']?.[1] ?? 0) < 0.08 && Math.abs(p['body']?.[1] ?? 0) < 0.1;
/** Before a blow the weight goes to the leg that is behind, the hip closes and the knees give. */
function load(p: Pose): Pose {
  if (!grounded(p)) return p;
  const s = side(p);
  return nudge(p, {
    torso: [0.07, s * 0.24, -s * 0.1],
    head: [-0.05, -s * 0.22, s * 0.06],
    thighL: [-0.16, 0, 0],
    thighR: [-0.12, 0, 0],
    shinL: [0.3, 0, 0],
    shinR: [0.26, 0, 0],
    at: [s * 0.06, -0.07, -0.08],
  });
}
/** And in it, all of it goes over the leg that is ahead. */
function drive(p: Pose): Pose {
  if (!grounded(p)) return p;
  const s = side(p);
  return nudge(p, { torso: [0.08, s * 0.12, s * 0.08], at: [s * 0.06, 0, 0.07] });
}

/**
 * Three poses are a puppet; a body needs what happens in between. The feet and the hip go first, the
 * chest follows, the arm is dragged behind and cracks like a whip; then all of it goes a little too
 * far and comes back.
 */
export function fluid(c: Clip): Clip {
  // Written whole already.
  if (c.fluid) return c;
  let { keys } = c;
  const cut = keys.findIndex(([, , s = 18], i) => i > 0 && s >= 34 && (keys[i - 1][2] ?? 18) < 34);
  if (cut < 0) return { ...c, fluid: true };
  const out: Clip['keys'] = [];
  keys = keys.map(([d, p, s], i) => [d, i === cut - 1 ? load(p) : i === cut ? drive(p) : p, s]);
  const spare = keys[cut - 1][0] * EAGER;
  keys.forEach(([d, p, s = 18], i) => {
    const was = i ? keys[i - 1][1] : null;
    if (i === cut - 1) {
      const time = d - spare;
      if (!was) {
        out.push([time * 0.6, toward(p, p, (n) => (ARM.test(n) || n === 'head' ? null : 1)), -s]);
        out.push([time * 0.4, p, s]);
      } else out.push([time, p, s]);
    } else if (i === cut) {
      const lead = (n: string) =>
        WRIST.test(n)
          ? 0.05
          : /^fore/.test(n)
            ? 0.12
            : ARM.test(n)
              ? 0.24
              : n === 'torso'
                ? 0.55
                : 0.85;
      out.push([d * 0.52, toward(was!, p, lead), -s]);
      out.push([d * 0.48, p, s]);
    } else if (i === cut + 1) {
      const time = d + spare;
      const over = (n: string) =>
        ARM.test(n) ? 1.16 : n === 'torso' ? 1.12 : n === 'body' ? 1 : 1.05;
      out.push([time * 0.4, toward(was!, p, over), -s]);
      out.push([time * 0.6, p, s]);
    } else out.push([d, p, s]);
  });
  return { ...c, keys: out, fluid: true };
}

type K = [number, Brief, Pose, number?];
const clip = (...k: K[]): Clip => ({ keys: k.map(([d, b, l, s]) => [d, pose(b, l), s]) });
const { PI } = Math;

/* ---------- the other way of giving each blow ---------- */
const COVER: Brief = { al: [-1.05, 0.25, 0.1], fl: [-1.15, -0.55, 0] };
const whirl = (dy: number, over: Brief, d = 0.085): K[] =>
  [1, 2, 3, 4].map((i): K => [
    d,
    { ...over, body: [0.1, (i * PI) / 2], at: [0, dy + (i % 2) * 0.1, 0.12 * i] },
    i % 2 ? LUNGE : STEP,
    34,
  ]);
/** A whole turn: winds up against it, goes round in quarters, and brakes past the end. */
export const spun = (dy: number, over: Brief): Clip => ({
  ...clip(
    [
      0.045,
      {
        ...{ body: [0.05, -0.3], t: [0.45, -0.55], h: [-0.3, 0.6] },
        ...{ ar: [-1.2, 0, 0.45], fr: -1.2, hr: [2.5, 0, 0.3] },
        ...{ al: [-0.9, 0, 0.35], fl: -1.4, hl: [2.5, 0, 0.2], at: [0, dy - 0.08, 0] },
      },
      LOW,
      34,
    ],
    ...[1, 2, 3, 4].map((i): K => [
      0.055,
      { ...over, body: [0.11, (i * PI) / 2], at: [0, dy + (i % 2) * 0.09, 0.09 * i] },
      i % 2 ? LUNGE : STEP,
      36,
    ]),
    [
      0.075,
      {
        ...over,
        ...{ body: [0, PI * 2], t: [0.4, 0.75], h: [-0.3, -0.55], at: [0, dy - 0.1, 0.36] },
        ...{ ar: [-0.8, 0, 0.35], fr: -0.7, al: [-0.5, 0, 1.0], fl: -0.7 },
      },
      LOW,
      24,
    ],
  ),
  fluid: true,
});
export const SECOND: Partial<Record<ClassId, Clip[]>> = {
  guerrero: [
    // From the left shoulder down to the right hip, crossing the feet.
    clip(
      [
        0.17,
        {
          t: [-0.18, 0.95, -0.14],
          h: [0.05, -0.8],
          ar: [-2.55, 0, 0.55],
          fr: -0.8,
          hr: [2.0, 0, 0.35],
          al: [-2.1, 0, 0.1],
          fl: -0.9,
          at: [0, -0.02, -0.18],
        },
        BACK,
        20,
      ],
      [
        0.1,
        {
          t: [0.42, -0.5, 0.12],
          h: [-0.28, 0.4],
          ar: [-1.2, 0, -0.5],
          fr: -0.05,
          hr: [2.7, 0, -0.2],
          al: [-1.15, 0, -0.35],
          fl: -0.4,
          at: [0, -0.24, 0.52],
        },
        STEP,
        38,
      ],
      [
        0.27,
        {
          t: [0.45, -1.15, 0.16],
          h: [-0.28, 0.9],
          ar: [-0.45, 0, -1.0],
          fr: -0.25,
          hr: [2.7, 0, -0.5],
          al: [-0.7, 0, -0.65],
          fl: -0.7,
          at: [0, -0.28, 0.54],
        },
        STEP,
        13,
      ],
    ),
    // A thrust with the hip, the blade beside the cheek.
    clip(
      [
        0.15,
        {
          t: [0.08, -1.0],
          h: [-0.05, 0.92],
          ar: [-0.75, 0, -0.95],
          fr: -1.95,
          hr: [2.5, 0, 0.1],
          al: [-1.35, 0, -0.35],
          fl: -0.75,
          at: [0, -0.2, -0.2],
        },
        LOW,
        22,
      ],
      [
        0.1,
        {
          t: [0.3, 0.7],
          h: [-0.25, -0.62],
          ar: [-1.5, 0, 0.18],
          fr: -0.02,
          hr: [3.05, 0, 0],
          al: [0.55, 0, 0.75],
          fl: -0.7,
          at: [0, -0.3, 0.75],
        },
        LUNGE,
        40,
      ],
      [
        0.27,
        {
          t: [0.28, 0.6],
          h: [-0.25, -0.5],
          ar: [-1.35, 0, 0.25],
          fr: -0.3,
          hr: [2.9, 0, 0.1],
          al: [0.4, 0, 0.7],
          fl: -0.9,
          at: [0, -0.26, 0.66],
        },
        LUNGE,
        13,
      ],
    ),
    // Drags the blade round with both feet, low, and lifts it to the sky.
    clip(
      ...whirl(
        -0.26,
        {
          t: [0.4, 0.35],
          h: [-0.25, -0.2],
          ar: [-1.15, 0, -0.7],
          fr: -0.08,
          hr: [2.95, 0, -0.2],
          al: [-1.0, 0, -0.35],
          fl: -0.35,
        },
        0.066,
      ).slice(0, 3),
      [
        0.1,
        {
          body: [0, PI * 2],
          t: [-0.3, -0.35, 0.15],
          h: [0.1, 0.3],
          ar: [-2.75, 0, -0.25],
          fr: -0.06,
          hr: [2.5, 0, 0],
          al: [-2.3, 0, -0.3],
          fl: -0.4,
          at: [0, 0.16, 0.65],
        },
        legs([0.1, 0, 0.06], 0.35, [-1.1, 0, -0.08], 1.5),
        40,
      ],
      [
        0.36,
        {
          body: [0, PI * 2],
          t: [-0.34, -0.6, 0.18],
          h: [0.1, 0.5],
          ar: [-2.95, 0, -0.55],
          fr: -0.35,
          hr: [2.2, 0, -0.3],
          al: [-1.2, 0, 0.5],
          fl: -0.5,
          at: [0, 0.02, 0.68],
        },
        STEP,
        12,
      ],
    ),
  ],
  asesino: [
    // Backhand from the hip.
    clip(
      [
        0.06,
        {
          t: [0.45, 0.75],
          h: [-0.35, -0.65],
          ar: [-0.7, 0, 0.95],
          fr: -1.3,
          hr: [2.6, 0, 0.5],
          al: [0.6, 0, 0.7],
          fl: -0.9,
          hl: 2.4,
          at: [0, -0.26, 0.1],
        },
        LOW,
        30,
      ],
      [
        0.08,
        {
          t: [0.3, -0.6, 0.1],
          h: [-0.25, 0.5],
          ar: [-1.75, 0, -0.75],
          fr: -0.04,
          hr: [2.8, 0, -0.3],
          al: [0.4, 0, 0.8],
          fl: -1.0,
          hl: 2.4,
          at: [0, -0.18, 0.55],
        },
        STEP,
        48,
      ],
      [
        0.13,
        {
          t: [0.25, -0.95, 0.12],
          h: [-0.2, 0.8],
          ar: [-2.1, 0, -1.1],
          fr: -0.4,
          hr: [2.5, 0, -0.5],
          al: [0.2, 0, 0.9],
          fl: -1.3,
          hl: 2.4,
          at: [0, -0.16, 0.56],
        },
        STEP,
        18,
      ],
    ),
    // The left one comes from below, under the ribs.
    clip(
      [
        0.06,
        {
          t: [0.65, 0.55, -0.1],
          h: [-0.5, -0.45],
          al: [0.75, 0, 0.35],
          fl: -0.7,
          hl: 2.7,
          ar: [-1.2, 0, -0.5],
          fr: -1.6,
          hr: 2.3,
          at: [0, -0.38, 0.15],
        },
        LOW,
        30,
      ],
      [
        0.08,
        {
          t: [0.0, -0.5, 0.12],
          h: [-0.05, 0.45],
          al: [-1.95, 0, 0.1],
          fl: -0.35,
          hl: 2.7,
          ar: [0.45, 0, -0.6],
          fr: -1.2,
          hr: 2.5,
          at: [0, -0.04, 0.5],
        },
        LUNGE,
        48,
      ],
      [
        0.13,
        {
          t: [-0.12, -0.7, 0.16],
          h: [0, 0.6],
          al: [-2.6, 0, 0.35],
          fl: -0.5,
          hl: 2.4,
          ar: [0.6, 0, -0.7],
          fr: -1.2,
          hr: 2.5,
          at: [0, 0.02, 0.5],
        },
        LUNGE,
        18,
      ],
    ),
    // Both down from the shoulders like fangs.
    clip(
      [
        0.08,
        {
          t: [-0.25, 0],
          h: [0.1, 0],
          ar: [-2.7, 0, -0.55],
          fr: -1.0,
          hr: [2.0, 0, 0],
          al: [-2.7, 0, 0.55],
          fl: -1.0,
          hl: [2.0, 0, 0],
          at: [0, 0.05, 0.1],
        },
        BACK,
        30,
      ],
      [
        0.1,
        {
          t: [0.55, 0],
          h: [-0.45, 0],
          ar: [-1.15, 0, 0.4],
          fr: -0.05,
          hr: [2.5, 0, 0.2],
          al: [-1.15, 0, -0.4],
          fl: -0.05,
          hl: [2.5, 0, -0.2],
          at: [0, -0.3, 0.6],
        },
        STEP,
        46,
      ],
      [
        0.15,
        {
          t: [0.65, 0],
          h: [-0.5, 0],
          ar: [-0.3, 0, 0.55],
          fr: -0.3,
          hr: [2.6, 0, 0.3],
          al: [-0.3, 0, -0.55],
          fl: -0.3,
          hl: [2.6, 0, -0.3],
          at: [0, -0.36, 0.6],
        },
        STEP,
        16,
      ],
    ),
    // Turns on a bent knee, one blade high and the other low.
    spun(-0.36, {
      t: [0.45, -0.25],
      h: [-0.35, 0.2],
      ar: [-2.0, 0, -0.95],
      fr: -0.05,
      hr: [2.8, 0, -0.2],
      al: [-0.75, 0, 1.15],
      fl: -0.05,
      hl: [2.9, 0, 0.2],
    }),
    // A turn in the air, on its side.
    clip(
      [
        0.12,
        {
          body: [0, PI * 0.8, 0.35],
          t: [0.3, -0.3],
          ar: [-2.2, 0, -0.9],
          fr: -0.7,
          hr: 2.6,
          al: [-2.0, 0, 0.8],
          fl: -0.7,
          hl: 2.6,
          at: [0, 0.75, 0.25],
        },
        TUCK,
        24,
      ],
      [
        0.07,
        {
          body: [0.25, PI * 1.5, 0.35],
          t: [0.35, -0.2],
          h: [-0.2, 0.2],
          ar: [-1.8, 0, -1.1],
          fr: -0.2,
          hr: 2.8,
          al: [-1.7, 0, 1.0],
          fl: -0.2,
          hl: 2.8,
          at: [0, 0.6, 0.5],
        },
        TUCK,
        24,
      ],
      [
        0.09,
        {
          body: [0.3, PI * 2, 0],
          t: [0.6, 0.5],
          h: [-0.5, -0.4],
          ar: [-0.95, 0, 0.45],
          fr: -0.05,
          hr: [2.7, 0, 0.2],
          al: [-1.0, 0, 0.35],
          fl: -0.05,
          hl: [2.7, 0, 0],
          at: [0, -0.4, 0.78],
        },
        PLANT,
        44,
      ],
      [
        0.24,
        {
          body: [0.2, PI * 2, 0],
          t: [0.6, 0.75],
          h: [-0.5, -0.65],
          ar: [-0.4, 0, 0.7],
          fr: -0.4,
          hr: [2.7, 0, 0.4],
          al: [-0.5, 0, 0.7],
          fl: -0.4,
          hl: [2.7, 0, 0.3],
          at: [0, -0.42, 0.78],
        },
        PLANT,
        14,
      ],
    ),
  ],
  tanque: [
    // From below, opening the guard with the plate.
    clip(
      [
        0.11,
        {
          ...COVER,
          t: [0.4, -0.7, 0.08],
          h: [-0.3, 0.6],
          ar: [0.75, 0, -0.55],
          fr: -0.4,
          hr: 2.9,
          at: [0, -0.3, 0],
        },
        LOW,
        26,
      ],
      [
        0.09,
        {
          al: [-0.7, 0.2, 0.9],
          fl: [-1.0, -0.4, 0],
          t: [0.0, 0.55, -0.1],
          h: [-0.05, -0.45],
          ar: [-1.75, 0, 0.1],
          fr: -0.05,
          hr: [2.9, 0, 0],
          at: [0, -0.08, 0.55],
        },
        STEP,
        44,
      ],
      [
        0.16,
        {
          al: [-0.7, 0.2, 0.9],
          fl: [-1.0, -0.4, 0],
          t: [-0.12, 0.8, -0.14],
          h: [0, -0.65],
          ar: [-2.5, 0, 0.35],
          fr: -0.3,
          hr: [2.6, 0, 0.2],
          at: [0, -0.02, 0.55],
        },
        STEP,
        15,
      ],
    ),
    // Backhand at the height of the neck.
    clip(
      [
        0.1,
        {
          ...COVER,
          t: [0.1, 0.8],
          h: [-0.05, -0.7],
          ar: [-1.25, 0, 0.95],
          fr: -1.35,
          hr: [2.4, 0, 0.5],
          at: [0, -0.1, 0.05],
        },
        BACK,
        28,
      ],
      [
        0.09,
        {
          al: [-0.95, 0.25, 0.3],
          fl: [-1.25, -0.5, 0],
          t: [0.15, -0.55],
          h: [-0.1, 0.45],
          ar: [-1.55, 0, -0.55],
          fr: -0.04,
          hr: [2.9, 0, -0.2],
          at: [0, -0.16, 0.5],
        },
        LUNGE,
        44,
      ],
      [
        0.17,
        {
          al: [-1.0, 0.25, 0.2],
          fl: [-1.25, -0.5, 0],
          t: [0.12, -0.85],
          h: [-0.1, 0.72],
          ar: [-1.35, 0, -1.15],
          fr: -0.25,
          hr: [2.7, 0, -0.5],
          at: [0, -0.16, 0.5],
        },
        LUNGE,
        14,
      ],
    ),
    // The edge of the shield goes up under the chin.
    clip(
      [
        0.12,
        {
          t: [0.55, 0.55],
          h: [-0.45, -0.5],
          al: [0.35, 0.2, 0.3],
          fl: [-1.3, -0.4, 0],
          ar: [-0.4, 0, -0.4],
          fr: -1.3,
          hr: 2.5,
          at: [0, -0.4, 0],
        },
        LOW,
        26,
      ],
      [
        0.1,
        {
          t: [-0.15, -0.55],
          h: [0.05, 0.5],
          al: [-2.35, 0.15, 0.05],
          fl: [-0.6, -0.5, 0],
          ar: [0.6, 0, -0.6],
          fr: -0.8,
          hr: 2.4,
          at: [0, 0.03, 0.7],
        },
        STEP,
        46,
      ],
      [
        0.2,
        {
          t: [-0.22, -0.65],
          h: [0.1, 0.6],
          al: [-2.6, 0.15, 0.15],
          fl: [-0.8, -0.5, 0],
          ar: [0.5, 0, -0.65],
          fr: -0.9,
          hr: 2.4,
          at: [0, 0.02, 0.68],
        },
        STEP,
        14,
      ],
    ),
    // Round behind the shield and all of it into the edge.
    clip(
      [
        0.09,
        {
          body: [0, PI * 0.7],
          ...COVER,
          t: [0.2, -0.4],
          ar: [-1.6, 0, -1.1],
          fr: -0.7,
          hr: 2.5,
          at: [0, 0.05, 0.1],
        },
        WIDE,
        22,
      ],
      [
        0.08,
        {
          body: [0, PI * 1.4],
          ...COVER,
          t: [0.1, -0.6],
          ar: [-2.2, 0, -1.0],
          fr: -0.7,
          hr: 2.3,
          at: [0, 0.08, 0.3],
        },
        TUCK,
        22,
      ],
      [
        0.09,
        {
          body: [0.1, PI * 2],
          al: [0.1, 0.2, 0.9],
          fl: [-1.1, -0.4, 0],
          t: [0.45, 0.6, -0.1],
          h: [-0.35, -0.5],
          ar: [-1.2, 0, 0.4],
          fr: -0.03,
          hr: [2.6, 0, 0.2],
          at: [0, -0.26, 0.65],
        },
        LUNGE,
        42,
      ],
      [
        0.26,
        {
          body: [0.1, PI * 2],
          al: [0, 0.2, 0.85],
          fl: [-1.1, -0.4, 0],
          t: [0.45, 1.0, -0.12],
          h: [-0.35, -0.85],
          ar: [-0.7, 0, 0.85],
          fr: -0.25,
          hr: [2.6, 0, 0.5],
          at: [0, -0.28, 0.65],
        },
        LUNGE,
        13,
      ],
    ),
  ],
  mago: [
    // Draws a circle low and lets it go upwards.
    clip(
      [
        0.12,
        {
          t: [0.25, 0.7, -0.06],
          h: [-0.15, -0.6],
          ar: [-0.45, 0, 0.7],
          fr: -0.9,
          hr: [2.3, 0, 0.4],
          al: [-0.7, 0, 0.7],
          fl: -1.0,
          at: [0, -0.14, -0.06],
        },
        BACK,
        24,
      ],
      [
        0.12,
        {
          t: [-0.08, -0.35, 0.08],
          h: [0, 0.3],
          ar: [-1.8, 0, -0.35],
          fr: -0.05,
          hr: [2.4, 0, -0.1],
          al: [0.35, 0, 1.0],
          fl: -0.5,
          at: [0, 0.02, 0.25],
        },
        STEP,
        34,
      ],
      [
        0.2,
        {
          t: [-0.14, -0.6, 0.1],
          h: [0.02, 0.5],
          ar: [-2.2, 0, -0.7],
          fr: -0.25,
          hr: [2.1, 0, -0.3],
          al: [0.2, 0, 1.05],
          fl: -0.6,
          at: [0, 0.03, 0.24],
        },
        STEP,
        12,
      ],
    ),
    // Both palms, with the staff across.
    clip(
      [
        0.12,
        {
          t: [0.15, -0.35],
          h: [-0.05, 0.3],
          ar: [-0.6, 0, 0.35],
          fr: -2.0,
          hr: [1.9, 0, 0.6],
          al: [-0.6, 0, -0.2],
          fl: -2.0,
          at: [0, -0.12, -0.12],
        },
        LOW,
        24,
      ],
      [
        0.12,
        {
          t: [0.18, 0.1],
          h: [-0.12, -0.08],
          ar: [-1.5, 0, 0.12],
          fr: -0.05,
          hr: [1.8, 0, 0.9],
          al: [-1.5, 0, -0.08],
          fl: -0.03,
          hl: -0.7,
          at: [0, -0.1, 0.3],
        },
        LUNGE,
        36,
      ],
      [
        0.2,
        {
          t: [0.1, 0.05],
          h: [-0.08, -0.05],
          ar: [-1.35, 0, -0.15],
          fr: -0.25,
          hr: [1.8, 0, 0.7],
          al: [-1.35, 0, 0.3],
          fl: -0.25,
          hl: -0.8,
          at: [0, -0.08, 0.26],
        },
        LUNGE,
        12,
      ],
    ),
    // Spins with the staff behind the back, and the sky falls.
    clip(
      ...[1, 2, 3].map((i): K => [
        0.085,
        {
          body: [0, (i * PI * 2) / 3],
          t: [-0.1, 0.2],
          ar: [-1.0 - i * 0.55, 0, -1.0],
          fr: -0.3,
          hr: [2.4, 0, i * 0.9],
          al: [-1.0 - i * 0.4, 0, 1.0],
          fl: -0.3,
          at: [0, 0.1 * i, 0.05 * i],
        },
        i % 2 ? TUCK : BACK,
        30,
      ]),
      [
        0.12,
        {
          body: [0, PI * 2],
          t: [0.45, 0],
          h: [-0.35, 0],
          ar: [-1.35, 0, 0],
          fr: -0.02,
          hr: [1.9, 0, PI],
          al: [-1.2, 0, 0.6],
          fl: -0.05,
          hl: -0.6,
          at: [0, -0.22, 0.3],
        },
        PLANT,
        40,
      ],
      [
        0.3,
        {
          body: [0, PI * 2],
          t: [0.4, 0],
          h: [-0.35, 0],
          ar: [-1.2, 0, -0.1],
          fr: -0.15,
          hr: [1.9, 0, PI],
          al: [-1.0, 0, 0.75],
          fl: -0.2,
          hl: -0.8,
          at: [0, -0.24, 0.28],
        },
        PLANT,
        12,
      ],
    ),
  ],
  sanador: [
    // A backhand of light, unhurried.
    clip(
      [
        0.09,
        {
          t: [0, 0.6, -0.08],
          h: [0, -0.5],
          ar: [-1.2, 0, 0.75],
          fr: -1.3,
          hr: [1.8, 0, 0.4],
          al: [-0.5, 0, 0.5],
          fl: -1.0,
          at: [0, -0.02, -0.06],
        },
        {},
        22,
      ],
      [
        0.1,
        {
          t: [0.05, -0.35],
          h: [-0.02, 0.3],
          ar: [-1.5, 0, -0.5],
          fr: -0.08,
          hr: [2.1, 0, -0.2],
          al: [-0.3, 0, 1.1],
          fl: -0.3,
          at: [0, -0.04, 0.2],
        },
        LUNGE,
        34,
      ],
      [
        0.26,
        {
          t: [0.0, -0.6],
          h: [0, 0.5],
          ar: [-1.45, 0, -1.0],
          fr: -0.2,
          hr: [2.0, 0, -0.4],
          al: [-0.4, 0, 1.2],
          fl: -0.4,
          at: [0, -0.02, 0.18],
        },
        LUNGE,
        11,
      ],
    ),
    // The free hand blesses from the lips.
    clip(
      [
        0.09,
        {
          t: [0.05, 0.45],
          h: [0.12, -0.35],
          al: [-1.0, 0, -0.3],
          fl: -2.1,
          ar: [-0.2, 0, -0.5],
          fr: -0.8,
          hr: 1.3,
          at: [0, -0.05, -0.06],
        },
        {},
        22,
      ],
      [
        0.1,
        {
          t: [0.08, -0.4],
          h: [-0.05, 0.35],
          al: [-1.55, 0, 0.15],
          fl: -0.05,
          hl: -0.8,
          ar: [0.1, 0, -0.9],
          fr: -0.5,
          hr: 1.3,
          at: [0, -0.04, 0.22],
        },
        STEP,
        34,
      ],
      [
        0.26,
        {
          t: [0.02, -0.55],
          h: [0, 0.5],
          al: [-1.5, 0, 0.6],
          fl: -0.15,
          hl: -0.9,
          ar: [0.1, 0, -1.0],
          fr: -0.5,
          hr: 1.3,
          at: [0, 0, 0.2],
        },
        STEP,
        11,
      ],
    ),
    // Turns once with the arms open, and the light comes down with them.
    clip(
      [
        0.12,
        {
          body: [0, PI * 0.9],
          t: [-0.15, 0.1],
          h: [-0.2, 0],
          ar: [-2.0, 0, -1.1],
          fr: -0.2,
          hr: 2.2,
          al: [-2.0, 0, 1.1],
          fl: -0.2,
          at: [0, 0.14, 0],
        },
        legs([0.1, 0, 0.05], 0.3, [-0.6, 0, -0.06], 1.1),
        18,
      ],
      [
        0.12,
        {
          body: [0, PI * 1.8],
          t: [-0.3, 0],
          h: [-0.35, 0],
          ar: [-2.9, 0, -0.4],
          fr: -0.1,
          hr: 2.8,
          al: [-2.9, 0, 0.4],
          fl: -0.1,
          at: [0, 0.26, 0.02],
        },
        legs([0.12, 0, 0.05], 0.45, [0.25, 0, -0.05], 0.7),
        18,
      ],
      [
        0.12,
        {
          body: [0, PI * 2],
          t: [0.4, 0],
          h: [-0.25, 0],
          ar: [-1.15, 0, -0.1],
          fr: -0.05,
          hr: 1.7,
          al: [-1.15, 0, 0.1],
          fl: -0.05,
          hl: -0.5,
          at: [0, -0.2, 0.2],
        },
        PLANT,
        34,
      ],
      [
        0.3,
        {
          body: [0, PI * 2],
          t: [0.32, 0],
          h: [-0.2, 0],
          ar: [-1.0, 0, -0.35],
          fr: -0.2,
          hr: 1.6,
          al: [-1.0, 0, 0.35],
          fl: -0.2,
          hl: -0.6,
          at: [0, -0.2, 0.18],
        },
        PLANT,
        10,
      ],
    ),
  ],
};

/* ---------- with bare hands ---------- */
/** Fist by the chin, elbow in. */
const HIGH: Brief = { al: [-0.8, 0, 0.12], fl: -2.05 };
const HIGHR: Brief = { ar: [-0.8, 0, -0.12], fr: -2.05 };
/** Standing on the left leg with the right one up. */
const kick = (x: number, shin: number, open = -0.25): Pose =>
  legs([-0.12, 0.2, 0.08], 0.3, [x, -0.2, open], shin);
const jab = clip(
  [
    0.05,
    {
      ...HIGHR,
      t: [0.1, 0.25],
      h: [-0.08, -0.2],
      al: [-0.55, 0, 0.3],
      fl: -2.25,
      at: [0, -0.12, -0.05],
    },
    BACK,
    30,
  ],
  [
    0.07,
    {
      ...HIGHR,
      t: [0.16, -0.6],
      h: [-0.12, 0.5],
      al: [-1.52, 0, -0.1],
      fl: -0.03,
      at: [0, -0.14, 0.42],
    },
    LUNGE,
    46,
  ],
  [
    0.05,
    {
      ...HIGHR,
      t: [0.16, -0.6],
      h: [-0.12, 0.5],
      al: [-1.52, 0, -0.1],
      fl: -0.03,
      at: [0, -0.14, 0.42],
    },
    LUNGE,
    18,
  ],
  [
    0.1,
    {
      ...HIGHR,
      t: [0.14, -0.4],
      h: [-0.1, 0.35],
      al: [-1.0, 0, 0.1],
      fl: -1.5,
      at: [0, -0.12, 0.38],
    },
    LUNGE,
    18,
  ],
);
const cross = clip(
  [
    0.06,
    {
      ...HIGH,
      t: [0.12, -0.75],
      h: [-0.08, 0.65],
      ar: [-0.35, 0, -0.45],
      fr: -2.2,
      at: [0, -0.14, 0.05],
    },
    LOW,
    30,
  ],
  [
    0.08,
    {
      ...HIGH,
      t: [0.24, 0.85],
      h: [-0.2, -0.75],
      ar: [-1.55, 0, 0.18],
      fr: -0.02,
      at: [0, -0.2, 0.55],
    },
    LUNGE,
    48,
  ],
  [
    0.05,
    {
      ...HIGH,
      t: [0.24, 0.85],
      h: [-0.2, -0.75],
      ar: [-1.55, 0, 0.18],
      fr: -0.02,
      at: [0, -0.2, 0.55],
    },
    LUNGE,
    18,
  ],
  [
    0.1,
    {
      ...HIGH,
      t: [0.22, 0.6],
      h: [-0.18, -0.5],
      ar: [-1.1, 0, 0.15],
      fr: -1.2,
      at: [0, -0.18, 0.5],
    },
    LUNGE,
    18,
  ],
);
/** Comes round with the elbow high and the hip behind it. */
const hook = clip(
  [
    0.08,
    {
      ...HIGHR,
      t: [0.2, 0.85, -0.12],
      h: [-0.12, -0.7],
      al: [-0.7, 0, 0.95],
      fl: -1.55,
      at: [0, -0.24, 0.12],
    },
    LOW,
    28,
  ],
  [
    0.08,
    {
      ...HIGHR,
      t: [0.2, -0.65, 0.1],
      h: [-0.14, 0.55],
      al: [-1.55, 0, -0.2],
      fl: -1.45,
      at: [0, -0.16, 0.5],
    },
    STEP,
    46,
  ],
  [
    0.16,
    {
      ...HIGHR,
      t: [0.18, -1.05, 0.14],
      h: [-0.12, 0.9],
      al: [-1.45, 0, -0.6],
      fl: -1.65,
      at: [0, -0.16, 0.5],
    },
    STEP,
    16,
  ],
);
/** From the knees to the sky. */
const upper = clip(
  [
    0.1,
    {
      ...HIGH,
      t: [0.62, -0.55, 0.14],
      h: [-0.45, 0.5],
      ar: [0.45, 0, -0.3],
      fr: -1.6,
      at: [0, -0.46, 0.12],
    },
    legs([-1.35, 0.1, 0.2], 1.7, [0.1, -0.2, -0.22], 1.4),
    26,
  ],
  [
    0.09,
    {
      ...HIGH,
      t: [-0.22, 0.55, -0.1],
      h: [0.15, -0.4],
      ar: [-2.35, 0, 0.12],
      fr: -1.05,
      at: [0, 0.1, 0.5],
    },
    legs([0.05, 0, 0.08], 0.12, [-0.7, 0, -0.08], 1.3),
    46,
  ],
  [
    0.2,
    {
      ...HIGH,
      t: [-0.3, 0.75, -0.12],
      h: [0.2, -0.55],
      ar: [-2.95, 0, 0.1],
      fr: -0.45,
      at: [0, 0.06, 0.52],
    },
    legs([0.05, 0, 0.08], 0.15, [-0.35, 0, -0.08], 0.9),
    14,
  ],
);
/** A whole turn on the left foot with the heel in front. */
const spin = clip(
  [
    0.12,
    {
      body: [0.05, PI * 0.75],
      t: [0.2, -0.5],
      h: [-0.1, 0.6],
      ar: [-0.9, 0, -0.5],
      fr: -1.7,
      al: [-0.9, 0, 0.4],
      fl: -1.7,
      at: [0, -0.18, 0.12],
    },
    WIDE,
    24,
  ],
  [
    0.08,
    {
      body: [0.05, PI * 1.35, -0.12],
      t: [0.1, -0.45],
      h: [0, 0.6],
      ar: [-0.7, 0, -0.9],
      fr: -1.3,
      al: [-0.9, 0, 0.7],
      fl: -1.5,
      at: [0, 0.02, 0.35],
    },
    kick(-1.0, 2.0, -0.4),
    24,
  ],
  [
    0.09,
    {
      body: [-0.25, PI * 2.05, -0.3],
      t: [-0.2, 0.2],
      h: [0.25, -0.2],
      ar: [0.3, 0, -1.1],
      fr: -0.8,
      al: [-0.9, 0, 0.6],
      fl: -1.3,
      at: [0, 0.03, 0.55],
    },
    kick(-1.75, 0.06, -0.15),
    46,
  ],
  [
    0.3,
    {
      body: [0, PI * 2.35, 0],
      t: [0.25, 0.2],
      h: [-0.15, -0.2],
      ar: [-0.4, 0, -0.7],
      fr: -1.5,
      al: [-0.8, 0, 0.3],
      fl: -1.8,
      at: [0, -0.2, 0.55],
    },
    WIDE,
    12,
  ],
);
/** The shin against the thigh, short and mean. */
const low = clip(
  [
    0.06,
    { ...HIGH, ...HIGHR, t: [0.1, -0.45], h: [-0.08, 0.4], at: [0, -0.1, 0.1] },
    kick(-0.2, 1.3, -0.45),
    28,
  ],
  [
    0.07,
    {
      ...HIGH,
      t: [0.05, 0.5, 0.1],
      h: [-0.05, -0.4],
      ar: [0.35, 0, -0.75],
      fr: -1.2,
      at: [0, -0.05, 0.4],
    },
    kick(-0.85, 0.12, -0.05),
    46,
  ],
  [
    0.13,
    { ...HIGH, ...HIGHR, t: [0.1, 0.3], h: [-0.08, -0.25], at: [0, -0.1, 0.4] },
    kick(-0.6, 1.2, -0.15),
    18,
  ],
);
const elbow = clip(
  [
    0.06,
    {
      ...HIGH,
      t: [0.15, -0.7],
      h: [-0.1, 0.6],
      ar: [-0.9, 0, -0.95],
      fr: -2.3,
      at: [0, -0.14, 0.1],
    },
    LOW,
    30,
  ],
  [
    0.08,
    {
      ...HIGH,
      t: [0.22, 0.75, -0.08],
      h: [-0.18, -0.6],
      ar: [-1.65, 0, 0.45],
      fr: -2.45,
      at: [0, -0.16, 0.6],
    },
    STEP,
    48,
  ],
  [
    0.14,
    {
      ...HIGH,
      t: [0.24, 1.0, -0.1],
      h: [-0.18, -0.85],
      ar: [-1.4, 0, 0.75],
      fr: -2.3,
      at: [0, -0.16, 0.6],
    },
    STEP,
    18,
  ],
);
/** Turns and gives it with the back of the hand. */
const backfist = clip(
  [
    0.08,
    {
      body: [0, PI * 0.8],
      ...HIGH,
      t: [0.15, 0.5],
      h: [-0.1, 0.3],
      ar: [-1.2, 0, 0.7],
      fr: -2.0,
      at: [0, -0.14, 0.15],
    },
    WIDE,
    28,
  ],
  [
    0.08,
    {
      body: [0, PI * 1.85],
      ...HIGH,
      t: [0.05, -0.5],
      h: [0, 0.7],
      ar: [-1.5, 0, -0.85],
      fr: -0.08,
      at: [0, -0.08, 0.5],
    },
    STEP,
    46,
  ],
  [
    0.16,
    {
      body: [0, PI * 2],
      ...HIGH,
      t: [0.05, -0.85],
      h: [0, 0.75],
      ar: [-1.35, 0, -1.3],
      fr: -0.4,
      at: [0, -0.1, 0.5],
    },
    STEP,
    16,
  ],
);
const knee = clip(
  [
    0.09,
    {
      t: [0.35, -0.3],
      h: [-0.25, 0.25],
      ar: [-1.75, 0, 0.05],
      fr: -0.5,
      al: [-1.75, 0, -0.05],
      fl: -0.5,
      at: [0, -0.2, 0.15],
    },
    LOW,
    26,
  ],
  [
    0.09,
    {
      t: [-0.12, 0.3],
      h: [0.1, -0.25],
      ar: [0.05, 0, -0.3],
      fr: -1.3,
      al: [0.05, 0, 0.3],
      fl: -1.3,
      at: [0, 0.32, 0.6],
    },
    kick(-2.05, 2.2, -0.05),
    46,
  ],
  [
    0.19,
    {
      t: [0.0, 0.2],
      h: [0, -0.15],
      ar: [-0.4, 0, -0.35],
      fr: -1.6,
      al: [-0.5, 0, 0.3],
      fl: -1.7,
      at: [0, 0.02, 0.6],
    },
    kick(-1.2, 1.7, -0.1),
    14,
  ],
);
/** The heel goes up over the head and comes down like an axe. */
const axe = clip(
  [
    0.11,
    {
      body: [-0.12, 0.35],
      ...HIGH,
      t: [-0.1, -0.2],
      h: [0.1, 0.1],
      ar: [0.4, 0, -0.8],
      fr: -0.9,
      at: [0, 0.05, 0.15],
    },
    kick(-1.7, 0.5, -0.3),
    24,
  ],
  [
    0.1,
    {
      body: [-0.3, 0.1],
      ...HIGH,
      t: [-0.2, 0],
      h: [0.3, 0],
      ar: [0.5, 0, -1.0],
      fr: -0.6,
      at: [0, 0.28, 0.35],
    },
    kick(-2.55, 0.05, -0.05),
    24,
  ],
  [
    0.09,
    {
      body: [0.15, 0],
      t: [0.45, 0.15],
      h: [-0.35, -0.1],
      ar: [0.7, 0, -0.7],
      fr: -0.7,
      al: [0.4, 0, 0.8],
      fl: -0.8,
      at: [0, -0.2, 0.7],
    },
    legs([0.55, 0, 0.1], 0.35, [-0.95, 0, -0.1], 0.35),
    46,
  ],
  [
    0.3,
    {
      body: [0.05, 0],
      ...HIGH,
      t: [0.35, 0.2],
      h: [-0.28, -0.15],
      ar: [-0.4, 0, -0.5],
      fr: -1.6,
      at: [0, -0.26, 0.7],
    },
    STEP,
    12,
  ],
);
export const FISTS: Clip[] = [jab, cross, hook, upper, spin, low, elbow, backfist, knee, axe];

/** Six fists that look like sixty, and the last one with everything. */
const barrage: Clip = {
  fluid: true,
  keys: [
    [
      0.1,
      pose({ ...HIGH, ...HIGHR, t: [0.2, -0.5], h: [-0.15, 0.4], at: [0, -0.24, 0.1] }, LOW),
      26,
    ],
    ...[0, 1, 2, 3, 4, 5, 6].map((i): [number, Pose, number] => {
      const p = pose(
        {
          ...HIGH,
          t: [0.26, 0.6 + (i % 3) * 0.08],
          h: [-0.2, -0.5],
          ar: [-1.3 - (i % 3) * 0.2, 0, 0.15],
          fr: -0.03,
          at: [0, -0.22, 0.4 + i * 0.03],
        },
        {},
      );
      return [0.062, { ...(i % 2 ? flip(p) : p), ...LUNGE }, 40];
    }),
    [
      0.1,
      pose(
        {
          ...HIGH,
          t: [0.1, -1.0],
          h: [-0.05, 0.85],
          ar: [0.35, 0, -0.5],
          fr: -2.0,
          at: [0, -0.3, 0.35],
        },
        LOW,
      ),
      24,
    ],
    [
      0.08,
      pose(
        {
          ...HIGH,
          t: [0.32, 0.95],
          h: [-0.25, -0.8],
          ar: [-1.55, 0, 0.15],
          fr: 0,
          at: [0, -0.26, 0.85],
        },
        LUNGE,
      ),
      46,
    ],
    [
      0.34,
      pose(
        {
          ...HIGH,
          t: [0.3, 0.8],
          h: [-0.25, -0.65],
          ar: [-1.4, 0, 0.2],
          fr: -0.4,
          at: [0, -0.24, 0.8],
        },
        LUNGE,
      ),
      12,
    ],
  ],
};
/** The open hand, from the hip, with the whole breath in it. */
const palm = fluid(
  clip(
    [
      0.24,
      {
        t: [0.15, -1.05],
        h: [-0.05, 0.95],
        ar: [0.45, 0, -0.5],
        fr: -1.9,
        hr: -0.7,
        al: [-1.45, 0, 0.1],
        fl: -0.35,
        hl: -0.6,
        at: [0, -0.36, -0.1],
      },
      WIDE,
      18,
    ],
    [
      0.09,
      {
        t: [0.3, 0.8],
        h: [-0.22, -0.7],
        ar: [-1.55, 0, 0.12],
        fr: 0,
        hr: -1.2,
        al: [0.35, 0, 0.6],
        fl: -1.6,
        at: [0, -0.3, 0.75],
      },
      LUNGE,
      48,
    ],
    [
      0.4,
      {
        t: [0.28, 0.75],
        h: [-0.22, -0.65],
        ar: [-1.5, 0, 0.14],
        fr: -0.08,
        hr: -1.2,
        al: [0.3, 0, 0.6],
        fl: -1.6,
        at: [0, -0.28, 0.72],
      },
      LUNGE,
      12,
    ],
  ),
);
/** Goes up and falls with the fist on the ground. */
const pound = fluid(
  clip(
    [
      0.2,
      {
        body: [-0.15, 0],
        t: [-0.35, -0.4],
        h: [0.3, 0.3],
        ar: [-2.9, 0, -0.35],
        fr: -1.5,
        al: [-1.4, 0, 0.3],
        fl: -0.5,
        at: [0, 0.95, 0.2],
      },
      TUCK,
      22,
    ],
    [
      0.09,
      {
        body: [0.3, 0],
        t: [0.95, 0.35],
        h: [-0.8, -0.3],
        ar: [-0.75, 0, 0.1],
        fr: -0.05,
        al: [0.8, 0, 0.8],
        fl: -0.5,
        at: [0, -0.5, 0.65],
      },
      PLANT,
      44,
    ],
    [
      0.4,
      {
        body: [0.28, 0],
        t: [0.95, 0.35],
        h: [-0.7, -0.3],
        ar: [-0.75, 0, 0.1],
        fr: -0.1,
        al: [0.6, 0, 0.9],
        fl: -0.5,
        at: [0, -0.54, 0.65],
      },
      PLANT,
      12,
    ],
  ),
);
/** One fist back at the hip, full. */
export const CHARGE = pose({
  t: [0.2, -1.0],
  h: [-0.1, 0.9],
  ar: [0.5, 0, -0.45],
  fr: -1.9,
  al: [-1.35, 0, 0.05],
  fl: -0.4,
});
export const FIST_CLIPS = { spin: barrage, thrust: palm, slam: pound };
