import { OctahedronGeometry, SphereGeometry } from 'three';
import { Item } from '../core/models';
import { fin, Palette, paletteOf } from './gear';
import { blot, cel, dusk, edging, INK, mix, pen, steel } from './ink';
import { facet, lock, Paint, panel, Rig, V3 } from './kit';

/*
 * Helmets. A shell with real volume that covers the whole head, in three shapes: the open helm
 * of a knight, the one with a visor down to the nose and the closed one with burning eyes.
 * What stands on top of it grows with the rank.
 */
type G = CanvasRenderingContext2D;

/** Shell from the crown to the neck: height, half width, half depth and centre. */
const SHELL: [number, number, number, number][] = [
  [0.296, 0.002, 0.002, -0.012],
  [0.29, 0.034, 0.04, -0.012],
  [0.268, 0.074, 0.088, -0.011],
  [0.225, 0.107, 0.124, -0.009],
  [0.175, 0.123, 0.14, -0.006],
  [0.12, 0.128, 0.146, -0.003],
  [0.07, 0.126, 0.144, 0],
  [0.02, 0.119, 0.137, 0.003],
  [-0.03, 0.105, 0.124, 0.008],
  [-0.07, 0.088, 0.106, 0.014],
  [-0.11, 0.07, 0.088, 0.016],
];
const TOP = SHELL[0][0];
const DEEP = SHELL[SHELL.length - 1][0];
const at = (y: number) => {
  const i = Math.max(
    0,
    SHELL.findIndex((r, n) => n < SHELL.length - 1 && SHELL[n + 1][0] <= y),
  );
  const [a, b] = [SHELL[i], SHELL[i + 1]];
  const t = Math.max(0, Math.min(1, (a[0] - y) / (a[0] - b[0])));
  return a.map((v, k) => v + (b[k] - v) * t);
};
const bump = (v: number, c: number, w: number) => Math.exp(-(((v - c) / w) ** 2));
const ss = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Point of the shell. `a` goes round from the face (0); `off` stands off it. */
function on(a: number, y: number, off = 0, prow = 0): V3 {
  const [, rx, rz, dz] = at(y);
  const c = Math.cos(a);
  // A keel from the brow to the nape, a flared neck and, when closed, a face with an edge.
  const keel = 0.007 * ss(0.12, 0.2, y) * (bump(a, 0, 0.16) + bump(Math.abs(a), Math.PI, 0.16));
  const flare = c < 0 ? 0.34 * Math.max(0, 0.03 - y) * -c : 0;
  const nose = prow * bump(a, 0, 0.42) * ss(0.16, 0.06, y) * ss(-0.12, 0.0, y);
  const k = off + keel;
  return [
    Math.sin(a) * (rx + k + flare * 0.4),
    y + off * ss(0.2, 0.29, y) + keel * ss(0.24, 0.29, y),
    dz + c * (rz + k + flare) + nose,
  ];
}

/** Lower edge of the shell all the way round. */
const hem = (form: number, a: number) => {
  const u = Math.abs(a);
  const nape = -0.035 - 0.03 * ss(2.1, 3.1, u);
  if (form === 2) return -0.088 + (nape + 0.088) * ss(0.7, 1.5, u);
  const brow = 0.104 + 0.05 * ss(0, 0.6, u);
  const cheek = -0.066 + 0.05 * ss(0.8, 1.35, u);
  return u < 1.35
    ? brow + (cheek - brow) * ss(0.56, 0.8, u)
    : -0.016 + (nape + 0.016) * ss(1.35, 2.1, u);
};

/** Keeps the hair inside the helmet; from its edge down it falls free again. */
export const tuck =
  (item: Item) =>
  (x: number, y: number, z: number): V3 => {
    const form = item.variant % 3;
    const h = Math.min(y, 0.266);
    const [, rx, rz, dz] = at(h);
    const q = Math.hypot(x / rx, (z - dz) / rz);
    const low =
      form === 2 ? hem(2, Math.atan2(x, z - dz)) : Math.min(0.02, hem(form, Math.atan2(x, z - dz)));
    const free = Math.max(0, low - y) * 9;
    const most = 0.885 + free;
    const k = q > most ? most / q : 1;
    return [x * k, h, dz + (z - dz) * k];
  };

