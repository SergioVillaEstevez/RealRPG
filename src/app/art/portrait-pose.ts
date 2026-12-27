import { ClassId } from '../core/models';
import { P } from './ink';

/*
 * One stance per class. Distances are those of the sheet in portrait-body.ts; angles are in
 * degrees, 0 pointing to the ground and growing towards the right of the picture.
 */
interface Arm {
  upper: number;
  fore: number;
  /** Shorter when the limb points at the viewer. */
  long?: [number, number];
  /** Closed around a grip, open with the fingers spread, resting on the hip, or at ease. */
  hand: 'fist' | 'open' | 'hip' | 'ease';
  /** Turn of the hand when it does not follow the forearm. */
  turn?: number;
  /** Swaps the side of the thumb. */
  flip?: boolean;
  /** Direction of what it holds: 0 is upright. */
  hold?: number;
}
interface Leg {
  thigh: number;
  shin: number;
  long?: [number, number];
  shoe: 'front' | 'side';
  /** Turn of the foot, and which way it looks. */
  foot: number;
  flip?: boolean;
}
/** Both edges of a coat tail from the waist down; they meet at the tip. */
interface Tail {
  in: P[];
  out: P[];
}
export interface Pose {
  /** Lean of the trunk over the hips, and extra tilt of the head. */
  lean: number;
  tilt: number;
  arms: [Arm, Arm];
  legs: [Leg, Leg];
  /** The leg drawn on top. */
  near: 0 | 1;
  tails: [Tail, Tail];
  back: P[];
  cape: { wind: number; long: number };
  /** Room it needs on the sheet: centre, top, width and height. */
  box: [x: number, y: number, w: number, h: number];
}

