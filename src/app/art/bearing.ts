import type { Hold } from '../core/styles';
import type { Clip, Clips, Pose } from './actor';
import type { V3 } from './kit';
import { BACK, Brief, flip, legs, LOW, PLANT, pose, WIDE } from './poses';

/**
 * How each one carries itself in a fight when it is not giving a blow: it waits on its feet, takes
 * what it is given, covers itself and gathers itself again. It goes on top of the drawn poses.
 */

/* ---------- waiting for the next one ---------- */
/** What sets apart the guard of each weapon. */
export interface Manner {
  /** Beats in a second, and how much the knees give in each. */
  beat: number;
  spring: number;
  /** Metres that the hip goes from leg to leg, and forth and back. */
  sway: number;
  rock: number;
  /** Seconds between one stance and the next, and how much the feet change. */
  shift: number;
  stride: number;
  /** How restless the weapon is. */
  hands: number;
  /** Something of its own that it does now and then, and every how many seconds. */
  habit: Brief[];
  every: number;
}
export const MANNERS: Record<Hold, Manner> = {
  // Heavy and patient: the blade breathes with the chest.
  guerrero: {
    ...{ beat: 0.75, spring: 0.045, sway: 0.05, rock: 0.03, shift: 2.6, stride: 0.13, hands: 0.09 },
    habit: [
      { t: [0.05, 0.16, 0.05], h: [0, -0.1, 0.12], ar: [-0.35, 0, -0.18], fr: 0.25, hr: [-0.5, 0] },
      { t: [0.08, 0, -0.06], h: [0.06, 0, -0.22], ar: [0.12, 0, -0.12], al: [0.1, 0, -0.05] },
    ],
    every: 5.2,
  },
  // A cat: low, from side to side, with the points never still.
  asesino: {
    ...{
      beat: 1.35,
      spring: 0.06,
      sway: 0.075,
      rock: 0.045,
      shift: 1.5,
      stride: 0.17,
      hands: 0.16,
    },
    habit: [
      { t: [0.1, 0.3], h: [0, -0.28], ar: [-0.3, 0, 0.25], hr: [-1.1, 0], al: [-0.5, 0, -0.3] },
      { t: [0.12, -0.2, 0.1], h: [-0.05, 0.15, 0.1], hl: [-1.2, 0], al: [-0.3, 0, 0.2] },
    ],
    every: 3.6,
  },
  // A wall that looks over its edge.
  tanque: {
    ...{ beat: 0.85, spring: 0.04, sway: 0.04, rock: 0.035, shift: 2.8, stride: 0.12, hands: 0.06 },
    habit: [
      { t: [0.06, 0.12], h: [0, -0.1], ar: [-0.8, 0, 0.3], fr: -0.35, al: [-0.12, 0, 0] },
      { t: [0.12, -0.1], al: [-0.22, 0, -0.1], fl: -0.15, h: [0.08, 0.08] },
    ],
    every: 4.6,
  },
  mago: {
    ...{ beat: 0.6, spring: 0.025, sway: 0.045, rock: 0.025, shift: 3.2, stride: 0.1, hands: 0.12 },
    habit: [
      { t: [-0.05, 0.12], h: [0.04, -0.1], al: [-0.5, 0, 0.3], fl: -0.5, hl: [-0.4, 0] },
      { ar: [-0.3, 0, -0.15], hr: [0.25, 0, 0.2], h: [-0.08, 0, 0.1], t: [0, -0.1] },
    ],
    every: 4.4,
  },
  arquero: {
    ...{ beat: 1, spring: 0.04, sway: 0.055, rock: 0.03, shift: 2, stride: 0.14, hands: 0.08 },
    habit: [
      { t: [0.04, 0.18], h: [0, -0.22], al: [-0.2, 0, 0.1], ar: [-0.35, 0, 0.15], fr: -0.4 },
      { t: [0.1, -0.1, -0.05], h: [0.05, 0.16, 0.08], al: [0.18, 0, 0.05] },
    ],
    every: 4,
  },
  sanador: {
    ...{ beat: 0.65, spring: 0.025, sway: 0.045, rock: 0.02, shift: 3, stride: 0.1, hands: 0.1 },
    habit: [
      { t: [-0.06, -0.1], h: [-0.08, 0.06], al: [-0.6, 0, -0.1], fl: -0.5, hl: [-0.3, 0] },
      { ar: [-0.25, 0, -0.1], hr: [0.2, 0, -0.2], h: [0.04, 0, -0.1] },
    ],
    every: 4.8,
  },
  // On the balls of the feet, bobbing, with the shoulders always rolling.
  punos: {
    ...{ beat: 1.9, spring: 0.085, sway: 0.07, rock: 0.05, shift: 1.2, stride: 0.16, hands: 0.13 },
    habit: [
      { t: [0.1, -0.3], h: [0, 0.26], al: [-0.35, 0, -0.1], fl: 0.55 },
      { t: [0.16, 0.12, 0.12], h: [0.05, -0.1, -0.2], ar: [0.12, 0, -0.2], al: [0.12, 0, 0.2] },
    ],
    every: 3.1,
  },
};