const plain = (map: Paint['map'], metal = 1): Paint => ({ color: '#ffffff', map, metal });
const metal = (color: string): Paint => ({ color, metal: 1 });
const lamp = (color: string): Paint => ({ color, glow: 1 });

/** Painting of the shell: u goes round with the face in the middle, v from the crown down. */
function plates(g: G, w: number, h: number, c: Palette, r: number, form: number, trim: string) {
  g.fillStyle = mix(c.dark, c.plate, 0.22);
  g.fillRect(-4, -4, w + 8, h + 8);
  const m = w / 2;
  for (const s of [-1, 1]) {
    const X = (x: number) => m + s * x;
    // Side of the skull, temple and neck: three overlapping plates.
    cel(
      g,
      `M${X(w * 0.52)} ${h * 0.6} L${X(w * 0.3)} ${h * 0.56} L${X(w * 0.27)} ${h * 1.05} L${X(w * 0.52)} ${h * 1.05}Z`,
      steel(g, X(w * 0.27), h * 0.55, X(w * 0.5), h, mix(c.plate, c.dark, 0.25)),
      undefined,
      3,
    );
    cel(
      g,
      `M${X(w * 0.035)} -6 L${X(w * 0.52)} -6 L${X(w * 0.52)} ${h * 0.62} L${X(w * 0.33)} ${h * 0.58} L${X(w * 0.2)} ${h * 0.46} L${X(w * 0.035)} ${h * 0.56}Z`,
      steel(g, X(0), 0, X(w * 0.42), h * 0.7, c.plate),
      () => {
        blot(
          g,
          `M${X(w * 0.055)} ${h * 0.12} C${X(w * 0.12)} ${h * 0.2} ${X(w * 0.11)} ${h * 0.36} ${X(w * 0.06)} ${h * 0.52} C${X(w * 0.08)} ${h * 0.36} ${X(w * 0.08)} ${h * 0.24} ${X(w * 0.055)} ${h * 0.12}Z`,
          'rgba(255,255,255,.34)',
        );
        pen(g, [X(w * 0.2), h * 0.1], [X(w * 0.24), h * 0.3], [X(w * 0.2), h * 0.46], 3, INK, 0.6);
      },
      3,
    );
    cel(
      g,
      `M${X(w * 0.06)} ${h * 0.6} L${X(w * 0.2)} ${h * 0.5} L${X(w * 0.31)} ${h * 0.62} L${X(w * 0.27)} ${h * 1.05} L${X(w * 0.06)} ${h * 1.05}Z`,
      steel(g, X(w * 0.08), h * 0.5, X(w * 0.3), h, mix(c.plate, '#ffffff', 0.1)),
      undefined,
      3,
    );
    if (r >= 1)
      edging(
        g,
        `M${X(w * 0.035)} ${h * 0.58} L${X(w * 0.2)} ${h * 0.48} L${X(w * 0.33)} ${h * 0.6} L${X(w * 0.52)} ${h * 0.63}`,
        5,
        trim,
      );
    if (r >= 2)
      pen(g, [X(w * 0.1), h * 0.68], [X(w * 0.19), h * 0.6], [X(w * 0.27), h * 0.72], 6, c.glow);
    if (r >= 4)
      pen(g, [X(w * 0.09), h * 0.12], [X(w * 0.17), h * 0.28], [X(w * 0.14), h * 0.42], 5, c.glow);
    g.fillStyle = INK;
    for (const x of [0.36, 0.42, 0.48]) {
      g.beginPath();
      g.arc(X(w * x), h * 0.7, 3.4, 0, 7);
      g.fill();
    }
  }
  if (form !== 1 || r) edging(g, `M${m} -6 L${m} ${h * 0.6}`, 9, trim);
  edging(g, `M-6 0 L-6 ${h}`, 9, trim);
}
/** Visor: two leaves of steel that meet at an edge, with slots to breathe when it is closed. */
function visor(g: G, w: number, h: number, c: Palette, r: number, closed: boolean, trim: string) {
  g.fillStyle = dusk(c.plate, 0.5);
  g.fillRect(-4, -4, w + 8, h + 8);
  const m = w / 2;
  for (const s of [-1, 1]) {
    const X = (x: number) => m + s * x * w;
    const base = mix(c.plate, s < 0 ? '#ffffff' : c.dark, s < 0 ? 0.2 : 0.18);
    cel(
      g,
      `M${X(0)} -6 L${X(0.52)} -6 L${X(0.52)} ${h * 1.03} L${X(0)} ${h * 1.03}Z`,
      steel(g, X(0), 0, X(0.45), h, base),
      () => {
        if (closed)
          for (const [x, y] of [
            [0.09, 0.62],
            [0.155, 0.6],
            [0.22, 0.58],
          ])
            pen(g, [X(x), h * y], [X(x + 0.008), h * (y + 0.12)], [X(x - 0.02), h * (y + 0.26)], 9);
        blot(
          g,
          `M${X(0.02)} ${h * 0.04} L${X(0.12)} ${h * 0.04} L${X(0.06)} ${h * 0.3} L${X(0.02)} ${h * 0.32}Z`,
          'rgba(255,255,255,.35)',
        );
      },
      3,
    );
    if (r >= 3) pen(g, [X(0.3), h * 0.62], [X(0.36), h * 0.74], [X(0.3), h * 0.95], 6, c.glow);
  }
  edging(g, `M${m} -6 L${m} ${h + 6}`, 5, trim);
  edging(g, `M-6 5 L${w + 6} 5`, 7, trim);
  edging(g, `M-6 ${h - 5} L${w + 6} ${h - 5}`, 7, trim);
}

