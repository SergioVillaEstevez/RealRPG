import { IcosahedronGeometry, OctahedronGeometry, SphereGeometry } from 'three';
import { Item, MonsterId, Rank } from '../core/models';
import { Actor, Clip, Pose } from './actor';
import { addWeapon } from './gear';
import { HUMAN_CLIPS, humanBody, humanBones, humanMotion } from './hunter';
import { facet, loft, lock, Paint, Rig, Skin, spike, V3 } from './kit';
import { addArmor } from './tailor';
import { boar, demon, minotaur, phoenix, scorpion, serpent, treant } from './wilds';

export const M = (color: string, metal = 0.4): Paint => ({ color, metal });
export const G = (color: string): Paint => ({ color, glow: 1 });

export const HOLD: Pose = {
  torso: [0.2, -0.1, 0],
  head: [-0.15, 0.1, 0],
  armR: [0.05, 0, -0.45],
  foreR: [-0.7, 0, 0],
  handR: [1.9, 0, 0.1],
  armL: [0.1, 0, 0.45],
  foreL: [-0.8, 0, 0],
  thighL: [-0.35, 0.15, 0.16],
  shinL: [0.45, 0, 0],
  thighR: [0.05, -0.25, -0.18],
  shinR: [0.4, 0, 0],
  at: [0, -0.05, 0],
};
const gear = (slot: Item['slot'], rank: number, variant = 0): Item => ({
  id: slot,
  slot,
  rank: rank as Rank,
  level: 1,
  plus: 0,
  name: '',
  variant,
});

function brute(skin: string, eye: string, boss: boolean, kind: 'goblin' | 'orco'): Actor {
  const rig = new Rig(new Skin(eye));
  const orc = kind === 'orco';
  humanBones(rig, orc ? 1.35 : 1.05);
  humanBody(rig, M(skin, 0.2), M(skin, 0.2), '#3a2a1e', orc ? 1.4 : 1.02);
  rig.add(
    'head',
    loft(
      [
        [-0.05, 0.05, 0.04, 0.06],
        [0, 0.095, 0.09, 0.03],
        [0.08, 0.108, 0.115, 0.004],
        [0.17, 0.1, 0.112, -0.012],
        [0.235, 0.04, 0.05, -0.02],
      ],
      12,
      2,
    ),
    M(skin, 0.2),
  );
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.016, 0.085, 0.022],
          [0.02, 0.1, 0.03],
        ],
        8,
        1,
      ),
    ),
    M(skin, 0.1),
    { p: [0, 0.11, 0.09], r: [0.25, 0, 0] },
  );
  rig.pair(
    'head',
    lock(
      [
        [0.018, 0.075, 0.112],
        [0.045, 0.085, 0.112],
        [0.075, 0.1, 0.09],
      ],
      0.013,
      0.006,
    ),
    G(eye),
  );
  rig.add(
    'head',
    lock(
      [
        [0.06, 0.012, 0.09],
        [0, 0.0, 0.122],
        [-0.06, 0.012, 0.09],
      ],
      0.01,
      0.006,
      8,
    ),
    { color: '#1a0d10' },
  );
  rig.pair(
    'head',
    spike(orc ? 0.1 : 0.05, orc ? 0.016 : 0.01, 0.01),
    { color: '#efe6cc' },
    { p: [0.045, -0.002, 0.1], r: [0.2, 0, -0.15] },
  );
  if (orc) {
    for (let i = 0; i < 6; i++)
      rig.add(
        'head',
        lock(
          [
            [0, 0.23 - i * 0.02, 0.06 - i * 0.045],
            [0, 0.32 - i * 0.03, 0 - i * 0.06],
            [((i % 2) - 0.5) * 0.05, 0.3 - i * 0.07, -0.12 - i * 0.05],
          ],
          0.034,
        ),
        { color: boss ? '#b8261f' : '#1b1620' },
      );
    rig.pair(
      'head',
      lock(
        [
          [0.09, 0.1, 0],
          [0.15, 0.12, -0.02],
          [0.18, 0.16, -0.04],
        ],
        0.026,
        0.01,
      ),
      M(skin, 0.1),
    );
  } else {
    rig.pair(
      'head',
      lock(
        [
          [0.085, 0.08, 0],
          [0.18, 0.13, -0.02],
          [0.3, 0.14, -0.07],
        ],
        0.042,
        0.012,
      ),
      M(skin, 0.1),
    );
    rig.add(
      'head',
      lock(
        [
          [0, 0.085, 0.1],
          [0, 0.05, 0.16],
          [0, 0.02, 0.185],
        ],
        0.02,
        0.018,
      ),
      M(skin, 0.1),
    );
  }
  const r = boss ? 3 : orc ? 1 : 0;
  addArmor(rig, gear('pecho', r));
  addArmor(rig, gear('guantes', r));
  addArmor(rig, gear('botas', Math.min(r, 2)));
  if (boss) addArmor(rig, gear('capa', 4, 2));
  for (let i = 0; i < 4; i++)
    rig.add(
      'torso',
      spike(0.12, 0.02),
      { color: '#e9dfc4' },
      { p: [(i - 1.5) * 0.09, 0.48, -0.1], r: [-0.8, 0, -(i - 1.5) * 0.3] },
    );
  if (orc) {
    // Two-handed axe.
    rig.add(
      'handR',
      loft(
        [
          [-0.35, 0.018, 0.018],
          [0.85, 0.02, 0.02],
        ],
        7,
        1,
      ),
      { color: '#4b3323' },
    );
    for (const s of [1, boss ? -1 : 0])
      if (s)
        rig.add(
          'handR',
          facet(
            lock(
              [
                [0, 0.7, 0],
                [0, 0.74, s * 0.2],
                [0, 0.62, s * 0.34],
              ],
              0.17,
              0.016,
              5,
              4,
              0.7,
            ),
          ),
          M('#aeb8c6', 1),
        );
    if (boss) rig.add('handR', facet(new OctahedronGeometry(0.05)), G(eye), { p: [0, 0.74, 0] });
  } else addWeapon(rig, 'asesino', gear('arma', boss ? 3 : 0, 2));
  rig.bake();
  rig.root.scale.setScalar(orc ? (boss ? 1.55 : 1.22) : boss ? 1.15 : 0.82);
  return new Actor(rig, 1.85 * rig.root.scale.x, HOLD, HUMAN_CLIPS, humanMotion);
}

