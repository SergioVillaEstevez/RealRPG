import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  SphereGeometry,
} from 'three';
import { Actor } from './actor';
import { HUMAN_CLIPS, humanBody, humanBones, humanMotion } from './hunter';
import { facet, loft, lock, Rig, shade, Skin, spike, V3 } from './kit';
import { beastClips, beastMotion, G, HOLD, M, tri } from './monsters';

const FLAT: V3 = [Math.PI / 2, 0, 0];
const IVORY = '#f3e8cc';

/** An iron boar: a hill of bristles with plates on it, and tusks. */
export function boar(boss: boolean): Actor {
  const eye = boss ? '#ff5a2e' : '#ffd23f';
  const [hide, dark, iron] = boss
    ? ['#4a2f38', '#2a1a22', '#c98a4a']
    : ['#7a5140', '#4a3029', '#8f9ab0'];
  const rig = new Rig(new Skin(eye, 0.007));
  rig.rest['bodyPos'] = [0, 0.78, 0];
  rig.bone('body', null, [0, 0.78, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.04, 0.62]);
  rig.bone('jaw', 'head', [0, -0.16, 0.12]);
  rig.bone('tail', 'torso', [0, 0.16, -0.74]);
  rig.add(
    'torso',
    loft(
      [
        [-0.78, 0.1, 0.12, -0.02],
        [-0.55, 0.3, 0.32],
        [-0.1, 0.36, 0.4, -0.02],
        [0.35, 0.42, 0.52, -0.12],
        [0.62, 0.32, 0.4, -0.1],
        [0.78, 0.2, 0.24, -0.04],
      ],
      14,
      3,
    ),
    M(hide, 0.1),
    { r: FLAT },
  );
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.1, 0.27, 0.3, -0.03],
          [0.12, 0.27, 0.27],
          [0.36, 0.17, 0.17, 0.06],
          [0.6, 0.13, 0.12, 0.1],
          [0.66, 0.135, 0.125, 0.1],
        ],
        11,
        2,
      ),
    ),
    M(hide, 0.1),
    { r: FLAT },
  );
  rig.add('head', new CylinderGeometry(0.13, 0.13, 0.05, 12), M('#d98f86', 0.1), {
    p: [0, -0.1, 0.68],
    r: FLAT,
  });
  rig.pair('head', new SphereGeometry(0.03, 6, 5), { color: '#2a1218' }, { p: [0.05, -0.1, 0.71] });
  rig.add(
    'jaw',
    facet(
      loft(
        [
          [-0.05, 0.16, 0.08],
          [0.42, 0.08, 0.05],
        ],
        8,
        1,
      ),
    ),
    M(dark, 0.1),
    { r: FLAT },
  );
  // Tusks: two big ones that curl up, two small ones.
  const long = boss ? 1.45 : 1;
  rig.pair(
    'jaw',
    lock(
      [
        [0.1, 0.02, 0.34],
        [0.26 * long, 0.02, 0.5],
        [0.34 * long, 0.26 * long, 0.56],
        [0.24 * long, 0.46 * long, 0.5],
      ],
      0.055,
      0.05,
      10,
      6,
    ),
    { color: IVORY },
  );
  rig.pair(
    'head',
    lock(
      [
        [0.11, -0.12, 0.48],
        [0.2, -0.06, 0.56],
        [0.2, 0.08, 0.58],
      ],
      0.032,
      0.03,
    ),
    { color: IVORY },
  );
  rig.pair('head', facet(new OctahedronGeometry(0.045)), G(eye), {
    p: [0.18, 0.08, 0.27],
    s: [0.6, 0.7, 1.3],
    r: [0, 0.4, 0.3],
  });
  rig.pair(
    'head',
    lock(
      [
        [0.09, 0.13, 0.3],
        [0.2, 0.17, 0.22],
        [0.27, 0.15, 0.08],
      ],
      0.05,
      0.035,
    ),
    M(dark, 0.1),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.17, 0.17, 0],
        [0.32, 0.3, -0.04],
        [0.36, 0.42, -0.12],
      ],
      0.085,
      0.025,
    ),
    M(hide, 0.1),
  );
  // Bristles down the back, with embers in those of the lord.
  for (let i = 0; i < 24; i++) {
    const t = Math.floor(i / 3) / 7;
    const side = (i % 3) - 1;
    const h = 0.42 - Math.abs(t - 0.25) * 0.3;
    rig.add(
      'torso',
      lock(
        [
          [side * 0.09, 0.4 - t * 0.16, 0.5 - t * 1.1],
          [side * 0.15, 0.42 + h * 0.75 - t * 0.14, 0.32 - t * 1.1],
          [side * 0.17, 0.42 + h - t * 0.14, 0.06 - t * 1.1],
        ],
        0.075,
        0.03,
      ),
      boss && !side && i % 2
        ? { color: eye, glow: 0.8 }
        : { color: side ? dark : shade(dark, 1.35) },
    );
  }
  // Iron that grew with it.
  for (const [z, y, s] of [
    [0.36, 0.16, 1],
    [-0.02, 0.12, 0.92],
    [-0.38, 0.08, 0.8],
  ])
    rig.pair('torso', facet(new IcosahedronGeometry(0.27 * s, 1)), M(iron, 1), {
      p: [0.29 * s, y, z],
      s: [0.62, 1, 0.85],
      r: [0, 0, -0.25],
    });
  if (boss)
    for (let i = 0; i < 4; i++)
      rig.add(
        'torso',
        loft(
          [
            [0, 0.02, 0.02],
            [0.95, 0.018, 0.018],
          ],
          6,
          1,
        ),
        M('#8a6a48', 0.1),
        {
          p: [(i % 2 ? 1 : -1) * 0.14, 0.32, 0.2 - i * 0.24],
          r: [-0.7, 0, (i % 2 ? -1 : 1) * 0.5],
        },
      );
  for (const [n, x, z] of [
    ['legFL', 0.25, 0.38],
    ['legFR', -0.25, 0.38],
    ['legBL', 0.22, -0.46],
    ['legBR', -0.22, -0.46],
  ] as const) {
    rig.bone(n, 'body', [x, -0.12, z]);
    rig.add(
      n,
      loft(
        [
          [0.18, 0.13, 0.17],
          [-0.12, 0.13, 0.16],
          [-0.4, 0.07, 0.08, -0.02],
          [-0.55, 0.075, 0.085],
        ],
        9,
        2,
      ),
      M(hide, 0.1),
    );
    rig.add(
      n,
      facet(
        loft(
          [
            [-0.53, 0.08, 0.09],
            [-0.66, 0.1, 0.12, 0.02],
          ],
          7,
          1,
        ),
      ),
      M('#2b2430', 0.6),
    );
  }
  rig.add(
    'tail',
    lock(
      [
        [0, 0, 0],
        [0.07, 0.06, -0.14],
        [-0.03, -0.04, -0.26],
        [0.03, -0.2, -0.3],
      ],
      0.035,
      0.03,
    ),
    M(dark, 0.1),
  );
  rig.bake();
  const s = boss ? 1.6 : 0.95;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 1.55 * s, { head: [0.12, 0, 0] }, beastClips(1.1, 0.04), beastMotion);
}

