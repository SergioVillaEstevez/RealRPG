import { ClassId } from '../core/models';
import { Hold } from '../core/styles';
import { Anim, Clip, Clips, Pose } from './actor';
import { CHARGE, FISTS, FIST_CLIPS, fluid, SECOND } from './gestures';
import { V3 } from './kit';
import {
  BACK,
  Brief,
  flip,
  flipped,
  legs,
  LOW,
  LUNGE,
  PLANT,
  pose,
  STEP,
  TUCK,
  WIDE,
} from './poses';

/* ---------- one great sword: slow, wide, with the whole body ---------- */
const GREAT: Clip[] = [
  {
    keys: [
      [
        0.17,
        pose(
          {
            t: [0.02, -1.1, 0.12],
            h: [0, 0.9],
            ar: [-1.15, 0, -1.05],
            fr: -0.95,
            hr: [2.0, 0, -0.35],
            al: [-1.35, 0, -0.8],
            fl: -0.55,
            at: [0, -0.09, -0.16],
          },
          BACK,
        ),
        20,
      ],
      [
        0.1,
        pose(
          {
            t: [0.36, 0.55, -0.12],
            h: [-0.25, -0.4],
            ar: [-1.42, 0, 0.12],
            fr: -0.05,
            hr: [2.95, 0, 0.1],
            al: [-1.25, 0, -0.1],
            fl: -0.45,
            at: [0, -0.22, 0.5],
          },
          LUNGE,
        ),
        38,
      ],
      [
        0.27,
        pose(
          {
            t: [0.34, 1.15, -0.14],
            h: [-0.25, -0.9],
            ar: [-1.0, 0, 0.85],
            fr: -0.35,
            hr: [2.85, 0, 0.5],
            al: [-0.75, 0, 0.35],
            fl: -0.9,
            at: [0, -0.24, 0.52],
          },
          LUNGE,
        ),
        13,
      ],
    ],
  },
  {
    keys: [
      [
        0.15,
        pose(
          {
            t: [0.42, 1.3, -0.1],
            h: [-0.25, -1.0],
            ar: [-0.6, 0, 0.95],
            fr: -0.7,
            hr: [2.9, 0, 0.6],
            al: [-0.3, 0, 0.4],
            fl: -1.2,
            at: [0, -0.3, 0.3],
          },
          LOW,
        ),
        22,
      ],
      [
        0.1,
        pose(
          {
            t: [-0.12, -0.45, 0.2],
            h: [0, 0.4],
            ar: [-1.9, 0, -0.35],
            fr: -0.05,
            hr: [2.6, 0, -0.15],
            al: [-1.5, 0, -0.55],
            fl: -0.5,
            at: [0, 0.02, 0.6],
          },
          STEP,
        ),
        38,
      ],
      [
        0.27,
        pose(
          {
            t: [-0.3, -1.0, 0.24],
            h: [0.05, 0.85],
            ar: [-2.5, 0, -0.95],
            fr: -0.35,
            hr: [2.1, 0, -0.5],
            al: [-0.4, 0, 0.9],
            fl: -0.4,
            at: [0, 0.04, 0.6],
          },
          STEP,
        ),
        12,
      ],
    ],
  },
  {
    // A whole turn in the air, and all its weight comes down.
    keys: [
      ...[1, 2, 3].map((i): [number, Pose, number] => [
        0.085,
        pose(
          {
            body: [0, (i * Math.PI * 2) / 3],
            t: [-0.1, -0.35],
            ar: [-1.5 - i * 0.45, 0, -0.9 + i * 0.3],
            fr: -0.15,
            hr: [2.7 - i * 0.4, 0, -0.2],
            al: [-1.3 - i * 0.45, 0, -0.35],
            fl: -0.4,
            at: [0, 0.16 * i, 0.12 * i],
          },
          TUCK,
        ),
        34,
      ]),
      [
        0.1,
        pose(
          {
            body: [0.12, Math.PI * 2],
            t: [0.85, 0.05],
            h: [-0.6, 0],
            ar: [-0.95, 0, 0.12],
            fr: -0.03,
            hr: 1.9,
            al: [-0.95, 0, -0.15],
            fl: -0.25,
            at: [0, -0.34, 0.7],
          },
          PLANT,
        ),
        42,
      ],
      [
        0.36,
        pose(
          {
            body: [0.1, Math.PI * 2],
            t: [0.95, 0.05],
            h: [-0.65, 0],
            ar: [-0.8, 0, 0.14],
            fr: -0.1,
            hr: 1.95,
            al: [-0.85, 0, -0.15],
            fl: -0.3,
            at: [0, -0.4, 0.7],
          },
          PLANT,
        ),
        12,
      ],
    ],
  },
];