function knight(boss: boolean): Actor {
  const eye = boss ? '#ff3355' : '#5ec8ff';
  const rig = new Rig(new Skin(eye));
  humanBones(rig, 1.12);
  humanBody(rig, { color: '#0c0b13', metal: 0.4 }, { color: '#0c0b13' }, '#15131d', 1.12);
  const r = boss ? 5 : 2;
  const v = boss ? 0 : 0;
  for (const s of ['pecho', 'guantes', 'botas', 'capa'] as const) addArmor(rig, gear(s, r, v));
  // Closed helm with nothing inside but light.
  const plate = boss ? '#1b1a26' : '#48546b';
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.07, 0.03, 0.02, 0.1],
          [0, 0.092, 0.1, 0.022],
          [0.09, 0.112, 0.132, 0.004],
          [0.17, 0.114, 0.132, -0.01],
          [0.25, 0.07, 0.09, -0.02],
          [0.28, 0.01, 0.02, -0.03],
        ],
        10,
        1,
      ),
    ),
    M(plate, 1),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.008, 0.075, 0.138],
        [0.05, 0.092, 0.13],
        [0.1, 0.12, 0.07],
      ],
      0.011,
      0.008,
    ),
    G(eye),
  );
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.06, 0.004, 0.01],
          [0.1, 0.012, 0.016],
          [0.26, 0.012, 0.012, -0.08],
        ],
        4,
        1,
      ),
    ),
    M('#9ea6ba', 1),
    { p: [0, 0, 0.128] },
  );
  if (boss) {
    rig.pair(
      'head',
      lock(
        [
          [0.08, 0.2, 0],
          [0.2, 0.26, -0.03],
          [0.22, 0.46, -0.02],
          [0.12, 0.6, 0],
        ],
        0.04,
        0.03,
        10,
        5,
      ),
      M('#2a2838', 1),
    );
    rig.pair(
      'head',
      lock(
        [
          [0.05, 0.24, 0.03],
          [0.09, 0.34, 0],
          [0.08, 0.43, -0.02],
        ],
        0.022,
        0.018,
      ),
      G(eye),
    );
  } else
    for (let i = 0; i < 6; i++)
      rig.add(
        'head',
        lock(
          [
            [0, 0.26, 0.02 - i * 0.02],
            [0, 0.36 - i * 0.01, -0.08 - i * 0.03],
            [0, 0.22 - i * 0.05, -0.26 - i * 0.02],
          ],
          0.03,
          0.02,
        ),
        { color: '#2a5fa8', sway: 0.4 },
      );
  addWeapon(rig, 'guerrero', gear('arma', r, v));
  rig.bake();
  rig.root.scale.setScalar(boss ? 1.4 : 1.1);
  return new Actor(rig, 1.85 * rig.root.scale.x, HOLD, HUMAN_CLIPS, humanMotion);
}

