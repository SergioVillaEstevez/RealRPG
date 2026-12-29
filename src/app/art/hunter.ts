import { isHere, Puppet } from './vroid';
import { ClassId, Hero, Item, Slot } from '../core/models';
import { Hold, holdOf } from '../core/styles';
import { bearingOf, MANNERS, ready } from './bearing';
import { clipsOf } from './combos';
import { Actor, Clip, Clips, Pose, strideOf } from './actor';
import { addWeapon, GEAR_SLOTS, paletteOf } from './gear';
import { mix } from './ink';
import { buildHead } from './head';
import { tuck } from './helm';
import { facet, loft, lock, Paint, Rig, Skin, sculpt, V3 } from './kit';
import { addArmor, ANKLE, hunterBody, outfit } from './tailor';

/** Human skeleton shared by hunters and humanoid monsters. +X is the character's left. */
export function humanBones(rig: Rig, wide = 1) {
  rig.rest['bodyPos'] = [0, 0.95, 0];
  rig.bone('body', null, [0, 0.95, 0]);
  rig.bone('hips', 'body', [0, 0, 0]);
  rig.bone('torso', 'body', [0, 0.06, 0]);
  rig.bone('head', 'torso', [0, 0.615, 0.012]).scale.setScalar(1.13);
  rig.bone('relic', 'torso', [0.52, 0.62, -0.12]);
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    rig.bone('arm' + s, 'torso', [0.2 * k * wide, 0.455, 0]);
    rig.bone('fore' + s, 'arm' + s, [0.012 * k, -0.29, 0]);
    rig.bone('hand' + s, 'fore' + s, [0, -0.275, 0.012], [Math.PI / 2, 0, 0]);
    rig.bone('thigh' + s, 'body', [0.088 * k * wide, -0.02, 0]);
    rig.bone('shin' + s, 'thigh' + s, [0.006 * k, -0.45, 0]);
    rig.bone('foot' + s, 'shin' + s, [0, -ANKLE, 0]);
  }
  rig.bone('shield', 'foreL', [0.075, -0.16, 0.02], [0, Math.PI / 2, 0]);
}

/** Underlayer: fitted dark suit, straps, hands. */
export function humanBody(rig: Rig, suit: Paint, skin: Paint, strap = '#4a3a2c', bulk = 1) {
  const w = bulk;
  rig.add(
    'torso',
    loft(
      [
        [-0.1, 0.138 * bulk, 0.1],
        [0.0, 0.128 * bulk, 0.09],
        [0.14, 0.142 * bulk, 0.098],
        [0.3, 0.17 * w, 0.122 * bulk],
        [0.41, 0.178 * w, 0.106 * bulk],
        [0.49, 0.1 * w, 0.076],
        [0.53, 0.056, 0.056],
      ],
      16,
      3,
    ),
    suit,
  );
  rig.add(
    'torso',
    loft(
      [
        [0.49, 0.05, 0.052],
        [0.62, 0.044, 0.046],
      ],
      10,
      1,
    ),
    skin,
  );
  rig.add(
    'hips',
    loft(
      [
        [0.05, 0.132 * bulk, 0.098],
        [-0.04, 0.144 * bulk, 0.108],
        [-0.12, 0.09, 0.08],
      ],
      14,
      2,
    ),
    suit,
  );
  rig.add(
    'hips',
    loft(
      [
        [0.055, 0.142 * bulk, 0.11],
        [0.015, 0.15 * bulk, 0.115],
      ],
      14,
      1,
    ),
    { color: strap, metal: 0.3 },
  );
  rig.add(
    'hips',
    facet(
      loft(
        [
          [-0.03, 0.034, 0.012],
          [0.03, 0.034, 0.012],
        ],
        6,
        1,
        0.5,
      ),
    ),
    { color: '#b9a77c', metal: 1 },
    { p: [0, 0.035, 0.112] },
  );
  for (const m of [false, true]) {
    const s = m ? 'R' : 'L';
    rig.add(
      'arm' + s,
      loft(
        [
          [0.05, 0.03, 0.035],
          [0.02, 0.058, 0.06],
          [-0.1, 0.05 * bulk, 0.054 * bulk],
          [-0.22, 0.041 * bulk, 0.044],
          [-0.31, 0.038, 0.04],
        ],
        10,
        2,
      ),
      suit,
      { s: [w, 1, w] },
      m,
    );
    rig.add(
      'fore' + s,
      loft(
        [
          [0.02, 0.037, 0.039],
          [-0.07, 0.042 * bulk, 0.044 * bulk],
          [-0.2, 0.029, 0.031],
          [-0.235, 0.028, 0.028],
        ],
        10,
        2,
      ),
      suit,
      { s: [w, 1, w] },
      m,
    );
    rig.add(
      'fore' + s,
      loft(
        [
          [-0.225, 0.024, 0.026],
          [-0.27, 0.026, 0.04],
          [-0.31, 0.024, 0.036],
          [-0.335, 0.014, 0.024],
        ],
        8,
        2,
      ),
      skin,
      {},
      m,
    );
    rig.add(
      'fore' + s,
      lock(
        [
          [-0.004, -0.25, 0.03],
          [-0.012, -0.28, 0.052],
          [-0.018, -0.315, 0.05],
        ],
        0.012,
        0.012,
        4,
        5,
        0.5,
      ),
      skin,
      {},
      m,
    );
    rig.add(
      'thigh' + s,
      loft(
        [
          [0.05, 0.07, 0.08],
          [-0.05, 0.084 * bulk, 0.092],
          [-0.24, 0.067 * bulk, 0.073],
          [-0.42, 0.049, 0.053],
          [-0.48, 0.047, 0.05],
        ],
        12,
        2,
      ),
      suit,
      {},
      m,
    );
    rig.add(
      'shin' + s,
      loft(
        [
          [0.03, 0.047, 0.05],
          [-0.1, 0.054 * bulk, 0.06, -0.01],
          [-0.28, 0.036, 0.04],
          [-0.4, 0.034, 0.038],
        ],
        12,
        2,
      ),
      suit,
      {},
      m,
    );
    rig.add(
      'foot' + s,
      facet(
        loft(
          [
            [-0.36, 0.042, 0.046],
            [-0.41, 0.044, 0.088, 0.034],
            [-0.445, 0.046, 0.108, 0.046],
          ],
          8,
          1,
          0.2,
        ),
      ),
      { color: '#1c1a22' },
      { p: [0, ANKLE, 0] },
      m,
    );
  }
}