const { PI, sin, cos, floor, min } = Math;
const smooth = (u: number) => u * u * (3 - 2 * u);
/** From -1 to 1, the same for the same number. */
const dice = (n: number) => {
  const x = sin(n * 127.1 + 11.7) * 43758.5453;
  return (x - floor(x)) * 2 - 1;
};
/** Stays at a value for a while and then goes quickly to another. */
const hop = (t: number, every: number, seed: number, quick = 0.3) => {
  const i = floor(t / every);
  const u = smooth(min(1, (t - i * every) / quick));
  const [a, b] = [dice(i + seed), dice(i + 1 + seed)];
  return a + (b - a) * u;
};
const HABITS = new Map<Brief, Pose>();
const drawn = (b: Brief) => {
  let p = HABITS.get(b);
  if (!p) HABITS.set(b, (p = pose(b)));
  return p;
};

/** On guard: the weight goes from foot to foot, the feet look for a better place and the weapon
 * follows the hip a moment later. `rest` tells how each joint is when nobody names it. */
export function ready(m: Manner, t: number, p: Pose, rest: (bone: string) => V3) {
  const add = (b: string, x: number, y = 0, z = 0) => {
    const [a, c, d] = p[b] ?? rest(b);
    p[b] = [a + x, c + y, d + z];
  };
  const turn = (late = 0, k = 1) => (t - late) * m.beat * PI * 2 * k;
  // Two beats for each side, and it never spends the same time on both.
  const side = (late = 0) => sin(turn(late, 0.5) + sin(turn(late, 0.17)) * 0.9);
  const [s, late, last] = [side(), side(0.09), side(0.17)];
  const dip = (1 - cos(turn())) / 2;
  const far = sin(turn(0, 0.31) + 1.3);

  // The feet: each new stance is a step or two that they take by themselves.
  const [open, twist] = [hop(t, m.shift, 3), hop(t, m.shift * 1.37, 41, 0.35)];
  add('thighL', -m.spring * dip - open * m.stride, 0, 0);
  add('thighR', -m.spring * dip + open * m.stride, 0, 0);
  add('shinL', m.spring * 2 * dip + Math.max(0, s) * m.sway * 1.6);
  add('shinR', m.spring * 2 * dip + Math.max(0, -s) * m.sway * 1.6);
  const [roll, yaw] = [s * m.sway * 0.9, twist * m.stride * 0.8 + s * m.sway * 0.7];
  add('body', 0, yaw, roll);
  for (const l of ['L', 'R']) add('thigh' + l, 0, -yaw * 0.7, -roll);
  const at = p['at'] ?? [0, 0, 0];
  p['at'] = [at[0] + s * m.sway, at[1], at[2] + far * m.rock + dip * m.rock * 0.3];

  // The chest makes up for the hip, breathes, and the head stays with the foe.
  const air = sin(t * 3.1);
  add(
    'torso',
    air * 0.028 + dip * m.spring * 0.7 + far * m.rock,
    -late * m.sway * 1.5,
    -roll * 1.5,
  );
  add(
    'head',
    -air * 0.018 - dip * m.spring * 0.6 - far * m.rock,
    -yaw * 0.4 + late * m.sway * 0.9,
    roll * 0.6,
  );
  const h = m.hands;
  add('armR', last * h * 0.45 + air * 0.03, 0, -sin(turn(0.2)) * h * 0.35 - air * 0.02);
  add('armL', -last * h * 0.45 + air * 0.03, 0, sin(turn(0.32)) * h * 0.35 + air * 0.02);
  add('foreR', sin(turn(0.26)) * h * 0.5);
  add('foreL', sin(turn(0.4)) * h * 0.5);
  add('handR', sin(turn(0.3, 0.5)) * h * 0.8, 0, last * h * 0.6);
  add('handL', sin(turn(0.45, 0.5)) * h * 0.6, 0, -last * h * 0.5);

  // And now and then, something that only this one does.
  const n = floor(t / m.every);
  const u = (t - n * m.every - 0.6 * (1 + dice(n + 7))) / 0.95;
  if (u <= 0 || u >= 1) return;
  const k = sin(PI * u) ** 1.5;
  for (const [b, [x, y, z]] of Object.entries(drawn(m.habit[n % m.habit.length])))
    add(b, x * k, y * k, z * k);
}