/* ---------- beasts ---------- */
export const lunge = (fwd: number, up = 0): Clip => ({
  keys: [
    [0.1, { torso: [-0.25, 0, 0], head: [-0.3, 0, 0], at: [0, -0.08, -0.15] }, 24],
    [
      0.22,
      {
        torso: [0.15, 0, 0],
        head: [0.3, 0, 0],
        jaw: [0.7, 0, 0],
        legFL: [-0.9, 0, 0],
        legFR: [-0.7, 0, 0],
        armR: [-1.4, 0, 0],
        armL: [-1.2, 0, 0],
        at: [0, up, fwd],
      },
      24,
    ],
  ],
});
export const beastClips = (fwd: number, up = 0) => ({
  attack: lunge(fwd, up),
  strike: lunge(fwd, up),
  windup: {
    keys: [
      [
        1.4,
        {
          torso: [-0.18, 0, 0],
          head: [-0.35, 0, 0],
          jaw: [0.5, 0, 0],
          armR: [-2.3, 0, -0.2],
          armL: [-2.1, 0, 0.2],
          at: [0, -0.1, -0.3],
        },
        7,
      ],
    ],
  } as Clip,
  hurt: {
    keys: [[0.14, { torso: [-0.15, 0.2, 0], head: [0.2, 0.2, 0], at: [0, 0, -0.15] }, 28]],
  } as Clip,
  roar: {
    keys: [[0.7, { torso: [-0.25, 0, 0], head: [-0.55, 0, 0], jaw: [0.8, 0, 0] }, 12]],
  } as Clip,
});
export const beastMotion = (a: Actor, t: number, pose: Pose) => {
  const b = Math.sin(t * 2.2);
  const add = (n: string, x: number, y = 0, z = 0) => {
    if (!a.rig.bones[n]) return;
    const p = pose[n] ?? a.rig.rest[n];
    pose[n] = [p[0] + x, p[1] + y, p[2] + z];
  };
  add('head', b * 0.05, Math.sin(t * 0.8) * 0.12);
  add('jaw', 0.08 + b * 0.05);
  add('tail', b * 0.08, Math.sin(t * 1.9) * 0.3);
  add('tail2', 0, Math.sin(t * 1.9 - 0.8) * 0.35);
  // What lives in the air never stops beating its wings.
  const beat = a.flies ? Math.sin(t * (6 + a.walking * 5)) * 0.5 : b * 0.14;
  add('wingL', 0, 0, beat);
  add('wingR', 0, 0, -beat);
  // A body in links sways from one end to the other.
  for (let i = 0; a.rig.bones['link' + i]; i++)
    add('link' + i, 0, Math.sin(t * (1.6 + a.walking * 5) - i * 0.85) * (0.1 + a.walking * 0.2));
  add('armL', b * 0.05);
  add('armR', -b * 0.05);
  for (let i = 0; i < 8; i++) add('leg' + i, 0, 0, Math.sin(t * 5 + i * 1.7) * 0.035);
  const at = pose['at'] ?? [0, 0, 0];
  pose['at'] = [at[0], at[1] + (a.flies ? beat * -0.12 : b * 0.015), at[2]];
  if (a.walking < 0.05 || a.flies) return;
  // Opposite legs together, as animals trot.
  const w = a.walking;
  const p = t * 9.5 * a.pace;
  const [s, c] = [Math.sin(p) * w, Math.cos(p) * w];
  add('legFL', s * 0.75);
  add('legBR', s * 0.7);
  add('legFR', -s * 0.75);
  add('legBL', -s * 0.7);
  add('legL', s * 0.55);
  add('legR', -s * 0.55);
  add('armL', -s * 0.3);
  add('armR', s * 0.3);
  add('torso', c * 0.05);
  for (let i = 0; i < 8; i++) {
    const k = Math.sin(p * 1.3 + (i % 2) * Math.PI + (i >> 1) * 0.9) * w;
    add('leg' + i, 0, k * 0.3, Math.abs(k) * 0.12);
  }
  pose['at'] = [at[0], at[1] + Math.abs(s) * 0.05, at[2]];
};