type Crest = 'cuernos' | 'alas' | 'cresta' | 'penacho' | 'puas' | 'orejas';
/** What each shape wears on top, from rank E to rank S. */
const CRESTS: Crest[][][] = [
  [
    [],
    ['cresta'],
    ['alas'],
    ['alas', 'penacho'],
    ['cresta', 'alas'],
    ['cuernos', 'alas', 'penacho'],
  ],
  [
    [],
    ['puas'],
    ['orejas', 'puas'],
    ['cuernos', 'puas'],
    ['cuernos', 'cresta'],
    ['orejas', 'puas', 'cresta'],
  ],
  [
    [],
    ['penacho'],
    ['cuernos'],
    ['orejas', 'penacho'],
    ['cuernos', 'penacho'],
    ['cuernos', 'puas', 'penacho'],
  ],
];

function crest(rig: Rig, kind: Crest, c: Palette, r: number, bend: number) {
  const tip = r === 5 ? lamp(c.glow) : metal(c.trim);
  switch (kind) {
    case 'cuernos': {
      // Three ways to grow: upright, forward like a bull's, or swept back.
      const L = 0.1 + r * 0.022;
      const pts: V3[] = [
        [
          [0.092, 0.215, 0.05],
          [0.15, 0.25, 0.05],
          [0.165, 0.25 + L * 0.7, 0.03],
          [0.12, 0.25 + L * 1.25, 0.02],
        ],
        [
          [0.105, 0.2, 0.02],
          [0.17 + L * 0.1, 0.21, 0.0],
          [0.2 + L * 0.1, 0.24 + L * 0.35, 0.05],
          [0.165, 0.25 + L * 0.85, 0.12],
        ],
        [
          [0.09, 0.215, 0.05],
          [0.12, 0.27, 0.02],
          [0.14, 0.27 + L * 0.35, -0.08],
          [0.15, 0.26 + L * 0.8, -0.1 - L * 0.7],
        ],
      ][bend] as V3[];
      rig.pair('head', lock(pts, 0.02 + r * 0.001, 0.019, 14, 9, 0.02), tip);
      rig.pair('head', new SphereGeometry(0.026, 14, 10), metal(c.plate), {
        p: pts[0],
        s: [1, 0.8, 1],
      });
      break;
    }
    case 'alas': {
      const n = 3 + (r > 3 ? 1 : 0);
      const L = 0.13 + r * 0.02;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const up = [1.15, 0.8, 0.5][bend];
        rig.pair(
          'head',
          fin(
            [
              [0.13, 0.13 - i * 0.02, 0.03],
              [0.158, 0.15 + L * up * 0.45 - i * 0.034, -0.03 - L * 0.25],
              [
                0.17 + k * 0.02,
                0.15 + L * up * (1 - k * 0.55) - i * 0.03,
                -0.07 - L * (1.2 - k * 0.3),
              ],
            ],
            0.024 - i * 0.002,
            0.005,
          ),
          i === 0 ? tip : metal(i % 2 ? c.plate : c.trim),
        );
      }
      rig.pair(
        'head',
        facet(new OctahedronGeometry(0.022)),
        r >= 2 ? lamp(c.glow) : metal(c.trim),
        {
          p: [0.134, 0.125, 0.03],
          s: [0.45, 1.2, 1],
        },
      );
      break;
    }
    case 'cresta': {
      // A flame of blades along the keel.
      const n = 6;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const a = 0.75 - t * 2.35;
        const y = 0.14 + Math.cos(a) * 0.155;
        const z = -0.01 + Math.sin(a) * 0.15;
        const L = (0.05 + r * 0.012) * (0.75 + Math.sin(t * Math.PI) * 0.7);
        rig.add(
          'head',
          fin(
            [
              [0, y - 0.012, z],
              [0, y + L * Math.cos(a) * 0.6, z + L * Math.sin(a) * 0.5 - L * 0.3],
              [0, y + L * Math.cos(a), z + L * Math.sin(a) * 0.6 - L * 1.05],
            ],
            0.007,
            0.026,
          ),
          i % 2 && r >= 4 ? lamp(c.glow) : metal(i % 2 ? c.trim : c.plate),
        );
      }
      break;
    }
    case 'penacho': {
      // Mane tied at the crown, falling to the back.
      const n = 9;
      const long = 0.3 + r * 0.035;
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1) - 0.5) * 2;
        const j = Math.abs(x);
        rig.add(
          'head',
          lock(
            [
              [x * 0.012, 0.285, -0.045],
              [x * 0.03, 0.365 - j * 0.02, -0.085 - j * 0.01],
              [x * 0.062, 0.27 - j * 0.02, -0.215 + j * 0.02],
              [x * 0.075, 0.27 - long * (1 - j * 0.3), -0.235 + j * 0.03],
            ],
            0.021,
            0.012,
            12,
            6,
            0.02,
          ),
          {
            color:
              i % 3 === 1 ? mix(c.cloth, c.glow, 0.42) : mix(c.cloth, '#ffffff', i % 2 ? 0.1 : 0),
            sway: 0.035,
          },
        );
      }
      rig.add('head', new SphereGeometry(0.026, 14, 10), metal(c.trim), {
        p: [0, 0.295, -0.045],
        s: [1, 0.8, 1],
      });
      break;
    }
    case 'puas': {
      // Scales of a dragon swept back from the temples.
      for (let i = 0; i < 3; i++) {
        const L = 0.08 + r * 0.017 - i * 0.014;
        const y = 0.205 - i * 0.055;
        const x = 0.108 + i * 0.012;
        rig.pair(
          'head',
          fin(
            [
              [x, y, 0.0 - i * 0.012],
              [x + 0.028, y + L * (0.42 - bend * 0.12), -0.05 - L * 0.3],
              [x + 0.03, y + L * (0.7 - bend * 0.22), -0.08 - L * 1.05],
            ],
            0.02,
            0.012,
          ),
          i === 1 ? tip : metal(c.plate),
        );
      }
      break;
    }
    case 'orejas': {
      const L = 0.09 + r * 0.013;
      for (const [k, paint] of [
        [1, metal(c.plate)],
        [0.62, r >= 3 ? lamp(c.glow) : metal(c.trim)],
      ] as const)
        rig.pair(
          'head',
          fin(
            [
              [0.078, 0.225, 0.03 + (1 - k) * 0.045],
              [0.104 + bend * 0.008, 0.25 + L * 0.5 * k, 0.012 + (1 - k) * 0.04],
              [0.11 + bend * 0.022, 0.25 + L * 1.15 * k, -0.02 - bend * 0.02],
            ],
            0.034 * k,
            0.012,
          ),
          paint,
        );
      break;
    }
  }
}