/** Black stone, pincers and a sting that hangs over its head. */
export function scorpion(boss: boolean): Actor {
  const eye = boss ? '#ff3f7a' : '#c6ff4a';
  const [shell, pale] = boss ? ['#3a1a2e', '#7a2f52'] : ['#4a3a4e', '#8a5a4c'];
  const rig = new Rig(new Skin(eye, 0.006));
  rig.rest['bodyPos'] = [0, 0.42, 0];
  rig.bone('body', null, [0, 0.42, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.04, 0.42]);
  rig.bone('jaw', 'head', [0, -0.05, 0.12]);
  // Plates that overlap from the head to the tail.
  for (let i = 0; i < 6; i++) {
    const w = [0.3, 0.38, 0.42, 0.4, 0.32, 0.22][i];
    rig.add('torso', facet(new IcosahedronGeometry(1, 1)), M(i % 2 ? shell : pale, 1), {
      p: [0, 0.05 + (i === 2 ? 0.02 : 0), 0.34 - i * 0.2],
      s: [w, 0.2, 0.19],
      r: [-0.18, 0, 0],
    });
    rig.pair('torso', spike(0.16, 0.035), M(IVORY, 0.4), {
      p: [w * 0.75, 0.16, 0.3 - i * 0.2],
      r: [-0.7, 0, -0.5],
    });
    rig.add(
      'torso',
      facet(new OctahedronGeometry(0.05)),
      { color: eye, glow: 0.7 },
      {
        p: [0, 0.25, 0.32 - i * 0.2],
        s: [0.8, 0.6, 1.2],
      },
    );
  }
  rig.add('head', facet(new IcosahedronGeometry(0.24, 1)), M(shell, 1), { s: [1.15, 0.7, 0.9] });
  for (const [x, y, s] of [
    [0.05, 0.12, 1],
    [0.12, 0.09, 0.7],
    [0.17, 0.05, 0.55],
  ])
    rig.pair('head', new SphereGeometry(0.035 * s, 8, 6), G(eye), { p: [x, y, 0.17] });
  rig.pair(
    'jaw',
    lock(
      [
        [0.05, 0, 0],
        [0.11, -0.05, 0.12],
        [0.03, -0.08, 0.2],
      ],
      0.035,
      0.03,
    ),
    M(IVORY, 0.4),
  );
  for (const m of [false, true]) {
    const [s, k] = m ? ['R', -1] : ['L', 1];
    rig.bone('arm' + s, 'torso', [0.26 * k, 0.02, 0.38]);
    rig.add(
      'arm' + s,
      facet(
        lock(
          [
            [0, 0, 0],
            [0.36, 0.14, 0.14],
            [0.46, 0.06, 0.5],
          ],
          0.085,
          0.08,
          8,
          6,
          0.8,
        ),
      ),
      M(shell, 1),
      {},
      m,
    );
    rig.add(
      'arm' + s,
      facet(new IcosahedronGeometry(0.2, 1)),
      M(pale, 1),
      { p: [0.44, 0.06, 0.64], s: [0.95, 0.75, 1.25] },
      m,
    );
    // The two fingers of each pincer.
    for (const [q, w] of [
      [1, 0.1],
      [-1, 0.075],
    ])
      rig.add(
        'arm' + s,
        facet(
          lock(
            [
              [0.44 + q * 0.09, 0.07, 0.74],
              [0.44 + q * 0.22, 0.08, 0.98],
              [0.44 + q * 0.03, 0.06, 1.26],
            ],
            w,
            0.07,
            8,
            5,
          ),
        ),
        M(shell, 1),
        {},
        m,
      );
    rig.add('arm' + s, facet(new OctahedronGeometry(0.06)), G(eye), { p: [0.44, 0.2, 0.64] }, m);
  }
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1;
    const q = i % 4;
    const yaw = (q - 1.2) * 0.42;
    rig.bone('leg' + i, 'body', [side * 0.26, 0, 0.2 - q * 0.17], [0, side > 0 ? yaw : -yaw, 0]);
    rig.add(
      'leg' + i,
      facet(
        lock(
          [
            [0, 0, 0],
            [0.26, 0.22, 0],
            [0.5, 0.08, 0],
            [0.66, -0.4, 0],
          ],
          0.045,
          0.05,
          10,
          5,
          0.15,
        ),
      ),
      M(q % 2 ? pale : shell, 1),
      {},
      side < 0,
    );
  }
  // The tail in beads, up and over.
  rig.bone('tail', 'torso', [0, 0.06, -0.72]);
  rig.bone('tail2', 'tail', [0, 0.72, -0.34]);
  const beads: [string, V3, number][] = [
    ['tail', [0, 0.04, -0.1], 0.17],
    ['tail', [0, 0.24, -0.25], 0.16],
    ['tail', [0, 0.5, -0.34], 0.15],
    ['tail2', [0, 0.06, 0], 0.145],
    ['tail2', [0, 0.3, 0.12], 0.135],
    ['tail2', [0, 0.46, 0.34], 0.125],
  ];
  beads.forEach(([b, p, r], i) => {
    rig.add(b, facet(new IcosahedronGeometry(r, 1)), M(i % 2 ? pale : shell, 1), { p });
    rig.add(b, spike(0.14, 0.035), M(IVORY, 0.4), {
      p: [0, p[1] + r * 0.5, p[2] - r * 0.6],
      r: [-1.2 + i * 0.25, 0, 0],
    });
  });
  rig.add('tail2', facet(new IcosahedronGeometry(0.17, 1)), G(eye), {
    p: [0, 0.48, 0.58],
    s: [0.85, 0.85, 1.1],
  });
  rig.add(
    'tail2',
    lock(
      [
        [0, 0.52, 0.7],
        [0, 0.48, 0.92],
        [0, 0.24, 1.02],
      ],
      0.075,
      0.07,
      8,
      6,
    ),
    M(IVORY, 0.8),
  );
  rig.bake();
  const s = boss ? 1.75 : 1.08;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 1.55 * s, {}, beastClips(0.6, 0.05), beastMotion);
}