/* ---------- poses ---------- */
const STAND: Record<Hold, Pose> = {
  guerrero: {
    torso: [0.02, -0.12, 0],
    head: [-0.02, 0.12, 0],
    armR: [0.1, 0, -0.32],
    foreR: [-0.35, 0, 0],
    handR: [2.7, 0, 0.12],
    armL: [0.12, 0, 0.3],
    foreL: [-0.45, 0, 0],
    thighL: [-0.08, 0.15, 0.1],
    thighR: [0.06, -0.2, -0.12],
    shinL: [0.08, 0, 0],
    shinR: [0.1, 0, 0],
  },
  asesino: {
    torso: [0.12, -0.2, 0],
    head: [-0.1, 0.2, 0],
    armR: [-0.25, 0, -0.42],
    foreR: [-0.95, 0.3, 0],
    handR: [1.5, 0, 0.4],
    armL: [0.2, 0, 0.45],
    foreL: [-0.7, 0, 0],
    handL: [2.5, 0, 0],
    thighL: [-0.3, 0.1, 0.12],
    thighR: [0.2, -0.3, -0.16],
    shinL: [0.4, 0, 0],
    shinR: [0.32, 0, 0],
    at: [0, -0.045, 0],
  },
  mago: {
    torso: [-0.03, 0.08, 0],
    head: [0.03, -0.05, 0],
    armR: [-0.32, 0, -0.3],
    foreR: [-0.75, 0, 0],
    handR: [1.05, 0, 0.05],
    armL: [0.05, 0, 0.32],
    foreL: [-0.75, 0.3, 0],
    thighL: [-0.02, 0.15, 0.06],
    thighR: [0.04, -0.12, -0.05],
  },
  tanque: {
    torso: [0.05, 0.12, 0],
    head: [-0.03, -0.1, 0],
    armR: [0.12, 0, -0.38],
    foreR: [-0.4, 0, 0],
    handR: [2.2, 0, 0.1],
    armL: [-0.35, 0.4, 0.35],
    foreL: [-1.05, -0.5, 0],
    thighL: [-0.16, 0.2, 0.16],
    thighR: [0.12, -0.25, -0.16],
    shinL: [0.18, 0, 0],
    shinR: [0.14, 0, 0],
    at: [0, -0.02, 0],
  },
  arquero: {
    torso: [0, -0.25, 0],
    head: [0, 0.22, 0],
    armL: [-0.35, 0, 0.35],
    foreL: [-0.45, 0, 0],
    handL: [0.75, 0, 0],
    armR: [0.1, 0, -0.26],
    foreR: [-0.3, 0, 0],
    thighL: [-0.1, 0.15, 0.08],
    thighR: [0.08, -0.15, -0.08],
    shinL: [0.1, 0, 0],
    shinR: [0.08, 0, 0],
  },
  sanador: {
    torso: [-0.02, 0.06, 0],
    head: [0.05, -0.05, 0],
    armR: [-0.35, 0, -0.26],
    foreR: [-0.8, 0, 0],
    handR: [1.1, 0, 0.05],
    armL: [-0.3, 0, 0.25],
    foreL: [-1.15, 0.5, 0],
    thighL: [-0.02, 0.12, 0.05],
    thighR: [0.05, -0.1, -0.04],
  },
  /** Thumbs by the belt, in no hurry. */
  punos: {
    torso: [0.03, -0.1, 0],
    head: [-0.03, 0.1, 0],
    armR: [-0.12, 0, -0.3],
    foreR: [-0.62, 0, 0],
    armL: [-0.18, 0, 0.3],
    foreL: [-0.72, 0, 0],
    thighL: [-0.12, 0.16, 0.1],
    thighR: [0.08, -0.2, -0.12],
    shinL: [0.14, 0, 0],
    shinR: [0.12, 0, 0],
  },
};
/** Knees bent and one foot ahead: ready to go anywhere. */
const READY: Pose = {
  thighL: [-1.0, 0.18, 0.22],
  shinL: [1.06, 0, 0],
  thighR: [0.02, -0.5, -0.28],
  shinR: [0.92, 0, 0],
};
/** With a foe near, each weapon has its own guard. */
const GUARD: Record<Hold, Pose> = {
  guerrero: {
    ...READY,
    torso: [0.24, -0.46, 0],
    head: [-0.2, 0.44, 0],
    armR: [-0.5, 0, -0.02],
    foreR: [-0.85, 0, 0],
    handR: [2.25, 0, 0.1],
    armL: [-0.86, 0, -0.3],
    foreL: [-0.62, 0, 0],
  },
  asesino: {
    ...READY,
    torso: [0.34, -0.45, 0],
    head: [-0.3, 0.42, 0],
    armR: [-0.75, 0, -0.3],
    foreR: [-1.15, 0.3, 0],
    handR: [2.7, 0, 0.5],
    armL: [0.35, 0, 0.55],
    foreL: [-0.95, 0, 0],
    handL: [2.6, 0, 0],
  },
  tanque: {
    ...READY,
    torso: [0.24, -0.34, 0],
    head: [-0.18, 0.32, 0],
    armL: [-0.95, 0.3, 0.12],
    foreL: [-1.1, -0.55, 0],
    armR: [0.32, 0, -0.42],
    foreR: [-0.95, 0, 0],
    handR: [2.35, 0, 0.1],
  },
  mago: {
    ...READY,
    torso: [0.06, -0.35, 0],
    head: [-0.04, 0.33, 0],
    armR: [-0.55, 0, -0.35],
    foreR: [-0.85, 0, 0],
    handR: [1.75, 0, 0.15],
    armL: [-0.75, 0, 0.4],
    foreL: [-1.0, 0.2, 0],
  },
  arquero: {
    ...READY,
    torso: [0.1, -0.6, 0],
    head: [-0.06, 0.55, 0],
    armL: [-0.75, 0, 0.45],
    foreL: [-0.5, 0, 0],
    handL: [1.25, 0, -0.3],
    armR: [-0.45, 0, -0.35],
    foreR: [-1.35, 0, 0],
  },
  sanador: {
    ...READY,
    torso: [0.05, -0.25, 0],
    head: [-0.04, 0.22, 0],
    armR: [-0.6, 0, -0.3],
    foreR: [-0.95, 0, 0],
    handR: [1.7, 0, 0.1],
    armL: [-0.45, 0, 0.3],
    foreL: [-1.35, 0.4, 0],
  },
  punos: {
    ...READY,
    torso: [0.27, -0.55, 0],
    head: [-0.22, 0.5, 0],
    armL: [-0.95, 0, 0.05],
    foreL: [-1.65, 0, 0],
    armR: [-0.72, 0, -0.12],
    foreR: [-2.1, 0, 0],
  },
};
/** With nothing in the hands. */
const LOOSE: Pose = {
  torso: [0.01, -0.05, 0],
  head: [0, 0.05, 0],
  armR: [0.06, 0, -0.17],
  foreR: [-0.26, 0, 0],
  armL: [0.02, 0, 0.17],
  foreL: [-0.22, 0, 0],
  thighL: [-0.06, 0.16, 0.06],
  thighR: [0.03, -0.18, -0.07],
  shinL: [0.08, 0, 0],
  shinR: [0.04, 0, 0],
};
/** Where each weapon goes on the back: the place of the hand, and which way it points. */
const BACK: Record<Hold, Record<string, [V3, V3]>> = {
  guerrero: {
    armsR: [
      [-0.2, 0.56, -0.2],
      [0, 0, Math.PI + 0.62],
    ],
  },
  asesino: {
    armsR: [
      [-0.17, 0.02, -0.17],
      [0, 0, -1.95],
    ],
    armsL: [
      [0.17, 0.02, -0.19],
      [0, 0, 1.95],
    ],
  },
  tanque: {
    armsR: [
      [-0.17, 0.5, -0.19],
      [0, 0, Math.PI + 0.55],
    ],
  },
  mago: {
    armsR: [
      [-0.02, 0.24, -0.2],
      [0, 0, -0.62],
    ],
  },
  arquero: {
    armsL: [
      [0, 0.24, -0.2],
      [0, 0, 0.62],
    ],
  },
  sanador: {
    armsR: [
      [-0.02, 0.2, -0.19],
      [0, 0, -0.62],
    ],
  },
  punos: {},
};
/** At a run blades trail behind, low, and staffs lie along the way. */
const CARRY: Record<Hold, { R?: number; L?: number }> = {
  guerrero: { R: 4.25 },
  asesino: { R: 4.1, L: 4.1 },
  tanque: { R: 4.15 },
  mago: { R: 1.3 },
  arquero: {},
  sanador: { R: 1.3 },
  punos: {},
};
/** At ease with the weapon in the hand, on guard, or with it on the back. */
export type Poise = 'calma' | 'guardia' | 'libre';
export function poise(a: Actor, cls: Hold, how: Poise) {
  const { bones } = a.rig;
  const away = how === 'libre';
  a.alert = how === 'guardia';
  a.stance({ calma: STAND, guardia: GUARD, libre: null }[how]?.[cls] ?? LOOSE);
  if (away === a.away) return;
  a.away = away;
  a.laden = !away && (cls === 'arquero' || cls === 'tanque');
  for (const [n, [at, turn]] of Object.entries(BACK[cls])) {
    const b = bones[n];
    if (!b) continue;
    b.userData['grip'] ??= b.position.clone();
    if (away) {
      bones['torso'].add(b);
      b.position.set(...at);
      b.rotation.set(...turn);
      a.rig.rest[n] = turn;
    } else {
      bones['hand' + n.slice(-1)].add(b);
      b.position.copy(b.userData['grip']);
      b.rotation.set(0, 0, 0);
      a.rig.rest[n] = [0, 0, 0];
    }
  }
  a.puppet?.grasp(away);
}
const swing: Clip = {
  keys: [
    [
      0.08,
      {
        torso: [-0.1, 0.55, 0],
        armR: [-2.3, 0, -0.5],
        foreR: [-0.7, 0, 0],
        handR: [1.7, 0, 0],
        armL: [0.4, 0, 0.5],
        thighL: [-0.4, 0, 0.1],
        shinL: [0.4, 0, 0],
        thighR: [0.4, 0, -0.1],
        shinR: [0.3, 0, 0],
        at: [0, -0.04, 0.12],
      },
      30,
    ],
    [
      0.2,
      {
        torso: [0.35, -0.75, 0],
        head: [-0.2, 0.5, 0],
        armR: [-0.6, 0.4, 0.5],
        foreR: [-0.15, 0, 0],
        handR: [1.7, 0, 0.5],
        armL: [0.7, 0, 0.7],
        thighL: [-0.75, 0, 0.1],
        shinL: [0.6, 0, 0],
        thighR: [0.6, 0, -0.1],
        shinR: [0.3, 0, 0],
        at: [0, -0.12, 0.45],
      },
      26,
    ],
  ],
};
const cast: Clip = {
  keys: [
    [
      0.12,
      {
        torso: [-0.18, 0.2, 0],
        armR: [-1.2, 0, -0.6],
        foreR: [-1.2, 0, 0],
        handR: [1.1, 0, 0],
        armL: [-0.7, 0, 0.7],
        foreL: [-1.3, 0, 0],
        at: [0, 0.03, -0.05],
      },
      22,
    ],
    [
      0.3,
      {
        torso: [0.2, -0.25, 0],
        armR: [-1.65, 0, -0.15],
        foreR: [-0.1, 0, 0],
        handR: [1.0, 0, 0],
        armL: [-1.35, 0, 0.35],
        foreL: [-0.2, 0, 0],
        thighL: [-0.4, 0, 0.05],
        shinL: [0.35, 0, 0],
        at: [0, -0.03, 0.12],
      },
      24,
    ],
  ],
};
const shoot: Clip = {
  keys: [
    [
      0.13,
      {
        torso: [0, -1.1, 0],
        head: [0, 1.0, 0],
        armL: [0, 0, 1.5],
        foreL: [0, 0, 0],
        handL: [1.57, 0, -1.57],
        armR: [-0.2, 0, -1.5],
        foreR: [-2.45, 0, 0],
        thighL: [-0.2, 0, 0.2],
        thighR: [0.1, 0, -0.2],
      },
      26,
    ],
    [
      0.2,
      {
        torso: [-0.05, -1.15, 0],
        head: [0, 1.05, 0],
        armL: [0, 0, 1.52],
        foreL: [0, 0, 0],
        handL: [1.57, 0, -1.57],
        armR: [0.3, 0, -1.4],
        foreR: [-1.3, 0, 0],
        thighL: [-0.2, 0, 0.2],
        thighR: [0.1, 0, -0.2],
      },
      30,
    ],
  ],
};
/** Down from the shoulder, back across, and both hands from above. */
const combo: Clip[] = [
  {
    keys: [
      [
        0.08,
        {
          torso: [-0.12, -0.62, 0.06],
          head: [0, 0.5, 0],
          armR: [-2.5, 0, -0.6],
          foreR: [-0.9, 0, 0],
          handR: [1.5, 0, 0],
          armL: [-0.7, 0, 0.35],
          foreL: [-0.7, 0, 0],
          thighL: [-0.45, 0, 0.1],
          shinL: [0.35, 0, 0],
          thighR: [0.4, 0, -0.12],
          shinR: [0.35, 0, 0],
          at: [0, -0.04, 0.02],
        },
        32,
      ],
      [
        0.1,
        {
          torso: [0.4, 0.62, -0.08],
          head: [-0.25, -0.45, 0],
          armR: [-1.0, 0, 0.45],
          foreR: [-0.1, 0, 0],
          handR: [1.75, 0, 0],
          armL: [0.7, 0, 0.6],
          foreL: [-0.6, 0, 0],
          thighL: [-0.85, 0, 0.1],
          shinL: [0.7, 0, 0],
          thighR: [0.62, 0, -0.1],
          shinR: [0.25, 0, 0],
          at: [0, -0.14, 0.4],
        },
        34,
      ],
      [
        0.16,
        {
          torso: [0.42, 0.78, -0.08],
          head: [-0.25, -0.55, 0],
          armR: [-0.35, 0, 0.62],
          foreR: [-0.25, 0, 0],
          handR: [2.1, 0, 0],
          armL: [0.6, 0, 0.6],
          foreL: [-0.6, 0, 0],
          thighL: [-0.85, 0, 0.1],
          shinL: [0.75, 0, 0],
          thighR: [0.62, 0, -0.1],
          shinR: [0.3, 0, 0],
          at: [0, -0.15, 0.42],
        },
        16,
      ],
    ],
  },
  {
    keys: [
      [
        0.07,
        {
          torso: [0.16, 0.95, 0],
          head: [-0.05, -0.75, 0],
          armR: [-1.15, 0, 0.75],
          foreR: [-1.1, 0, 0],
          handR: [2.5, 0, 0.3],
          armL: [0.3, 0, 0.5],
          thighL: [-0.6, 0, 0.1],
          shinL: [0.6, 0, 0],
          thighR: [0.45, 0, -0.1],
          shinR: [0.4, 0, 0],
          at: [0, -0.12, 0.25],
        },
        32,
      ],
      [
        0.1,
        {
          torso: [0.12, -0.6, 0.05],
          head: [-0.05, 0.5, 0],
          armR: [-1.45, 0, -0.75],
          foreR: [-0.05, 0, 0],
          handR: [2.8, 0, -0.35],
          armL: [0.45, 0, 0.8],
          foreL: [-0.4, 0, 0],
          thighL: [0.4, 0, 0.12],
          shinL: [0.35, 0, 0],
          thighR: [-0.75, 0, -0.1],
          shinR: [0.65, 0, 0],
          at: [0, -0.1, 0.42],
        },
        34,
      ],
      [
        0.16,
        {
          torso: [0.1, -0.95, 0.05],
          head: [-0.05, 0.75, 0],
          armR: [-1.05, 0, -1.25],
          foreR: [-0.2, 0, 0],
          handR: [2.9, 0, -0.5],
          armL: [0.45, 0, 0.8],
          foreL: [-0.4, 0, 0],
          thighL: [0.4, 0, 0.12],
          shinL: [0.35, 0, 0],
          thighR: [-0.75, 0, -0.1],
          shinR: [0.7, 0, 0],
          at: [0, -0.1, 0.42],
        },
        16,
      ],
    ],
  },
  {
    keys: [
      [
        0.1,
        {
          torso: [-0.32, -0.1, 0],
          head: [0.1, 0, 0],
          armR: [-2.85, 0, 0.05],
          foreR: [-0.7, 0, 0],
          handR: [1.2, 0, 0],
          armL: [-2.7, 0, -0.1],
          foreL: [-0.8, 0, 0],
          thighL: [-0.95, 0, 0.08],
          shinL: [1.35, 0, 0],
          thighR: [-0.1, 0, -0.1],
          shinR: [1.0, 0, 0],
          at: [0, 0.3, 0.12],
        },
        26,
      ],
      [
        0.1,
        {
          torso: [0.62, 0.05, 0],
          head: [-0.4, 0, 0],
          armR: [-1.0, 0, 0.12],
          foreR: [-0.05, 0, 0],
          handR: [1.75, 0, 0],
          armL: [-0.95, 0, -0.15],
          foreL: [-0.3, 0, 0],
          thighL: [-1.05, 0, 0.1],
          shinL: [1.0, 0, 0],
          thighR: [0.55, 0, -0.1],
          shinR: [0.6, 0, 0],
          at: [0, -0.24, 0.5],
        },
        34,
      ],
      [
        0.2,
        {
          torso: [0.7, 0.05, 0],
          head: [-0.45, 0, 0],
          armR: [-0.7, 0, 0.12],
          foreR: [-0.1, 0, 0],
          handR: [1.9, 0, 0],
          armL: [-0.65, 0, -0.15],
          foreL: [-0.35, 0, 0],
          thighL: [-1.05, 0, 0.1],
          shinL: [1.05, 0, 0],
          thighR: [0.55, 0, -0.1],
          shinR: [0.65, 0, 0],
          at: [0, -0.26, 0.5],
        },
        14,
      ],
    ],
  },
];
/** Sword up, a leap, and the ground breaks. */
const slam: Clip = {
  keys: [
    [
      0.17,
      {
        torso: [-0.42, -0.15, 0],
        head: [0.15, 0.1, 0],
        armR: [-3.0, 0, 0.05],
        foreR: [-0.9, 0, 0],
        handR: [1.0, 0, 0],
        armL: [-2.9, 0, -0.1],
        foreL: [-0.9, 0, 0],
        thighL: [-1.2, 0, 0.1],
        shinL: [1.6, 0, 0],
        thighR: [-0.3, 0, -0.1],
        shinR: [1.3, 0, 0],
        at: [0, 0.62, 0.1],
      },
      20,
    ],
    [0.12, combo[2].keys[1][1], 40],
    [0.34, combo[2].keys[2][1], 14],
  ],
};
/** A whole turn with the arm out. */
const spin: Clip = {
  keys: [0, 1, 2, 3, 4, 5].map((i) => [
    0.075,
    {
      body: [0.05, (i + 1) * (Math.PI / 3) * 2, 0],
      torso: [0.15, -0.3, 0],
      armR: [-1.3, 0, -1.05],
      foreR: [-0.05, 0, 0],
      handR: [2.9, 0, -0.2],
      armL: [-0.4, 0, 1.2],
      thighL: [-0.5, 0, 0.25],
      shinL: [0.6, 0, 0],
      thighR: [0.25, 0, -0.25],
      shinR: [0.5, 0, 0],
      at: [0, -0.1 + (i % 2) * 0.05, 0.25],
    } as Pose,
    30,
  ]),
};
/** Low and straight to the point. */
const thrust: Clip = {
  keys: [
    [
      0.13,
      {
        torso: [0.3, -0.85, 0],
        head: [-0.2, 0.75, 0],
        armR: [0.55, 0, -0.35],
        foreR: [-1.7, 0, 0],
        handR: [1.6, 0, 0],
        armL: [-1.2, 0, 0.1],
        foreL: [-0.3, 0, 0],
        thighL: [-0.7, 0, 0.1],
        shinL: [1.0, 0, 0],
        thighR: [0.35, 0, -0.1],
        shinR: [0.75, 0, 0],
        at: [0, -0.24, -0.12],
      },
      24,
    ],
    [
      0.1,
      {
        torso: [0.45, 0.6, 0],
        head: [-0.35, -0.5, 0],
        armR: [-1.5, 0, 0.12],
        foreR: [0, 0, 0],
        handR: [3.0, 0, 0],
        armL: [0.8, 0, 0.7],
        foreL: [-0.2, 0, 0],
        thighL: [-1.15, 0, 0.1],
        shinL: [0.9, 0, 0],
        thighR: [0.85, 0, -0.1],
        shinR: [0.15, 0, 0],
        at: [0, -0.26, 0.65],
      },
      42,
    ],
    [
      0.2,
      {
        torso: [0.45, 0.6, 0],
        head: [-0.35, -0.5, 0],
        armR: [-1.45, 0, 0.12],
        foreR: [0, 0, 0],
        handR: [3.0, 0, 0],
        armL: [0.8, 0, 0.7],
        foreL: [-0.2, 0, 0],
        thighL: [-1.15, 0, 0.1],
        shinL: [0.95, 0, 0],
        thighR: [0.85, 0, -0.1],
        shinR: [0.2, 0, 0],
        at: [0, -0.27, 0.62],
      },
      14,
    ],
  ],
};
/** Both arms open and a shout. */
const guard: Clip = {
  keys: [
    [
      0.16,
      {
        torso: [0.35, 0, 0],
        head: [0.25, 0, 0],
        armR: [-0.9, 0, 0.35],
        foreR: [-1.7, 0, 0],
        armL: [-0.9, 0, -0.35],
        foreL: [-1.7, 0, 0],
        thighL: [-0.6, 0, 0.12],
        shinL: [0.9, 0, 0],
        thighR: [-0.1, 0, -0.14],
        shinR: [0.6, 0, 0],
        at: [0, -0.16, 0],
      },
      20,
    ],
    [
      0.42,
      {
        torso: [-0.25, 0, 0],
        head: [-0.3, 0, 0],
        armR: [-0.35, 0, -1.25],
        foreR: [-0.55, 0, 0],
        armL: [-0.35, 0, 1.25],
        foreL: [-0.55, 0, 0],
        thighL: [-0.15, 0.1, 0.22],
        shinL: [0.15, 0, 0],
        thighR: [0.05, -0.1, -0.22],
        shinR: [0.1, 0, 0],
        at: [0, 0.02, 0],
      },
      26,
    ],
  ],
};
/** Sideways at a trunk, with the weight behind it. */
const chop: Clip = {
  keys: [
    [
      0.24,
      {
        torso: [0.02, -0.95, 0.1],
        head: [0, 0.75, 0],
        armR: [-1.5, 0, -1.0],
        foreR: [-0.75, 0, 0],
        handR: [1.4, 0, -0.35],
        armL: [-1.35, 0, -0.55],
        foreL: [-0.5, 0, 0],
        thighL: [-0.25, 0.1, 0.16],
        shinL: [0.25, 0, 0],
        thighR: [0.12, -0.2, -0.22],
        shinR: [0.35, 0, 0],
        at: [-0.05, -0.05, -0.06],
      },
      13,
    ],
    [
      0.09,
      {
        torso: [0.24, 0.45, -0.06],
        head: [-0.1, -0.35, 0],
        armR: [-1.3, 0, 0.25],
        foreR: [-0.2, 0, 0],
        handR: [2.45, 0, 0.1],
        armL: [-1.15, 0, 0.05],
        foreL: [-0.75, 0, 0],
        thighL: [-0.55, 0.1, 0.16],
        shinL: [0.55, 0, 0],
        thighR: [0.4, -0.2, -0.2],
        shinR: [0.25, 0, 0],
        at: [0.04, -0.09, 0.14],
      },
      40,
    ],
    [
      0.13,
      {
        torso: [0.2, 0.36, -0.06],
        head: [-0.1, -0.3, 0],
        armR: [-1.28, 0, 0.16],
        foreR: [-0.28, 0, 0],
        handR: [2.45, 0, 0.1],
        armL: [-1.15, 0, 0.05],
        foreL: [-0.8, 0, 0],
        thighL: [-0.55, 0.1, 0.16],
        shinL: [0.55, 0, 0],
        thighR: [0.4, -0.2, -0.2],
        shinR: [0.25, 0, 0],
        at: [0.03, -0.08, 0.1],
      },
      22,
    ],
  ],
};
/** From high above the head onto the rock. */
const mine: Clip = {
  keys: [
    [
      0.25,
      {
        torso: [-0.3, -0.12, 0],
        head: [0.12, 0.05, 0],
        armR: [-2.75, 0, 0.0],
        foreR: [-0.85, 0, 0],
        handR: [1.1, 0, 0],
        armL: [-2.6, 0, -0.15],
        foreL: [-0.95, 0, 0],
        thighL: [-0.2, 0, 0.12],
        shinL: [0.15, 0, 0],
        thighR: [0.2, 0, -0.14],
        shinR: [0.2, 0, 0],
        at: [0, 0.03, -0.1],
      },
      13,
    ],
    [
      0.09,
      {
        torso: [0.62, 0.05, 0],
        head: [-0.25, 0, 0],
        armR: [-1.05, 0, 0.1],
        foreR: [-0.15, 0, 0],
        handR: [2.05, 0, 0],
        armL: [-0.95, 0, -0.2],
        foreL: [-0.45, 0, 0],
        thighL: [-0.75, 0, 0.12],
        shinL: [0.85, 0, 0],
        thighR: [0.2, 0, -0.14],
        shinR: [0.6, 0, 0],
        at: [0, -0.2, 0.12],
      },
      40,
    ],
    [
      0.13,
      {
        torso: [0.54, 0.05, 0],
        head: [-0.22, 0, 0],
        armR: [-1.15, 0, 0.1],
        foreR: [-0.22, 0, 0],
        handR: [1.95, 0, 0],
        armL: [-1.05, 0, -0.2],
        foreL: [-0.5, 0, 0],
        thighL: [-0.75, 0, 0.12],
        shinL: [0.85, 0, 0],
        thighR: [0.2, 0, -0.14],
        shinR: [0.6, 0, 0],
        at: [0, -0.18, 0.08],
      },
      22,
    ],
  ],
};
/** One knee on the ground. */
const KNEEL: Pose = {
  thighL: [-1.5, 0.05, 0.14],
  shinL: [1.55, 0, 0],
  thighR: [0.12, 0, -0.1],
  shinR: [1.5, 0, 0],
  at: [0, -0.44, 0.05],
};
const pick: Clip = {
  keys: [
    [
      0.3,
      {
        ...KNEEL,
        torso: [0.72, 0.1, 0],
        head: [-0.1, 0, 0],
        armR: [0.25, 0, -0.35],
        foreR: [-0.5, 0, 0],
        armL: [-1.0, 0, -0.1],
        foreL: [-0.3, 0, 0],
      },
      12,
    ],
    [
      0.22,
      {
        ...KNEEL,
        torso: [0.82, 0.2, 0],
        head: [-0.05, 0, 0],
        armR: [0.25, 0, -0.35],
        foreR: [-0.5, 0, 0],
        armL: [-0.75, 0, -0.2],
        foreL: [-0.15, 0, 0],
      },
      16,
    ],
    [
      0.34,
      {
        torso: [0.02, -0.1, 0],
        head: [0.12, 0.25, 0],
        armR: [0.1, 0, -0.3],
        armL: [-1.25, 0, 0.05],
        foreL: [-1.15, 0, 0],
        at: [0, 0, 0.02],
      },
      11,
    ],
  ],
};
const open: Clip = {
  keys: [
    [
      0.28,
      {
        ...KNEEL,
        torso: [0.55, 0, 0],
        head: [0.05, 0, 0],
        armR: [-0.85, 0, 0.1],
        foreR: [-0.35, 0, 0],
        armL: [-0.85, 0, -0.1],
        foreL: [-0.35, 0, 0],
      },
      12,
    ],
    [
      0.12,
      {
        ...KNEEL,
        torso: [0.62, 0, 0],
        head: [0, 0, 0],
        armR: [-0.75, 0, 0.1],
        foreR: [-0.3, 0, 0],
        armL: [-0.75, 0, -0.1],
        foreL: [-0.3, 0, 0],
      },
      18,
    ],
    [
      0.5,
      {
        ...KNEEL,
        torso: [-0.14, 0, 0],
        head: [0.18, 0, 0],
        armR: [-1.75, 0, -0.3],
        foreR: [-0.5, 0, 0],
        armL: [-1.75, 0, 0.3],
        foreL: [-0.5, 0, 0],
        at: [0, -0.4, -0.06],
      },
      17,
    ],
  ],
};
/** Tucked into a ball, once over. */
/** Dives over a shoulder, goes along the back and comes up on its feet. The hip goes over the
 * shoulders and then under them, as whatever rolls on its back does. */