/* ---------- two blades: low, fast, never still ---------- */
const quick: Clip = {
  keys: [
    [
      0.06,
      pose(
        {
          t: [0.35, -0.75, 0],
          h: [-0.3, 0.7],
          ar: [-1.7, 0, -0.95],
          fr: -1.0,
          hr: [1.8, 0, -0.2],
          al: [0.7, 0, 0.5],
          fl: -0.9,
          hl: 2.4,
          at: [0, -0.2, 0.1],
        },
        LOW,
      ),
      42,
    ],
    [
      0.08,
      pose(
        {
          t: [0.55, 0.7, -0.1],
          h: [-0.45, -0.6],
          ar: [-1.15, 0, 0.6],
          fr: -0.05,
          hr: [2.7, 0, 0.3],
          al: [0.9, 0, 0.55],
          fl: -0.8,
          hl: 2.4,
          at: [0, -0.3, 0.55],
        },
        LUNGE,
      ),
      48,
    ],
    [
      0.13,
      pose(
        {
          t: [0.55, 0.95, -0.1],
          h: [-0.45, -0.8],
          ar: [-0.6, 0, 0.9],
          fr: -0.4,
          hr: [2.8, 0, 0.5],
          al: [0.7, 0, 0.7],
          fl: -1.2,
          hl: 2.2,
          at: [0, -0.3, 0.55],
        },
        LUNGE,
      ),
      18,
    ],
  ],
};
const whirl = (turns: number, d: number): Clip => ({
  keys: Array.from({ length: turns * 4 }, (_, i): [number, Pose, number] => [
    d,
    pose(
      {
        body: [0.12, ((i + 1) * Math.PI) / 2],
        t: [0.3, 0.25],
        h: [-0.2, -0.2],
        ar: [-1.35, 0, -1.15],
        fr: -0.05,
        hr: [2.9, 0, -0.2],
        al: [-1.35, 0, 1.15],
        fl: -0.05,
        hl: [2.9, 0, 0.2],
        at: [0, -0.22 + (i % 2) * 0.08, 0.3],
      },
      i % 2 ? LUNGE : STEP,
    ),
    34,
  ]),
});
const DUAL: Clip[] = [
  quick,
  flipped(quick),
  {
    keys: [
      [
        0.08,
        pose(
          {
            t: [0.6, 0],
            h: [-0.5, 0],
            ar: [-1.35, 0, 0.95],
            fr: -1.1,
            hr: [2.5, 0, 0.5],
            al: [-1.35, 0, -0.95],
            fl: -1.1,
            hl: [2.5, 0, -0.5],
            at: [0, -0.28, 0.15],
          },
          LOW,
        ),
        40,
      ],
      [
        0.1,
        pose(
          {
            t: [-0.1, 0],
            h: [-0.05, 0],
            ar: [-1.35, 0, -1.2],
            fr: -0.03,
            hr: [2.8, 0, -0.35],
            al: [-1.35, 0, 1.2],
            fl: -0.03,
            hl: [2.8, 0, 0.35],
            at: [0, -0.1, 0.6],
          },
          LUNGE,
        ),
        46,
      ],
      [
        0.15,
        pose(
          {
            t: [-0.2, 0],
            h: [0, 0],
            ar: [-0.7, 0, -1.5],
            fr: -0.2,
            hr: [2.8, 0, -0.5],
            al: [-0.7, 0, 1.5],
            fl: -0.2,
            hl: [2.8, 0, 0.5],
            at: [0, -0.1, 0.6],
          },
          LUNGE,
        ),
        16,
      ],
    ],
  },
  whirl(1, 0.085),
  {
    // Up, and down with both points first.
    keys: [
      [
        0.18,
        pose(
          {
            body: [-0.2, 0],
            t: [-0.35, 0],
            h: [0.3, 0],
            ar: [-2.9, 0, -0.35],
            fr: -0.9,
            hr: [3.3, 0, 0],
            al: [-2.9, 0, 0.35],
            fl: -0.9,
            hl: [3.3, 0, 0],
            at: [0, 0.95, 0.3],
          },
          TUCK,
        ),
        22,
      ],
      [
        0.09,
        pose(
          {
            body: [0.3, 0],
            t: [0.75, 0],
            h: [-0.6, 0],
            ar: [-1.05, 0, 0.1],
            fr: -0.1,
            hr: 3.1,
            al: [-1.05, 0, -0.1],
            fl: -0.1,
            hl: 3.1,
            at: [0, -0.4, 0.75],
          },
          PLANT,
        ),
        44,
      ],
      [
        0.24,
        pose(
          {
            body: [0.25, 0],
            t: [0.75, 0],
            h: [-0.65, 0],
            ar: [-0.8, 0, 0.1],
            fr: -0.3,
            hr: 3.1,
            al: [-0.8, 0, -0.1],
            fl: -0.3,
            hl: 3.1,
            at: [0, -0.44, 0.75],
          },
          PLANT,
        ),
        14,
      ],
    ],
  },
];