/** An ice serpent, reared up on its own coils, with a hood and a crown. */
export function serpent(boss: boolean): Actor {
  const eye = boss ? '#ffe27a' : '#ff7ab8';
  const [scale, belly, fin] = boss
    ? ['#e4f4ff', '#8fc4f0', '#4f8fe0']
    : ['#3f86b8', '#cfeeff', '#8fe6ff'];
  const rig = new Rig(new Skin(eye, 0.006));
  rig.rest['bodyPos'] = [0, 0.3, 0];
  rig.bone('body', null, [0, 0.3, 0]);
  // On the ground: links that sway one after another.
  let from = 'body';
  for (let i = 0; i < 5; i++) {
    const w = 0.27 - i * 0.05;
    rig.bone('link' + i, from, i ? [0, 0, -0.56] : [0, -0.02, -0.1]);
    rig.add(
      'link' + i,
      loft(
        [
          [-0.1, w, w],
          [0.3, w * 0.94, w * 0.94],
          [0.64, i === 4 ? 0.01 : w - 0.05, i === 4 ? 0.01 : w - 0.05],
        ],
        11,
        2,
      ),
      M(scale, 0.7),
      { r: [-Math.PI / 2, 0, 0] },
    );
    for (let k = 0; k < 3; k++)
      rig.add(
        'link' + i,
        facet(spike(0.24 - i * 0.03, 0.06)),
        { color: fin, glow: 0.25, metal: 1 },
        {
          p: [0, w * 0.85, -k * 0.19],
          r: [-0.7, 0, 0],
        },
      );
    from = 'link' + i;
  }
  // The neck, up and forwards.
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 1.36, 0.38]);
  rig.bone('jaw', 'head', [0, -0.04, 0.06]);
  rig.add(
    'torso',
    loft(
      [
        [-0.2, 0.25, 0.25, -0.06],
        [0.15, 0.28, 0.27, 0.1],
        [0.55, 0.25, 0.23, 0.12],
        [0.95, 0.2, 0.18, 0.12],
        [1.4, 0.15, 0.15, 0.34],
      ],
      13,
      4,
    ),
    M(scale, 0.7),
  );
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    rig.add('torso', facet(new BoxGeometry(0.34 - t * 0.14, 0.13, 0.05)), M(belly, 0.5), {
      p: [0, 0.02 + t * 1.24, 0.32 + Math.sin(t * 5) * 0.03 + (t > 0.7 ? (t - 0.7) * 0.45 : 0)],
      r: [t > 0.7 ? 0.45 : -0.05, 0, 0],
    });
    if (i < 8)
      rig.add(
        'torso',
        facet(spike(0.3, 0.06)),
        { color: fin, glow: 0.25, metal: 1 },
        {
          p: [0, 0.16 + t * 1.2, -0.12 + t * 0.32],
          r: [-1.1, 0, 0],
        },
      );
  }
  // Hood: a fan of fins at both sides.
  for (let i = 0; i < 6; i++) {
    const a = 0.25 + i * 0.36;
    const L = 0.62 - Math.abs(i - 2) * 0.07;
    rig.pair(
      'torso',
      tri(
        [0.08, 1.2, 0.28],
        [0.1 + Math.sin(a) * L, 1.2 + Math.cos(a) * L, 0.12],
        [0.1 + Math.sin(a + 0.42) * L * 0.9, 1.2 + Math.cos(a + 0.42) * L * 0.9, 0.14],
      ),
      { color: i % 2 ? fin : shade(fin, 0.72), glow: 0.15 },
    );
    rig.pair(
      'torso',
      lock(
        [
          [0.08, 1.2, 0.29],
          [0.1 + Math.sin(a) * L * 0.6, 1.2 + Math.cos(a) * L * 0.6, 0.2],
          [0.1 + Math.sin(a) * L * 1.12, 1.2 + Math.cos(a) * L * 1.12, 0.1],
        ],
        0.028,
        0.026,
      ),
      M(scale, 0.7),
    );
  }
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.18, 0.13, 0.12],
          [0.04, 0.21, 0.15],
          [0.26, 0.14, 0.09, 0.02],
          [0.46, 0.07, 0.05, 0.03],
          [0.5, 0.03, 0.02, 0.03],
        ],
        10,
        2,
      ),
    ),
    M(scale, 0.7),
    { r: FLAT },
  );
  rig.add(
    'jaw',
    facet(
      loft(
        [
          [-0.05, 0.13, 0.04],
          [0.36, 0.05, 0.02],
        ],
        8,
        1,
      ),
    ),
    M(belly, 0.5),
    { r: FLAT, p: [0, -0.07, 0] },
  );
  rig.pair(
    'head',
    spike(0.22, 0.026, 0.03),
    { color: '#ffffff' },
    {
      p: [0.07, -0.02, 0.36],
      r: [Math.PI, 0, 0],
    },
  );
  rig.pair('head', facet(new OctahedronGeometry(0.05)), G(eye), {
    p: [0.135, 0.07, 0.19],
    s: [0.6, 0.7, 1.4],
    r: [0, 0.35, 0.35],
  });
  for (const [x, h] of [[0.07, 0.42], [0.16, 0.32], ...(boss ? [[0.24, 0.24]] : [])])
    rig.pair(
      'head',
      lock(
        [
          [x, 0.1, 0],
          [x * 1.7, 0.12 + h * 0.6, -0.1],
          [x * 1.6, 0.1 + h, -0.3],
        ],
        0.045,
        0.04,
        8,
        5,
      ),
      boss ? M('#ffd257', 1) : { color: fin, glow: 0.4, metal: 1 },
    );
  rig.bake();
  const s = boss ? 1.6 : 1.02;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 2.2 * s, { torso: [0.05, 0, 0] }, beastClips(0.7, 0.05), beastMotion);
}