function wolf(boss: boolean): Actor {
  const eye = boss ? '#46c8ff' : '#ffb347';
  const fur = boss ? '#2c3a58' : '#565a6e';
  const dark = boss ? '#121a2e' : '#2b2c3a';
  const rig = new Rig(new Skin(eye));
  rig.rest['bodyPos'] = [0, 0.72, 0];
  rig.bone('body', null, [0, 0.72, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.2, 0.55]);
  rig.bone('jaw', 'head', [0, -0.03, 0.05]);
  rig.bone('tail', 'torso', [0, 0.08, -0.5]);
  rig.add(
    'torso',
    loft(
      [
        [-0.55, 0.08, 0.09, -0.02],
        [-0.35, 0.13, 0.16],
        [0, 0.15, 0.19],
        [0.3, 0.2, 0.26, 0.02],
        [0.55, 0.14, 0.17, -0.1],
        [0.66, 0.08, 0.1, -0.16],
      ],
      12,
      3,
    ),
    M(fur, 0.2),
    { r: [Math.PI / 2, 0, 0] },
  );
  rig.add(
    'head',
    loft(
      [
        [-0.12, 0.1, 0.1],
        [0, 0.115, 0.105],
        [0.12, 0.075, 0.07, 0.02],
        [0.3, 0.042, 0.04, 0.035],
        [0.34, 0.02, 0.02, 0.03],
      ],
      10,
      2,
    ),
    M(fur, 0.2),
    { r: [Math.PI / 2, 0, 0] },
  );
  rig.add(
    'jaw',
    facet(
      loft(
        [
          [0, 0.055, 0.025],
          [0.22, 0.026, 0.014],
        ],
        6,
        1,
      ),
    ),
    M(dark, 0.1),
    { r: [Math.PI / 2, 0, 0], p: [0, -0.03, 0.02] },
  );
  for (let i = 0; i < 4; i++) {
    rig.pair(
      'head',
      spike(0.05, 0.008),
      { color: '#f4efe0' },
      { p: [0.034 - i * 0.003, -0.03, 0.3 - i * 0.05], r: [Math.PI, 0, 0] },
    );
    rig.pair(
      'jaw',
      spike(0.035, 0.007),
      { color: '#f4efe0' },
      { p: [0.026, -0.02, 0.21 - i * 0.05] },
    );
  }
  rig.add('head', new SphereGeometry(0.02, 6, 5), { color: '#0a0910' }, { p: [0, -0.02, 0.345] });
  rig.pair(
    'head',
    lock(
      [
        [0.03, 0.045, 0.13],
        [0.065, 0.06, 0.1],
        [0.095, 0.08, 0.05],
      ],
      0.014,
      0.008,
    ),
    G(eye),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.06, 0.07, -0.03],
        [0.09, 0.18, -0.06],
        [0.1, 0.27, -0.1],
      ],
      0.04,
      0.018,
    ),
    M(dark, 0.1),
  );
  // Mane.
  for (let i = 0; i < 26; i++) {
    const a = -1.7 + ((i % 9) / 8) * 3.4;
    const row = Math.floor(i / 9);
    const z = 0.42 - row * 0.2;
    const x = Math.sin(a) * 0.17,
      y = Math.cos(a) * 0.17 + 0.08;
    rig.add(
      'torso',
      lock(
        [
          [x, y, z],
          [x * 1.4, y * 1.35 + 0.05, z - 0.14],
          [x * 1.5, y * 1.4 + 0.07, z - 0.32],
        ],
        0.05,
      ),
      i % 4 === 0 && boss ? { color: eye, glow: 0.7 } : { color: i % 2 ? dark : fur, metal: 0.2 },
    );
  }
  for (const [n, x, z, back] of [
    ['legFL', 0.12, 0.34, 0],
    ['legFR', -0.12, 0.34, 0],
    ['legBL', 0.12, -0.4, 1],
    ['legBR', -0.12, -0.4, 1],
  ] as const) {
    rig.bone(n, 'body', [x, -0.02, z]);
    rig.add(
      n,
      loft(
        [
          [0.1, 0.06, 0.09],
          [-0.1, back ? 0.075 : 0.06, back ? 0.11 : 0.075],
          [-0.34, 0.036, 0.042, back ? -0.09 : -0.01],
          [-0.6, 0.03, 0.034, back ? -0.03 : 0.01],
          [-0.68, 0.046, 0.066, 0.03],
          [-0.715, 0.045, 0.07, 0.035],
        ],
        9,
        2,
      ),
      M(back ? dark : fur, 0.2),
    );
    for (let i = 0; i < 3; i++)
      rig.add(
        n,
        spike(0.05, 0.009),
        { color: '#e8e2d0' },
        { p: [(i - 1) * 0.026, -0.7, 0.09], r: [1.75, 0, 0] },
      );
  }
  for (let i = 0; i < 6; i++)
    rig.add(
      'tail',
      lock(
        [
          [0, 0, 0],
          [(i - 2.5) * 0.03, 0.1, -0.25],
          [(i - 2.5) * 0.05, -0.02 + (i % 3) * 0.06, -0.55],
        ],
        0.05,
      ),
      M(i % 2 ? dark : fur, 0.2),
    );
  rig.bake();
  const s = boss ? 1.75 : 1.2;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 1.15 * s, { head: [0.1, 0, 0] }, beastClips(0.9, 0.12), beastMotion);
}

function spider(boss: boolean): Actor {
  const eye = boss ? '#ff4fd8' : '#7dfff0';
  const rig = new Rig(new Skin(eye));
  const shell = boss ? '#2a1238' : '#26334d';
  rig.rest['bodyPos'] = [0, 0.62, 0];
  rig.bone('body', null, [0, 0.62, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.02, 0.32]);
  rig.bone('jaw', 'head', [0, -0.05, 0.14]);
  rig.add(
    'torso',
    facet(
      loft(
        [
          [-0.25, 0.1, 0.09],
          [0, 0.22, 0.16],
          [0.28, 0.14, 0.11],
        ],
        9,
        2,
      ),
    ),
    M(shell, 1),
    { r: [Math.PI / 2, 0, 0] },
  );
  rig.add('torso', facet(new IcosahedronGeometry(0.36, 1)), M(shell, 1), {
    p: [0, 0.22, -0.52],
    s: [0.95, 0.85, 1.2],
  });
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      k = 0.1 + (i % 4) * 0.07;
    rig.add(
      'torso',
      facet(new OctahedronGeometry(0.08)),
      i % 3 ? { color: eye, glow: 0.55, metal: 1 } : M('#c8f2ff', 1),
      {
        p: [Math.cos(a) * k, 0.46 + (i % 3) * 0.04, -0.52 + Math.sin(a) * k * 1.4],
        s: [0.6, 2.2 + (i % 3) * 0.7, 0.6],
        r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.6],
      },
    );
  }
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.1, 0.11, 0.09],
          [0.06, 0.13, 0.1],
          [0.15, 0.08, 0.06],
        ],
        8,
        1,
      ),
    ),
    M(shell, 1),
    { r: [Math.PI / 2, 0, 0] },
  );
  for (const [x, y, s] of [
    [0.03, 0.05, 1],
    [0.075, 0.07, 0.7],
    [0.045, 0.095, 0.55],
    [0.1, 0.03, 0.5],
  ])
    rig.pair('head', new SphereGeometry(0.024 * s, 8, 6), G(eye), { p: [x, y, 0.135] });
  rig.pair(
    'jaw',
    facet(
      lock(
        [
          [0.04, 0, 0],
          [0.07, -0.08, 0.1],
          [0.02, -0.2, 0.1],
        ],
        0.03,
        0.026,
      ),
    ),
    M('#d9c6ea', 1),
  );
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1;
    const k = i % 4;
    const yaw = (k - 1.5) * 0.52;
    rig.bone('leg' + i, 'body', [side * 0.17, 0, 0.16 - k * 0.12], [0, side > 0 ? yaw : -yaw, 0]);
    const pts: V3[] = [
      [0, 0, 0],
      [0.32, 0.36, 0],
      [0.62, 0.22, 0],
      [0.86, -0.6, 0],
    ];
    rig.add('leg' + i, facet(lock(pts, 0.042, 0.05, 12, 5, 0.15)), M(shell, 1), {}, side < 0);
    rig.add(
      'leg' + i,
      facet(new OctahedronGeometry(0.05)),
      { color: eye, glow: 0.5, metal: 1 },
      { p: [0.36, 0.38, 0], s: [0.8, 1.8, 0.8] },
      side < 0,
    );
  }
  rig.bake();
  const s = boss ? 1.65 : 1.05;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 1.2 * s, {}, beastClips(0.7, 0.15), beastMotion);
}