const roll: Clip = {
  tumble: true,
  keys: [
    [
      // Drops, and both hands look for the floor.
      0.11,
      {
        body: [0.75, 0.1, 0],
        torso: [0.55, 0.15, 0],
        head: [0.1, 0, 0],
        armR: [-1.9, 0, -0.35],
        armL: [-2.1, 0, 0.3],
        foreR: [-0.45, 0, 0],
        foreL: [-0.4, 0, 0],
        thighL: [-1.35, 0, 0.08],
        shinL: [1.25, 0, 0],
        thighR: [-0.15, 0, -0.08],
        shinR: [0.75, 0, 0],
        at: [0, -0.27, 0.08],
      },
    ],
    [
      // Pushes with the leg behind: the head goes in and the shoulder takes the floor.
      0.1,
      {
        body: [1.95, 0.25, 0.22],
        torso: [0.8, 0.2, 0.1],
        head: [0.75, 0, 0.15],
        armR: [-1.6, 0, -0.5],
        armL: [-1.7, 0, 0.45],
        foreR: [-1.3, 0, 0],
        foreL: [-1.3, 0, 0],
        thighL: [-1.45, 0, 0.12],
        shinL: [1.8, 0, 0],
        thighR: [-0.75, 0, -0.1],
        shinR: [1.15, 0, 0],
        at: [0, -0.3, 0.12],
      },
    ],
    [
      // On its shoulders, with the hip above.
      0.1,
      {
        body: [3.3, 0.25, 0.25],
        torso: [0.95, 0.1, 0.1],
        head: [0.8, 0, 0.1],
        armR: [-1.15, 0, -0.4],
        armL: [-1.15, 0, 0.4],
        foreR: [-1.75, 0, 0],
        foreL: [-1.75, 0, 0],
        thighL: [-2.05, 0, 0.14],
        shinL: [2.2, 0, 0],
        thighR: [-1.75, 0, -0.12],
        shinR: [2.0, 0, 0],
        at: [0, -0.4, 0.12],
      },
    ],
    [
      // Along the back, as round as it can.
      0.1,
      {
        body: [4.65, 0.12, 0.12],
        torso: [0.95, 0, 0],
        head: [0.6, 0, 0],
        armR: [-1.0, 0, -0.35],
        armL: [-1.0, 0, 0.35],
        foreR: [-1.6, 0, 0],
        foreL: [-1.6, 0, 0],
        thighL: [-2.1, 0, 0.14],
        shinL: [2.3, 0, 0],
        thighR: [-1.95, 0, -0.14],
        shinR: [2.15, 0, 0],
        at: [0, -0.77, 0.06],
      },
    ],
    [
      // Feet under the body, still low.
      0.11,
      {
        body: [5.9, 0, 0],
        torso: [0.8, 0, 0],
        head: [-0.05, 0, 0],
        armR: [-0.85, 0, -0.4],
        armL: [-1.1, 0, 0.45],
        foreR: [-0.9, 0, 0],
        foreL: [-0.8, 0, 0],
        thighL: [-1.4, 0, 0.12],
        shinL: [1.85, 0, 0],
        thighR: [-0.8, 0, -0.14],
        shinR: [2.1, 0, 0],
        at: [0, -0.52, 0],
      },
    ],
    [
      // And up, with a step.
      0.2,
      {
        body: [6.28, 0, 0],
        torso: [0.38, 0, 0],
        head: [-0.24, 0, 0],
        armR: [0.25, 0, -0.42],
        armL: [-0.45, 0, 0.4],
        foreR: [-0.9, 0, 0],
        foreL: [-1.1, 0, 0],
        thighL: [-0.9, 0, 0.06],
        shinL: [0.95, 0, 0],
        thighR: [0.1, 0, -0.06],
        shinR: [0.75, 0, 0],
        at: [0, -0.17, 0],
      },
    ],
  ],
};
/** A hop backwards without looking away. */
const backstep: Clip = {
  keys: [
    [
      0.2,
      {
        torso: [0.3, -0.3, 0],
        head: [-0.24, 0.28, 0],
        armR: [-0.35, 0, -0.55],
        foreR: [-0.8, 0, 0],
        handR: [2.2, 0, 0.1],
        armL: [-0.7, 0, 0.6],
        foreL: [-0.8, 0, 0],
        thighL: [-0.95, 0, 0.1],
        shinL: [0.7, 0, 0],
        thighR: [0.05, 0, -0.12],
        shinR: [1.05, 0, 0],
        at: [0, 0.1, 0],
      },
      26,
    ],
    [
      0.2,
      {
        torso: [0.36, -0.3, 0],
        head: [-0.26, 0.28, 0],
        armR: [-0.2, 0, -0.5],
        foreR: [-0.8, 0, 0],
        handR: [2.2, 0, 0.1],
        armL: [-0.4, 0, 0.55],
        foreL: [-0.8, 0, 0],
        thighL: [-0.9, 0.1, 0.12],
        shinL: [0.95, 0, 0],
        thighR: [0.15, -0.2, -0.16],
        shinR: [0.95, 0, 0],
        at: [0, -0.2, 0],
      },
      18,
    ],
  ],
};
/** A blow too great to stand: down on a knee, and up again. */
const knock: Clip = {
  keys: [
    [
      0.14,
      {
        torso: [-0.5, 0.35, 0.1],
        head: [0.4, -0.2, 0.1],
        armR: [-0.5, 0, -0.9],
        armL: [-0.9, 0, 0.9],
        foreL: [-0.5, 0, 0],
        thighL: [-0.7, 0, 0.12],
        shinL: [0.4, 0, 0],
        thighR: [0.1, 0, -0.14],
        shinR: [0.6, 0, 0],
        at: [0, -0.06, -0.12],
      },
      28,
    ],
    [
      0.34,
      {
        torso: [0.72, -0.1, 0],
        head: [-0.2, 0.1, 0],
        armR: [0.1, 0, -0.45],
        foreR: [-0.4, 0, 0],
        armL: [-0.55, 0, 0.2],
        foreL: [-0.5, 0, 0],
        thighL: [-1.45, 0, 0.14],
        shinL: [1.5, 0, 0],
        thighR: [-0.1, 0, -0.12],
        shinR: [1.65, 0, 0],
        at: [0, -0.5, 0],
      },
      20,
    ],
    [0.24, { torso: [0.25, -0.1, 0], at: [0, -0.12, 0] }, 14],
  ],
};
/** The flask to the mouth. */
const drink: Clip = {
  keys: [
    [
      0.22,
      {
        torso: [0.08, 0.1, 0],
        armL: [-0.5, 0, 0.2],
        foreL: [-1.5, -0.3, 0],
        at: [0, -0.03, 0],
      },
      18,
    ],
    [
      0.42,
      {
        torso: [-0.14, 0.12, 0],
        head: [-0.34, 0, 0],
        armL: [-1.25, -0.35, 0.25],
        foreL: [-1.95, -0.3, 0],
        handL: [-0.3, 0, 0],
        at: [0, -0.02, 0],
      },
      18,
    ],
    [0.2, { torso: [0.08, 0, 0], armL: [0, 0, 0.3], at: [0, -0.02, 0] }, 14],
  ],
};
const land: Clip = {
  keys: [
    [
      0.13,
      {
        torso: [0.62, 0, 0],
        head: [-0.3, 0, 0],
        armR: [0.4, 0, -0.75],
        armL: [-0.5, 0, 0.5],
        thighL: [-1.25, 0, 0.16],
        shinL: [1.75, 0, 0],
        thighR: [-0.75, 0, -0.2],
        shinR: [1.7, 0, 0],
        at: [0, -0.4, 0],
      },
      26,
    ],
    [0.14, { torso: [0.25, 0, 0], at: [0, -0.1, 0] }, 14],
  ],
};
/** Heels in the ground after a sprint. */
const skid: Clip = {
  keys: [
    [
      0.26,
      {
        torso: [-0.3, 0.25, 0],
        head: [0.2, -0.2, 0],
        armR: [0.5, 0, -0.7],
        armL: [-0.7, 0, 0.6],
        foreL: [-0.6, 0, 0],
        thighL: [-0.95, 0, 0.06],
        shinL: [0.3, 0, 0],
        thighR: [-0.25, 0, -0.14],
        shinR: [0.95, 0, 0],
        at: [0, -0.2, -0.08],
      },
      20,
    ],
  ],
};
/** A run that ends: a foot ahead takes the weight, and the body gets there later. */
const halt: Clip = {
  keys: [
    [
      0.17,
      {
        torso: [-0.14, 0.2, 0],
        head: [0.1, -0.16, 0],
        armR: [0.2, 0, -0.42],
        armL: [-0.45, 0, 0.42],
        foreL: [-0.7, 0, 0],
        thighL: [-0.62, 0, 0.07],
        shinL: [0.42, 0, 0],
        thighR: [-0.08, -0.1, -0.1],
        shinR: [0.62, 0, 0],
        at: [0, -0.1, 0],
      },
      18,
    ],
    [
      0.2,
      {
        torso: [0.1, 0.04, 0],
        head: [-0.05, 0, 0],
        armR: [-0.1, 0, -0.25],
        armL: [0.1, 0, 0.25],
        foreL: [-0.4, 0, 0],
        thighL: [-0.3, 0.1, 0.07],
        shinL: [0.34, 0, 0],
        thighR: [-0.02, -0.1, -0.09],
        shinR: [0.28, 0, 0],
        at: [0, -0.05, 0],
      },
      12,
    ],
  ],
};
/** The hand goes to the back, over the shoulder. */
const sheathe: Clip = {
  keys: [
    [
      0.2,
      {
        torso: [-0.04, 0.3, 0.05],
        head: [0.05, -0.35, 0.05],
        armR: [-2.75, 0, 0.1],
        foreR: [-2.0, 0, 0],
        handR: [0.6, 0, 0],
        armL: [0.15, 0, 0.3],
        foreL: [-0.5, 0, 0],
      },
      20,
    ],
    [0.24, {}, 12],
  ],
};
const leap: Clip = {
  keys: [
    [
      0.1,
      {
        torso: [0.4, 0, 0],
        armR: [0.7, 0, -0.4],
        armL: [0.7, 0, 0.4],
        thighL: [-0.8, 0, 0],
        shinL: [1.2, 0, 0],
        thighR: [-0.5, 0, 0],
        shinR: [1.1, 0, 0],
        at: [0, -0.16, 0],
      },
      30,
    ],
  ],
};
export const HUMAN_CLIPS: Clips = {
  attack: combo,
  slam,
  spin,
  thrust,
  guard,
  chop,
  mine,
  pick,
  open,
  roll,
  land,
  skid,
  halt,
  sheathe,
  backstep,
  knock,
  drink,
  leap,
  strike: swing,
  cast,
  shoot,
  roar: {
    keys: [
      [
        0.5,
        {
          torso: [-0.3, 0, 0],
          head: [-0.35, 0, 0],
          armR: [0.3, 0, -0.9],
          armL: [0.3, 0, 0.9],
          foreR: [-0.8, 0, 0],
          foreL: [-0.8, 0, 0],
          at: [0, -0.05, 0],
        },
        14,
      ],
    ],
  },
  dodge: {
    keys: [
      [
        0.24,
        {
          torso: [0.5, 0.5, -0.35],
          head: [-0.2, -0.3, 0.2],
          thighL: [-1.1, 0, 0.1],
          shinL: [1.3, 0, 0],
          thighR: [0.4, 0, -0.35],
          shinR: [0.8, 0, 0],
          at: [0.62, -0.26, -0.1],
        },
        24,
      ],
      [0.16, { at: [0.35, -0.08, 0] }, 14],
    ],
  },
  hurt: {
    keys: [[0.16, { torso: [-0.35, 0.3, 0], head: [0.3, 0, 0.1], at: [0, -0.04, -0.16] }, 28]],
  },
  windup: {
    keys: [
      [
        1.4,
        {
          torso: [-0.2, 0.7, 0],
          armR: [-2.6, 0, -0.4],
          foreR: [-0.6, 0, 0],
          handR: [1.4, 0, 0],
          armL: [-0.5, 0, 0.5],
          thighR: [0.35, 0, -0.1],
          thighL: [-0.3, 0, 0.1],
          shinL: [0.3, 0, 0],
          shinR: [0.4, 0, 0],
          at: [0, -0.06, -0.12],
        },
        8,
      ],
    ],
  },
};