/* ---------- taking a blow ---------- */
type K = [number, Brief, Pose, number?];
const clip = (loose: number, ...k: K[]): Clip => ({
  keys: k.map(([d, b, l, s]) => [d, pose(b, l), s]),
  fluid: true,
  loose,
});
const mirror = (c: Clip): Clip => ({ ...c, keys: c.keys.map(([d, p, s]) => [d, flip(p), s]) });

/** From the left: the shoulder gives, the head arrives late and a foot crosses to hold the weight. */
const left = clip(
  0.27,
  [
    0.07,
    {
      t: [0.02, 0.62, 0.36],
      h: [0.12, -0.5, -0.38],
      ar: [-0.25, 0, -0.95],
      fr: -0.7,
      al: [-0.35, 0, -0.1],
      fl: -1.3,
      at: [-0.1, -0.06, -0.06],
    },
    legs([-0.25, 0, 0.3], 0.35, [-0.35, 0, -0.32], 0.75),
    30,
  ],
  [
    0.13,
    {
      t: [0.3, 0.42, 0.2],
      h: [-0.1, -0.2, 0.18],
      ar: [-0.3, 0, -0.6],
      fr: -0.9,
      al: [-0.55, 0, 0.15],
      fl: -1.2,
      at: [-0.13, -0.14, -0.03],
    },
    legs([-0.3, 0, 0.34], 0.5, [-0.55, 0, -0.2], 1.0),
    18,
  ],
  [0.17, {}, {}, 14],
);
/** In the face: the chest caves in, the chin goes down and then back. */
const FACE = clip(
  0.27,
  [
    0.07,
    {
      t: [-0.42, 0.3, 0.06],
      h: [0.42, -0.15, 0.08],
      ar: [-0.55, 0, -0.75],
      fr: -0.6,
      al: [-0.8, 0, 0.7],
      fl: -0.7,
      at: [0, -0.05, -0.12],
    },
    BACK,
    30,
  ],
  [
    0.13,
    {
      t: [0.26, 0.2, 0],
      h: [-0.3, -0.18, 0],
      ar: [-0.3, 0, -0.5],
      fr: -0.95,
      al: [-0.6, 0, 0.4],
      fl: -1.1,
      at: [0, -0.15, -0.15],
    },
    LOW,
    18,
  ],
  [0.17, {}, {}, 14],
);
const HURT: Clip[] = [
  FACE,
  left,
  mirror(left),
  // In the back: the hip goes first and the arms are left behind.
  clip(
    0.27,
    [
      0.07,
      {
        t: [-0.3, -0.15, 0],
        h: [-0.45, 0.1, 0],
        ar: [0.75, 0, -0.7],
        fr: -0.5,
        al: [0.75, 0, 0.7],
        fl: -0.5,
        at: [0, -0.04, 0.14],
      },
      legs([-0.7, 0, 0.12], 0.55, [0.3, 0, -0.12], 0.5),
      30,
    ],
    [
      0.13,
      {
        t: [0.5, -0.1, 0],
        h: [-0.2, 0.1, 0],
        ar: [-0.2, 0, -0.6],
        fr: -0.8,
        al: [-0.35, 0, 0.6],
        fl: -0.8,
        at: [0, -0.18, 0.2],
      },
      PLANT,
      18,
    ],
    [0.17, {}, {}, 14],
  ),
  // In the belly: it folds around the blow, and the hip goes back.
  clip(
    0.3,
    [
      0.06,
      {
        t: [0.62, 0.1, 0.04],
        h: [-0.12, -0.05, 0],
        ar: [-0.95, 0, -0.35],
        fr: -1.5,
        al: [-0.95, 0, 0.35],
        fl: -1.5,
        at: [0, -0.09, -0.17],
      },
      legs([-0.55, 0, 0.14], 0.5, [-0.4, 0, -0.14], 0.8),
      30,
    ],
    [
      0.16,
      {
        t: [0.72, -0.08, 0],
        h: [0.1, 0.1, 0],
        ar: [-0.8, 0, -0.1],
        fr: -1.75,
        al: [-0.75, 0, 0.1],
        fl: -1.75,
        at: [0, -0.17, -0.2],
      },
      LOW,
      16,
    ],
    [0.18, {}, {}, 13],
  ),
  // Under the chin.
  FACE,
];
/** In which of them each blow leaves whoever has it in front, by the hand or the foot that gives it. */
export function wince(move: string, end: 'L' | 'R' | null): number {
  if (['frontal', 'lateral', 'rodilla', 'palmas', 'rafaga'].includes(move)) return 4;
  if (['reves', 'codo', 'circular', 'tornado'].includes(move)) return end === 'L' ? 2 : 1;
  return ['ascenso', 'meteoro', 'gancho'].includes(move) ? 5 : 0;
}
/** Which of those it is, by where it comes from: zero is ahead, and to its left it grows. */
export function side(from: number): number {
  const a = Math.atan2(sin(from), cos(from));
  if (Math.abs(a) < 0.75) return 0;
  return Math.abs(a) > 2.3 ? 3 : a > 0 ? 1 : 2;
}