/* ---------- sword and shield: behind the plate, short and sure ---------- */
const COVER: Brief = { al: [-1.05, 0.25, 0.1], fl: [-1.15, -0.55, 0] };
const SHIELD: Clip[] = [
  {
    keys: [
      [
        0.11,
        pose(
          {
            ...COVER,
            t: [0.12, -0.75],
            h: [-0.1, 0.65],
            ar: [0.65, 0, -0.35],
            fr: -1.85,
            hr: 2.75,
            at: [0, -0.16, -0.08],
          },
          BACK,
        ),
        28,
      ],
      [
        0.09,
        pose(
          {
            al: [-0.5, 0.2, 0.5],
            fl: [-1.3, -0.5, 0],
            t: [0.28, 0.6],
            h: [-0.25, -0.5],
            ar: [-1.5, 0, 0.12],
            fr: -0.02,
            hr: 3.05,
            at: [0, -0.24, 0.62],
          },
          LUNGE,
        ),
        46,
      ],
      [
        0.16,
        pose(
          {
            al: [-0.6, 0.2, 0.4],
            fl: [-1.3, -0.5, 0],
            t: [0.28, 0.55],
            h: [-0.25, -0.45],
            ar: [-1.42, 0, 0.12],
            fr: -0.08,
            hr: 3.0,
            at: [0, -0.24, 0.6],
          },
          LUNGE,
        ),
        15,
      ],
    ],
  },
  {
    keys: [
      [
        0.1,
        pose(
          {
            ...COVER,
            t: [0.05, -0.85],
            h: [0, 0.75],
            ar: [-1.5, 0, -1.2],
            fr: -0.95,
            hr: [2.2, 0, -0.35],
            at: [0, -0.08, 0.1],
          },
          BACK,
        ),
        28,
      ],
      [
        0.09,
        pose(
          {
            al: [-0.55, 0.2, 0.75],
            fl: [-1.1, -0.4, 0],
            t: [0.2, 0.65],
            h: [-0.15, -0.55],
            ar: [-1.4, 0, 0.45],
            fr: -0.05,
            hr: [2.9, 0, 0.2],
            at: [0, -0.14, 0.45],
          },
          STEP,
        ),
        42,
      ],
      [
        0.17,
        pose(
          {
            al: [-0.6, 0.2, 0.7],
            fl: [-1.1, -0.4, 0],
            t: [0.2, 0.9],
            h: [-0.15, -0.75],
            ar: [-1.0, 0, 0.85],
            fr: -0.3,
            hr: [2.8, 0, 0.5],
            at: [0, -0.14, 0.45],
          },
          STEP,
        ),
        14,
      ],
    ],
  },
  {
    // All the weight behind the shield.
    keys: [
      [
        0.12,
        pose(
          {
            t: [0.3, 0.85],
            h: [-0.25, -0.75],
            al: [0.1, 0.3, 0.35],
            fl: [-1.7, -0.4, 0],
            ar: [-0.5, 0, 0.35],
            fr: -1.1,
            hr: 2.5,
            at: [0, -0.24, -0.05],
          },
          LOW,
        ),
        26,
      ],
      [
        0.1,
        pose(
          {
            t: [0.4, -0.7],
            h: [-0.35, 0.65],
            al: [-1.55, 0.15, -0.05],
            fl: [-0.55, -0.6, 0],
            ar: [0.75, 0, -0.65],
            fr: -0.7,
            hr: 2.3,
            at: [0, -0.2, 0.8],
          },
          LUNGE,
        ),
        46,
      ],
      [
        0.2,
        pose(
          {
            t: [0.36, -0.75],
            h: [-0.35, 0.7],
            al: [-1.5, 0.15, 0.05],
            fl: [-0.7, -0.6, 0],
            ar: [0.6, 0, -0.75],
            fr: -0.8,
            hr: 2.3,
            at: [0, -0.2, 0.76],
          },
          LUNGE,
        ),
        14,
      ],
    ],
  },
  {
    keys: [
      [
        0.17,
        pose(
          {
            t: [-0.32, -0.3],
            h: [0.1, 0.25],
            ar: [-3.0, 0, -0.1],
            fr: -0.85,
            hr: 1.1,
            al: [-1.2, 0.2, 0.25],
            fl: [-1.0, -0.5, 0],
            at: [0, 0.42, 0.15],
          },
          TUCK,
        ),
        22,
      ],
      [
        0.09,
        pose(
          {
            t: [0.6, 0.35],
            h: [-0.45, -0.3],
            ar: [-1.0, 0, 0.2],
            fr: -0.03,
            hr: 1.95,
            al: [0.1, 0.2, 0.8],
            fl: [-1.2, -0.4, 0],
            at: [0, -0.24, 0.6],
          },
          LUNGE,
        ),
        42,
      ],
      [
        0.26,
        pose(
          {
            t: [0.62, 0.45],
            h: [-0.45, -0.4],
            ar: [-0.7, 0, 0.35],
            fr: -0.15,
            hr: 2.0,
            al: [-0.1, 0.2, 0.75],
            fl: [-1.2, -0.4, 0],
            at: [0, -0.26, 0.6],
          },
          LUNGE,
        ),
        13,
      ],
    ],
  },
];