/** A tree that got up: bark, roots for feet and a lantern where the heart was. */
export function treant(boss: boolean): Actor {
  const eye = boss ? '#ff9a3c' : '#a8ff5a';
  const [bark, dark] = boss ? ['#5a3f4a', '#35242f'] : ['#7a6040', '#4a3a2a'];
  const leaves = boss ? ['#d8643c', '#f0a03c', '#a83c4a'] : ['#6f9a3c', '#9ac24a', '#4a7a42'];
  const rig = new Rig(new Skin(eye, 0.01));
  rig.rest['bodyPos'] = [0, 0.9, 0];
  rig.bone('body', null, [0, 0.9, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 1, 0.16]);
  rig.add(
    'torso',
    facet(
      loft(
        [
          [-0.2, 0.34, 0.3],
          [0.15, 0.27, 0.25],
          [0.55, 0.36, 0.31],
          [0.95, 0.46, 0.36],
          [1.3, 0.3, 0.27],
          [1.5, 0.2, 0.2, -0.05],
        ],
        10,
        2,
      ),
    ),
    M(bark, 0),
  );
  // Ridges of bark, twisting up.
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571;
    const at = (y: number, r: number, t: number): V3 => [
      Math.sin(a + t) * r,
      y,
      Math.cos(a + t) * r * 0.85,
    ];
    rig.add(
      'torso',
      lock(
        [at(-0.25, 0.34, 0), at(0.35, 0.33, 0.3), at(0.95, 0.47, 0.6), at(1.4, 0.26, 0.9)],
        0.07,
        0.05,
        9,
        4,
        0.3,
      ),
      M(i % 2 ? dark : shade(bark, 1.12), 0),
    );
  }
  rig.add('torso', facet(new OctahedronGeometry(0.17)), G(eye), {
    p: [0, 0.52, 0.29],
    s: [0.8, 1.35, 0.6],
  });
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++)
      rig.add(
        'torso',
        lock(
          [
            [k * 0.24, 0.24 + i * 0.26, 0.28],
            [k * 0.1, 0.3 + i * 0.2, 0.42],
            [k * -0.02, 0.36 + i * 0.16, 0.36],
          ],
          0.035,
          0.03,
        ),
        M(dark, 0),
      );
  // A face opened in the trunk.
  rig.add('head', facet(new IcosahedronGeometry(0.3, 1)), M(dark, 0), { s: [1.1, 0.95, 0.75] });
  rig.pair(
    'head',
    lock(
      [
        [0.05, 0.02, 0.24],
        [0.13, 0.07, 0.24],
        [0.22, 0.14, 0.16],
      ],
      0.04,
      0.02,
    ),
    G(eye),
  );
  for (let i = 0; i < 5; i++)
    rig.add('head', spike(0.14 + (i % 2) * 0.05, 0.035), M(bark, 0), {
      p: [(i - 2) * 0.075, -0.06, 0.2],
      r: [Math.PI - 0.15, 0, 0],
    });
  rig.pair(
    'head',
    lock(
      [
        [0.04, 0.12, 0.24],
        [0.17, 0.17, 0.23],
        [0.3, 0.3, 0.1],
      ],
      0.06,
      0.05,
    ),
    M(bark, 0),
  );
  // Branches like antlers, and what is left of the crown.
  const limbs: V3[][] = [
    [
      [0.14, 1.35, -0.05],
      [0.42, 1.75, -0.12],
      [0.5, 2.25, -0.05],
    ],
    [
      [0.3, 1.62, -0.1],
      [0.68, 1.8, -0.02],
      [0.88, 2.1, 0.08],
    ],
    [
      [0.05, 1.4, -0.1],
      [0.14, 1.85, -0.25],
      [0.08, 2.35, -0.25],
    ],
  ];
  for (const l of limbs) rig.pair('torso', lock(l, 0.085, 0.08, 9, 6), M(bark, 0));
  const tufts: [V3, number][] = [
    [[0.5, 2.25, -0.05], 0.36],
    [[0.86, 2.08, 0.06], 0.27],
    [[0.1, 2.38, -0.25], 0.34],
    [[0.46, 1.32, -0.24], 0.26],
  ];
  tufts.forEach(([p, r], i) => {
    rig.pair(
      'torso',
      facet(new IcosahedronGeometry(r, 1)),
      { color: leaves[i % 3], sway: 0.05 },
      {
        p,
        s: [1.15, 0.75, 1],
        r: [i, i * 2, 0],
      },
    );
    rig.pair(
      'torso',
      facet(new IcosahedronGeometry(r * 0.62, 1)),
      { color: leaves[(i + 1) % 3] },
      {
        p: [p[0] + r * 0.6, p[1] + r * 0.35, p[2] + r * 0.4],
        r: [0, i, 1],
      },
    );
  });
  for (const m of [false, true]) {
    const [s, k] = m ? ['R', -1] : ['L', 1];
    rig.bone('arm' + s, 'torso', [0.42 * k, 1.05, 0.02], [0, 0, 0.16 * k]);
    rig.add(
      'arm' + s,
      facet(
        lock(
          [
            [0, 0, 0],
            [0.2, -0.4, 0.02],
            [0.14, -0.95, 0.16],
            [0.12, -1.25, 0.24],
          ],
          0.15,
          0.14,
          9,
          7,
          0.95,
        ),
      ),
      M(bark, 0),
      {},
      m,
    );
    rig.add(
      'arm' + s,
      facet(new IcosahedronGeometry(0.2, 1)),
      M(dark, 0),
      { p: [0.13, -1.12, 0.2] },
      m,
    );
    for (let i = 0; i < 4; i++)
      rig.add(
        'arm' + s,
        lock(
          [
            [0.04 + i * 0.06, -1.18, 0.24],
            [0.0 + i * 0.085, -1.42, 0.38],
            [0.03 + i * 0.07, -1.68, 0.34],
          ],
          0.05,
          0.045,
          7,
          5,
        ),
        M(i % 2 ? bark : dark, 0),
        {},
        m,
      );
    rig.add(
      'arm' + s,
      facet(new IcosahedronGeometry(0.2, 1)),
      { color: leaves[1] },
      { p: [0.04, 0.1, 0], s: [1.2, 0.7, 1.1] },
      m,
    );
    rig.bone('leg' + s, 'body', [0.2 * k, -0.08, 0]);
    rig.add(
      'leg' + s,
      facet(
        loft(
          [
            [0.12, 0.17, 0.19],
            [-0.4, 0.13, 0.15],
            [-0.72, 0.19, 0.21],
          ],
          8,
          2,
        ),
      ),
      M(bark, 0),
      {},
      m,
    );
    for (let i = 0; i < 5; i++) {
      const a = -1 + i * 0.75;
      rig.add(
        'leg' + s,
        lock(
          [
            [Math.sin(a) * 0.08, -0.55, Math.cos(a) * 0.08],
            [Math.sin(a) * 0.24, -0.74, Math.cos(a) * 0.26],
            [Math.sin(a) * 0.46, -0.83, Math.cos(a) * 0.5],
          ],
          0.075,
          0.06,
          7,
          5,
        ),
        M(i % 2 ? bark : dark, 0),
        {},
        m,
      );
    }
  }
  rig.bake();
  const s = boss ? 1.4 : 0.98;
  rig.root.scale.setScalar(s);
  return new Actor(rig, 2.9 * s, { torso: [0.08, 0, 0] }, beastClips(0.5), beastMotion);
}