function golem(boss: boolean): Actor {
  const eye = boss ? '#ff6a2a' : '#59d0ff';
  const rig = new Rig(new Skin(eye, 0.012));
  const rocks = boss ? ['#3a2c2c', '#241a1c', '#54403c'] : ['#5b6274', '#3b4152', '#767e90'];
  rig.rest['bodyPos'] = [0, 0.95, 0];
  rig.bone('body', null, [0, 0.95, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.92, 0.2]);
  let n = 0;
  const rock = (bone: string, p: V3, s: V3, mirror = false) =>
    rig.add(
      bone,
      facet(new IcosahedronGeometry(1, 0)),
      M(rocks[n++ % 3], 0.35),
      { p, s, r: [n * 0.7, n * 1.1, n * 0.4] },
      mirror,
    );
  rock('torso', [0, 0.05, 0], [0.3, 0.24, 0.24]);
  rock('torso', [0, 0.45, 0], [0.5, 0.42, 0.36]);
  rock('torso', [0.28, 0.72, -0.02], [0.34, 0.3, 0.3]);
  rock('torso', [-0.28, 0.72, -0.02], [0.34, 0.3, 0.3]);
  rock('torso', [0, 0.78, -0.2], [0.34, 0.26, 0.26]);
  rig.add('torso', facet(new OctahedronGeometry(0.14)), G(eye), {
    p: [0, 0.5, 0.34],
    s: [0.8, 1.3, 0.6],
  });
  for (const pts of [
    [
      [0.08, 0.45, 0.4],
      [0.24, 0.35, 0.36],
      [0.3, 0.15, 0.3],
    ],
    [
      [0.08, 0.58, 0.4],
      [0.24, 0.75, 0.32],
      [0.42, 0.82, 0.22],
    ],
  ] as V3[][])
    rig.pair('torso', lock(pts, 0.018, 0.016), G(eye));
  rock('head', [0, 0.06, 0], [0.17, 0.17, 0.17]);
  rock('head', [0, 0.17, 0.01], [0.2, 0.08, 0.18]);
  rig.pair(
    'head',
    lock(
      [
        [0.03, 0.07, 0.165],
        [0.07, 0.085, 0.16],
        [0.12, 0.11, 0.12],
      ],
      0.018,
      0.012,
    ),
    G(eye),
  );
  if (boss)
    for (let i = 0; i < 6; i++)
      rig.add(
        'torso',
        spike(0.45 + (i % 2) * 0.2, 0.09),
        i % 2 ? { color: eye, glow: 0.8 } : M(rocks[1], 0.5),
        { p: [(i - 2.5) * 0.16, 0.85, -0.22], r: [-0.55, 0, -(i - 2.5) * 0.24] },
      );
  for (const m of [false, true]) {
    const s = m ? 'R' : 'L',
      k = m ? -1 : 1;
    rig.bone('arm' + s, 'torso', [0.56 * k, 0.74, 0], [0, 0, 0.18 * k]);
    rock('arm' + s, [0.05, -0.05, 0], [0.24, 0.24, 0.24], m);
    rock('arm' + s, [0.06, -0.36, 0.02], [0.15, 0.22, 0.16], m);
    rock('arm' + s, [0.07, -0.72, 0.08], [0.24, 0.3, 0.24], m);
    rock('arm' + s, [0.06, -1.02, 0.12], [0.24, 0.2, 0.25], m);
    rig.add(
      'arm' + s,
      lock(
        [
          [0.12, -0.5, 0.27],
          [0.1, -0.75, 0.31],
          [0.05, -0.95, 0.34],
        ],
        0.018,
        0.014,
      ),
      G(eye),
      {},
      m,
    );
    rig.bone('leg' + s, 'body', [0.22 * k, -0.12, 0]);
    rock('leg' + s, [0, -0.16, 0], [0.2, 0.24, 0.2], m);
    rock('leg' + s, [0.02, -0.48, 0.02], [0.19, 0.24, 0.2], m);
    rock('leg' + s, [0.02, -0.72, 0.07], [0.22, 0.12, 0.27], m);
  }
  rig.bake();
  const s = boss ? 1.4 : 1.02;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 2.1 * s, { torso: [0.12, 0, 0] }, beastClips(0.55), beastMotion);
}