export function addHelm(rig: Rig, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const form = item.variant % 3;
  const bend = Math.floor(item.variant / 3) % 3;
  const trim = r ? c.trim : mix(c.trim, c.plate, 0.4);
  const prow = form === 2 ? 0.02 : 0;
  const shell = (off: number, cut = 0) => {
    const g = panel(
      (u, v) => {
        const a = (u * 2 - 1) * Math.PI;
        // Rows close together at the crown, where the shell turns fastest.
        return on(a, TOP - (TOP - hem(form, a) - cut) * Math.pow(v, 1.5), off, prow);
      },
      84,
      22,
    );
    const [p, uv] = [g.attributes['position'], g.attributes['uv']];
    for (let i = 0; i < p.count; i++)
      uv.setY(i, Math.pow(Math.max(0, (TOP - p.getY(i)) / (TOP - DEEP)), 0.75));
    return g;
  };
  rig.add(
    'head',
    shell(0),
    plain(
      rig.cloth(560, 260, (g, w, h) => plates(g, w, h, c, r, form, trim)),
      r ? 1 : 0.45,
    ),
  );
  rig.add('head', shell(-0.006, 0.002), { color: mix(c.dark, '#0b0912', 0.5), ink: false });
  const edge: V3[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 36 - 1) * Math.PI;
    edge.push(on(a, hem(form, a), 0.001, prow));
  }
  rig.add('head', lock(edge, 0.0055, 0.0045, 144, 6, 0.8), metal(trim));

  if (form === 0) {
    // Nose guard: the brow comes down in a point.
    rig.add(
      'head',
      fin(
        [on(0, 0.19, 0.002), on(0, 0.12, 0.007), on(0, 0.058 - (r > 2 ? 0.01 : 0), 0.004)],
        0.011,
        0.006,
      ),
      metal(trim),
    );
  } else {
    const wide = form === 1 ? 1.12 : 1.02;
    const low = (a: number) =>
      form === 1
        ? 0.012 + 0.058 * ss(0, 0.75, Math.abs(a))
        : -0.084 + 0.075 * ss(0.25, 1, Math.abs(a));
    const high = (a: number) => 0.128 + 0.034 * ss(0, 1, Math.abs(a));
    const beak = 0.022;
    const spot = (a: number, y: number, off: number) => on(a, y, off, beak);
    rig.add(
      'head',
      panel(
        (u, v) => {
          const a = (u * 2 - 1) * wide;
          return spot(a, high(a) + (low(a) - high(a)) * v, 0.007);
        },
        40,
        14,
      ),
      plain(
        rig.cloth(300, 200, (g, w, h) => visor(g, w, h, c, r, form === 2, trim)),
        r ? 1 : 0.45,
      ),
    );
    // Eyes that burn in the dark of the slit.
    rig.add(
      'head',
      panel(
        (u, v) => {
          const a = (u * 2 - 1) * 0.74;
          const t = Math.abs(a) / 0.74;
          const half = 0.0135 * Math.sqrt(1 - t ** 4) + 0.001;
          return spot(a, 0.069 + 0.02 * t + (0.5 - v) * 2 * half, 0.0095);
        },
        32,
        4,
      ),
      { color: '#08060d', ink: false },
    );
    const eye = (a: number, dy: number): V3 => spot(a, 0.066 + 0.026 * a + dy, 0.012);
    rig.pair('head', fin([eye(0.16, -0.002), eye(0.36, 0.001), eye(0.6, 0.006)], 0.0068, 0.0035), {
      ...lamp(r ? c.glow : mix(c.glow, '#ffffff', 0.35)),
      ink: false,
    });
    rig.pair('head', new SphereGeometry(0.022, 16, 10), metal(trim), {
      p: on(wide + 0.08, 0.1, 0.004),
      s: [0.5, 1, 1],
    });
    if (form === 2 && r >= 4)
      for (const a of [0.16, 0.42])
        rig.pair(
          'head',
          fin(
            [
              spot(a, -0.055 + a * 0.05, 0.006),
              spot(a, -0.02 + a * 0.05, 0.022),
              spot(a, 0.018, 0.016),
            ],
            0.008,
            0.006,
          ),
          metal(c.trim),
        );
  }
  if (r >= 2)
    rig.add('head', facet(new OctahedronGeometry(0.016 + r * 0.001)), lamp(c.glow), {
      p: on(0, 0.185, 0.001),
      s: [0.8, 1.6, 0.6],
    });
  for (const k of CRESTS[form][r]) crest(rig, k, c, r, bend);
}
