import { SphereGeometry } from 'three';
import { ClassId, Hero, Item, Slot } from '../core/models';
import { Actor, Anim, Clip, Pose } from './actor';
import { addArmor, addWeapon, GEAR_SLOTS } from './gear';
import { buildHead } from './head';
import { facet, loft, lock, Paint, Rig, sheet, Skin, V3, bust, sculpt } from './kit';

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
  }
  rig.bone('shield', 'foreL', [0.075, -0.16, 0.02], [0, Math.PI / 2, 0]);
}

/** Underlayer: fitted dark suit, straps, hands. */
export function humanBody(
  rig: Rig,
  slim: boolean,
  suit: Paint,
  skin: Paint,
  strap = '#4a3a2c',
  bulk = 1,
) {
  const w = (slim ? 0.84 : 1) * bulk;
  rig.add(
    'torso',
    slim
      ? sculpt(
          loft(
            [
              [-0.1, 0.152, 0.112],
              [-0.02, 0.124, 0.094],
              [0.09, 0.096, 0.078],
              [0.18, 0.112, 0.088, 0.004],
              [0.31, 0.146, 0.104, 0.004],
              [0.41, 0.156, 0.094],
              [0.49, 0.088, 0.068],
              [0.53, 0.05, 0.05],
            ],
            28,
            5,
          ),
          bust(0.08),
        )
      : loft(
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
  if (slim)
    rig.pair(
      'hips',
      new SphereGeometry(0.09, 18, 14),
      { ...suit, metal: 0 },
      {
        p: [0.064, -0.064, -0.042],
        s: [1.02, 1.1, 0.95],
      },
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
        [0.05, (slim ? 0.134 : 0.132) * bulk, 0.098],
        [-0.04, (slim ? 0.172 : 0.144) * bulk, slim ? 0.114 : 0.108],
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
          [0.05, slim ? 0.08 : 0.07, slim ? 0.088 : 0.08],
          [-0.05, (slim ? 0.097 : 0.084) * bulk, slim ? 0.102 : 0.092],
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
      'shin' + s,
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
      {},
      m,
    );
  }
}

/** Class silhouettes so two roles never read the same, even in starter gear. */
function outfit(rig: Rig, hero: Hero, armored: boolean) {
  const a = hero.look.aura;
  const dark = '#171520';
  const wide = hero.look.body === 'b' ? 1.16 : 1;
  // Coat skirt, open at the front.
  const tails = (color: string, len: number) => {
    const span = 1.32;
    const f =
      (grow: number) =>
      (u: number, t: number): V3 => {
        const a = Math.PI + (u * 2 - 1) * Math.PI * 0.5 * span;
        const k = 1 + t * 0.75 + grow;
        const fold = 1 + Math.cos(u * Math.PI * 14) * 0.05 * t;
        return [
          Math.sin(a) * 0.142 * wide * k * fold,
          0.045 - t * (len - Math.abs(((u * 6) % 1) - 0.5) * 0.12),
          Math.cos(a) * 0.118 * wide * wide * k * fold - t * 0.03,
        ];
      };
    rig.add('hips', sheet(f(0), 28, 8, 0.004), { color, sway: 0.35 });
    rig.add('hips', sheet(f(-0.04), 28, 8, 0.004), { color: dark, sway: 0.35 });
    for (const u of [0.015, 0.985])
      rig.add(
        'hips',
        lock(
          Array.from({ length: 5 }, (_, i) => f(0.03)(u, i / 4)),
          0.008,
          0.006,
          8,
          4,
          0.5,
        ),
        { color: a, glow: 0.85, sway: 0.35 },
      );
  };
  if (hero.cls === 'mago' || hero.cls === 'sanador') {
    tails(hero.cls === 'mago' ? '#2a2350' : '#cfd2de', 0.72);
    if (!armored)
      rig.pair(
        'torso',
        lock(
          [
            [0.05, 0.5, 0.05],
            [0.07, 0.3, 0.135],
            [0.03, 0.02, 0.115],
          ],
          0.022,
          0.01,
        ),
        { color: hero.cls === 'mago' ? '#4a3c86' : '#e9e6da' },
      );
  }
  if (hero.cls === 'asesino') {
    tails('#1e1a2c', 0.5);
    rig.add(
      'torso',
      loft(
        [
          [0.46, 0.1, 0.09],
          [0.51, 0.104, 0.1, 0.008],
          [0.55, 0.088, 0.092, 0.012],
        ],
        12,
        2,
      ),
      { color: '#2b2440' },
    );
    for (const s of [1, -1])
      rig.add(
        'torso',
        lock(
          [
            [s * 0.04, 0.53, -0.09],
            [s * 0.1, 0.45, -0.2],
            [s * 0.15, 0.2, -0.24],
            [s * 0.2, -0.02, -0.3],
          ],
          0.034,
          0.008,
          10,
          4,
          0.3,
        ),
        { color: a, sway: 1.1 },
      );
  }
  if (hero.cls === 'arquero') {
    tails('#1f3a33', 0.36);
    rig.add(
      'torso',
      loft(
        [
          [-0.2, 0.05, 0.036],
          [0.24, 0.058, 0.042],
        ],
        8,
        1,
      ),
      { color: '#4b3524' },
      { p: [-0.05, 0.3, -0.16], r: [0, 0, -0.35] },
    );
    for (let i = 0; i < 4; i++)
      rig.add(
        'torso',
        facet(
          loft(
            [
              [0, 0.004, 0.004],
              [0.12, 0.004, 0.004],
              [0.13, 0.016, 0.004],
              [0.19, 0.012, 0.004],
            ],
            4,
            1,
          ),
        ),
        { color: i % 2 ? '#dfe6ee' : a },
        { p: [0.02 + i * 0.022, 0.52, -0.16 + (i % 2) * 0.02], r: [0, 0, -0.35] },
      );
    rig.add(
      'torso',
      lock(
        [
          [-0.14, 0.46, 0.05],
          [0, 0.28, 0.14],
          [0.14, 0.04, 0.08],
        ],
        0.014,
        0.008,
        8,
        4,
        0.8,
      ),
      { color: '#5d4530' },
    );
  }
  if (hero.cls === 'guerrero' && !armored)
    rig.add(
      'torso',
      lock(
        [
          [0.15, 0.46, 0.05],
          [0, 0.26, 0.14],
          [-0.14, 0.04, 0.08],
        ],
        0.02,
        0.01,
        8,
        4,
        0.8,
      ),
      { color: '#5d4530' },
    );
}

/* ---------- poses ---------- */
const STAND: Record<ClassId, Pose> = {
  guerrero: {
    torso: [0.02, -0.12, 0],
    head: [-0.02, 0.12, 0],
    armR: [0.1, 0, -0.32],
    foreR: [-0.35, 0, 0],
    handR: [2.35, 0, 0.12],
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
};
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
        foreR: [0, -2.2, -0.2],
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
        foreR: [0, -1, -0.4],
        thighL: [-0.2, 0, 0.2],
        thighR: [0.1, 0, -0.2],
      },
      30,
    ],
  ],
};
export const HUMAN_CLIPS: Partial<Record<Anim, Clip>> = {
  attack: swing,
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

export function humanMotion(a: Actor, t: number, pose: Pose) {
  const add = (b: string, x: number, y = 0, z = 0) => {
    const p = pose[b] ?? a.rig.rest[b];
    pose[b] = [p[0] + x, p[1] + y, p[2] + z];
  };
  if (a.walking > 0.05) {
    const s = Math.sin(t * 7.5),
      c = Math.cos(t * 7.5);
    pose['thighL'] = [-s * 0.6, 0, 0.02];
    pose['thighR'] = [s * 0.6, 0, -0.02];
    pose['shinL'] = [Math.max(0, c) * 0.9 + 0.08, 0, 0];
    pose['shinR'] = [Math.max(0, -c) * 0.9 + 0.08, 0, 0];
    add('armL', s * 0.4);
    add('armR', -s * 0.25);
    pose['torso'] = [0.1, s * 0.1, 0];
    pose['at'] = [0, Math.abs(c) * 0.03 - 0.02, 0];
  } else {
    const b = Math.sin(t * 1.7);
    add('torso', b * 0.018, 0, 0);
    add('head', -b * 0.012, Math.sin(t * 0.5) * 0.05, 0);
    add('armL', 0, 0, b * 0.025);
    add('armR', 0, 0, -b * 0.025);
    const at = pose['at'] ?? [0, 0, 0];
    pose['at'] = [at[0], at[1] + b * 0.004, at[2]];
  }
  const relic = a.rig.bones['relic'];
  if (relic) {
    relic.position.y = a.rig.rest['relicPos']?.[1] ?? 0.62 + Math.sin(t * 1.4) * 0.05;
    pose['relic'] = [0, t * 0.9, 0];
  }
}

export function buildHunter(hero: Hero, equip: Partial<Record<Slot, Item>>): Actor {
  const rig = new Rig(new Skin(hero.look.aura));
  const slim = hero.look.body === 'b';
  humanBones(rig, slim ? 0.93 : 1);
  if (slim) {
    rig.bones['torso'].scale.set(0.93, 0.985, 0.94);
    rig.bones['head'].scale.set(1.13 / 0.93, 1.13 / 0.985, 1.13 / 0.94);
    rig.bones['relic'].scale.set(1 / 0.93, 1, 1 / 0.94);
    for (const b of ['thighL', 'thighR']) rig.bones[b].scale.set(0.95, 1, 0.95);
  }
  humanBody(rig, slim, { color: '#23212e', metal: 0.15 }, { color: hero.look.skin, kind: 'skin' });
  // The solid black under the chin: a second skin on the front of the neck.
  rig.add(
    'torso',
    sculpt(
      loft(
        [
          [0.54, 0.0485, 0.0505],
          [0.625, 0.0455, 0.0475],
        ],
        20,
        2,
      ),
      (x, y, z) => (z < 0 ? [x * 0.9, y, z * 0.8] : [x, y + Math.abs(x) * 0.45, z]),
    ),
    { color: '#1a1016', ink: false },
  );
  rig.bones['head'].position.y += 0.02;
  buildHead(rig, hero, !!equip.casco);
  outfit(rig, hero, !!equip.pecho);
  for (const slot of GEAR_SLOTS) if (equip[slot]) addArmor(rig, equip[slot], slim);
  if (equip.arma) addWeapon(rig, hero.cls, equip.arma);
  return new Actor(rig.bake(), 1.85, STAND[hero.cls], HUMAN_CLIPS, humanMotion);
}