/* ---------- covering oneself ---------- */
/** With nothing in the hands: the elbows together and the fists before the face. */
export const SHUT: Pose = pose({
  t: [0.24, -0.22],
  h: [0.16, 0.18],
  ar: [-1.25, 0.1, 0.12],
  fr: [-2.05, 0.35, 0],
  al: [-1.25, -0.1, -0.12],
  fl: [-2.05, -0.35, 0],
  at: [0, -0.07, -0.02],
});
/** While the button is held; it goes over whatever the legs are doing. */
export const COVERS: Partial<Record<Hold, Pose>> = {
  tanque: pose({
    t: [0.22, -0.3],
    h: [-0.15, 0.28],
    al: [-1.4, 0.15, -0.1],
    fl: [-0.95, -0.7, 0],
    ar: [0.35, 0, -0.5],
    fr: -1.0,
    hr: 2.2,
  }),
  // The flat of the blade across, with the other hand behind it.
  guerrero: pose({
    t: [0.2, -0.28, 0],
    h: [-0.12, 0.26],
    ar: [-1.0, 0, -0.3],
    fr: -1.05,
    hr: [1.75, 0, 0.95],
    al: [-1.4, 0, 0.12],
    fl: [-0.95, -0.4, 0],
  }),
  // Both blades in a cross.
  asesino: pose({
    t: [0.32, 0, 0],
    h: [-0.22, 0],
    ar: [-1.1, 0, 0.28],
    fr: [-1.15, 0.25, 0],
    hr: [1.9, 0, 0.65],
    al: [-1.1, 0, -0.28],
    fl: [-1.15, -0.25, 0],
    hl: [1.9, 0, -0.65],
  }),
  // Forearms together before the face.
  punos: pose({
    t: [0.4, 0, 0],
    h: [0.02, 0],
    ar: [-1.25, 0, 0.3],
    fr: [-1.75, 0.1, 0],
    al: [-1.25, 0, -0.3],
    fl: [-1.75, -0.1, 0],
  }),
};
/** What it covers itself with gives with the blow, the knees swallow it, and it comes back. */
function absorb(cover: Pose, power: number): Clip {
  const give = (k: number, l: Pose, down: number): Pose => {
    const p: Pose = { ...l, ...cover, at: [0, -down, -0.14 * k] };
    const add = (b: string, x: number, y = 0, z = 0) => {
      const [a, c, d] = p[b] ?? [0, 0, 0];
      p[b] = [a + x, c + y, d + z];
    };
    add('torso', -0.3 * k, 0.12 * k, 0.05 * k);
    add('head', 0.24 * k, -0.08 * k);
    for (const s of ['L', 'R']) {
      add('arm' + s, 0.4 * k);
      add('fore' + s, -0.35 * k);
      add('hand' + s, 0.1 * k);
    }
    return p;
  };
  return {
    fluid: true,
    loose: 0.14 * power,
    keys: [
      [0.06, give(power, BACK, 0.05), 32],
      [0.1 * power, give(power * 0.55, LOW, 0.16), 20],
      [0.18 * power, give(-0.12, WIDE, 0.06), 14],
    ],
  };
}

/* ---------- gathering oneself again ---------- */
/** After the last blow, if no other comes, each one goes back to its guard in its own way: the feet
 * do it in a single step, and the rest is for the hands. */
