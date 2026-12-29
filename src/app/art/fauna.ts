import {
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { Actor } from './actor';
import { humanBody, humanBones } from './hunter';
import { facet, loft, lock, Rig, shade, Skin, spike, V3 } from './kit';
import { beast, fighter, G, M, tri } from './monsters';

const FLAT: V3 = [Math.PI / 2, 0, 0];
const IVORY = '#f1e6cc';
const SIDES = [
  ['L', 1],
  ['R', -1],
] as const;
/** Locks of fur over a surface: where each one starts, and which way it lies. */
function pelt(
  rig: Rig,
  bone: string,
  spots: { p: V3; d: V3; l: number }[],
  tones: string[],
  wide = 0.07,
) {
  spots.forEach(({ p, d, l }, i) => {
    const at = (k: number, sag: number): V3 => [
      p[0] + d[0] * l * k,
      p[1] + d[1] * l * k - sag * l,
      p[2] + d[2] * l * k,
    ];
    rig.add(bone, lock([p, at(0.55, 0.04), at(1, 0.22)], wide, wide * 0.4, 6, 4), {
      color: tones[i % tones.length],
    });
  });
}

/** A bear older than the wood: moss on its back and roots in its fur. */
export function bear(boss: boolean): Actor {
  const eye = boss ? '#ff7a2e' : '#ffcf5a';
  const [hide, dark, moss] = boss
    ? ['#3a2a26', '#211715', '#b5522a']
    : ['#6b4a34', '#3f2a1f', '#5f8a3a'];
  const rig = new Rig(new Skin(eye, 0.007));
  rig.rest['bodyPos'] = [0, 0.86, 0];
  rig.bone('body', null, [0, 0.86, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.12, 0.74]);
  rig.bone('jaw', 'head', [0, -0.12, 0.14]);
  rig.bone('tail', 'torso', [0, 0.1, -0.84]);
  rig.add(
    'torso',
    loft(
      [
        [-0.88, 0.16, 0.18],
        [-0.6, 0.38, 0.42],
        [-0.1, 0.42, 0.44, -0.02],
        [0.32, 0.43, 0.54, -0.14],
        [0.62, 0.32, 0.4, -0.1],
        [0.82, 0.22, 0.26, -0.08],
      ],
      14,
      3,
    ),
    M(hide, 0.05),
    { r: FLAT },
  );
  rig.add('head', new IcosahedronGeometry(0.29, 2), M(hide, 0.05), { s: [1, 0.92, 1] });
  rig.add(
    'head',
    loft(
      [
        [0.1, 0.17, 0.15, 0.04],
        [0.34, 0.12, 0.1, 0.07],
        [0.47, 0.09, 0.075, 0.07],
      ],
      10,
      2,
    ),
    M(shade(hide, 1.3), 0.05),
    { r: FLAT },
  );
  rig.add('head', new SphereGeometry(0.06, 8, 6), M('#17100f', 0.6), {
    p: [0, -0.03, 0.47],
    s: [1.25, 0.8, 0.8],
  });
  rig.add(
    'jaw',
    loft(
      [
        [-0.04, 0.14, 0.05],
        [0.27, 0.07, 0.035],
      ],
      8,
      1,
    ),
    M(dark, 0.05),
    { r: FLAT },
  );
  for (const [x, z, h] of [
    [0.06, 0.4, 0.11],
    [0.1, 0.32, 0.06],
  ])
    rig.pair('head', spike(h, 0.018), { color: IVORY }, { p: [x, -0.1, z], r: [Math.PI, 0, 0] });
  rig.pair('jaw', spike(0.09, 0.016), { color: IVORY }, { p: [0.045, 0.02, 0.24] });
  rig.pair('head', new SphereGeometry(0.09, 9, 7), M(hide, 0.05), {
    p: [0.2, 0.24, -0.02],
    s: [1, 1, 0.55],
  });
  rig.pair('head', facet(new OctahedronGeometry(0.036)), G(eye), {
    p: [0.12, 0.08, 0.25],
    s: [1.2, 0.8, 0.8],
  });
  if (boss)
    // A scar that never closed.
    rig.add(
      'head',
      lock(
        [
          [0.05, 0.24, 0.18],
          [0.12, 0.08, 0.29],
          [0.15, -0.08, 0.24],
        ],
        0.014,
        0.012,
      ),
      G(eye),
    );
  const ring = (n: number, z: number, r: number, l: number, back: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const [x, y] = [Math.sin(a), Math.cos(a)];
      return {
        p: [x * r * 0.88, y * r + 0.04, z] as V3,
        d: [x * 0.45, y * 0.35, -back] as V3,
        l: l * (0.85 + ((i * 5) % 4) * 0.12),
      };
    });
  pelt(rig, 'torso', ring(13, 0.72, 0.36, 0.34, 0.9), [hide, dark, shade(hide, 1.25)], 0.1);
  pelt(rig, 'torso', ring(14, 0.42, 0.46, 0.36, 0.9), [hide, shade(hide, 1.2), dark], 0.11);
  pelt(rig, 'torso', ring(12, 0.02, 0.41, 0.34, 0.9), [hide, dark, shade(hide, 1.15)], 0.11);
  pelt(rig, 'torso', ring(11, -0.4, 0.39, 0.32, 0.9), [dark, hide], 0.11);
  // Moss on the hump, with mushrooms, or embers in the oldest.
  for (let i = 0; i < 9; i++) {
    const [x, z] = [((i % 3) - 1) * 0.2, 0.42 - Math.floor(i / 3) * 0.32];
    rig.add(
      'torso',
      facet(new IcosahedronGeometry(0.15, 1)),
      M(shade(moss, 0.85 + (i % 3) * 0.15), 0),
      {
        p: [x, 0.57 - Math.floor(i / 3) * 0.05 - Math.abs(x) * 0.35, z],
        s: [1.2, 0.5, 1.2],
        r: [0, i, 0],
      },
    );
  }
  for (let i = 0; i < 3; i++)
    rig.add('torso', spike(0.34 - i * 0.05, 0.06), boss ? G(eye) : M('#8a6a48', 0.1), {
      p: [(i - 1) * 0.17, 0.5, 0.26 - i * 0.2],
      r: [-0.5, 0, -(i - 1) * 0.35],
    });
  for (const [n, x, z] of [
    ['legFL', 0.29, 0.44],
    ['legFR', -0.29, 0.44],
    ['legBL', 0.27, -0.54],
    ['legBR', -0.27, -0.54],
  ] as const) {
    rig.bone(n, 'body', [x, -0.1, z]);
    rig.add(
      n,
      loft(
        [
          [0.22, 0.17, 0.2],
          [-0.15, 0.17, 0.19],
          [-0.48, 0.12, 0.13],
          [-0.66, 0.13, 0.15, 0.03],
          [-0.76, 0.12, 0.17, 0.05],
        ],
        10,
        2,
      ),
      M(hide, 0.05),
    );
    pelt(
      rig,
      n,
      Array.from({ length: 6 }, (_, i) => ({
        p: [Math.sin(i * 1.05) * 0.14, -0.22, Math.cos(i * 1.05) * 0.15] as V3,
        d: [Math.sin(i * 1.05) * 0.2, -0.9, Math.cos(i * 1.05) * 0.2] as V3,
        l: 0.26,
      })),
      [dark, hide],
      0.08,
    );
    for (let i = 0; i < 4; i++)
      rig.add(n, spike(0.16, 0.024), M('#e8dcc0', 0.3), {
        p: [(i - 1.5) * 0.06, -0.72, 0.2],
        r: [1.9, 0, 0],
      });
  }
  rig.add('tail', new IcosahedronGeometry(0.1, 1), M(dark, 0.05));
  rig.bake();
  const s = boss ? 1.55 : 1.05;
  rig.root.scale.setScalar(s);
  return beast(rig, 1.75 * s, { head: [0.08, 0, 0] }, 'boar');
}