/* ---------- a staff: wide sleeves, both hands, and a twirl ---------- */
const STAFF: Clip[] = [
  {
    keys: [
      [
        0.12,
        pose({
          t: [-0.12, -0.75, 0.08],
          h: [0, 0.65],
          ar: [-1.1, 0, -1.1],
          fr: -1.1,
          hr: [1.9, 0, -0.3],
          al: [-0.5, 0, 0.6],
          fl: -1.2,
          at: [0, 0.03, -0.1],
        }),
        24,
      ],
      [
        0.12,
        pose(
          {
            t: [0.2, 0.5],
            h: [-0.12, -0.45],
            ar: [-1.5, 0, 0.1],
            fr: -0.05,
            hr: [2.75, 0, 0],
            al: [0.5, 0, 0.95],
            fl: -0.4,
            at: [0, -0.1, 0.25],
          },
          LUNGE,
        ),
        34,
      ],
      [
        0.2,
        pose(
          {
            t: [0.16, 0.6],
            h: [-0.12, -0.5],
            ar: [-1.4, 0, 0.2],
            fr: -0.12,
            hr: [2.7, 0, 0.1],
            al: [0.45, 0, 0.9],
            fl: -0.5,
            at: [0, -0.1, 0.24],
          },
          LUNGE,
        ),
        12,
      ],
    ],
  },
  {
    // The staff stays planted: it is the other hand that throws.
    keys: [
      [
        0.12,
        pose({
          t: [-0.05, 0.75],
          h: [0, -0.65],
          ar: [-0.4, 0, -0.55],
          fr: -0.6,
          hr: 1.0,
          al: [-0.6, 0, 0.8],
          fl: -2.0,
          at: [0, 0, -0.08],
        }),
        24,
      ],
      [
        0.12,
        pose(
          {
            t: [0.12, -0.55],
            h: [-0.05, 0.5],
            ar: [-0.1, 0, -0.9],
            fr: -0.7,
            hr: [0.8, 0, 0.5],
            al: [-1.55, 0, -0.05],
            fl: -0.02,
            hl: -0.6,
            at: [0, -0.06, 0.22],
          },
          STEP,
        ),
        36,
      ],
      [
        0.2,
        pose(
          {
            t: [0.08, -0.65],
            h: [-0.05, 0.6],
            ar: [-0.1, 0, -0.9],
            fr: -0.7,
            hr: [0.8, 0, 0.5],
            al: [-1.65, 0, 0.1],
            fl: -0.12,
            hl: -0.8,
            at: [0, -0.04, 0.2],
          },
          STEP,
        ),
        12,
      ],
    ],
  },
  {
    keys: [
      ...[0, 1, 2, 3].map((i): [number, Pose, number] => [
        0.065,
        pose({
          t: [-0.2, -0.2 + i * 0.1],
          h: [-0.15, 0.1],
          ar: [-2.75, 0, -0.3],
          fr: -0.15,
          hr: [2.9, 0, (i + 1) * (Math.PI / 2)],
          al: [-0.7, 0, 1.0],
          fl: -0.6,
          at: [0, 0.12 + i * 0.07, 0],
        }),
        36,
      ]),
      [
        0.12,
        pose(
          {
            t: [0.35, 0.15],
            h: [-0.3, -0.1],
            ar: [-1.45, 0, -0.05],
            fr: -0.02,
            hr: [2.3, 0, Math.PI * 2],
            al: [-1.4, 0, 0.35],
            fl: -0.05,
            hl: -0.6,
            at: [0, -0.14, 0.3],
          },
          LUNGE,
        ),
        40,
      ],
      [
        0.3,
        pose(
          {
            t: [0.3, 0.1],
            h: [-0.3, -0.1],
            ar: [-1.35, 0, -0.1],
            fr: -0.1,
            hr: [2.2, 0, Math.PI * 2],
            al: [-1.3, 0, 0.45],
            fl: -0.15,
            hl: -0.8,
            at: [0, -0.14, 0.28],
          },
          LUNGE,
        ),
        12,
      ],
    ],
  },
];