/** A bird of embers. It never lands. */
export function phoenix(boss: boolean): Actor {
  const eye = boss ? '#fff2b0' : '#ffd257';
  const [body, mid, tip] = boss
    ? ['#fff0c0', '#ffb82e', '#ff6a1e']
    : ['#ffb04c', '#ff6a2c', '#c4283c'];
  const rig = new Rig(new Skin(boss ? '#ffb82e' : '#ff7a2e', 0.006));
  rig.rest['bodyPos'] = [0, 1.35, 0];
  rig.bone('body', null, [0, 1.35, 0]);
  rig.bone('torso', 'body', [0, 0, 0]);
  rig.bone('head', 'torso', [0, 0.42, 0.42]);
  rig.bone('jaw', 'head', [0, -0.02, 0.13]);
  rig.bone('tail', 'torso', [0, -0.06, -0.42]);
  rig.add(
    'torso',
    loft(
      [
        [-0.5, 0.06, 0.06],
        [-0.25, 0.17, 0.17],
        [0.08, 0.22, 0.24, 0.02],
        [0.3, 0.16, 0.18, -0.14],
        [0.42, 0.09, 0.1, -0.36],
      ],
      12,
      3,
    ),
    { color: body, glow: 0.12 },
    { r: FLAT },
  );
  // Feathers over the chest and the neck, in rows.
  for (let i = 0; i < 27; i++) {
    const row = Math.floor(i / 9);
    const a = ((i % 9) / 9) * Math.PI * 2 + row * 0.35;
    const r = 0.2 - row * 0.025;
    const z = 0.02 + row * 0.15;
    const y = row * 0.1;
    rig.add(
      'torso',
      lock(
        [
          [Math.sin(a) * r, y + Math.cos(a) * r, z + 0.1],
          [Math.sin(a) * r * 1.35, y + Math.cos(a) * r * 1.3, z - 0.06],
          [Math.sin(a) * r * 1.3, y + Math.cos(a) * r * 1.2, z - 0.26],
        ],
        0.065,
        0.02,
      ),
      { color: row === 1 ? mid : row ? body : tip, glow: 0.12 },
    );
  }
  rig.add(
    'head',
    facet(new IcosahedronGeometry(0.15, 1)),
    { color: body, glow: 0.12 },
    { s: [0.9, 0.95, 1.15] },
  );
  rig.add(
    'head',
    lock(
      [
        [0, 0.04, 0.12],
        [0, 0.03, 0.28],
        [0, -0.08, 0.36],
      ],
      0.06,
      0.05,
      7,
      5,
    ),
    M('#4a3038', 0.8),
  );
  rig.add(
    'jaw',
    lock(
      [
        [0, -0.03, 0],
        [0, -0.05, 0.08],
        [0, -0.06, 0.15],
      ],
      0.04,
      0.025,
    ),
    M('#4a3038', 0.8),
  );
  rig.pair('head', facet(new OctahedronGeometry(0.035)), G(eye), {
    p: [0.1, 0.03, 0.1],
    s: [0.6, 0.8, 1.4],
  });
  for (let i = 0; i < (boss ? 7 : 5); i++)
    rig.add(
      'head',
      lock(
        [
          [(i - 2) * 0.02, 0.1, 0.04 - i * 0.03],
          [(i - 2) * 0.05, 0.3 + (i % 2) * 0.08, -0.08 - i * 0.04],
          [(i - 2) * 0.08, 0.42 + (i % 2) * 0.12, -0.3 - i * 0.05],
        ],
        0.045,
        0.02,
      ),
      { color: i % 2 ? tip : mid, glow: 0.45 },
    );
  for (const m of [false, true]) {
    const [s, k] = m ? ['R', -1] : ['L', 1];
    rig.bone('wing' + s, 'torso', [0.14 * k, 0.14, 0.08], [0, 0, 0.12 * k]);
    rig.add(
      'wing' + s,
      lock(
        [
          [0, 0, 0],
          [0.45, 0.24, 0.04],
          [0.95, 0.12, 0],
          [1.3, 0.2, -0.1],
        ],
        0.09,
        0.07,
        10,
        6,
        0.3,
      ),
      { color: body, glow: 0.12 },
      {},
      m,
    );
    // Three layers of feathers, longer towards the end.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9 - row; i++) {
        const t = i / (8 - row);
        const x = 0.08 + t * (1.22 - row * 0.12);
        const y = 0.02 + Math.sin(t * 2.6) * 0.17 + 0.012 * row;
        const L = (0.42 + t * 0.62) * (1 - row * 0.27);
        rig.add(
          'wing' + s,
          lock(
            [
              [x, y, -0.02],
              [x + t * 0.2, y - 0.02, -L * 0.55],
              [x + t * 0.46, y - 0.08, -L],
            ],
            0.085,
            0.014,
            7,
            4,
            0.12,
          ),
          { color: [tip, mid, body][row], glow: [0.5, 0.25, 0.12][row] },
          {},
          m,
        );
      }
    rig.bone('leg' + s, 'body', [0.09 * k, -0.18, -0.1], [0.5, 0, 0]);
    rig.add(
      'leg' + s,
      loft(
        [
          [0.05, 0.06, 0.07],
          [-0.2, 0.025, 0.025],
          [-0.34, 0.02, 0.02],
        ],
        6,
        1,
      ),
      M('#4a3038', 0.8),
    );
    for (let i = 0; i < 3; i++)
      rig.add('leg' + s, spike(0.14, 0.02), M('#4a3038', 0.8), {
        p: [(i - 1) * 0.03, -0.34, 0],
        r: [2.3, 0, (i - 1) * 0.5],
      });
  }
  for (let i = 0; i < 7; i++) {
    const x = i - 3;
    const L = 1.5 - Math.abs(x) * 0.17;
    rig.add(
      'tail',
      lock(
        [
          [x * 0.025, 0, 0],
          [x * 0.12, -0.08 + (i % 2) * 0.05, -L * 0.5],
          [x * 0.2, -0.32, -L],
        ],
        0.075,
        0.02,
        10,
        4,
        0.3,
      ),
      { color: i % 2 ? tip : mid, glow: 0.4, sway: 0.3 },
    );
    rig.add('tail', facet(new OctahedronGeometry(0.07)), G(boss ? '#fff2b0' : '#ffd257'), {
      p: [x * 0.2, -0.32, -L],
      s: [0.8, 0.5, 1.4],
    });
  }
  rig.bake();
  const s = boss ? 1.7 : 1.05;
  rig.root.scale.setScalar(s);
  const a = new Actor(
    rig,
    2 * s,
    { torso: [-0.55, 0, 0], head: [0.5, 0, 0], tail: [-0.1, 0, 0] },
    beastClips(0.8, -0.25),
    beastMotion,
  );
  a.flies = true;
  return a;
}