/** White fur, blue hands and ice for horns: whoever lives above the last house. */
export function yeti(boss: boolean): Actor {
  const eye = boss ? '#ff5a7a' : '#5fe0ff';
  const [fur, under, skin] = boss
    ? ['#c9d3ea', '#8f9fc8', '#4a4f78']
    : ['#eef4fa', '#b9cbe0', '#6f8fb8'];
  const rig = new Rig(new Skin(eye, 0.009));
  rig.rest['bodyPos'] = [0, 0.92, 0];
  rig.bone('body', null, [0, 0.92, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.86, 0.22]);
  rig.add(
    'torso',
    loft(
      [
        [-0.2, 0.26, 0.24],
        [0.1, 0.36, 0.3],
        [0.5, 0.48, 0.36],
        [0.82, 0.42, 0.32],
        [1, 0.2, 0.2, 0.05],
      ],
      13,
      3,
    ),
    M(under, 0),
  );
  const coat = (y: number, rx: number, rz: number, n: number, l: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + y * 3;
      return {
        p: [Math.sin(a) * rx, y, Math.cos(a) * rz] as V3,
        d: [Math.sin(a) * 0.45, -0.85, Math.cos(a) * 0.4] as V3,
        l: l * (0.85 + ((i * 7) % 5) * 0.08),
      };
    });
  const tones = [fur, fur, shade(under, 1.1)];
  pelt(rig, 'torso', coat(0.98, 0.26, 0.22, 11, 0.36), tones, 0.12);
  pelt(rig, 'torso', coat(0.8, 0.42, 0.32, 15, 0.38), tones, 0.12);
  pelt(rig, 'torso', coat(0.52, 0.46, 0.34, 15, 0.38), tones, 0.12);
  pelt(rig, 'torso', coat(0.22, 0.38, 0.31, 14, 0.36), tones, 0.12);
  pelt(rig, 'torso', coat(-0.04, 0.3, 0.27, 12, 0.36), tones, 0.12);
  rig.add('head', new IcosahedronGeometry(0.23, 2), M(under, 0), { p: [0, 0.08, 0] });
  // A bare face under the hair.
  rig.add('head', new IcosahedronGeometry(0.17, 2), M(skin, 0.1), {
    p: [0, 0.04, 0.12],
    s: [1, 1.1, 0.7],
  });
  rig.add(
    'head',
    lock(
      [
        [0.14, 0.12, 0.2],
        [0, 0.1, 0.27],
        [-0.14, 0.12, 0.2],
      ],
      0.045,
      0.035,
      8,
    ),
    M(shade(skin, 0.75), 0.1),
  );
  rig.pair('head', facet(new OctahedronGeometry(0.032)), G(eye), {
    p: [0.07, 0.065, 0.235],
    s: [1.4, 0.8, 0.7],
  });
  rig.add(
    'head',
    lock(
      [
        [0.1, -0.06, 0.2],
        [0, -0.08, 0.245],
        [-0.1, -0.06, 0.2],
      ],
      0.028,
      0.02,
      8,
    ),
    { color: '#1c2238' },
  );
  rig.pair('head', spike(0.11, 0.02), { color: IVORY }, { p: [0.06, -0.08, 0.23] });
  pelt(
    rig,
    'head',
    Array.from({ length: 13 }, (_, i) => {
      const a = -2.5 + (i / 12) * 5;
      return {
        p: [Math.sin(a) * 0.17, 0.16 + Math.cos(a) * 0.09, 0.08 - (i % 2) * 0.1] as V3,
        d: [Math.sin(a) * 0.7, Math.cos(a) * 0.5 - 0.35, -0.4] as V3,
        l: 0.3,
      };
    }),
    tones,
    0.1,
  );
  for (const [r, l] of boss
    ? [
        [0, 1.35],
        [0.5, 0.8],
      ]
    : [[0, 1]])
    rig.pair(
      'head',
      facet(
        lock(
          [
            [0.13, 0.2 - r * 0.2, 0],
            [0.32 * l, 0.26 - r * 0.3, -0.05],
            [0.42 * l, 0.5 * l - r * 0.3, 0.04],
          ],
          0.06,
          0.055,
          8,
          6,
        ),
      ),
      { color: boss ? '#8f9fff' : '#9fe4ff', glow: 0.35, metal: 1 },
    );
  for (const [s, k] of SIDES) {
    const m = k < 0;
    rig.bone('arm' + s, 'torso', [0.5 * k, 0.78, 0.02], [0, 0, 0.16 * k]);
    rig.add(
      'arm' + s,
      loft(
        [
          [0.12, 0.12, 0.13],
          [-0.1, 0.19, 0.19],
          [-0.55, 0.15, 0.15, 0.03],
          [-0.85, 0.17, 0.17, 0.08],
          [-1, 0.12, 0.12, 0.1],
        ],
        11,
        2,
      ),
      M(under, 0),
    );
    for (const [y, r, l] of [
      [0.1, 0.13, 0.34],
      [-0.16, 0.17, 0.36],
      [-0.46, 0.15, 0.36],
    ])
      pelt(
        rig,
        'arm' + s,
        Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2 + y * 5;
          return {
            p: [Math.sin(a) * r, y, Math.cos(a) * r + 0.02] as V3,
            d: [Math.sin(a) * 0.35, -0.95, Math.cos(a) * 0.35] as V3,
            l,
          };
        }),
        tones,
        0.1,
      );
    rig.add('arm' + s, new IcosahedronGeometry(0.19, 1), M(skin, 0.1), {
      p: [0, -1.02, 0.1],
      s: [0.95, 0.9, 1.05],
    });
    for (let i = 0; i < 4; i++) {
      rig.add(
        'arm' + s,
        lock(
          [
            [(i - 1.5) * 0.085, -1.06, 0.2],
            [(i - 1.5) * 0.1, -1.18, 0.28],
            [(i - 1.5) * 0.09, -1.3, 0.24],
          ],
          0.045,
          0.04,
          6,
          6,
        ),
        M(skin, 0.1),
        {},
        m,
      );
      rig.add('arm' + s, spike(0.12, 0.025), M('#22283f', 0.6), {
        p: [(i - 1.5) * 0.09, -1.28, 0.24],
        r: [Math.PI + 0.3, 0, 0],
      });
    }
    rig.bone('leg' + s, 'body', [0.22 * k, -0.1, 0]);
    rig.add(
      'leg' + s,
      loft(
        [
          [0.12, 0.17, 0.18],
          [-0.4, 0.15, 0.16],
          [-0.72, 0.14, 0.16, 0.03],
        ],
        10,
        2,
      ),
      M(under, 0),
    );
    pelt(
      rig,
      'leg' + s,
      Array.from({ length: 16 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const y = i < 8 ? -0.05 : -0.34;
        return {
          p: [Math.sin(a) * 0.16, y, Math.cos(a) * 0.17] as V3,
          d: [Math.sin(a) * 0.3, -0.95, Math.cos(a) * 0.3] as V3,
          l: 0.36,
        };
      }),
      tones,
      0.1,
    );
    rig.add('leg' + s, new IcosahedronGeometry(0.17, 1), M(skin, 0.1), {
      p: [0, -0.76, 0.08],
      s: [1, 0.5, 1.5],
    });
  }
  rig.bake();
  const s = boss ? 1.45 : 1.05;
  rig.root.scale.setScalar(s);
  return beast(rig, 2.15 * s, { torso: [0.12, 0, 0] }, 'lump');
}