/* ---------- a bow ---------- */
const DRAW: Brief = {
  t: [0, -1.1],
  h: [0, 1.0],
  al: [0, 0, 1.5],
  fl: 0,
  hl: [1.57, 0, -1.57],
  ar: [-0.2, 0, -1.5],
  fr: [-2.45, 0, 0],
};
const LOOSE: Brief = {
  t: [-0.06, -1.18],
  h: [0, 1.08],
  al: [0, 0, 1.53],
  fl: 0,
  hl: [1.57, 0, -1.57],
  ar: [0.35, 0, -1.4],
  fr: [-1.3, 0, 0],
};
const shot = (stance: Pose, at: V3, tilt = 0, draw = 0.12): Clip => ({
  keys: [
    [draw, pose({ ...DRAW, t: [tilt, -1.1], at }, stance), 30],
    [0.2, pose({ ...LOOSE, t: [tilt - 0.06, -1.18], at }, stance), 32],
  ],
});
const BOW: Clip[] = [
  shot(legs([-0.25, 0.1, 0.25], 0.15, [0.15, -0.1, -0.28], 0.1), [0, -0.03, 0]),
  shot(LOW, [0, -0.38, 0.1]),
  shot(legs([-0.75, 0.1, 0.2], 0.5, [0.55, -0.1, -0.25], 0.15), [0, -0.16, 0.2], 0.12),
  {
    // A leap backwards, three arrows from the air, and a knee on the ground.
    keys: [
      [0.08, pose({ ...DRAW, t: [0.35, -0.8], at: [0, -0.3, 0.05] }, LOW), 34],
      [0.16, pose({ ...DRAW, body: [-0.3, 0], at: [0, 0.75, -0.1] }, TUCK), 24],
      [0.16, pose({ ...LOOSE, body: [-0.35, 0], at: [0, 0.85, -0.15] }, TUCK), 34],
      [0.2, pose({ ...LOOSE, t: [0.3, -0.9], at: [0, -0.4, 0] }, LOW), 24],
    ],
  },
];

