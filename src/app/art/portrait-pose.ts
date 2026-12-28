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
  /** Closed around a grip, resting on the hip, or at ease. */
  hand: 'fist' | 'hip' | 'ease';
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

/** The coat hanging, moved by the wind the more the lower it gets. */
function coat(wind: number, open = 1): Pick<Pose, 'tails' | 'back'> {
  const blow = (l: P[]) =>
    l.map(([x, y]): P => {
      const k = Math.max(0, (y - 420) / 460) ** 1.6;
      return [x + ((x - 326) * (open - 1) + wind * 100) * k, y - Math.abs(wind) * 26 * k];
    });
  return {
    tails: [
      {
        in: blow([
          [257, 420],
          [246, 540],
          [228, 670],
          [212, 790],
          [172, 876],
        ]),
        out: blow([
          [236, 412],
          [208, 520],
          [176, 660],
          [152, 780],
          [172, 876],
        ]),
      },
      {
        in: blow([
          [392, 400],
          [406, 540],
          [432, 660],
          [470, 770],
          [534, 850],
        ]),
        out: blow([
          [424, 414],
          [452, 520],
          [492, 630],
          [528, 740],
          [534, 850],
        ]),
      },
    ],
    back: blow([
      [226, 560],
      [204, 770],
      [286, 836],
      [370, 806],
      [462, 822],
      [456, 560],
    ]),
  };
}
const STAND: Pose['legs'] = [
  { thigh: -7, shin: -2, shoe: 'front', foot: 3 },
  { thigh: 9, shin: 4, long: [198, 196], shoe: 'front', foot: -4, flip: true },
];
/** One foot ahead of the other, as if walking up to you. */
const WALK: Pose['legs'] = [
  { thigh: -3, shin: 3, shoe: 'front', foot: 2 },
  { thigh: 8, shin: 1, long: [190, 168], shoe: 'front', foot: -3, flip: true },
];
const BOX: Pose['box'] = [330, -56, 660, 1046];
/** Arm at rest beside the body. */
const REST: Arm = { upper: 9, fore: 2, hand: 'ease' };

export const POSES: Record<ClassId, Pose> = {
  // Greatsword planted on the ground, a hand on its grip.
  guerrero: {
    lean: 0.03,
    tilt: -0.02,
    arms: [{ upper: -17, fore: -34, long: [144, 104], hand: 'fist', hold: 180, turn: -82 }, REST],
    legs: STAND,
    near: 0,
    ...coat(0.35),
    cape: { wind: 0.08, long: 0.98 },
    box: BOX,
  },
  // A dagger in each hand, walking.
  asesino: {
    lean: -0.03,
    tilt: 0.03,
    arms: [
      { upper: -12, fore: -16, hand: 'fist', hold: 214, turn: -44 },
      { upper: 12, fore: 16, hand: 'fist', hold: 146, turn: 44 },
    ],
    legs: WALK,
    near: 0,
    ...coat(0.6),
    cape: { wind: 0.12, long: 0.96 },
    box: BOX,
  },
  // Staff on the ground, the other hand on the hip.
  mago: {
    lean: 0.03,
    tilt: -0.04,
    arms: [
      { upper: -15, fore: -56, long: [140, 94], hand: 'fist', hold: 0, turn: -80 },
      { upper: 32, fore: -42, long: [138, 104], hand: 'hip' },
    ],
    legs: STAND,
    near: 0,
    ...coat(0.3, 1.1),
    cape: { wind: 0.06, long: 1 },
    box: BOX,
  },
  // Staff on the ground, at ease.
  sanador: {
    lean: -0.02,
    tilt: 0.05,
    arms: [{ upper: -13, fore: -52, long: [140, 92], hand: 'fist', hold: 0, turn: -80 }, REST],
    legs: WALK,
    near: 0,
    ...coat(0.2),
    cape: { wind: 0.05, long: 1 },
    box: BOX,
  },
  // Feet planted, shield on the arm and sword low.
  tanque: {
    lean: 0,
    tilt: 0,
    arms: [
      { upper: -13, fore: -18, hand: 'fist', hold: 212, turn: -46 },
      { upper: 15, fore: -14, long: [140, 92], hand: 'fist' },
    ],
    legs: [
      { thigh: -12, shin: -4, shoe: 'front', foot: 4 },
      { thigh: 13, shin: 4, shoe: 'front', foot: -4, flip: true },
    ],
    near: 0,
    ...coat(0.1, 1.12),
    cape: { wind: 0, long: 0.98 },
    box: BOX,
  },
  // Bow in hand, the other on the hip.
  arquero: {
    lean: 0.03,
    tilt: -0.05,
    arms: [
      { upper: -14, fore: -34, long: [144, 108], hand: 'fist', hold: 8, turn: -74 },
      { upper: 32, fore: -42, long: [138, 104], hand: 'hip' },
    ],
    legs: WALK,
    near: 0,
    ...coat(0.6),
    cape: { wind: 0.1, long: 0.96 },
    box: BOX,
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
/** `ma` and `mb`: girth of the muscle between the joints. */
export function tube(
  a: P,
  b: P,
  c: P,
  wa: number,
  wb: number,
  wc: number,
  ma = wa * 0.55 + wb * 0.5,
  mb = wb * 0.6 + wc * 0.46,
  fade = false,
) {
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
    off(between(a, b, 0.5), n1, s * ma),
    off(b, nb, s * wb * (s * turn > 0 ? 1 - 0.34 * Math.abs(turn) : 1 + 0.12 * Math.abs(turn))),
    off(between(b, c, 0.4), n2, s * mb),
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
  // Over a round shoulder the shadow starts from nothing.
  const mid = far.map((p, i) => between(spine[i], p, fade && !i ? 1 : 0.42));
  const wide = far.map((p, i) => between(spine[i], p, 1.5));
  const dark =
    move(mid[0]) + curve(mid) + ` L${wide[4][0]} ${wide[4][1]}` + curve([...wide].reverse()) + 'Z';
  const hollow = turn > 0 ? l : r;
  const bump = turn > 0 ? r : l;
  return { round, outline, dark, l, r, hollow, bump, bend: Math.abs(turn) };
}