export const POSES: Record<ClassId, Pose> = {
  // Greatsword against the shoulder, fist on the hip.
  guerrero: {
    lean: 0.07,
    tilt: -0.05,
    arms: [
      { upper: -38, fore: -158, long: [112, 96], hand: 'fist', hold: -24, turn: -112 },
      { upper: 46, fore: -40, long: [118, 100], hand: 'hip' },
    ],
    legs: [
      { thigh: -13, shin: -5, shoe: 'front', foot: 10 },
      { thigh: 17, shin: 11, shoe: 'side', foot: 4, flip: true },
    ],
    near: 0,
    tails: [
      {
        in: [
          [257, 420],
          [232, 520],
          [196, 620],
          [150, 700],
          [92, 756],
        ],
        out: [
          [238, 410],
          [194, 490],
          [140, 580],
          [92, 670],
          [92, 756],
        ],
      },
      {
        in: [
          [392, 400],
          [424, 520],
          [474, 620],
          [530, 700],
          [604, 744],
        ],
        out: [
          [446, 420],
          [504, 500],
          [570, 580],
          [606, 660],
          [604, 744],
        ],
      },
    ],
    back: [
      [214, 540],
      [168, 690],
      [250, 730],
      [340, 700],
      [430, 736],
      [512, 690],
      [474, 540],
    ],
    cape: { wind: 0.12, long: 0.98 },
    box: [330, -140, 700, 1136],
  },
  // Low lunge, one dagger before the chest and the other behind.
  asesino: {
    lean: -0.24,
    tilt: 0.16,
    arms: [
      { upper: -76, fore: 152, long: [100, 96], hand: 'fist', hold: -62, turn: -170 },
      { upper: 62, fore: 82, long: [118, 104], hand: 'fist', hold: 118, flip: true },
    ],
    legs: [
      { thigh: -66, shin: 6, long: [184, 196], shoe: 'side', foot: 0 },
      { thigh: 44, shin: 60, long: [190, 196], shoe: 'side', foot: -26, flip: true },
    ],
    near: 0,
    tails: [
      {
        in: [
          [257, 420],
          [262, 500],
          [250, 580],
          [262, 660],
          [312, 724],
        ],
        out: [
          [238, 410],
          [206, 490],
          [190, 580],
          [218, 676],
          [312, 724],
        ],
      },
      {
        in: [
          [392, 400],
          [470, 474],
          [570, 500],
          [676, 470],
          [770, 372],
        ],
        out: [
          [446, 420],
          [520, 410],
          [606, 396],
          [690, 350],
          [770, 372],
        ],
      },
    ],
    back: [
      [250, 540],
      [286, 660],
      [400, 700],
      [540, 650],
      [650, 560],
      [540, 450],
    ],
    cape: { wind: 0.34, long: 0.72 },
    box: [396, 0, 800, 860],
  },
  // Floating, a spell in the raised hand.
  mago: {
    lean: 0.05,
    tilt: -0.1,
    arms: [
      { upper: -46, fore: -74, long: [116, 96], hand: 'fist', hold: -9 },
      { upper: 66, fore: 152, long: [112, 100], hand: 'open', turn: 168 },
    ],
    legs: [
      { thigh: -4, shin: 5, shoe: 'front', foot: 6 },
      { thigh: 26, shin: -30, long: [172, 168], shoe: 'side', foot: 48, flip: true },
    ],
    near: 1,
    tails: [
      {
        in: [
          [257, 420],
          [236, 540],
          [196, 650],
          [140, 740],
          [58, 790],
        ],
        out: [
          [238, 410],
          [180, 510],
          [112, 610],
          [58, 700],
          [58, 790],
        ],
      },
      {
        in: [
          [392, 400],
          [416, 520],
          [470, 640],
          [540, 730],
          [634, 770],
        ],
        out: [
          [446, 420],
          [520, 510],
          [600, 600],
          [640, 690],
          [634, 770],
        ],
      },
    ],
    back: [
      [196, 580],
      [160, 730],
      [250, 800],
      [330, 750],
      [420, 820],
      [520, 740],
      [480, 560],
    ],
    cape: { wind: -0.1, long: 0.98 },
    box: [336, -40, 720, 1040],
  },
  // Weight on one leg, light on the open palm.
  sanador: {
    lean: -0.05,
    tilt: 0.1,
    arms: [
      { upper: -24, fore: -64, long: [122, 88], hand: 'fist', hold: 5 },
      { upper: 22, fore: 98, long: [118, 100], hand: 'open', turn: 112 },
    ],
    legs: [
      { thigh: 3, shin: 0, shoe: 'front', foot: 4 },
      { thigh: 13, shin: -9, shoe: 'side', foot: 16, flip: true },
    ],
    near: 0,
    tails: [
      {
        in: [
          [257, 420],
          [246, 540],
          [226, 670],
          [206, 790],
          [150, 880],
        ],
        out: [
          [238, 410],
          [198, 520],
          [158, 660],
          [132, 780],
          [150, 880],
        ],
      },
      {
        in: [
          [392, 400],
          [410, 540],
          [446, 660],
          [500, 760],
          [590, 830],
        ],
        out: [
          [446, 420],
          [492, 520],
          [546, 620],
          [590, 720],
          [590, 830],
        ],
      },
    ],
    back: [
      [222, 560],
      [190, 770],
      [280, 850],
      [370, 810],
      [470, 830],
      [462, 560],
    ],
    cape: { wind: 0.06, long: 1 },
    box: [340, -10, 700, 1040],
  },
  // Behind the shield, sword ready over the shoulder.
  tanque: {
    lean: 0.06,
    tilt: -0.02,
    arms: [
      { upper: -78, fore: -166, long: [118, 100], hand: 'fist', hold: 32, turn: -118 },
      { upper: 28, fore: -14, long: [104, 78], hand: 'fist' },
    ],
    legs: [
      { thigh: -31, shin: -4, long: [196, 198], shoe: 'side', foot: 0 },
      { thigh: 30, shin: 6, long: [196, 198], shoe: 'side', foot: 0, flip: true },
    ],
    near: 0,
    tails: [
      {
        in: [
          [257, 420],
          [226, 510],
          [170, 600],
          [110, 670],
          [40, 700],
        ],
        out: [
          [238, 410],
          [176, 480],
          [108, 550],
          [52, 620],
          [40, 700],
        ],
      },
      {
        in: [
          [392, 400],
          [434, 510],
          [494, 610],
          [560, 680],
          [634, 706],
        ],
        out: [
          [446, 420],
          [520, 490],
          [590, 560],
          [632, 630],
          [634, 706],
        ],
      },
    ],
    back: [
      [210, 540],
      [180, 690],
      [270, 730],
      [350, 700],
      [440, 730],
      [510, 680],
      [470, 540],
    ],
    cape: { wind: 0, long: 0.92 },
    box: [330, -60, 780, 1000],
  },
  // Full draw towards the left.
  arquero: {
    lean: 0.1,
    tilt: -0.12,
    arms: [
      { upper: -76, fore: -84, long: [104, 98], hand: 'fist', hold: 4 },
      { upper: 104, fore: -80, long: [112, 104], hand: 'fist', flip: false },
    ],
    legs: [
      { thigh: -19, shin: -11, shoe: 'side', foot: -4 },
      { thigh: 22, shin: 13, shoe: 'side', foot: 4, flip: true },
    ],
    near: 0,
    tails: [
      {
        in: [
          [257, 420],
          [244, 520],
          [236, 630],
          [256, 720],
          [318, 780],
        ],
        out: [
          [238, 410],
          [202, 510],
          [180, 630],
          [214, 740],
          [318, 780],
        ],
      },
      {
        in: [
          [392, 400],
          [438, 510],
          [522, 590],
          [620, 620],
          [716, 578],
        ],
        out: [
          [446, 420],
          [520, 466],
          [604, 500],
          [676, 516],
          [716, 578],
        ],
      },
    ],
    back: [
      [220, 540],
      [226, 700],
      [330, 760],
      [450, 730],
      [570, 660],
      [500, 500],
    ],
    cape: { wind: 0.16, long: 0.92 },
    box: [330, -30, 800, 1030],
  },
};