/** The other way of each shot: the hip turned away, across the body, and spinning on the heels. */
const BOW2: Clip[] = [
  shot(LUNGE, [0.05, -0.24, -0.1], -0.14),
  shot(WIDE, [-0.06, -0.12, 0], 0.2),
  shot(flip(LOW), [0, -0.34, -0.12], -0.1),
  {
    // Turns with the arrow already on the string.
    keys: [
      [
        0.09,
        pose({ ...DRAW, body: [0, (Math.PI * 2) / 3], t: [0.2, -0.8], at: [0, -0.2, -0.05] }, STEP),
        30,
      ],
      [
        0.11,
        pose({ ...DRAW, body: [0, (Math.PI * 4) / 3], t: [0, -0.9], at: [0, 0.18, -0.1] }, TUCK),
        30,
      ],
      [
        0.12,
        pose(
          { ...LOOSE, body: [0, Math.PI * 2], t: [0.05, -0.95, 0.12], at: [0, -0.2, -0.12] },
          LUNGE,
        ),
        36,
      ],
      [
        0.28,
        pose(
          { ...LOOSE, body: [0, Math.PI * 2], t: [0.15, -0.8, 0.08], at: [0, -0.28, -0.1] },
          LUNGE,
        ),
        14,
      ],
    ],
  },
];

/* ---------- a sceptre: open hands, unhurried ---------- */
const HOLY: Clip[] = [
  {
    keys: [
      [
        0.13,
        pose({
          t: [-0.15, -0.35, 0.1],
          h: [0.05, 0.3],
          ar: [-2.5, 0, -0.75],
          fr: -0.7,
          hr: 1.7,
          al: [-0.8, 0, 0.4],
          fl: -1.5,
          at: [0, 0.05, -0.05],
        }),
        22,
      ],
      [
        0.12,
        pose(
          {
            t: [0.15, 0.3],
            h: [-0.1, -0.25],
            ar: [-1.4, 0, 0.05],
            fr: -0.1,
            hr: 2.0,
            al: [-0.2, 0, 1.2],
            fl: -0.4,
            at: [0, -0.05, 0.18],
          },
          STEP,
        ),
        32,
      ],
      [
        0.2,
        pose(
          {
            t: [0.12, 0.4],
            h: [-0.1, -0.3],
            ar: [-1.25, 0, 0.15],
            fr: -0.2,
            hr: 2.0,
            al: [-0.3, 0, 1.25],
            fl: -0.5,
            at: [0, -0.04, 0.16],
          },
          STEP,
        ),
        11,
      ],
    ],
  },
  {
    keys: [
      [
        0.13,
        pose({
          t: [0.25, 0],
          h: [0.25, 0],
          ar: [-0.95, 0, 0.45],
          fr: -1.6,
          hr: 1.9,
          al: [-0.95, 0, -0.45],
          fl: -1.6,
          at: [0, -0.1, -0.05],
        }),
        22,
      ],
      [
        0.12,
        pose(
          {
            t: [-0.1, 0],
            h: [-0.1, 0],
            ar: [-1.4, 0, -0.55],
            fr: -0.1,
            hr: 1.9,
            al: [-1.4, 0, 0.55],
            fl: -0.1,
            hl: -0.7,
            at: [0, 0.05, 0.2],
          },
          LUNGE,
        ),
        32,
      ],
      [
        0.2,
        pose(
          {
            t: [-0.15, 0],
            h: [-0.15, 0],
            ar: [-1.25, 0, -0.8],
            fr: -0.2,
            hr: 1.8,
            al: [-1.25, 0, 0.8],
            fl: -0.2,
            hl: -0.8,
            at: [0, 0.05, 0.18],
          },
          LUNGE,
        ),
        11,
      ],
    ],
  },
  {
    // Calls the sky with the sceptre high, and brings it down.
    keys: [
      [
        0.24,
        pose(
          {
            t: [-0.3, 0.1],
            h: [-0.4, 0],
            ar: [-3.0, 0, -0.12],
            fr: 0,
            hr: 3.0,
            al: [-0.7, 0, 1.35],
            fl: -0.3,
            hl: -0.8,
            at: [0, 0.24, 0],
          },
          legs([0.12, 0, 0.05], 0.45, [0.25, 0, -0.05], 0.7),
        ),
        18,
      ],
      [
        0.12,
        pose(
          {
            t: [0.35, 0.05],
            h: [-0.25, 0],
            ar: [-1.2, 0, 0],
            fr: -0.05,
            hr: 1.6,
            al: [-1.0, 0, 0.7],
            fl: -0.2,
            at: [0, -0.14, 0.2],
          },
          LUNGE,
        ),
        34,
      ],
      [
        0.3,
        pose(
          {
            t: [0.25, 0],
            h: [-0.2, 0],
            ar: [-1.1, 0, -0.05],
            fr: -0.15,
            hr: 1.5,
            al: [-0.9, 0, 0.8],
            fl: -0.3,
            at: [0, -0.12, 0.18],
          },
          LUNGE,
        ),
        10,
      ],
    ],
  },
];