const RECOVER: Record<Hold, K[]> = {
  // The blade goes round by its own weight and is caught again.
  guerrero: [
    [
      0.2,
      {
        t: [0.02, 0.18, 0.06],
        h: [0, -0.12],
        ar: [-1.25, 0, -0.75],
        fr: -1.0,
        hr: [1.35, 0, -0.2],
        al: [-0.4, 0, 0.45],
        fl: -0.9,
        at: [0.03, -0.04, -0.06],
      },
      {},
      18,
    ],
    [
      0.2,
      {
        t: [0.2, -0.5, -0.04],
        h: [-0.14, 0.46],
        ar: [-0.75, 0, -0.1],
        fr: -1.0,
        hr: [2.15, 0, 0.15],
        al: [-0.95, 0, -0.3],
        fl: -0.75,
        at: [-0.02, -0.14, -0.04],
      },
      {},
      16,
    ],
    [0.2, {}, {}, 12],
  ],
  asesino: [
    [
      0.13,
      {
        t: [0.3, 0.2],
        h: [-0.24, -0.16],
        ar: [-1.0, 0, 0.45],
        fr: -1.3,
        hr: [1.3, 0, 0.5],
        al: [-1.0, 0, -0.45],
        fl: -1.3,
        hl: [1.3, 0, -0.5],
        at: [0, -0.2, -0.06],
      },
      {},
      22,
    ],
    [
      0.15,
      {
        t: [0.28, -0.3],
        h: [-0.24, 0.28],
        ar: [-0.5, 0, -1.0],
        fr: -0.6,
        hr: [2.9, 0, 0.2],
        al: [-0.1, 0, 1.0],
        fl: -0.6,
        hl: [2.9, 0, -0.2],
        at: [0, -0.16, -0.08],
      },
      {},
      20,
    ],
    [0.17, {}, {}, 13],
  ],
  // The pommel knocks on the plate: here I am.
  tanque: [
    [
      0.17,
      {
        t: [0.1, 0.25],
        h: [-0.06, -0.2],
        al: [-1.2, 0.15, -0.05],
        fl: [-1.05, -0.6, 0],
        ar: [-0.95, 0, 0.35],
        fr: -1.45,
        hr: [2.3, 0, 0.1],
        at: [0, -0.1, -0.05],
      },
      {},
      20,
    ],
    [
      0.13,
      {
        t: [0.2, 0.05],
        h: [-0.12, -0.04],
        al: [-1.35, 0.15, -0.1],
        fl: [-0.95, -0.7, 0],
        ar: [-0.45, 0, -0.35],
        fr: -1.3,
        hr: [2.2, 0, 0],
        at: [0, -0.16, -0.05],
      },
      {},
      22,
    ],
    [0.2, {}, {}, 12],
  ],
  mago: [
    [
      0.24,
      {
        t: [-0.06, -0.3, 0.04],
        h: [0.02, 0.26],
        ar: [-0.9, 0, -0.85],
        fr: -0.7,
        hr: [1.0, 0, -0.35],
        al: [-0.9, 0, 0.5],
        fl: -1.1,
        hl: [-0.4, 0],
        at: [0, -0.02, -0.05],
      },
      {},
      16,
    ],
    [0.26, {}, {}, 11],
  ],
  // The hand goes to the quiver, just in case.
  arquero: [
    [
      0.18,
      {
        t: [0, 0.25, 0.05],
        h: [0, -0.25],
        al: [-0.85, 0, 0.2],
        fl: -0.4,
        ar: [-2.3, 0, -0.1],
        fr: -1.9,
        at: [0, -0.06, -0.04],
      },
      {},
      19,
    ],
    [0.24, {}, {}, 13],
  ],
  sanador: [
    [
      0.2,
      {
        t: [-0.08, 0.12],
        h: [0.08, -0.08],
        ar: [-0.95, 0, 0.1],
        fr: -1.2,
        hr: [2.1, 0, 0],
        al: [-0.95, 0, -0.1],
        fl: -1.25,
        at: [0, 0, -0.04],
      },
      {},
      16,
    ],
    [0.26, {}, {}, 11],
  ],
  // Hands back to the chin, a shrug, and on the toes again.
  punos: [
    [
      0.11,
      {
        t: [0.32, 0.28, 0.08],
        h: [-0.12, -0.24],
        ar: [-0.75, 0, -0.1],
        fr: -2.2,
        al: [-0.85, 0, 0.1],
        fl: -2.0,
        at: [0.05, -0.18, -0.08],
      },
      {},
      24,
    ],
    [
      0.13,
      {
        t: [0.2, -0.38, -0.08],
        h: [-0.1, 0.34],
        ar: [-0.8, 0, -0.35],
        fr: -2.0,
        al: [-0.95, 0, 0.35],
        fl: -1.8,
        at: [-0.05, -0.08, -0.06],
      },
      {},
      20,
    ],
    [0.15, {}, {}, 14],
  ],
};
export const bearingOf = (hold: Hold): Clips => {
  const cover = COVERS[hold];
  return {
    hurt: HURT,
    recover: clip(0, ...RECOVER[hold]),
    ...(cover && { block: [absorb(cover, 1), absorb(cover, 1.6)] }),
  };
};