/** A smooth way through points at even times. */
function path(t: number, p: number[]): number {
  const n = p.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const u = t * n - i;
  const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** From the ankle to the sole, to the ball of the foot and to the heel. */
const [SOLE, BALL, HEEL] = [0.072, 0.115, -0.05];

/** Walks, runs and sprints: each foot lands on its heel, rolls and leaves from its toes, and the rest
 * of the body answers one joint after the other, from the hip to the hands. */
function stride(a: Actor, t: number, pose: Pose) {
  const add = (b: string, x: number, y = 0, z = 0) => {
    const p = pose[b] ?? a.rig.rest[b];
    pose[b] = [p[0] + x, p[1] + y, p[2] + z];
  };
  // Those who do not measure their steps go at an easy pace.
  const { phase, run } = a.gait ?? { phase: t * 8, run: 0.3 };
  const r = Math.min(1, run);
  const fast = Math.max(0, run - 1);
  const k = Math.min(1, a.walking);
  const mix = (x: number, y: number, z = y) => x + (y - x) * r + (z - y) * fast;
  const turn = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  // A wave that is highest when the left foot lands, or a part of a turn later.
  const wave = (late: number, n = 1) => Math.cos((turn - late) * Math.PI * 2 * n) * k;
  // Part of the turn each foot spends on the ground, and what it travels meanwhile.
  const down = mix(0.6, 0.27, 0.225);
  const span = strideOf(run) * down * k;
  // On guard it also walks low.
  const y =
    (a.alert ? -0.07 : 0) -
    mix(0.03, 0.08, 0.1) * k -
    wave(down / 2 + mix(0, 0.02), 2) * mix(0.016, 0.05, 0.055);
  // The weight goes over the foot that is on the ground, and that side of the hip goes up.
  const side = wave(down / 2);
  const roll = side * mix(0.05, 0.055, 0.045);
  const yaw = -wave(0.02) * mix(0.1, 0.17, 0.2);
  const shift = side * mix(0.022, 0.012, 0.008);
  const lean = a.surge;
  // Going where it does not look: the hip turns to the way, the legs a little more, and what is
  // left is a step across. The chest stays with the foe.
  const drift = a.gait?.drift ?? 0;
  const [twist, open, cross] = [drift * 0.5, drift * 0.24, Math.sin(drift * 0.26)];

  const thigh = -a.rig.bones['shinL'].position.y;
  const hip = a.rig.rest['bodyPos'][1] - 0.02 + y;
  const land = mix(-0.34, -0.1, 0.1) * k;
  const push = mix(0.62, 0.8, 0.95) * k;
  for (const [s, own] of [
    ['L', turn],
    ['R', (turn + 0.5) % 1],
  ] as const) {
    const [to, from] = [span * mix(0.46, 0.38), -span * mix(0.54, 0.62)];
    let [fz, fy, tip] = [0, 0, 0];
    if (own < down) {
      const u = own / down;
      fz = to + (from - to) * u;
      // Heel, sole, toes.
      const [flat, off] = [Math.min(1, u / 0.2), Math.max(0, (u - 0.52) / 0.48)];
      tip = land * (1 - flat) ** 2 + push * off ** 1.7;
    } else {
      const u = (own - down) / (1 - down);
      // Leaves behind, the heel goes up to the seat, the knee passes high and the leg opens to
      // come back under the body before it lands.
      fz = path(u, [
        from,
        from + mix(0.03, -0.1, -0.16) * k,
        mix(from * 0.45, -0.34, -0.36) * (r ? 1 : k),
        mix(to * 0.45, 0.1, 0.16) * (r ? 1 : k),
        to + mix(0.02, 0.2, 0.22) * k,
        to,
      ]);
      fy = path(u, [
        0,
        mix(0.06, 0.2, 0.24) * k,
        mix(0.085, 0.38, 0.4) * k,
        mix(0.075, 0.34, 0.41) * k,
        mix(0.045, 0.15, 0.2) * k,
        0,
      ]);
      tip = path(u, [
        push,
        mix(push * 1.1, 1.25) * k,
        mix(0.35, 1.3) * k,
        mix(0.08, 0.55, 0.6) * k,
        land * 0.8,
        land,
      ]);
    }
    // The ankle turns around the toes or around the heel, whichever is on the ground.
    const end = tip > 0 ? BALL : HEEL;
    const [c, n] = [Math.cos(tip), Math.sin(tip)];
    const z = fz + end + SOLE * n - end * c;
    const h = hip - fy - (SOLE * c + end * n);
    // It never gets to be quite straight, or the knee would snap.
    const [far, full] = [Math.hypot(z, h), thigh + ANKLE];
    const over = far / full - 0.95;
    const d = over > 0 ? full * (0.95 + 0.045 * (1 - Math.exp(-over / 0.045))) : Math.max(0.2, far);
    const bend = (p: number, q: number, o: number) =>
      Math.acos(Math.max(-1, Math.min(1, (p * p + q * q - o * o) / (2 * p * q))));
    const knee = Math.PI - bend(thigh, ANKLE, d);
    const up = -Math.atan2(z, h) - bend(thigh, d, ANKLE);
    const out = s === 'L' ? 1 : -1;
    pose['thigh' + s] = [
      up,
      -yaw + open + out * 0.05,
      -roll - shift + out * mix(0.012, -0.012) + (fz * cross) / hip,
    ];
    pose['shin' + s] = [knee, 0, 0];
    pose['foot' + s] = [tip - up - knee, 0, 0];
  }
  pose['body'] = [0, yaw + twist, a.lean + roll];
  pose['at'] = [shift, y, lean * 0.12];
  // What hangs from springs gets there late: it is asked for that much before.
  const lag = mix(0.055, 0.087, 0.1);
  // The chest turns against the hip and nods with every step; the head looks ahead.
  const chest = wave(-lag) * mix(0.08, 0.26, 0.32);
  const nod = wave(down * 0.6, 2) * mix(0.014, 0.035, 0.045);
  const tilt = mix(0.05, 0.3, 0.46) * k + nod + lean;
  // Arms go against the legs, and are furthest when the legs are: just before each foot lands.
  const arm = wave(mix(0, -0.05) - lag);
  const elbow = wave(mix(0.07, -0.01) - lag);
  const still = (b: string) => pose[b] ?? a.rig.rest[b];
  if (a.alert) {
    // On guard only the legs walk: the weapon stays between the hunter and the foe.
    const [t, h] = [still('torso'), still('head')];
    pose['torso'] = [t[0] * 0.7 + nod + lean, t[1] + chest * 0.45 - yaw - twist, -roll * 1.6];
    pose['head'] = [h[0] * 0.7 - nod * 0.5, h[1] - chest * 0.45, roll * 0.5];
    for (const [b, n] of [
      ['armL', arm],
      ['armR', -arm],
    ] as const)
      add(b, n * 0.12 + nod * 0.9);
    return;
  }
  pose['torso'] = [tilt, chest - yaw - twist, -roll * 1.35];
  pose['head'] = [-tilt * 0.72 - nod * 0.5, -chest * 0.9, roll * 0.3 - a.lean * 0.5];
  for (const [s, out, swing, bend] of [
    ['L', 1, arm, elbow],
    ['R', -1, -arm, -elbow],
  ] as const) {
    const [up, low, hand] = ['arm' + s, 'fore' + s, 'hand' + s];
    const full = !a.away && (s === 'R' || a.laden || a.carry?.L !== undefined);
    if (!full) {
      // Elbows away from the ribs and at a right angle: the hand goes from the hip to the chin.
      pose[up] = [
        swing * mix(0.36, 0.86, 0.94) + mix(0.02, 0.2, 0.24) * k,
        out * Math.min(0, swing) * mix(0.05, 0.3),
        out * (0.15 + mix(0.03, 0.33, 0.36) * k),
      ];
      pose[low] = [
        mix(-0.26, -1.62, -1.72) * k + bend * mix(0.14, 0.3, 0.36),
        out * -mix(0.05, 0.16) * k,
        0,
      ];
      pose[hand] = [bend * 0.12, 0, 0];
      continue;
    }
    // What is held keeps its own way, whatever the arm does: the wrist makes up for it.
    const [u, f, w] = [still(up), still(low), still(hand)];
    const own = u[0] + f[0] + w[0];
    const goal = a.carry?.[s] ?? own;
    const shield = s === 'L' && a.laden;
    const [ua, fa] = shield ? [u[0], f[0]] : [mix(u[0], 0.42, 0.62), mix(f[0], -0.52, -0.42)];
    const x = ua + swing * mix(0.2, shield ? 0.24 : 0.5, shield ? 0.28 : 0.46);
    const e = fa + bend * mix(0.08, 0.16);
    pose[up] = [x, u[1], shield ? u[2] : mix(u[2], out * 0.5, out * 0.55)];
    pose[low] = [e, f[1] * (1 - r * 0.6), f[2]];
    pose[hand] = [own + (goal - own) * r - (x + e + tilt) + swing * 0.1, w[1] * (1 - r), w[2]];
  }
}

/** Standing: breathes from the belly to the shoulders and passes its weight from leg to leg. */
function stand(
  a: Actor,
  t: number,
  pose: Pose,
  add: (b: string, x: number, y?: number, z?: number) => void,
) {
  if (a.alert && a.manner) return ready(a.manner, t, pose, (b) => a.rig.rest[b] ?? [0, 0, 0]);
  // On guard it breathes faster, on the balls of its feet.
  const air = (late: number) => Math.sin(t * (a.alert ? 3.3 : 1.7) - late) * (a.alert ? 1.5 : 1);
  // Stays on a leg for a while, and then goes to the other.
  const s = Math.sin(t * 0.62);
  const side = s * (1.5 - 0.5 * s * s);
  const look = a.alert ? 0 : Math.sin(t * 0.5) * 0.06 + Math.sin(t * 0.23) * 0.07;
  add('body', 0, side * 0.03, side * 0.022);
  for (const l of ['L', 'R']) add('thigh' + l, 0, -side * 0.03, -side * 0.04);
  add('torso', air(0) * 0.022, -side * 0.02, -side * 0.034);
  add('head', -air(0.5) * 0.016, look, side * 0.014);
  add('armL', air(0.9) * 0.018, 0, air(0.35) * 0.03);
  add('armR', air(1.0) * 0.014, 0, -air(0.35) * 0.026);
  add('foreL', air(1.5) * 0.035 - 0.02);
  add('foreR', air(1.6) * 0.02);
  add('handR', air(2) * 0.02);
  const at = pose['at'] ?? [0, 0, 0];
  pose['at'] = [at[0] + side * 0.016, at[1] + air(0) * (a.alert ? 0.009 : 0.004), at[2]];
}

/** The jump as three drawings that melt into one another as its speed goes: it stretches when it
 * leaves, folds at the top and opens to look for the ground. */
const [RISE, FOLD, DROP]: Pose[] = [
  {
    torso: [-0.06, 0.1, 0],
    head: [-0.18, 0, 0],
    armR: [-0.75, 0, -0.75],
    foreR: [-0.55, 0, 0],
    armL: [-1.75, 0, 0.5],
    foreL: [-0.8, 0, 0],
    thighL: [-1.25, 0, 0.05],
    shinL: [1.5, 0, 0],
    thighR: [0.28, 0, -0.05],
    shinR: [0.3, 0, 0],
  },
  {
    torso: [0.3, 0.05, 0],
    head: [-0.12, 0, 0],
    armR: [-0.35, 0, -0.95],
    foreR: [-0.75, 0, 0],
    armL: [-0.55, 0, 0.95],
    foreL: [-0.8, 0, 0],
    thighL: [-1.35, 0, 0.08],
    shinL: [1.75, 0, 0],
    thighR: [-0.7, 0, -0.08],
    shinR: [1.5, 0, 0],
  },
  {
    torso: [0.16, 0, 0],
    head: [0.16, 0, 0],
    armR: [-0.35, 0, -1.3],
    foreR: [-0.5, 0, 0],
    armL: [-0.35, 0, 1.3],
    foreL: [-0.5, 0, 0],
    thighL: [-0.62, 0, 0.1],
    shinL: [0.6, 0, 0],
    thighR: [-0.12, 0, -0.1],
    shinR: [0.42, 0, 0],
  },
];
/** What running adds: the legs stay open, as in a long stride. */
const LONG: Pose = {
  torso: [0.14, 0, 0],
  thighL: [-0.15, 0, 0],
  shinL: [-0.35, 0, 0],
  thighR: [0.75, 0, 0],
  shinR: [0.1, 0, 0],
};
function flight(a: Actor, t: number, pose: Pose) {
  const [up, on] = a.loft;
  const [high, low] = [Math.max(0, Math.min(1, up * 1.3)), Math.max(0, Math.min(1, -up * 1.1))];
  const f = Math.sin(t * 9) * 0.05 * low;
  for (const b of Object.keys(DROP)) {
    const add = LONG[b] ?? [0, 0, 0];
    const run = on * (1 - low * 0.55);
    pose[b] = [0, 1, 2].map(
      (i) => RISE[b][i] * high + DROP[b][i] * low + FOLD[b][i] * (1 - high - low) + add[i] * run,
    ) as V3;
  }
  pose['armR'][2] -= f;
  pose['armL'][2] += f;
  pose['body'] = [on * 0.12 * (high - low * 0.5), 0, a.lean];
}

export function humanMotion(a: Actor, t: number, pose: Pose) {
  const add = (b: string, x: number, y = 0, z = 0) => {
    const p = pose[b] ?? a.rig.rest[b];
    pose[b] = [p[0] + x, p[1] + y, p[2] + z];
  };
  if (a.horse) {
    const { gait, walking: w, air, surge, lean } = a.horse;
    const run = gait?.run ?? 0;
    const fast = Math.max(0, run - 1) * w;
    // The body gives a moment after the back of the mount, and the hands follow its neck.
    const b = Math.sin((gait?.phase ?? t * 11) - 0.7) * w * (0.35 + run * 0.5);
    if (air) {
      const up = air === 'sube';
      pose['thighL'] = [up ? -0.8 : -1.15, 0.1, 0.5];
      pose['thighR'] = [up ? -0.8 : -1.15, -0.1, -0.5];
      pose['shinL'] = pose['shinR'] = [1.35, 0, 0];
      pose['torso'] = [up ? 0.62 : 0.05, 0, 0];
      pose['head'] = [up ? -0.4 : -0.05, 0, 0];
      pose['armL'] = [-0.95, 0, 0.14];
      pose['foreL'] = [-0.55, 0, 0];
      pose['armR'] = [up ? -0.3 : -0.75, 0, up ? -0.4 : -0.9];
      pose['foreR'] = [-0.55, 0, 0];
      pose['at'] = [0, up ? 0.08 : 0.03, 0];
      return;
    }
    pose['thighL'] = [-1.05, 0.1, 0.52];
    pose['thighR'] = [-1.05, -0.1, -0.52];
    pose['shinL'] = [1.25, 0, 0];
    pose['shinR'] = [1.25, 0, 0];
    pose['torso'] = [0.1 + w * 0.12 + fast * 0.36 + b * 0.11 + surge, 0, lean * -0.35];
    pose['head'] = [-0.05 - w * 0.08 - fast * 0.3 - b * 0.08, lean * -0.6, 0];
    pose['armL'] = [-0.62 - fast * 0.3 + b * 0.16, 0, 0.12];
    pose['foreL'] = [-0.6 + fast * 0.1 - b * 0.12, 0, 0];
    pose['armR'] = [-0.1 + fast * 0.5 + b * 0.12, 0, -0.35 - fast * 0.12];
    pose['foreR'] = [-0.5, 0, 0];
    pose['at'] = [0, w * 0.02 + fast * 0.07 + b * 0.028, fast * 0.03];
    if (w < 0.1) pose['head'] = [-0.05, Math.sin(t * 0.5) * 0.3, 0];
  } else if (a.air) {
    const f = Math.sin(t * 5) * 0.05;
    if (a.air === 'planea') {
      // Hanging from the wings, legs trailing behind.
      pose['body'] = [0.62, 0, a.lean * 1.5];
      pose['torso'] = [0.12, 0, 0];
      pose['head'] = [-0.55, a.lean * 0.4, 0];
      pose['armR'] = [-0.35, 0, -1.55 + f];
      pose['armL'] = [-0.35, 0, 1.55 - f];
      pose['foreR'] = [-0.35, 0, 0];
      pose['foreL'] = [-0.35, 0, 0];
      pose['thighL'] = [0.35 + f, 0, 0.06];
      pose['thighR'] = [0.15 - f, 0, -0.06];
      pose['shinL'] = [0.35, 0, 0];
      pose['shinR'] = [0.75, 0, 0];
    } else flight(a, t, pose);
  } else if (a.walking > 0.05) stride(a, t, pose);
  else stand(a, t, pose, add);
  const relic = a.rig.bones['relic'];
  if (relic) {
    relic.position.y = a.rig.rest['relicPos']?.[1] ?? 0.62 + Math.sin(t * 1.4) * 0.05;
    pose['relic'] = [0, t * 0.9, 0];
  }
}

/** Colour of the trousers and the undershirt. */
export const CLOTH: Record<ClassId, string> = {
  guerrero: '#33303f',
  asesino: '#24212f',
  mago: '#2b2747',
  tanque: '#34343f',
  arquero: '#2c3738',
  sanador: '#565a72',
};
export function buildHunter(hero: Hero, equip: Partial<Record<Slot, Item>>): Actor {
  const rig = new Rig(new Skin(hero.look.aura));
  const girl = hero.look.body === 'b';
  humanBones(rig);
  // Long legs, small head and narrow shoulders: fashion proportions, not a wrestler's.
  rig.rest['bodyPos'] = [0, 0.982, 0];
  rig.bones['body'].position.y = 0.982;
  rig.bones['head'].scale.setScalar(girl ? 1.06 : 1.05);
  rig.bones['head'].position.y = girl ? 0.625 : 0.632;
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    rig.bones['arm' + s].position.set(k * (girl ? 0.138 : 0.176), girl ? 0.425 : 0.43, 0);
    rig.bones['thigh' + s].position.x = k * (girl ? 0.076 : 0.072);
    rig.bones['shin' + s].position.y = -0.48;
  }
  if (isHere(hero.look)) return buildPuppet(rig, hero, equip);
  const top = equip.pecho && paletteOf(equip.pecho);
  const suit = mix(CLOTH[hero.cls], top ? top.dark : '#2d2b3b', top ? 0.45 : 0.2);
  hunterBody(rig, girl, hero.look.skin, hero.look.aura, suit, {
    hands: !!equip.guantes,
    feet: !!equip.botas,
  });
  // The solid black under the chin: a second skin on the front of the neck.
  rig.add(
    'torso',
    sculpt(
      loft(
        [
          [0.555, girl ? 0.0395 : 0.0475, girl ? 0.0425 : 0.0505],
          [0.635, girl ? 0.0375 : 0.0455, girl ? 0.0405 : 0.0485],
        ],
        20,
        2,
      ),
      (x, y, z) => (z < 0 ? [x * 0.9, y, z * 0.8] : [x, y + Math.abs(x) * 0.45, z]),
    ),
    { color: '#1a1016', ink: false },
  );
  if (equip.casco) rig.tuck = tuck(equip.casco);
  buildHead(rig, hero);
  rig.tuck = undefined;
  outfit(rig, hero, equip.pecho);
  for (const slot of GEAR_SLOTS) if (equip[slot]) addArmor(rig, equip[slot], girl);
  return finish(rig, hero, equip);
}
/** The one that is not drawn here: only the weapon is, and the bones that move it. */
function buildPuppet(rig: Rig, hero: Hero, equip: Partial<Record<Slot, Item>>): Actor {
  arm(rig, hero, equip);
  const puppet = new Puppet(rig, hero.look, !!equip.arma && hero.cls === 'guerrero', equip);
  const a = finish(rig, hero, equip, false);
  a.puppet = puppet;
  return a;
}
function arm(rig: Rig, hero: Hero, equip: Partial<Record<Slot, Item>>) {
  // Apart from the hands, so that they can hold a tool instead.
  rig.bone('armsR', 'handR', [0, 0, 0]);
  rig.bone('armsL', 'handL', [0, 0, 0]);
  if (equip.arma) addWeapon(rig, hero.cls, equip.arma, 'armsR', 'armsL');
}
function finish(rig: Rig, hero: Hero, equip: Partial<Record<Slot, Item>>, bare = true): Actor {
  if (bare) arm(rig, hero, equip);
  const hold = holdOf({ hero, equip });
  const a = new Actor(
    rig.bake(),
    1.88,
    STAND[hold],
    { ...HUMAN_CLIPS, ...clipsOf(hold), ...bearingOf(hold) },
    humanMotion,
  );
  a.laden = !!equip.arma && (hero.cls === 'arquero' || hero.cls === 'tanque');
  a.carry = CARRY[hold];
  a.manner = MANNERS[hold];
  return a;
}