function wraith(boss: boolean): Actor {
  const eye = boss ? '#b4ff3d' : '#8f7bff';
  const rig = new Rig(new Skin(eye));
  const cloth = boss ? ['#0c1410', '#17241a'] : ['#1a1730', '#2a2548'];
  rig.rest['bodyPos'] = [0, 1.05, 0];
  rig.bone('body', null, [0, 1.05, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.62, 0.05]);
  rig.add(
    'torso',
    loft(
      [
        [0.62, 0.05, 0.05],
        [0.5, 0.22, 0.13],
        [0.3, 0.17, 0.13],
        [0, 0.12, 0.1],
        [-0.3, 0.16, 0.13],
      ],
      12,
      2,
    ),
    { color: cloth[0] },
  );
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2,
      s = Math.sin(a),
      c = Math.cos(a);
    const L = 0.75 + (i % 3) * 0.14;
    rig.add(
      'torso',
      lock(
        [
          [s * 0.12, 0.12, c * 0.1],
          [s * 0.2, -0.25, c * 0.17],
          [s * (0.26 + (i % 2) * 0.08), -L, c * 0.24 - 0.12],
        ],
        0.07,
        0.014,
        10,
        4,
        0.06,
      ),
      { color: cloth[i % 2], sway: 1.2 },
    );
  }
  // Hood around an empty face.
  for (let i = 0; i < 11; i++) {
    const a = -2.1 + (i / 10) * 4.2,
      s = Math.sin(a),
      c = Math.cos(a);
    rig.add(
      'head',
      lock(
        [
          [s * 0.15, 0.08 + c * 0.16, 0.13],
          [s * 0.18, 0.09 + c * 0.2, -0.04],
          [s * 0.1, 0.05 + c * 0.13, -0.22],
        ],
        0.062,
        0.02,
        7,
        4,
        0.4,
      ),
      { color: cloth[i % 2] },
    );
  }
  rig.add('head', new SphereGeometry(0.135, 12, 10), { color: '#020204' }, { p: [0, 0.08, 0] });
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.07, 0.03, 0.02, 0.02],
          [0.02, 0.06, 0.03],
          [0.12, 0.074, 0.03],
          [0.19, 0.03, 0.01],
        ],
        8,
        1,
      ),
    ),
    { color: '#d9d4c4' },
    { p: [0, 0.02, 0.118] },
  );
  rig.pair(
    'head',
    lock(
      [
        [0.012, 0.075, 0.155],
        [0.035, 0.09, 0.155],
        [0.058, 0.108, 0.14],
      ],
      0.014,
      0.008,
    ),
    G(eye),
  );
  for (const m of [false, true]) {
    const s = m ? 'R' : 'L',
      k = m ? -1 : 1;
    rig.bone('arm' + s, 'torso', [0.2 * k, 0.48, 0], [m ? -0.75 : -0.5, 0, 0.45 * k]);
    rig.add(
      'arm' + s,
      loft(
        [
          [0.05, 0.05, 0.05],
          [-0.15, 0.06, 0.06],
          [-0.42, 0.11, 0.13],
        ],
        9,
        2,
      ),
      { color: cloth[1], sway: 0.3 },
      {},
      m,
    );
    rig.add(
      'arm' + s,
      loft(
        [
          [-0.35, 0.018, 0.018],
          [-0.56, 0.02, 0.028],
        ],
        6,
        1,
      ),
      { color: '#cfc9b6' },
      {},
      m,
    );
    for (let i = 0; i < 4; i++)
      rig.add(
        'arm' + s,
        lock(
          [
            [(i - 1.5) * 0.012, -0.55, 0.01],
            [(i - 1.5) * 0.024, -0.64, 0.03],
            [(i - 1.5) * 0.026, -0.73, 0],
          ],
          0.01,
          0.01,
        ),
        { color: '#cfc9b6' },
        {},
        m,
      );
  }
  // Scythe.
  rig.bone('scythe', 'armR', [0, -0.58, 0.02], [1.1, 0, 0]);
  rig.add(
    'scythe',
    loft(
      [
        [-0.7, 0.014, 0.014],
        [0.95, 0.018, 0.018],
      ],
      6,
      1,
    ),
    { color: '#2a2230' },
  );
  rig.add(
    'scythe',
    facet(
      lock(
        [
          [0, 0.93, 0],
          [0, 1.02, 0.35],
          [0, 0.72, 0.78],
        ],
        0.085,
        0.012,
        9,
      ),
    ),
    M('#c4cbe0', 1),
  );
  rig.add(
    'scythe',
    lock(
      [
        [0, 0.9, 0.02],
        [0, 0.97, 0.35],
        [0, 0.72, 0.76],
      ],
      0.014,
      0.018,
      9,
    ),
    G(eye),
  );
  rig.bake();
  const s = boss ? 1.45 : 1.08;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 1.95 * s, {}, beastClips(0.6), (a, t, p) => {
    beastMotion(a, t, p);
    p['at'] = [0, Math.sin(t * 1.3) * 0.08 + 0.05, 0];
  });
}