/* ---------- geometry ---------- */
const RAD = Math.PI / 180;
export const step = (p: P, deg: number, len: number): P => [
  p[0] + Math.sin(deg * RAD) * len,
  p[1] + Math.cos(deg * RAD) * len,
];
export const between = (a: P, b: P, t: number): P => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
export const angleOf = (a: P, b: P) => Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD;
/** Smooth curve through every point, as the rest of a path that already is at the first one. */
export function curve(p: P[]): string {
  let d = '';
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    const f = (v: number) => v.toFixed(1);
    d += ` C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
const move = (p: P) => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
export const along = (p: P[]) => move(p[0]) + curve(p);

/** Limb with a joint: outline, the side away from the light, and folds inside the bend. */
export function tube(a: P, b: P, c: P, wa: number, wb: number, wc: number) {
  const n = (u: P, v: P): P => {
    const m = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
    return [-(v[1] - u[1]) / m, (v[0] - u[0]) / m];
  };
  const [n1, n2] = [n(a, b), n(b, c)];
  const m = Math.hypot(n1[0] + n2[0], n1[1] + n2[1]) || 1;
  const nb: P = [(n1[0] + n2[0]) / m, (n1[1] + n2[1]) / m];
  const turn = n1[0] * n2[1] - n1[1] * n2[0];
  const off = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];
  // The inside of the bend sinks, the outside keeps the bone.
  const side = (s: number): P[] => [
    off(a, n1, s * wa),
    off(between(a, b, 0.5), n1, s * (wa * 0.55 + wb * 0.5)),
    off(b, nb, s * wb * (s * turn > 0 ? 1 - 0.34 * Math.abs(turn) : 1 + 0.12 * Math.abs(turn))),
    off(between(b, c, 0.4), n2, s * (wb * 0.6 + wc * 0.46)),
    off(c, n2, s * wc),
  ];
  const [l, r] = [side(1), side(-1)];
  // Round start, like the head of the bone.
  const round = [-60, -30, 0, 30, 60].map((q): P => {
    const [c1, s1] = [Math.cos(q * RAD), Math.sin(q * RAD)];
    return [a[0] + (-n1[1] * c1 + n1[0] * s1) * wa, a[1] + (n1[0] * c1 + n1[1] * s1) * wa];
  });
  const outline =
    move(l[0]) +
    curve(l) +
    ` L${r[4][0].toFixed(1)} ${r[4][1].toFixed(1)}` +
    curve([...r].reverse()) +
    curve([r[0], ...round, l[0]]) +
    'Z';
  // Light comes from the upper left.
  const lit = nb[0] * 0.8 + nb[1] * 0.6 > 0 ? 1 : -1;
  const far = lit > 0 ? l : r;
  const spine = [a, between(a, b, 0.5), b, between(b, c, 0.5), c];
  const mid = far.map((p, i) => between(spine[i], p, 0.42));
  const wide = far.map((p, i) => between(spine[i], p, 1.5));
  const dark =
    move(mid[0]) + curve(mid) + ` L${wide[4][0]} ${wide[4][1]}` + curve([...wide].reverse()) + 'Z';
  const hollow = turn > 0 ? l : r;
  const bump = turn > 0 ? r : l;
  return { round, outline, dark, l, r, hollow, bump, bend: Math.abs(turn) };
}