/** What swims under the dunes: rings of hide and a mouth with no face around it. */
export function worm(boss: boolean): Actor {
  const eye = boss ? '#ff5a2e' : '#ffb04c';
  const [hide, plate, flesh] = boss
    ? ['#6a3a34', '#3f2226', '#d8452e']
    : ['#c2935c', '#8a6040', '#b5483c'];
  const rig = new Rig(new Skin(eye, 0.008));
  rig.rest['bodyPos'] = [0, 0.3, 0];
  rig.bone('body', null, [0, 0.3, 0]);
  const ringed = (bone: string, w: number, p: V3, r: V3) => {
    rig.add(
      bone,
      loft(
        [
          [-0.13, w * 0.86, w * 0.86],
          [-0.04, w * 1.04, w * 1.04],
          [0.06, w, w],
          [0.15, w * 0.82, w * 0.82],
        ],
        13,
        2,
      ),
      M(hide, 0.15),
      { p, r },
    );
  };
  let from = 'body';
  for (let i = 0; i < 5; i++) {
    const w = 0.36 - i * 0.055;
    rig.bone('link' + i, from, i ? [0, 0, -0.5] : [0, -0.02, -0.1]);
    for (let k = 0; k < 2; k++) {
      ringed('link' + i, w - k * 0.025, [0, 0, -0.1 - k * 0.25], [-Math.PI / 2, 0, 0]);
      for (const x of [-1, 0, 1])
        rig.add('link' + i, facet(new IcosahedronGeometry(w * 0.5, 0)), M(plate, 0.5), {
          p: [x * w * 0.62, w * (0.9 - Math.abs(x) * 0.25), -0.12 - k * 0.25],
          s: [0.8, 0.4, 0.62],
          r: [0, 0, -x * 0.6],
        });
    }
    from = 'link' + i;
  }
  rig.add('link4', spike(0.5, 0.1), M(plate, 0.6), { p: [0, 0, -0.42], r: [-Math.PI / 2, 0, 0] });
  // The neck, straight up, and then the mouth looks ahead.
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 1.42, 0.36]);
  rig.bone('jaw', 'head', [0, -0.12, 0.16]);
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const p: V3 = [0, -0.04 + t * 1.36, 0.02 + Math.sin(t * 1.7) * 0.3 * t];
    ringed('torso', 0.37 - t * 0.03, p, [t * 0.55, 0, 0]);
    for (const x of [-1, 0, 1])
      rig.add('torso', facet(new IcosahedronGeometry(0.19, 0)), M(plate, 0.5), {
        p: [x * 0.24, p[1] + 0.02, p[2] - 0.31 + Math.abs(x) * 0.1],
        s: [0.8, 0.7, 0.42],
        r: [0.3, x * 0.7, 0],
      });
  }
  rig.add(
    'head',
    loft(
      [
        [-0.2, 0.3, 0.3],
        [0.05, 0.39, 0.39],
        [0.26, 0.37, 0.37],
        [0.33, 0.3, 0.3],
      ],
      14,
      2,
    ),
    M(hide, 0.15),
    { r: FLAT },
  );
  // The throat: rings that get darker, painted on the end of the tube.
  for (const [w, c, z] of [
    [0.31, flesh, 0.335],
    [0.21, shade(flesh, 0.5), 0.345],
    [0.13, '#1a0708', 0.355],
  ] as const)
    rig.add('head', new CylinderGeometry(w, w, 0.01, 18), { color: c }, { p: [0, 0, z], r: FLAT });
  rig.add('head', new SphereGeometry(0.05, 8, 6), G(eye), { p: [0, 0, 0.35] });
  // Two rows of teeth all around.
  for (let i = 0; i < 26; i++) {
    const inner = i >= 15;
    const a = (i / (inner ? 11 : 15)) * Math.PI * 2;
    const r = inner ? 0.2 : 0.3;
    rig.add('head', spike(inner ? 0.13 : 0.2, inner ? 0.022 : 0.034), M(IVORY, 0.2), {
      p: [Math.cos(a) * r, Math.sin(a) * r, inner ? 0.35 : 0.33],
      // They point to the middle and out.
      r: [Math.PI / 2 + Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75],
    });
  }
  // Four lips that open like a flower; the lower one is its jaw.
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    rig.add(
      i ? 'head' : 'jaw',
      facet(
        lock(
          [
            [x * 0.33, y * 0.33 + (i ? 0 : 0.12), i ? 0.16 : 0],
            [x * 0.54, y * 0.54 + (i ? 0 : 0.12), i ? 0.42 : 0.26],
            [x * 0.42, y * 0.42 + (i ? 0 : 0.12), i ? 0.74 : 0.58],
          ],
          0.19,
          0.07,
          8,
          6,
        ),
      ),
      M(plate, 0.5),
    );
  }
  if (boss)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      rig.add('head', spike(0.55, 0.06), M(plate, 0.8), {
        p: [Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.06],
        r: [-0.9 - Math.sin(a) * 0.7, 0, -Math.cos(a) * 1.1],
      });
    }
  rig.bake();
  const s = boss ? 1.7 : 1.05;
  rig.root.scale.setScalar(s);
  return beast(rig, 2.3 * s, { torso: [0.05, 0, 0] }, 'serpent');
}