/* ---------- getting out of the way ---------- */
const EVADES: Partial<Record<Anim, Clip>> = {
  /** Flat against the wind with the arms behind. */
  shade: {
    keys: [
      [
        0.24,
        pose(
          {
            body: [0.35, 0],
            t: [0.85, 0],
            h: [-0.75, 0],
            ar: [1.25, 0, -0.35],
            fr: -0.1,
            hr: 2.0,
            al: [1.25, 0, 0.35],
            fl: -0.1,
            hl: 2.0,
            at: [0, -0.36, 0.2],
          },
          LUNGE,
        ),
        40,
      ],
      [0.12, pose({ t: [0.5, -0.5], h: [-0.4, 0.45], at: [0, -0.3, 0] }, LOW), 20],
    ],
  },
  blink: {
    keys: [
      [
        0.17,
        pose(
          {
            t: [-0.3, 0],
            h: [0.2, 0],
            ar: [-1.0, 0, 0.7],
            fr: -1.6,
            hr: 1.5,
            al: [-1.0, 0, -0.7],
            fl: -1.6,
            at: [0, 0.22, 0],
          },
          TUCK,
        ),
        36,
      ],
      [
        0.18,
        pose(
          {
            t: [0.25, 0.3],
            h: [-0.2, -0.25],
            ar: [-0.6, 0, -0.9],
            al: [-0.4, 0, 1.1],
            at: [0, -0.2, 0],
          },
          WIDE,
        ),
        20,
      ],
    ],
  },
  parry: {
    keys: [
      [
        0.3,
        pose(
          {
            t: [0.15, -0.35],
            h: [-0.1, 0.3],
            al: [-1.55, 0.1, -0.15],
            fl: [-0.75, -0.7, 0],
            ar: [0.45, 0, -0.55],
            fr: -1.1,
            hr: 2.2,
            at: [0, -0.18, 0.12],
          },
          WIDE,
        ),
        44,
      ],
    ],
  },
  /** The blow goes away with a sweep of the shield. */
  deflect: {
    keys: [
      [
        0.12,
        pose(
          {
            t: [-0.1, 0.75, -0.1],
            h: [0, -0.6],
            al: [-1.7, 0.2, 1.25],
            fl: [-0.45, -0.3, 0],
            ar: [0.6, 0, -0.5],
            fr: -1.7,
            hr: 2.6,
            at: [0, -0.1, 0.3],
          },
          LUNGE,
        ),
        48,
      ],
      [
        0.26,
        pose(
          {
            t: [-0.1, 0.85, -0.1],
            h: [0, -0.7],
            al: [-1.6, 0.2, 1.4],
            fl: [-0.5, -0.3, 0],
            ar: [0.6, 0, -0.5],
            fr: -1.7,
            hr: 2.6,
            at: [0, -0.12, 0.3],
          },
          LUNGE,
        ),
        12,
      ],
    ],
  },
  nova: {
    keys: [
      [
        0.1,
        pose(
          {
            t: [0.55, 0],
            h: [0.3, 0],
            ar: [-0.9, 0, 0.5],
            fr: -1.9,
            al: [-0.9, 0, -0.5],
            fl: -1.9,
            at: [0, -0.32, 0],
          },
          PLANT,
        ),
        34,
      ],
      [
        0.38,
        pose(
          {
            t: [-0.35, 0],
            h: [-0.45, 0],
            ar: [-2.3, 0, -0.95],
            fr: -0.1,
            hr: 2.0,
            al: [-2.3, 0, 0.95],
            fl: -0.1,
            hl: -0.6,
            at: [0, 0.34, 0],
          },
          legs([0.15, 0, 0.08], 0.6, [0.3, 0, -0.08], 0.9),
        ),
        26,
      ],
    ],
  },
  /** A new weapon comes out with a flourish. */
  swap: {
    keys: [
      [
        0.07,
        pose({ t: [0, -0.5], ar: [-2.7, 0, -0.5], fr: -1.6, hr: 0.6, al: [0.4, 0, 0.6] }, WIDE),
        60,
      ],
      [
        0.24,
        pose(
          {
            t: [0.1, 0.25],
            h: [-0.05, -0.2],
            ar: [-1.2, 0, -0.75],
            fr: -0.1,
            hr: 2.4,
            al: [-0.3, 0, 0.8],
            fl: -0.6,
            at: [0, -0.12, 0],
          },
          WIDE,
        ),
        24,
      ],
    ],
  },
};
/** Two ways of giving each step of a chain: they take turns. */
const both = (one: Clip[], two?: Clip[]) => [...one, ...(two ?? one)].map(fluid);
const COMBOS: Record<Hold, Clip[]> = {
  guerrero: both(GREAT, SECOND.guerrero),
  asesino: both(DUAL, SECOND.asesino),
  tanque: both(SHIELD, SECOND.tanque),
  mago: both(STAFF, SECOND.mago),
  arquero: both(BOW, BOW2),
  sanador: both(HOLY, SECOND.sanador),
  punos: FISTS.map(fluid),
};
/** The great blow of each weapon, held back until it is let go: the feet stay on the ground. */
export const charged = (hold: Hold): Clip => {
  const drawn: Record<ClassId, Clip[]> = {
    guerrero: GREAT,
    asesino: DUAL,
    tanque: SHIELD,
    mago: STAFF,
    arquero: BOW,
    sanador: HOLY,
  };
  // The first pose of the last one, as it was drawn; the great sword waits behind the shoulder.
  const own = drawn[hold as ClassId];
  const from = !own ? CHARGE : own[hold === 'guerrero' ? 0 : own.length - 1].keys[0][1];
  const stance = legs([-1.08, 0.2, 0.24], 1.12, [0.08, -0.5, -0.3], 0.95);
  const low: Pose = { ...from, ...stance, at: [0, -0.14, -0.06] };
  delete low['body'];
  // Gets there soon, and from then on it winds up slowly, lower and further back.
  const [x, y, z] = low['torso'] ?? [0, 0, 0];
  const tight: Pose = {
    ...low,
    torso: [x + 0.1, y * 1.18, z],
    at: [0, -0.24, -0.12],
  };
  return {
    keys: [
      [0.3, low, 15],
      [1.3, tight, 10],
    ],
    hold: 1.2,
  };
};
/** What each one adds to what everybody knows how to do. */
export const clipsOf = (hold: Hold): Clips => ({
  ...EVADES,
  attack: COMBOS[hold],
  ...(hold === 'asesino' && { spin: fluid(whirl(2, 0.055)) }),
  ...(hold === 'punos' && FIST_CLIPS),
});
