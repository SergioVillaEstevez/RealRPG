import { Clip, Pose } from './actor';

/** Slow gestures for the scenes of the tale: seconds instead of tenths. */
const KNEE: Pose = {
  thighL: [-1.5, 0.05, 0.14],
  shinL: [1.55, 0, 0],
  thighR: [0.12, 0, -0.1],
  shinR: [1.5, 0, 0],
  at: [0, -0.44, 0.05],
};
const KNEELING: Pose = {
  ...KNEE,
  torso: [0.42, 0, 0],
  head: [0.3, 0, 0],
  armR: [-0.35, 0, -0.25],
  foreR: [-0.7, 0, 0],
  armL: [-0.95, 0, 0.1],
  foreL: [-0.9, 0, 0],
};
/** On its feet, with the arms loose. */
const EASE: Pose = {
  torso: [0.03, 0, 0],
  armR: [0.05, 0, -0.16],
  armL: [0.05, 0, 0.16],
  foreR: [-0.22, 0, 0],
  foreL: [-0.22, 0, 0],
};
const slow = (d: number) => 2.3 / d;
/** Each step takes its time, and the last one is held. */
const play = (steps: [number, Pose, number?][]): Clip => ({
  keys: steps.flatMap(([d, p, stay]): Clip['keys'] => [
    [d, p, slow(d)],
    ...(stay ? ([[stay, p, 6]] as Clip['keys']) : []),
  ]),
  hold: 1e4,
});

export const ACTS = {
  /** Comes to on one knee, looks at its hand and gets up. */
  wake: play([
    [0.01, { ...KNEELING, torso: [0.85, 0, 0], head: [0.5, 0, 0], armL: [-0.7, 0, 0.1] }, 0.9],
    [
      1.5,
      {
        ...KNEELING,
        torso: [0.3, 0, 0],
        head: [0.42, 0.1, 0],
        armL: [-1.05, 0, -0.1],
        foreL: [-1.35, 0, 0],
        handL: [-0.3, 0, 0],
      },
      1.1,
    ],
    [1.1, { ...KNEELING, torso: [0.15, 0, 0], head: [-0.2, 0.35, 0] }, 0.5],
    [1.5, { ...EASE, head: [-0.05, 0.3, 0] }, 1.2],
    [1.6, { ...EASE, head: [-0.08, -0.4, 0], torso: [0.02, -0.15, 0] }, 30],
  ]),
  /** Raises a hand towards something, not quite daring. */
  reach: play([
    [0.8, EASE],
    [
      1.7,
      {
        ...EASE,
        torso: [0.1, 0.22, 0],
        head: [-0.05, -0.1, 0],
        armR: [-1.25, 0, 0.02],
        foreR: [-0.35, 0, 0],
        handR: [-0.35, 0, 0],
        thighL: [-0.1, 0, 0.06],
        thighR: [0.14, 0, -0.08],
      },
      60,
    ],
  ]),
  /** Covers its eyes from the light. */
  dazzled: play([
    [
      0.45,
      {
        ...EASE,
        torso: [-0.14, 0.2, 0],
        head: [0.22, 0.2, 0],
        armL: [-1.65, 0, -0.35],
        foreL: [-1.25, 0, 0],
        thighR: [0.24, 0, -0.1],
        shinR: [0.2, 0, 0],
      },
      1.7,
    ],
    [1.6, { ...EASE, head: [-0.12, 0, 0] }, 40],
  ]),
  /** Looks at what it holds in the open hand. */
  palm: play([
    [0.5, EASE],
    [
      1.5,
      {
        ...EASE,
        torso: [0.06, 0, 0],
        head: [0.36, 0.12, 0],
        armL: [-0.72, 0, -0.12],
        foreL: [-1.45, 0, 0],
        handL: [-0.2, 0, 0],
      },
      2.6,
    ],
    [1.2, { ...EASE, head: [-0.04, 0, 0], armL: [-0.45, 0, 0.02], foreL: [-1.6, 0, 0] }, 40],
  ]),
  /** Looks up at the sky, a little at a time. */
  above: play([
    [0.7, EASE, 0.6],
    [2.2, { ...EASE, torso: [-0.12, 0, 0], head: [-0.42, 0, 0], armR: [0.1, 0, -0.22] }, 60],
  ]),
  /** Over its shoulder. */
  back: play([
    [0.6, EASE, 0.5],
    [1.1, { ...EASE, torso: [0.02, 0.42, 0], head: [0, 0.75, 0] }, 60],
  ]),
  /** Ready for whatever comes, with the weapon low. */
  ready: play([
    [
      0.9,
      {
        torso: [0.16, -0.3, 0],
        head: [-0.08, 0.28, 0],
        armR: [0.38, 0, -0.5],
        foreR: [-0.35, 0, 0],
        armL: [-0.5, 0, 0.25],
        foreL: [-0.9, 0, 0],
        thighL: [-0.55, 0.1, 0.18],
        shinL: [0.6, 0, 0],
        thighR: [0.32, -0.15, -0.2],
        shinR: [0.42, 0, 0],
        at: [0, -0.1, 0],
      },
      60,
    ],
  ]),
  /** Lets go of everything and falls on one knee. */
  yield: play([
    [0.5, { torso: [-0.2, 0.15, 0], head: [0.1, 0, 0], at: [0, -0.04, -0.08] }, 0.3],
    [1.5, { ...KNEELING, torso: [0.5, 0, 0], head: [0.42, 0, 0], armR: [0.1, 0, -0.35] }, 60],
  ]),
  /** The same, with the face up to speak. */
  confess: play([
    [0.4, { ...KNEELING, torso: [0.42, 0, 0], head: [0.3, 0, 0], armR: [0.1, 0, -0.35] }, 0.8],
    [1.7, { ...KNEELING, torso: [0.12, 0, 0], head: [-0.24, 0, 0], armR: [0.1, 0, -0.35] }, 60],
  ]),
  /** One stitch in the air, from below. */
  stitch: play([
    [0.8, EASE, 0.3],
    [
      0.9,
      {
        ...EASE,
        torso: [0.12, -0.35, 0],
        head: [0.15, -0.2, 0],
        armR: [-0.5, 0, 0.25],
        foreR: [-1.2, 0, 0],
      },
    ],
    [
      1.3,
      {
        ...EASE,
        torso: [-0.14, 0.3, 0],
        head: [-0.42, 0.1, 0],
        armR: [-2.55, 0, -0.2],
        foreR: [-0.2, 0, 0],
      },
      1.4,
    ],
    [1.6, { ...EASE, head: [-0.32, 0, 0] }, 40],
  ]),
  /** A sudden pain in the chest. */
  ache: play([
    [
      0.25,
      {
        torso: [0.4, 0.2, 0],
        head: [0.35, 0, 0.1],
        armL: [-0.75, 0, -0.35],
        foreL: [-1.75, 0, 0],
        armR: [0.2, 0, -0.4],
        thighL: [-0.4, 0, 0.12],
        shinL: [0.6, 0, 0],
        at: [0, -0.08, 0],
      },
      1.6,
    ],
    [1.8, { ...EASE, head: [0.12, 0, 0] }, 40],
  ]),
};