/** Bandages, gold and dust: the guard of a door that the sand took. */
export function mummy(boss: boolean): Actor {
  const eye = boss ? '#ffd257' : '#5fffd0';
  const [cloth, dirt, gold] = boss
    ? ['#5d4d6a', '#3a3048', '#ffc94a']
    : ['#d6c49c', '#a08a62', '#d9a13c'];
  const rig = new Rig(new Skin(eye, 0.0055));
  humanBones(rig, 1.12);
  humanBody(rig, M(shade(cloth, 0.8), 0), M(shade(cloth, 0.8), 0), dirt, 1.08);
  rig.add(
    'head',
    loft(
      [
        [-0.06, 0.04, 0.04, 0.07],
        [0, 0.085, 0.09, 0.025],
        [0.09, 0.105, 0.118],
        [0.18, 0.1, 0.11, -0.01],
        [0.25, 0.03, 0.04, -0.02],
      ],
      12,
      2,
    ),
    M(cloth, 0),
  );
  // Turns of cloth, none of them straight.
  const wrap = (bone: string, y: number, rx: number, rz: number, tilt: number, i: number) =>
    rig.add(bone, new TorusGeometry(1, 0.13, 5, 18), M(i % 3 ? cloth : dirt, 0), {
      p: [0, y, 0],
      s: [rx, rz, 0.13],
      r: [Math.PI / 2 + tilt, tilt * 0.8, 0],
    });
  for (let i = 0; i < 5; i++)
    wrap('head', 0.02 + i * 0.05, 0.1 - Math.abs(i - 2) * 0.006, 0.112, i % 2 ? 0.16 : -0.12, i);
  for (let i = 0; i < 8; i++)
    wrap('torso', i * 0.062, 0.145 + i * 0.011, 0.115 + i * 0.004, i % 2 ? 0.2 : -0.16, i);
  rig.add('head', facet(new OctahedronGeometry(0.026)), G(eye), {
    p: [0.045, 0.1, 0.118],
    s: [1.5, 0.9, 0.7],
  });
  // The other eye is under the cloth, but it can be seen.
  rig.add('head', facet(new OctahedronGeometry(0.016)), G(eye), {
    p: [-0.045, 0.098, 0.12],
    s: [1.5, 0.6, 0.7],
  });
  for (const [s, k] of SIDES) {
    for (let i = 0; i < 4; i++)
      wrap('arm' + s, -0.05 - i * 0.065, 0.062, 0.064, i % 2 ? 0.3 : -0.3, i);
    for (let i = 0; i < 4; i++)
      wrap('fore' + s, -0.03 - i * 0.06, 0.052, 0.054, i % 2 ? 0.3 : -0.3, i);
    for (let i = 0; i < 5; i++)
      wrap(
        'thigh' + s,
        -0.05 - i * 0.08,
        0.09 - i * 0.005,
        0.094 - i * 0.005,
        i % 2 ? 0.25 : -0.25,
        i,
      );
    for (let i = 0; i < 5; i++)
      wrap('shin' + s, -0.03 - i * 0.08, 0.066, 0.07, i % 2 ? 0.25 : -0.25, i);
    // Loose ends that drag behind.
    rig.add(
      'fore' + s,
      lock(
        [
          [0.03 * k, -0.15, -0.05],
          [0.07 * k, -0.35, -0.12],
          [0.04 * k, -0.6, -0.1],
        ],
        0.04,
        0.006,
        8,
        4,
      ),
      { color: cloth, sway: 1 },
    );
    rig.add('arm' + s, facet(new IcosahedronGeometry(0.115, 1)), M(gold, 1), {
      p: [0.03 * k, 0.02, 0],
      s: [1.15, 0.8, 1.05],
    });
    rig.add('fore' + s, new CylinderGeometry(0.066, 0.058, 0.09, 10), M(gold, 1), {
      p: [0, -0.2, 0],
    });
  }
  // Wide collar with a stone in the middle.
  for (let i = 0; i < 11; i++) {
    const a = -1.5 + i * 0.3;
    rig.add(
      'torso',
      facet(
        lock(
          [
            [Math.sin(a) * 0.09, 0.53, Math.cos(a) * 0.09],
            [Math.sin(a) * 0.19, 0.48, Math.cos(a) * 0.15],
            [Math.sin(a) * 0.24, 0.38, Math.cos(a) * 0.185],
          ],
          0.052,
          0.02,
          5,
          4,
        ),
      ),
      M(i % 2 ? gold : '#2f7fa8', 1),
    );
  }
  rig.add('torso', facet(new OctahedronGeometry(0.05)), G(eye), { p: [0, 0.36, 0.18] });
  // A headcloth in bands that falls on both sides.
  if (boss) {
    for (let i = 0; i < 9; i++) {
      const a = -1.7 + i * 0.425;
      rig.add(
        'head',
        lock(
          [
            [Math.sin(a) * 0.09, 0.24, 0.02 - Math.cos(a) * 0.05],
            [Math.sin(a) * 0.19, 0.12, -0.02 - Math.cos(a) * 0.1],
            [Math.sin(a) * 0.17, -0.2, 0.02 - Math.cos(a) * 0.12],
          ],
          0.062,
          0.03,
          8,
          5,
        ),
        M(i % 2 ? gold : '#2a3f8a', 0.8),
      );
    }
    rig.add(
      'head',
      lock(
        [
          [0, 0.22, 0.1],
          [0, 0.33, 0.17],
          [0, 0.42, 0.11],
        ],
        0.035,
        0.028,
      ),
      M(gold, 1),
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.3;
    rig.add(
      'hips',
      lock(
        [
          [Math.sin(a) * 0.15, 0.03, Math.cos(a) * 0.13],
          [Math.sin(a) * 0.19, -0.2, Math.cos(a) * 0.18],
          [Math.sin(a) * 0.2, -0.46 - (i % 3) * 0.05, Math.cos(a) * 0.2],
        ],
        0.06,
        0.014,
        8,
        4,
      ),
      { color: i === 3 ? gold : i % 2 ? cloth : dirt, sway: 0.6 },
    );
  }
  // The sickle sword of those who guarded kings.
  rig.add(
    'handR',
    loft(
      [
        [-0.13, 0.017, 0.017],
        [0.14, 0.017, 0.017],
      ],
      7,
      1,
    ),
    M('#4b3323', 0.2),
  );
  rig.add(
    'handR',
    facet(
      lock(
        [
          [0, 0.13, 0],
          [0, 0.36, -0.01],
          [0, 0.54, 0.16],
          [0, 0.78, 0.17],
          [0, 0.98, -0.03],
        ],
        0.075,
        0.02,
        14,
        4,
      ),
    ),
    M(boss ? gold : '#c9a878', 1),
  );
  rig.add(
    'handR',
    lock(
      [
        [0, 0.5, 0.18],
        [0, 0.75, 0.235],
        [0, 0.94, 0.06],
      ],
      0.016,
      0.014,
      10,
      4,
    ),
    G(eye),
  );
  rig.bake();
  rig.root.scale.setScalar(boss ? 1.5 : 1.08);
  return fighter(rig, 1.9 * rig.root.scale.x);
}

/** Scales, a crest and a spear cut from the river's own reeds. */
export function lizard(boss: boolean): Actor {
  const eye = boss ? '#ff4f5e' : '#ffe14a';
  const [scale, belly, crest] = boss
    ? ['#7a2f3a', '#e0b080', '#ffb02e']
    : ['#3f8a5a', '#d6cf8c', '#ff7a3c'];
  const rig = new Rig(new Skin(eye, 0.006));
  humanBones(rig, 1.16);
  humanBody(rig, M(scale, 0.35), M(scale, 0.35), '#6a4a30', 1.18);
  rig.add(
    'head',
    loft(
      [
        [-0.13, 0.08, 0.08, -0.03],
        [-0.02, 0.115, 0.105],
        [0.12, 0.095, 0.075, 0.015],
        [0.27, 0.06, 0.045, 0.03],
        [0.33, 0.045, 0.03, 0.03],
      ],
      11,
      3,
    ),
    M(scale, 0.35),
    { p: [0, 0.12, 0], r: FLAT },
  );
  rig.add(
    'head',
    loft(
      [
        [-0.06, 0.085, 0.03],
        [0.12, 0.075, 0.03],
        [0.3, 0.04, 0.02],
      ],
      9,
      2,
    ),
    M(belly, 0.2),
    { p: [0, 0.055, 0], r: [Math.PI / 2 + 0.14, 0, 0] },
  );
  for (let i = 0; i < 5; i++)
    rig.pair(
      'head',
      spike(0.045, 0.009),
      { color: IVORY },
      {
        p: [0.075 - i * 0.007, 0.08, 0.1 + i * 0.045],
        r: [Math.PI, 0, 0],
      },
    );
  rig.pair('head', new SphereGeometry(0.036, 9, 7), M(shade(scale, 0.8), 0.3), {
    p: [0.078, 0.19, 0.03],
  });
  rig.pair('head', facet(new OctahedronGeometry(0.026)), G(eye), {
    p: [0.1, 0.19, 0.05],
    s: [0.7, 1, 1.2],
  });
  // The crest: spines with skin between them, down to the back.
  for (let i = 0; i < 6; i++) {
    const at = (k: number): [V3, V3] => {
      const z = 0.1 - k * 0.075;
      const h = 0.2 * Math.sin(0.6 + k * 0.42) * (boss ? 1.6 : 1.15);
      return [
        [0, 0.2 - k * 0.035, z],
        [0, 0.21 - k * 0.03 + h, z - 0.1],
      ];
    };
    const [a, b] = at(i);
    rig.add(
      'head',
      lock([a, [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.012], b], 0.017, 0.012),
      M(scale, 0.3),
    );
    if (i < 5) {
      const [c, d] = at(i + 1);
      const web = { color: i % 2 ? crest : shade(crest, 0.8) };
      rig.add('head', tri(a, b, c), web);
      rig.add('head', tri(b, d, c), web);
    }
  }
  for (let i = 0; i < 6; i++)
    rig.add('torso', facet(new IcosahedronGeometry(0.1, 0)), M(belly, 0.2), {
      p: [0, 0.04 + i * 0.075, 0.115 + Math.sin(i * 0.7) * 0.025],
      s: [1.15 + i * 0.07, 0.42, 0.42],
    });
  for (let i = 0; i < 7; i++)
    rig.add('torso', spike(0.15 - Math.abs(i - 3) * 0.015, 0.035), M(crest, 0.4), {
      p: [0, 0.5 - i * 0.075, -0.13],
      r: [-1.1, 0, 0],
    });
  // A heavy tail that sways on its own.
  rig.bone('tail', 'hips', [0, 0, -0.1]);
  rig.bone('tail2', 'tail', [0, -0.3, -0.5]);
  rig.add(
    'tail',
    lock(
      [
        [0, 0.02, 0.04],
        [0, -0.1, -0.24],
        [0, -0.32, -0.54],
      ],
      0.12,
      0.12,
      9,
      9,
    ),
    M(scale, 0.35),
  );
  rig.add(
    'tail2',
    lock(
      [
        [0, 0.07, 0.12],
        [0, -0.08, -0.2],
        [0, -0.12, -0.62],
      ],
      0.085,
      0.085,
      9,
      8,
    ),
    M(scale, 0.35),
  );
  for (let i = 0; i < 4; i++)
    rig.add(i < 2 ? 'tail' : 'tail2', spike(0.12, 0.03), M(crest, 0.4), {
      p:
        i < 2
          ? [0, -0.02 - i * 0.12, -0.18 - i * 0.18]
          : [0, 0.02 - (i - 2) * 0.07, -0.02 - (i - 2) * 0.22],
      r: [-0.9, 0, 0],
    });
  const wood = '#7a5a36';
  for (const [s, k] of SIDES) {
    // Leather, bone and feathers.
    rig.add('arm' + s, facet(new IcosahedronGeometry(0.12, 1)), M('#6a4630', 0.2), {
      p: [0.04 * k, 0.03, 0],
      s: [1.1, 0.7, 1.05],
    });
    for (let i = 0; i < 3; i++)
      rig.add('arm' + s, spike(0.17, 0.028), M(IVORY, 0.2), {
        p: [k * (0.03 + i * 0.04), 0.09 - i * 0.03, 0],
        r: [0, 0, -k * (0.4 + i * 0.45)],
      });
    for (let i = 0; i < 3; i++)
      rig.add(
        'fore' + s,
        lock(
          [
            [k * 0.04, -0.06, -0.03 + i * 0.02],
            [k * 0.1, -0.16, -0.08 + i * 0.03],
            [k * 0.11, -0.3, -0.1 + i * 0.04],
          ],
          0.03,
          0.008,
        ),
        { color: i % 2 ? crest : '#2f7fa8', sway: 0.4 },
      );
    for (let i = 0; i < 3; i++) {
      rig.add('hand' + s, spike(0.07, 0.012), M(IVORY, 0.3), {
        p: [(i - 1) * 0.024, -0.02, 0.06],
        r: [1.4, 0, 0],
      });
      rig.add('shin' + s, spike(0.12, 0.022), M(IVORY, 0.3), {
        p: [(i - 1) * 0.04, -0.43, 0.13],
        r: [1.75, 0, 0],
      });
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = -1 + i * 0.4;
    rig.add(
      'hips',
      lock(
        [
          [Math.sin(a) * 0.15, 0.03, Math.cos(a) * 0.13],
          [Math.sin(a) * 0.19, -0.17, Math.cos(a) * 0.18],
          [Math.sin(a) * 0.2, -0.36 - (i % 2) * 0.06, Math.cos(a) * 0.19],
        ],
        0.07,
        0.016,
        7,
        4,
      ),
      { color: i % 2 ? '#8a5a34' : '#6a4630', sway: 0.4 },
    );
  }
  rig.add(
    'handR',
    loft(
      [
        [-0.75, 0.014, 0.014],
        [0.95, 0.018, 0.018],
      ],
      7,
      1,
    ),
    M(wood, 0.1),
  );
  for (const x of boss ? [-1, 0, 1] : [0])
    rig.add(
      'handR',
      facet(
        lock(
          [
            [x * 0.02, 0.92, 0],
            [x * 0.12, 1.08, 0],
            [x * 0.1, 1.38 - Math.abs(x) * 0.08, 0],
          ],
          x ? 0.035 : 0.065,
          0.016,
          8,
          4,
        ),
      ),
      M(boss ? '#ffc94a' : '#b9c4cc', 1),
    );
  for (let i = 0; i < 4; i++)
    rig.add(
      'handR',
      lock(
        [
          [Math.cos(i * 1.6) * 0.02, 0.9, Math.sin(i * 1.6) * 0.02],
          [Math.cos(i * 1.6) * 0.08, 0.78, Math.sin(i * 1.6) * 0.08],
          [Math.cos(i * 1.6) * 0.07, 0.6, Math.sin(i * 1.6) * 0.07],
        ],
        0.03,
        0.008,
      ),
      { color: i % 2 ? crest : '#f1e6cc', sway: 0.5 },
    );
  rig.bake();
  rig.root.scale.setScalar(boss ? 1.5 : 1.1);
  return fighter(rig, 1.92 * rig.root.scale.x);
}

/** A cap, a skirt of gills and fists of root. It looks kind until it opens its eyes. */
export function toadstool(boss: boolean): Actor {
  const eye = boss ? '#ffef6a' : '#9affc8';
  const [cap, spot, flesh, gill] = boss
    ? ['#5a2f8a', '#d08bff', '#b8a4cc', '#ff8fe0']
    : ['#c43c34', '#fff0dc', '#eadcc0', '#ffb98a'];
  const rig = new Rig(new Skin(eye, 0.009));
  rig.rest['bodyPos'] = [0, 0.62, 0];
  rig.bone('body', null, [0, 0.62, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.72, 0.04]);
  rig.add(
    'torso',
    loft(
      [
        [-0.3, 0.3, 0.28],
        [-0.05, 0.4, 0.37],
        [0.3, 0.34, 0.31],
        [0.66, 0.25, 0.23],
        [0.86, 0.24, 0.22],
      ],
      14,
      3,
    ),
    M(flesh, 0),
  );
  // The veil it was born in, torn all around.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    rig.add(
      'torso',
      lock(
        [
          [x * 0.36, 0.17, z * 0.33],
          [x * 0.47, 0.08, z * 0.44],
          [x * 0.53, -0.12 - (i % 3) * 0.05, z * 0.5],
        ],
        0.11,
        0.016,
        7,
        4,
      ),
      { color: i % 2 ? shade(flesh, 1.08) : shade(flesh, 0.86), sway: 0.25 },
    );
  }
  for (let i = 0; i < 9; i++)
    rig.add('torso', facet(new IcosahedronGeometry(0.06, 0)), M(shade(flesh, 0.72), 0), {
      p: [Math.sin(i * 2.4) * 0.36, -0.08 + (i % 4) * 0.09, Math.cos(i * 2.4) * 0.33],
      s: [1, 0.8, 0.5],
    });
  rig.add(
    'head',
    loft(
      [
        [-0.02, 0.3, 0.3],
        [0.03, 0.78, 0.78],
        [0.1, 0.82, 0.82],
        [0.3, 0.68, 0.68],
        [0.52, 0.42, 0.42],
        [0.66, 0.1, 0.1],
      ],
      20,
      4,
    ),
    M(cap, 0.25),
    { r: [-0.08, 0, 0] },
  );
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    rig.add(
      'head',
      lock(
        [
          [Math.sin(a) * 0.24, -0.06, Math.cos(a) * 0.24],
          [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5],
          [Math.sin(a) * 0.75, 0.03, Math.cos(a) * 0.75],
        ],
        0.03,
        0.05,
        4,
        4,
      ),
      { color: gill, glow: boss ? 0.5 : 0.12 },
    );
  }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const r = 0.16 + (i % 4) * 0.17;
    const y = 0.66 - r * r * 0.86;
    rig.add('head', new IcosahedronGeometry(0.1, 1), boss ? G(spot) : M(spot, 0), {
      p: [Math.sin(a) * r, y, Math.cos(a) * r],
      s: [1 - (i % 3) * 0.2, 0.4, 1 - (i % 3) * 0.2],
      r: [Math.cos(a) * r * 1.3, 0, -Math.sin(a) * r * 1.3],
    });
  }
  // The face is on the stalk, in the shadow of the cap.
  rig.pair('torso', new SphereGeometry(0.052, 10, 8), G(eye), {
    p: [0.12, 0.47, 0.255],
    s: [0.9, 1.35, 0.5],
  });
  rig.add(
    'torso',
    lock(
      [
        [0.13, 0.29, 0.3],
        [0, 0.24, 0.345],
        [-0.13, 0.29, 0.3],
      ],
      0.04,
      0.025,
      10,
    ),
    { color: '#2a1418' },
  );
  for (let i = 0; i < 4; i++)
    rig.add(
      'torso',
      spike(0.055, 0.016),
      { color: IVORY },
      {
        p: [(i - 1.5) * 0.055, 0.285, 0.34],
        r: [Math.PI, 0, 0],
      },
    );
  const root = shade(flesh, 0.62);
  for (const [s, k] of SIDES) {
    const m = k < 0;
    rig.bone('arm' + s, 'torso', [0.33 * k, 0.4, 0], [0, 0, 0.3 * k]);
    rig.add(
      'arm' + s,
      loft(
        [
          [0.06, 0.08, 0.08],
          [-0.3, 0.075, 0.08, 0.02],
          [-0.55, 0.15, 0.16, 0.05],
          [-0.76, 0.17, 0.18, 0.08],
          [-0.88, 0.08, 0.09, 0.08],
        ],
        10,
        2,
      ),
      M(flesh, 0),
    );
    for (let i = 0; i < 5; i++)
      rig.add(
        'arm' + s,
        lock(
          [
            [Math.sin(i * 1.25) * 0.09, -0.36, Math.cos(i * 1.25) * 0.09 + 0.03],
            [Math.sin(i * 1.25) * 0.17, -0.62, Math.cos(i * 1.25) * 0.18 + 0.06],
            [Math.sin(i * 1.25) * 0.07, -0.95, Math.cos(i * 1.25) * 0.09 + 0.1],
          ],
          0.045,
          0.04,
          7,
          5,
        ),
        M(root, 0),
        {},
        m,
      );
    // Small ones that grow on its arms.
    rig.add('arm' + s, new IcosahedronGeometry(0.1, 1), M(cap, 0.25), {
      p: [0.09 * k, -0.18, -0.02],
      s: [1, 0.55, 1],
      r: [0, 0, -0.7 * k],
    });
    rig.bone('leg' + s, 'body', [0.17 * k, -0.2, 0]);
    rig.add(
      'leg' + s,
      loft(
        [
          [0.08, 0.13, 0.13],
          [-0.24, 0.11, 0.12],
          [-0.42, 0.16, 0.2, 0.05],
        ],
        9,
        1,
      ),
      M(shade(flesh, 0.82), 0),
    );
    for (let i = 0; i < 4; i++)
      rig.add('leg' + s, spike(0.2, 0.05), M(root, 0), {
        p: [(i - 1.5) * 0.08, -0.36, 0.14],
        r: [1.85, 0, (i - 1.5) * -0.25],
      });
  }
  rig.bake();
  const s = boss ? 1.65 : 1.1;
  rig.root.scale.setScalar(s);
  return beast(rig, 2 * s, { torso: [0.05, 0, 0] }, 'lump');
}