function dragon(boss: boolean): Actor {
  const eye = boss ? '#ff4a2e' : '#ffd23f';
  const scale = boss ? '#26202e' : '#4a2230';
  const belly = boss ? '#6b2430' : '#b07a4c';
  const rig = new Rig(new Skin(eye, 0.008));
  rig.rest['bodyPos'] = [0, 1, 0];
  rig.bone('body', null, [0, 1, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 1.02, 0.62]);
  rig.bone('jaw', 'head', [0, -0.05, 0.06]);
  rig.bone('tail', 'torso', [0, -0.12, -0.5]);
  rig.bone('tail2', 'tail', [0, -0.2, -0.75]);
  rig.add(
    'torso',
    loft(
      [
        [-0.55, 0.18, 0.2, 0.08],
        [-0.2, 0.32, 0.36],
        [0.2, 0.36, 0.4, -0.06],
        [0.5, 0.2, 0.24, -0.32],
        [0.62, 0.13, 0.15, -0.6],
        [0.62, 0.1, 0.12, -0.98],
      ],
      12,
      3,
    ),
    M(scale, 0.7),
    { r: [Math.PI / 2, 0, 0] },
  );
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    rig.add(
      'torso',
      facet(
        loft(
          [
            [-0.06, 0.2 - t * 0.12, 0.05],
            [0.06, 0.22 - t * 0.12, 0.06],
          ],
          8,
          1,
          0.2,
        ),
      ),
      M(belly, 0.4),
      {
        p: [0, -0.24 + t * t * 1.02, 0.22 + Math.sin(t * 2.2) * 0.46 - t * 0.02],
        r: [-0.9 + t * 0.9, 0, 0],
      },
    );
    rig.add(
      'torso',
      spike(0.24 - Math.abs(t - 0.4) * 0.14, 0.05),
      i % 2 && boss ? G(eye) : M('#d6c7a8', 0.6),
      { p: [0, 0.36 + t * t * 0.72, -0.38 + t * 0.82], r: [-0.8 + t * 0.3, 0, 0] },
    );
  }
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.14, 0.13, 0.12],
          [0.02, 0.16, 0.13],
          [0.2, 0.1, 0.08, 0.02],
          [0.44, 0.07, 0.05, 0.035],
          [0.5, 0.03, 0.02, 0.03],
        ],
        10,
        1,
      ),
    ),
    M(scale, 0.8),
    { r: [Math.PI / 2, 0, 0] },
  );
  rig.add(
    'jaw',
    facet(
      loft(
        [
          [-0.02, 0.09, 0.035],
          [0.36, 0.045, 0.02],
        ],
        8,
        1,
      ),
    ),
    M(scale, 0.8),
    { r: [Math.PI / 2, 0, 0], p: [0, -0.05, 0.05] },
  );
  rig.add(
    'jaw',
    facet(
      loft(
        [
          [0, 0.06, 0.012],
          [0.3, 0.03, 0.01],
        ],
        6,
        1,
      ),
    ),
    G(eye),
    { r: [Math.PI / 2, 0, 0], p: [0, -0.02, 0.05] },
  );
  for (let i = 0; i < 6; i++) {
    rig.pair(
      'head',
      spike(0.075 - i * 0.004, 0.012),
      { color: '#f2ead2' },
      { p: [0.062 + i * 0.006, -0.055, 0.44 - i * 0.06], r: [Math.PI, 0, 0] },
    );
    rig.pair(
      'jaw',
      spike(0.05, 0.01),
      { color: '#f2ead2' },
      { p: [0.042 + i * 0.006, -0.03, 0.38 - i * 0.055] },
    );
  }
  rig.pair(
    'head',
    lock(
      [
        [0.06, 0.07, 0.17],
        [0.105, 0.085, 0.11],
        [0.14, 0.11, 0.04],
      ],
      0.02,
      0.014,
    ),
    G(eye),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.09, 0.09, -0.04],
        [0.17, 0.2, -0.22],
        [0.2, 0.22, -0.46],
        [0.16, 0.34, -0.62],
      ],
      0.05,
      0.045,
      10,
      5,
    ),
    M('#d6c7a8', 0.8),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.13, 0, -0.06],
        [0.22, 0.02, -0.18],
        [0.27, 0.05, -0.32],
      ],
      0.035,
      0.03,
      6,
      5,
    ),
    M('#d6c7a8', 0.8),
  );
  for (const [n, len] of [
    ['tail', 0.85],
    ['tail2', 0.8],
  ] as const) {
    const w = n === 'tail' ? 1 : 0.6;
    rig.add(
      n,
      lock(
        [
          [0, 0, 0.08],
          [0, -0.1, -len * 0.5],
          [0, -0.22 * w - 0.04, -len],
        ],
        0.17 * w,
        0.17 * w,
        9,
        8,
        n === 'tail' ? 0.42 : 0.03,
      ),
      M(scale, 0.7),
    );
    for (let i = 0; i < 4; i++)
      rig.add(n, spike(0.15 * w, 0.035), M('#d6c7a8', 0.6), {
        p: [0, 0.1 * w - i * 0.045, -i * len * 0.24],
        r: [-0.8, 0, 0],
      });
  }
  for (const m of [false, true]) {
    const s = m ? 'R' : 'L',
      k = m ? -1 : 1;
    rig.bone('leg' + s, 'body', [0.26 * k, -0.1, -0.2]);
    rig.add(
      'leg' + s,
      loft(
        [
          [0.18, 0.12, 0.18],
          [-0.12, 0.15, 0.2, 0.06],
          [-0.45, 0.075, 0.09, -0.08],
          [-0.75, 0.07, 0.08, 0.02],
          [-0.86, 0.12, 0.2, 0.1],
          [-0.9, 0.12, 0.21, 0.1],
        ],
        10,
        2,
      ),
      M(scale, 0.7),
      {},
      m,
    );
    for (let i = 0; i < 3; i++)
      rig.add(
        'leg' + s,
        spike(0.14, 0.026),
        { color: '#f2ead2' },
        { p: [(i - 1) * 0.075, -0.87, 0.26], r: [1.75, 0, 0] },
        m,
      );
    rig.bone('arm' + s, 'torso', [0.24 * k, 0.22, 0.42], [-0.5, 0, 0.2 * k]);
    rig.add(
      'arm' + s,
      loft(
        [
          [0.06, 0.07, 0.08],
          [-0.2, 0.06, 0.07, -0.04],
          [-0.42, 0.045, 0.05, 0.08],
        ],
        9,
        2,
      ),
      M(scale, 0.7),
      {},
      m,
    );
    for (let i = 0; i < 3; i++)
      rig.add(
        'arm' + s,
        spike(0.13, 0.02),
        { color: '#f2ead2' },
        { p: [(i - 1) * 0.035, -0.42, 0.1], r: [2.5, 0, 0] },
        m,
      );
    // Wings: four fingers and the membrane between them.
    rig.bone('wing' + s, 'torso', [0.2 * k, 0.42, 0], [0, 0, 0]);
    const tips: V3[] = [
      [1.15, 1.25, -0.35],
      [1.6, 0.62, -0.5],
      [1.4, 0.02, -0.55],
      [0.85, -0.3, -0.5],
    ];
    const wrist: V3 = [0.62, 0.72, -0.18];
    rig.add(
      'wing' + s,
      lock([[0, 0, 0], [0.3, 0.5, -0.12], wrist], 0.06, 0.05, 8, 6, 0.5),
      M(scale, 0.7),
      {},
      m,
    );
    for (const t of tips)
      rig.add(
        'wing' + s,
        lock(
          [wrist, [(wrist[0] + t[0]) / 2, (wrist[1] + t[1]) / 2 + 0.08, (wrist[2] + t[2]) / 2], t],
          0.028,
          0.026,
          7,
          5,
        ),
        M('#d6c7a8', 0.6),
        {},
        m,
      );
    tips
      .concat([[0.1, -0.15, -0.25]])
      .slice(0, 4)
      .forEach((a, i) => {
        const b = i < 3 ? tips[i + 1] : ([0.1, -0.15, -0.25] as V3);
        const mid: V3 = [
          ((a[0] + b[0]) / 2) * 0.88 + wrist[0] * 0.12,
          ((a[1] + b[1]) / 2) * 0.88 + wrist[1] * 0.12,
          (a[2] + b[2]) / 2,
        ];
        for (const [p, q] of [
          [a, mid],
          [mid, b],
        ])
          rig.add('wing' + s, tri(wrist, p, q), { color: belly, sway: 0.05 }, {}, m);
      });
  }
  rig.bake();
  const s = boss ? 1.45 : 0.92;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 2.5 * s, {}, beastClips(0.6, 0.1), beastMotion);
}