/** Bone and muscle under a bull's head, with the axe it kept the door with. */
export function minotaur(boss: boolean): Actor {
  const eye = boss ? '#ff4f2e' : '#ffc23f';
  const [skin, fur] = boss ? ['#5e3340', '#241620'] : ['#a8694a', '#4a2c26'];
  const rig = new Rig(new Skin(eye, 0.006));
  humanBones(rig, 1.5);
  humanBody(rig, M(skin, 0.1), M(skin, 0.1), '#c79a4a', 1.6);
  // The head: long, with a ring in the nose.
  rig.add(
    'head',
    facet(
      loft(
        [
          [-0.12, 0.13, 0.14, -0.05],
          [0.04, 0.15, 0.14, -0.04],
          [0.2, 0.09, 0.085, 0.03],
          [0.29, 0.085, 0.07, 0.045],
          [0.32, 0.06, 0.05, 0.045],
        ],
        10,
        2,
      ),
    ),
    M(skin, 0.1),
    { p: [0, 0.09, 0], r: [Math.PI / 2 + 0.22, 0, 0] },
  );
  rig.pair(
    'head',
    lock(
      [
        [0.035, 0.12, 0.175],
        [0.09, 0.15, 0.15],
        [0.14, 0.19, 0.08],
      ],
      0.034,
      0.026,
    ),
    G(eye),
  );
  rig.pair(
    'head',
    new SphereGeometry(0.016, 6, 5),
    { color: '#1a0c10' },
    { p: [0.035, -0.01, 0.32] },
  );
  rig.add(
    'head',
    lock(
      [
        [0.035, -0.02, 0.32],
        [0.04, -0.09, 0.35],
        [-0.04, -0.09, 0.35],
        [-0.035, -0.02, 0.32],
      ],
      0.014,
      0.014,
      12,
      5,
      0.9,
    ),
    M('#ffd257', 1),
  );
  const wide = boss ? 1.35 : 1;
  rig.pair(
    'head',
    lock(
      [
        [0.09, 0.2, -0.03],
        [0.27 * wide, 0.24, -0.02],
        [0.4 * wide, 0.4, 0.06],
        [0.34 * wide, 0.62 * wide, 0.14],
      ],
      0.06,
      0.055,
      12,
      7,
    ),
    M(IVORY, 0.3),
  );
  for (const x of [0.16, 0.24])
    rig.pair('head', facet(new IcosahedronGeometry(0.06, 0)), M('#ffd257', 1), {
      p: [x * wide, 0.225, -0.025],
      s: [0.5, 1, 1],
    });
  rig.pair(
    'head',
    lock(
      [
        [0.12, 0.13, -0.05],
        [0.24, 0.1, -0.08],
        [0.3, 0.03, -0.1],
      ],
      0.045,
      0.018,
    ),
    M(fur, 0),
  );
  // Mane over the shoulders.
  for (let i = 0; i < 26; i++) {
    const a = -1.7 + ((i % 9) / 8) * 3.4;
    const row = Math.floor(i / 9);
    rig.add(
      'torso',
      lock(
        [
          [Math.sin(a) * (0.12 + row * 0.05), 0.58 - row * 0.05, -Math.cos(a) * 0.11],
          [Math.sin(a) * (0.24 + row * 0.05), 0.5 - row * 0.09, -Math.cos(a) * 0.2 - 0.02],
          [Math.sin(a) * (0.27 + row * 0.04), 0.3 - row * 0.1, -Math.cos(a) * 0.22 - 0.03],
        ],
        0.07,
        0.035,
      ),
      { color: i % 3 ? fur : shade(fur, 1.4) },
    );
  }
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    // Hooves and shaggy legs.
    rig.add(
      'shin' + s,
      loft(
        [
          [0.05, 0.09, 0.1],
          [-0.18, 0.085, 0.095, -0.01],
          [-0.38, 0.07, 0.08],
        ],
        9,
        2,
      ),
      M(fur, 0),
    );
    rig.add(
      'shin' + s,
      facet(
        loft(
          [
            [-0.37, 0.075, 0.085],
            [-0.475, 0.1, 0.13, 0.03],
          ],
          8,
          1,
        ),
      ),
      M('#2a2028', 0.7),
    );
    for (let i = 0; i < 6; i++)
      rig.add(
        'shin' + s,
        spike(0.2, 0.045),
        { color: fur },
        {
          p: [Math.sin(i) * 0.06, -0.28, Math.cos(i) * 0.06],
          r: [Math.PI + Math.cos(i) * 0.4, 0, -Math.sin(i) * 0.4],
        },
      );
    rig.add(
      'fore' + s,
      facet(
        loft(
          [
            [-0.04, 0.075, 0.075],
            [-0.22, 0.062, 0.062],
          ],
          8,
          1,
        ),
      ),
      M('#c79a4a', 1),
    );
    rig.add(
      'arm' + s,
      facet(new IcosahedronGeometry(0.14, 1)),
      M(boss ? '#8a2f3a' : '#6d7488', 1),
      { p: [k * 0.05, 0.02, 0], s: [1, 0.8, 1] },
    );
    rig.add('arm' + s, spike(0.22, 0.045), M('#ffd257', 1), {
      p: [k * 0.1, 0.1, 0],
      r: [0, 0, -k * 0.6],
    });
  }
  rig.add(
    'torso',
    facet(
      loft(
        [
          [-0.1, 0.225, 0.18],
          [0, 0.225, 0.18],
        ],
        12,
        1,
      ),
    ),
    M('#c79a4a', 1),
  );
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.4;
    rig.add(
      'hips',
      lock(
        [
          [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.16],
          [Math.sin(a) * 0.25, -0.2, Math.cos(a) * 0.2],
          [Math.sin(a) * 0.26, -0.42, Math.cos(a) * 0.2],
        ],
        0.08,
        0.02,
        7,
        4,
        0.5,
      ),
      { color: i % 2 ? '#8a2f2f' : '#5e1f28', sway: 0.4 },
    );
  }
  // The axe, twice as wide as it needs to be.
  rig.add(
    'handR',
    loft(
      [
        [-0.55, 0.022, 0.022],
        [1, 0.026, 0.026],
      ],
      7,
      1,
    ),
    M('#4b3323', 0),
  );
  for (const k of [-1, 1]) {
    // Each blade: a fan of three wedges with the edge lit.
    for (const [y, z] of [
      [1.04, 0.34],
      [0.78, 0.46],
      [0.5, 0.36],
    ])
      rig.add(
        'handR',
        facet(
          lock(
            [
              [0, 0.78, 0],
              [0, (0.78 + y) / 2, k * z * 0.5],
              [0, y, k * z],
            ],
            0.17,
            0.022,
            5,
            4,
            0.8,
          ),
        ),
        M('#aeb8c6', 1),
      );
    rig.add(
      'handR',
      lock(
        [
          [0, 0.4, k * 0.4],
          [0, 0.78, k * 0.55],
          [0, 1.15, k * 0.38],
        ],
        0.022,
        0.022,
      ),
      G(eye),
    );
  }
  rig.add('handR', facet(new OctahedronGeometry(0.09)), G(eye), { p: [0, 0.8, 0] });
  rig.add('handR', spike(0.26, 0.05), M('#ffd257', 1), { p: [0, 1, 0] });
  rig.bake();
  rig.root.scale.setScalar(boss ? 1.62 : 1.24);
  return new Actor(rig, 2.05 * rig.root.scale.x, HOLD, HUMAN_CLIPS, humanMotion);
}

