import { SphereGeometry } from 'three';
import { ClassId, Hero, Item, Slot } from '../core/models';
import { Actor, Anim, Clip, Pose } from './actor';
import { addArmor, addWeapon, GEAR_SLOTS } from './gear';
import { facet, loft, lock, Paint, Rig, sheet, Skin, V3 } from './kit';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) =>
    Math.round(Math.min(255, v * k))
      .toString(16)
      .padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

/** Human skeleton shared by hunters and humanoid monsters. +X is the character's left. */
export function humanBones(rig: Rig, wide = 1) {
  rig.rest['bodyPos'] = [0, 0.95, 0];
  rig.bone('body', null, [0, 0.95, 0]);
  rig.bone('hips', 'body', [0, 0, 0]);
  rig.bone('torso', 'body', [0, 0.06, 0]);
  rig.bone('head', 'torso', [0, 0.615, 0.012]).scale.setScalar(1.09);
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
  const w = (slim ? 0.9 : 1) * bulk;
  rig.add(
    'torso',
    loft(
      [
        [-0.1, 0.138 * bulk, 0.1],
        [0.0, (slim ? 0.108 : 0.128) * bulk, 0.09],
        [0.14, (slim ? 0.112 : 0.142) * bulk, 0.098],
        [0.3, 0.17 * w, 0.122 * bulk, slim ? 0.012 : 0],
        [0.41, 0.178 * w, 0.106 * bulk],
        [0.49, 0.1 * w, 0.076],
        [0.53, 0.056, 0.056],
      ],
      14,
      3,
    ),
    suit,
  );
  if (slim)
    rig.pair('torso', new SphereGeometry(0.062, 10, 8), suit, {
      p: [0.062, 0.31, 0.088],
      s: [1, 0.95, 0.75],
    });
  rig.add(
    'torso',
    loft(
      [
        [0.49, 0.05, 0.052],
        [0.6, 0.044, 0.046],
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
        [-0.04, (slim ? 0.15 : 0.144) * bulk, 0.108],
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

function face(rig: Rig, hero: Hero) {
  const { skin, hairColor, aura, body } = hero.look;
  const slim = body === 'b';
  const jaw = slim ? 0.9 : 1;
  rig.add(
    'head',
    loft(
      [
        [-0.045, 0.016 * jaw, 0.018, 0.074],
        [-0.02, 0.05 * jaw, 0.056, 0.04],
        [0.03, 0.083 * jaw, 0.092, 0.012],
        [0.09, 0.095, 0.108],
        [0.16, 0.098, 0.116, -0.008],
        [0.22, 0.08, 0.098, -0.012],
        [0.255, 0.02, 0.03, -0.012],
      ],
      18,
      3,
    ),
    { color: skin },
  );
  rig.pair(
    'head',
    loft(
      [
        [-0.03, 0.006, 0.012],
        [0.01, 0.01, 0.022],
        [0.035, 0.007, 0.014],
      ],
      6,
      1,
    ),
    { color: shade(skin, 0.9) },
    { p: [0.096, 0.07, -0.005], r: [-0.15, 0.3, 0] },
  );
  // Nose and mouth are barely there, as in ink drawings.
  rig.add(
    'head',
    facet(
      loft(
        [
          [0, 0.009, 0.013],
          [0.035, 0.004, 0.005, -0.006],
        ],
        4,
        1,
      ),
    ),
    { color: shade(skin, 0.93), ink: false },
    { p: [0, 0.036, 0.104] },
  );
  rig.add(
    'head',
    lock(
      [
        [0.02, 0.003, 0.09],
        [0, 0.0, 0.098],
        [-0.022, 0.004, 0.09],
      ],
      0.0022,
      0.003,
      6,
    ),
    { color: shade(skin, 0.45), ink: false },
  );
  // Eyes: narrow, tilted, with the iris lit by the aura.
  const eye = (pts: V3[], w: number, p: Paint) =>
    rig.pair('head', lock(pts, w, 0.003, 6, 4, 0.15), { ...p, ink: false });
  eye(
    [
      [0.02, 0.075, 0.1055],
      [0.042, 0.081, 0.1035],
      [0.068, 0.088, 0.09],
    ],
    slim ? 0.0125 : 0.0105,
    { color: '#f4f6ff', glow: 0.6 },
  );
  rig.pair(
    'head',
    new SphereGeometry(0.0115, 10, 8),
    { color: aura, glow: 1, ink: false },
    { p: [0.043, 0.081, 0.1035], s: [0.75, slim ? 1.1 : 0.9, 0.4] },
  );
  rig.pair(
    'head',
    new SphereGeometry(0.0045, 6, 5),
    { color: '#0b0814', ink: false },
    { p: [0.043, 0.081, 0.1075], s: [0.7, 1.3, 0.3] },
  );
  eye(
    [
      [0.015, 0.083, 0.1075],
      [0.042, 0.095, 0.1065],
      [0.075, 0.098, 0.09],
    ],
    slim ? 0.0046 : 0.0038,
    { color: '#120e18' },
  );
  eye(
    [
      [0.014, 0.106, 0.11],
      [0.044, 0.118, 0.108],
      [0.078, 0.118, 0.089],
    ],
    slim ? 0.0038 : 0.0058,
    { color: shade(hairColor, 0.7) },
  );
}

function hair(rig: Rig, hero: Hero, helmet: boolean) {
  const c = hero.look.hairColor;
  const paints: Paint[] = [
    { color: c, metal: 0.35 },
    { color: shade(c, 0.72), metal: 0.25 },
    { color: shade(c, 1.28), metal: 0.4 },
  ];
  const style = hero.look.hair;
  let n = 0;
  const L = (pts: V3[], w: number, t = w * 0.42) =>
    rig.add('head', lock(pts, w, t, 8, 5), paints[n++ % 3]);
  const both = (pts: V3[], w: number) => {
    L(pts, w);
    L(
      pts.map(([x, y, z]) => [-x * 1.04, y + 0.004, z] as V3),
      w,
    );
  };
  rig.add(
    'head',
    loft(
      [
        [0.06, 0.092, 0.07, -0.05],
        [0.13, 0.107, 0.108, -0.024],
        [0.2, 0.1, 0.108, -0.02],
        [0.25, 0.062, 0.072, -0.02],
        [0.272, 0.006, 0.01, -0.02],
      ],
      14,
      2,
    ),
    { color: shade(c, 0.6) },
  );

  // Fringe, always visible under helmets.
  const f = style === 2 ? 0.7 : 1;
  L(
    [
      [0.012, 0.245, 0.06],
      [0.004, 0.2, 0.128],
      [-0.018, 0.14 - 0.035 * f, 0.13],
      [-0.012, 0.115 - 0.05 * f, 0.122],
    ],
    0.024,
  );
  both(
    [
      [0.045, 0.245, 0.055],
      [0.06, 0.195, 0.12],
      [0.052, 0.13, 0.124],
      [0.036, 0.112 - 0.03 * f, 0.122],
    ],
    0.024,
  );
  both(
    [
      [0.075, 0.235, 0.03],
      [0.104, 0.175, 0.085],
      [0.104, 0.1, 0.088],
      [0.084, 0.06 - 0.03 * f, 0.092],
    ],
    0.024,
  );
  both(
    [
      [0.085, 0.22, 0],
      [0.118, 0.14, 0.035],
      [0.114, 0.06, 0.038],
      [0.098, 0.0 - 0.03 * f, 0.045],
    ],
    0.024,
  );

  // Everything else grows from the whorl and follows the skull, lifting at the tips.
  const strand = (az: number, from: number, to: number, lift: number, drop: number, w: number) => {
    const pts: V3[] = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4,
        phi = from + (to - from) * t,
        k = 1.02 + lift * t * t;
      const out = Math.sin(phi);
      pts.push([
        Math.sin(az) * out * 0.108 * k,
        0.125 + Math.cos(phi) * 0.148 * k + lift * t * t * 0.17 - drop * t * t,
        -0.018 + Math.cos(az) * out * 0.122 * k,
      ]);
    }
    L(pts, w);
  };
  // spiky, long, short, tied, wild
  const lift = [0.3, 0.05, 0.14, 0.02, 0.46][style];
  if (!helmet) {
    // Bottom ring first, so upper locks overlap it like tiles.
    for (let i = 0; i < 13; i++)
      strand((i / 13) * Math.PI * 2, 0.75, 1.45, lift * (0.35 + (i % 3) * 0.2), 0, 0.04);
    for (let i = 0; i < 11; i++)
      strand((i / 11) * Math.PI * 2 + 0.25, 0.4, 1.0, lift * (0.8 + (i % 2) * 0.35), 0, 0.042);
    for (let i = 0; i < 7; i++)
      strand((i / 7) * Math.PI * 2 + 0.1, 0.08, 0.6, lift * (1.1 + (i % 2) * 0.4), 0, 0.042);
  }
  const back = [0.01, 0.5, -0.03, 0.0, 0.16][style];
  for (let i = 0; i < 9; i++)
    strand(
      Math.PI + ((i - 4) / 4) * 1.55,
      0.7,
      1.75,
      lift * (0.5 + (i % 2) * 0.3),
      back * 0.35,
      0.037,
    );
  for (let i = 0; i < 9; i++) {
    const az = Math.PI + ((i - 4) / 4) * 1.45,
      s = Math.sin(az),
      k = Math.cos(az);
    const e = -0.03 - back - (i % 2) * 0.035;
    L(
      [
        [s * 0.105, 0.13, -0.018 + k * 0.115],
        [s * 0.112, 0.05, -0.018 + k * 0.118],
        [s * 0.108, e * 0.5 + 0.02, -0.02 + k * 0.125],
        [
          s * (0.1 + (i % 2) * 0.02 + lift * 0.05),
          e,
          -0.025 + k * (0.13 + lift * 0.09 + back * 0.12),
        ],
      ],
      0.037,
    );
  }
  if (style === 3) {
    rig.add(
      'head',
      loft(
        [
          [-0.018, 0.022, 0.022],
          [0.018, 0.026, 0.026],
        ],
        8,
        1,
      ),
      { color: hero.look.aura, glow: 0.7 },
      { p: [0, 0.225, -0.135], r: [-0.9, 0, 0] },
    );
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.016;
      L(
        [
          [x * 0.5, 0.225, -0.13],
          [x * 1.6, 0.25, -0.24],
          [x * 3, 0.05, -0.29],
          [x * 3.6, -0.24 - (i % 3) * 0.05, -0.24],
        ],
        0.032,
      );
    }
  }
}

/** Class silhouettes so two roles never read the same, even in starter gear. */
function outfit(rig: Rig, hero: Hero, armored: boolean) {
  const a = hero.look.aura;
  const dark = '#171520';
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
          Math.sin(a) * 0.142 * k * fold,
          0.045 - t * (len - Math.abs(((u * 6) % 1) - 0.5) * 0.12),
          Math.cos(a) * 0.118 * k * fold - t * 0.03,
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
  humanBody(rig, slim, { color: '#23212e', metal: 0.15 }, { color: hero.look.skin });
  face(rig, hero);
  hair(rig, hero, !!equip.casco);
  outfit(rig, hero, !!equip.pecho);
  for (const slot of GEAR_SLOTS) if (equip[slot]) addArmor(rig, equip[slot]);
  if (equip.arma) addWeapon(rig, hero.cls, equip.arma);
  return new Actor(rig.bake(), 1.85, STAND[hero.cls], HUMAN_CLIPS, humanMotion);
}