export function tri(a: V3, b: V3, c: V3) {
  // A sliver of thickness keeps the ink hull happy.
  const g = new OctahedronGeometry(1);
  const p = g.attributes['position'];
  const all = [
    a,
    b,
    c,
    [a[0], a[1], a[2] - 0.006],
    [b[0], b[1], b[2] - 0.006],
    [c[0], c[1], c[2] - 0.006],
  ] as V3[];
  const faces = [0, 1, 2, 5, 4, 3, 0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 2, 5, 0, 0, 5, 3];
  faces.forEach((f, i) => p.setXYZ(i, ...all[f]));
  return facet(g);
}

export function buildMonster(id: MonsterId, boss: boolean): Actor {
  switch (id) {
    case 'goblin':
      return brute(boss ? '#4f8a3c' : '#6f9a4a', boss ? '#ff5a2e' : '#ffe14a', boss, 'goblin');
    case 'orco':
      return brute(boss ? '#5a3a3a' : '#5d7a54', boss ? '#ff3b2e' : '#ff9a3d', boss, 'orco');
    case 'caballero':
      return knight(boss);
    case 'lobo':
      return wolf(boss);
    case 'arana':
      return spider(boss);
    case 'golem':
      return golem(boss);
    case 'espectro':
      return wraith(boss);
    case 'dragon':
      return dragon(boss);
    case 'jabali':
      return boar(boss);
    case 'escorpion':
      return scorpion(boss);
    case 'serpiente':
      return serpent(boss);
    case 'ent':
      return treant(boss);
    case 'fenix':
      return phoenix(boss);
    case 'minotauro':
      return minotaur(boss);
    case 'demonio':
      return demon(boss);
  }
}