/** Horns, wings and a sword of its own fire. */
export function demon(boss: boolean): Actor {
  const eye = boss ? '#ff2f5a' : '#c04bff';
  const [skin, plate, web] = boss
    ? ['#2a1a2a', '#0f0c16', '#a01f3a']
    : ['#4a3a6a', '#221a38', '#7a2fa8'];
  const rig = new Rig(new Skin(eye, 0.0055));
  humanBones(rig, 1.32);
  humanBody(rig, M(skin, 0.2), M(skin, 0.2), '#15101c', 1.28);
  rig.add(
    'head',
    loft(
      [
        [-0.06, 0.035, 0.035, 0.075],
        [0, 0.085, 0.085, 0.03],
        [0.08, 0.105, 0.115],
        [0.17, 0.1, 0.112, -0.01],
        [0.24, 0.04, 0.05, -0.02],
      ],
      11,
      2,
    ),
    M(skin, 0.2),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.018, 0.075, 0.112],
        [0.05, 0.09, 0.11],
        [0.095, 0.125, 0.07],
      ],
      0.02,
      0.01,
    ),
    G(eye),
  );
  rig.add(
    'head',
    lock(
      [
        [0.055, 0.005, 0.095],
        [0, -0.012, 0.118],
        [-0.055, 0.005, 0.095],
      ],
      0.013,
      0.008,
      8,
    ),
    G(eye),
  );
  rig.pair(
    'head',
    spike(0.06, 0.012),
    { color: '#ffffff' },
    { p: [0.03, 0.005, 0.108], r: [Math.PI, 0, 0] },
  );
  // A crest of plates, and horns: two pairs for the lord.
  for (let i = 0; i < 5; i++)
    rig.add('head', facet(spike(0.2 - i * 0.015, 0.05)), M(plate, 1), {
      p: [0, 0.2 - i * 0.03, 0.06 - i * 0.05],
      r: [-0.7 - i * 0.28, 0, 0],
    });
  rig.pair(
    'head',
    lock(
      [
        [0.075, 0.17, 0.02],
        [0.2, 0.25, -0.06],
        [0.26, 0.42, -0.04],
        [0.17, 0.62, 0.08],
      ],
      0.052,
      0.045,
      12,
      6,
    ),
    M(plate, 1),
  );
  rig.pair(
    'head',
    lock(
      [
        [0.09, 0.19, 0.045],
        [0.2, 0.27, -0.01],
        [0.245, 0.42, 0.01],
      ],
      0.013,
      0.013,
    ),
    G(eye),
  );
  if (boss)
    rig.pair(
      'head',
      lock(
        [
          [0.09, 0.1, -0.02],
          [0.24, 0.08, -0.06],
          [0.32, -0.04, 0.02],
          [0.28, -0.16, 0.12],
        ],
        0.042,
        0.038,
        12,
        6,
      ),
      M(plate, 1),
    );
  // Armour that grows out of the skin, with fire in the cracks.
  rig.add(
    'torso',
    facet(
      loft(
        [
          [0.2, 0.2, 0.15],
          [0.34, 0.25, 0.19],
          [0.46, 0.2, 0.16],
        ],
        10,
        1,
      ),
    ),
    M(plate, 1),
  );
  rig.add('torso', facet(new OctahedronGeometry(0.075)), G(eye), {
    p: [0, 0.34, 0.19],
    s: [0.9, 1.5, 0.5],
  });
  for (const y of [0.06, 0.13, 0.2])
    rig.pair(
      'torso',
      lock(
        [
          [0.02, y + 0.03, 0.13],
          [0.09, y + 0.045, 0.115],
          [0.16, y, 0.06],
        ],
        0.014,
        0.012,
      ),
      G(eye),
    );
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    rig.add('arm' + s, facet(new IcosahedronGeometry(0.13, 1)), M(plate, 1), {
      p: [k * 0.05, 0.03, 0],
      s: [1.15, 0.85, 1.1],
    });
    for (let i = 0; i < 3; i++)
      rig.add('arm' + s, spike(0.26 - i * 0.05, 0.045), M(i ? plate : '#5a2f7a', 1), {
        p: [k * (0.04 + i * 0.05), 0.1 - i * 0.04, -0.02],
        r: [-0.3, 0, -k * (0.25 + i * 0.5)],
      });
    rig.add(
      'fore' + s,
      facet(
        loft(
          [
            [0, 0.066, 0.07],
            [-0.14, 0.075, 0.08],
            [-0.25, 0.05, 0.05],
          ],
          7,
          1,
        ),
      ),
      M(plate, 1),
    );
    rig.add('fore' + s, spike(0.2, 0.035), M(plate, 1), {
      p: [k * 0.05, -0.05, -0.04],
      r: [-0.9, 0, -k * 0.4],
    });
    for (let i = 0; i < 3; i++)
      rig.add('hand' + s, spike(0.1, 0.014), M(IVORY, 0.4), {
        p: [(i - 1) * 0.026, -0.01, 0.07],
        r: [1.3, 0, 0],
      });
    rig.add(
      'shin' + s,
      facet(
        loft(
          [
            [0.06, 0.07, 0.085, 0.02],
            [-0.16, 0.078, 0.09],
            [-0.36, 0.05, 0.06],
          ],
          7,
          1,
        ),
      ),
      M(plate, 1),
    );
    rig.add('shin' + s, spike(0.22, 0.045), M(plate, 1), { p: [0, 0.02, 0.09], r: [0.5, 0, 0] });
    rig.add(
      'shin' + s,
      facet(
        loft(
          [
            [-0.35, 0.05, 0.06],
            [-0.45, 0.075, 0.13, 0.05],
          ],
          7,
          1,
        ),
      ),
      M(plate, 1),
    );
    for (let i = 0; i < 3; i++)
      rig.add('shin' + s, spike(0.1, 0.02), M(IVORY, 0.4), {
        p: [(i - 1) * 0.045, -0.44, 0.15],
        r: [1.75, 0, 0],
      });
    // Wings.
    rig.bone('wing' + s, 'torso', [0.1 * k, 0.4, -0.13], [0, 0.35 * k, 0]);
    const m = k < 0;
    const wrist: V3 = [0.42, 0.62, -0.18];
    const tips: V3[] = [
      [0.95, 1, -0.34],
      [1.22, 0.42, -0.4],
      [1.02, -0.18, -0.4],
      [0.6, -0.5, -0.34],
    ];
    rig.add(
      'wing' + s,
      lock([[0, 0, 0], [0.2, 0.42, -0.12], wrist], 0.045, 0.04, 8, 6, 0.5),
      M(plate, 1),
      {},
      m,
    );
    rig.add('wing' + s, spike(0.2, 0.035), M(IVORY, 0.4), { p: wrist, r: [0.2, 0, -0.2] }, m);
    for (const t of tips)
      rig.add(
        'wing' + s,
        lock(
          [wrist, [(wrist[0] + t[0]) / 2, (wrist[1] + t[1]) / 2 + 0.06, (wrist[2] + t[2]) / 2], t],
          0.024,
          0.022,
          7,
          5,
        ),
        M(plate, 1),
        {},
        m,
      );
    tips.forEach((a, i) => {
      const b = tips[i + 1] ?? ([0.05, -0.25, -0.1] as V3);
      const mid: V3 = [
        (a[0] + b[0]) * 0.44 + wrist[0] * 0.12,
        (a[1] + b[1]) * 0.44 + wrist[1] * 0.12,
        (a[2] + b[2]) / 2,
      ];
      for (const [p, q] of [
        [a, mid],
        [mid, b],
      ])
        rig.add('wing' + s, tri(wrist, p, q), { color: web, sway: 0.05 }, {}, m);
    });
  }
  // A skirt of torn cloth.
  for (let i = 0; i < 9; i++) {
    const a = -2.4 + i * 0.6;
    rig.add(
      'hips',
      lock(
        [
          [Math.sin(a) * 0.17, 0.02, Math.cos(a) * 0.13],
          [Math.sin(a) * 0.24, -0.3, Math.cos(a) * 0.2],
          [Math.sin(a) * 0.3, -0.62 - (i % 3) * 0.08, Math.cos(a) * 0.24],
        ],
        0.085,
        0.015,
        9,
        4,
        0.1,
      ),
      { color: i % 2 ? web : plate, sway: 0.7 },
    );
  }
  rig.add(
    'handR',
    loft(
      [
        [-0.24, 0.02, 0.02],
        [0.14, 0.022, 0.022],
      ],
      7,
      1,
    ),
    M(plate, 1),
  );
  rig.add(
    'handR',
    lock(
      [
        [0, 0.12, -0.2],
        [0, 0.18, 0],
        [0, 0.12, 0.2],
      ],
      0.04,
      0.035,
      8,
      5,
      0.4,
    ),
    M(plate, 1),
  );
  rig.add(
    'handR',
    facet(
      lock(
        [
          [0, 0.16, 0],
          [0, 0.75, 0.05],
          [0, 1.4, -0.08],
        ],
        0.12,
        0.022,
        10,
        4,
        0.05,
      ),
    ),
    M('#3a2f4a', 1),
  );
  rig.add(
    'handR',
    lock(
      [
        [0, 0.2, 0.03],
        [0, 0.75, 0.07],
        [0, 1.36, -0.06],
      ],
      0.035,
      0.03,
      10,
      4,
    ),
    G(eye),
  );
  for (let i = 0; i < 4; i++)
    rig.add('handR', spike(0.17, 0.035), G(eye), {
      p: [0, 0.34 + i * 0.24, 0.11 - i * 0.012],
      r: [1.1, 0, 0],
    });
  rig.bake();
  rig.root.scale.setScalar(boss ? 1.6 : 1.2);
  return new Actor(rig, 2.05 * rig.root.scale.x, HOLD, HUMAN_CLIPS, humanMotion);
}