/** Ears, teeth and a wingspan of leather: what hangs from the roof of every cave. */
export function bat(boss: boolean): Actor {
  const eye = boss ? '#ffd23f' : '#ff4f5e';
  const [fur, web, bone] = boss
    ? ['#5a2434', '#a8324a', '#2a121c']
    : ['#4a3f5a', '#7a4f78', '#2a2236'];
  const rig = new Rig(new Skin(eye, 0.006));
  rig.rest['bodyPos'] = [0, 1.45, 0];
  rig.bone('body', null, [0, 1.45, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.2, 0.36]);
  rig.bone('jaw', 'head', [0, -0.08, 0.08]);
  rig.bone('tail', 'torso', [0, -0.05, -0.34]);
  rig.add(
    'torso',
    loft(
      [
        [-0.42, 0.05, 0.05],
        [-0.2, 0.16, 0.16],
        [0.1, 0.23, 0.25],
        [0.32, 0.16, 0.17, -0.1],
      ],
      12,
      3,
    ),
    M(fur, 0),
    { r: FLAT },
  );
  pelt(
    rig,
    'torso',
    Array.from({ length: 30 }, (_, i) => {
      const a = ((i % 10) / 10) * Math.PI * 2 + i * 0.05;
      const z = 0.3 - Math.floor(i / 10) * 0.18;
      const r = 0.2 - Math.abs(z - 0.12) * 0.22;
      return {
        p: [Math.sin(a) * r, Math.cos(a) * r + 0.02, z] as V3,
        d: [Math.sin(a) * 0.5, Math.cos(a) * 0.5, -0.8] as V3,
        l: 0.2,
      };
    }),
    [fur, shade(fur, 1.4), shade(fur, 0.75)],
    0.06,
  );
  rig.add('head', new IcosahedronGeometry(0.17, 2), M(fur, 0), { s: [1, 0.95, 1.05] });
  rig.add(
    'head',
    loft(
      [
        [0.08, 0.1, 0.085],
        [0.21, 0.065, 0.055],
        [0.24, 0.05, 0.045],
      ],
      9,
      1,
    ),
    M(shade(web, 1.1), 0),
    { r: FLAT },
  );
  // Leaf over the nose.
  rig.add('head', spike(0.13, 0.035), M(web, 0), { p: [0, 0.02, 0.23], r: [-0.25, 0, 0] });
  rig.add(
    'jaw',
    loft(
      [
        [-0.02, 0.09, 0.03],
        [0.14, 0.05, 0.02],
      ],
      7,
      1,
    ),
    M(bone, 0),
    { r: FLAT },
  );
  rig.pair(
    'head',
    spike(0.11, 0.016),
    { color: '#ffffff' },
    {
      p: [0.035, -0.04, 0.22],
      r: [Math.PI, 0, 0],
    },
  );
  rig.pair('jaw', spike(0.06, 0.012), { color: '#ffffff' }, { p: [0.03, 0.01, 0.12] });
  rig.pair('head', facet(new OctahedronGeometry(0.035)), G(eye), {
    p: [0.095, 0.06, 0.135],
    s: [1.1, 0.9, 0.8],
  });
  const tall = boss ? 0.55 : 0.42;
  rig.pair(
    'head',
    lock(
      [
        [0.09, 0.1, -0.02],
        [0.2, 0.12 + tall * 0.55, 0],
        [0.23, 0.1 + tall, -0.08],
      ],
      0.1,
      0.03,
      8,
      6,
    ),
    M(fur, 0),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.1, 0.12, 0.015],
        [0.195, 0.12 + tall * 0.5, 0.03],
        [0.22, 0.06 + tall, -0.045],
      ],
      0.06,
      0.02,
      8,
      5,
    ),
    { color: web, glow: 0.1 },
  );
  for (const [s, k] of SIDES) {
    const m = k < 0;
    rig.bone('wing' + s, 'torso', [0.14 * k, 0.12, 0.12], [0, 0, 0.1 * k]);
    const elbow: V3 = [0.5, 0.3, 0.02];
    const wrist: V3 = [0.86, 0.12, 0.16];
    const tips: V3[] = [
      [1.62, 0.2, 0.02],
      [1.46, -0.02, -0.52],
      [1.02, -0.06, -0.78],
      [0.52, -0.05, -0.74],
    ];
    rig.add('wing' + s, lock([[0, 0, 0], elbow, wrist], 0.05, 0.05, 9, 6), M(bone, 0.2), {}, m);
    rig.add('wing' + s, spike(0.16, 0.03), M(IVORY, 0.3), { p: wrist, r: [1.1, 0, 0] }, m);
    for (const t of tips)
      rig.add(
        'wing' + s,
        lock(
          [wrist, [(wrist[0] + t[0]) / 2, (wrist[1] + t[1]) / 2 + 0.07, (wrist[2] + t[2]) / 2], t],
          0.024,
          0.022,
          7,
          5,
        ),
        M(bone, 0.2),
        {},
        m,
      );
    tips.forEach((a, i) => {
      const b = tips[i + 1] ?? ([0.04, -0.06, -0.42] as V3);
      const mid: V3 = [
        (a[0] + b[0]) * 0.42 + wrist[0] * 0.16,
        (a[1] + b[1]) * 0.5 + 0.04,
        (a[2] + b[2]) * 0.42 + wrist[2] * 0.16,
      ];
      const skin = { color: i % 2 ? web : shade(web, 0.84), sway: 0.05 };
      for (const [p, q] of [
        [a, mid],
        [mid, b],
      ])
        rig.add('wing' + s, tri(wrist, p, q), skin, {}, m);
    });
    rig.add('wing' + s, tri(elbow, wrist, [0.04, -0.06, -0.42]), { color: web }, {}, m);
    rig.add('wing' + s, tri([0, 0, 0], elbow, [0.04, -0.06, -0.42]), { color: web }, {}, m);
    rig.bone('leg' + s, 'body', [0.08 * k, -0.14, -0.2], [0.6, 0, 0]);
    rig.add(
      'leg' + s,
      loft(
        [
          [0.04, 0.05, 0.05],
          [-0.2, 0.022, 0.022],
        ],
        6,
        1,
      ),
      M(bone, 0.2),
    );
    for (let i = 0; i < 3; i++)
      rig.add('leg' + s, spike(0.12, 0.016), M(IVORY, 0.3), {
        p: [(i - 1) * 0.025, -0.2, 0],
        r: [2.4, 0, (i - 1) * 0.4],
      });
  }
  rig.add(
    'tail',
    lock(
      [
        [0, 0, 0.05],
        [0.02, -0.04, -0.14],
        [0, -0.02, -0.36],
      ],
      0.025,
      0.024,
    ),
    M(bone, 0.2),
  );
  rig.bake();
  const s = boss ? 1.7 : 1;
  rig.root.scale.setScalar(s);
  const a = beast(rig, 1.95 * s, { torso: [-0.4, 0, 0], head: [0.36, 0, 0] }, 'phoenix');
  a.flies = true;
  return a;
}
