import { Look } from '../core/models';
import { CUTS, hairBase } from './hair';
import { alpha, cel, G, light, mix, P, pen, rnd } from './ink';
import { shade } from './kit';

/*
 * Hair of the illustrated hunter, built the way it is inked in anime: few big masses, each one
 * a single contour with sharp tips. The lines inside are born in the gaps between tips and die
 * on their way to the crown; shadows are flat shapes with a hard edge.
 * Units of the head: eyes at y = 10, crown at -250, skull half width 118.
 */

/**
 * A smooth stretch: end point and how much it bulges away from the hair. Marked with 1, it is
 * the short underside of a tip and a strand is born at its inner end.
 */
type Bend = [x: number, y: number, bulge: number, under?: 1];
/** A tip and the gap after it; positive curls hook the tip forward along the contour. */
type Tooth = [x: number, y: number, gapX: number, gapY: number, curl: number];
interface Piece {
  from: P;
  /** The contour, with the hair always on its left. */
  edge: (Bend | Tooth)[];
  /** Where the strands go. */
  to: P;
  /** How far along the way the lines reach. */
  reach?: number;
  /** Stretches at the end that are not inked: the root melts into the hair below. */
  open?: number;
  /** Lines drawn on top of those of the gaps. */
  lines?: [P, P, P][];
  /** Hair behind the head. */
  back?: boolean;
}
interface Tone {
  base: string;
  soft: string;
  dark: string;
  line: string;
  lit: string;
  tip?: string;
}
function toneOf(look: Look): Tone {
  const h = look.hairColor;
  const dim = light(h) < 0.16;
  const pale = light(h) > 0.72;
  const base = hairBase(h);
  return {
    base,
    soft: dim ? mix(h, '#262536', 0.75) : mix(shade(base, 0.86), '#43285c', pale ? 0.16 : 0.12),
    dark: dim ? '#15141f' : mix(shade(base, 0.66), '#33205a', pale ? 0.3 : 0.26),
    line: dim ? '#07060c' : mix(shade(base, 0.3), '#140a20', 0.5),
    lit: dim ? '#7f8fc4' : mix(base, '#ffffff', pale ? 0.9 : 0.56),
    tip: look.hairTip,
  };
}

/* ---------- one mass ---------- */
interface Shape {
  d: string;
  gaps: P[];
  last: P;
}
function trace({ from, edge }: Pick<Piece, 'from' | 'edge'>): Shape {
  let [x, y] = from;
  let d = `M${x} ${y}`;
  const gaps: P[] = [];
  const go = (nx: number, ny: number, a: number, b: number) => {
    const [dx, dy] = [nx - x, ny - y];
    d += ` C${x + dx / 3 - dy * a} ${y + dy / 3 + dx * a} ${x + dx * 0.68 - dy * b} ${y + dy * 0.68 + dx * b} ${nx} ${ny}`;
    [x, y] = [nx, ny];
  };
  edge.forEach((e, i) => {
    if (e.length !== 5) {
      const a: P = [x, y];
      const b: P = [e[0], e[1]];
      const far = ([u, v]: P) => Math.hypot(u, v + 60);
      if (e[3]) gaps.push(far(a) < far(b) ? a : b);
      return go(e[0], e[1], e[2], e[2]);
    }
    const [tx, ty, gx, gy, c] = e;
    // Full near the root, hollow near the tip.
    go(tx, ty, c + 0.07, c - 0.02);
    go(gx, gy, -c - 0.02, -c + 0.07);
    if (i < edge.length - 1) gaps.push([gx, gy]);
  });
  return { d, gaps, last: [x, y] };
}
/** The line a strand follows from a gap to the crown, over the roundness of the skull. */
function strand([x, y]: P, to: P): [P, P, P] {
  const over = y > -150;
  const side = Math.max(-1, Math.min(1, (x - to[0] * 0.5) / 130));
  const c: P = over
    ? [x * 0.55 + side * 66 + to[0] * 0.2, Math.min(-120, to[1] * 0.62 + y * 0.12)]
    : [(x + to[0]) / 2 + (y - to[1]) * 0.16, (y + to[1]) / 2 + 10];
  return [[x, y], c, to];
}
const cut = ([a, c, b]: [P, P, P], t: number): [P, P, P] => {
  const l = (p: P, q: P): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const m = l(a, c);
  return [a, m, l(m, l(c, b))];
};

function ink(g: G, piece: Piece, t: Tone, o: { cast?: Piece[]; seed?: number } = {}) {
  const { d, gaps: all } = trace(piece);
  const { back, open, to } = piece;
  // What hangs, when the root is hidden.
  const hang = open ? trace({ ...piece, edge: piece.edge.slice(0, -open) }).d : d;
  const line = new Path2D(hang);
  const gaps = open ? all.slice(0, -1) : all;
  const body = new Path2D(d + 'Z');
  const ys = [piece.from, ...piece.edge].map((e) => e[1]);
  const [top, end] = [Math.min(...ys), Math.max(...ys)];
  g.lineJoin = 'miter';
  g.miterLimit = 5;
  g.strokeStyle = t.line;
  g.lineWidth = open ? 7 : 9;
  g.stroke(open ? line : body);
  const base = back ? mix(t.dark, t.soft, 0.35) : t.base;
  const dim = back ? t.dark : t.soft;
  g.fillStyle = base;
  g.fill(body);
  g.save();
  g.clip(body);
  // The lit side is the same shape moved towards the light.
  const lit = new Path2D(hang + (open ? ' L420 -120 L420 -880 L-420 -880 L-420 -120Z' : 'Z'));
  const l = g.createLinearGradient(0, back ? top : -290, 0, end);
  l.addColorStop(0, back ? base : mix(t.base, t.lit, 0.1));
  l.addColorStop(0.55, base);
  l.addColorStop(1, mix(base, dim, 0.35));
  g.fillStyle = l;
  g.fill(body);
  const far = new Path2D('M-900 -900 H900 V1200 H-900Z');
  far.addPath(lit, new DOMMatrix([1, 0, 0, 1, open ? -7 : -11, open ? -9 : -13]));
  g.fillStyle = dim;
  g.fill(far, 'evenodd');
  if (t.tip) {
    const from = Math.max(top + (end - top) * 0.4, -110);
    const c = g.createLinearGradient(0, from, 0, end);
    const col = back ? mix(t.tip, '#1a1030', 0.35) : t.tip;
    c.addColorStop(0, alpha(col, 0));
    c.addColorStop(0.8, col);
    g.fillStyle = c;
    g.fill(body);
  }
  const deep = back ? t.line : t.dark;
  gaps.forEach((q, i) => {
    const r = (piece.reach ?? 0.62) * (0.72 + 0.4 * rnd(i * 5 + (o.seed ?? 1)));
    const s = strand(q, to);
    // A wedge of shadow opens into the gap, with the ink line along one side.
    const [a, c, b] = cut(s, r * 0.7);
    g.fillStyle = alpha(deep, back ? 0.5 : 0.9);
    const w = 7 + 9 * rnd(i + 3 + (o.seed ?? 1));
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    g.quadraticCurveTo(c[0] + w * 1.2, c[1] + w * 0.4, a[0] + w, a[1] + 5);
    g.fill();
    const [u, v, z] = cut(s, r);
    pen(g, u, v, z, 5, t.line, 1);
  });
  for (const [a, c, b] of piece.lines ?? []) pen(g, a, c, b, 5, t.line, 0.6);
  // Shadow of the hair lying on top.
  for (const k of o.cast ?? []) {
    g.save();
    g.translate(8, 17);
    g.fillStyle = alpha(t.dark, 0.9);
    g.fill(new Path2D(trace(k).d));
    g.restore();
  }
  g.restore();
}
/** The ring of light: a band around the skull with uneven teeth, broken by the shadow. */
function halo(g: G, t: Tone, clip: Piece[], runs: [number, number][], lift = 0) {
  const area = new Path2D();
  for (const k of clip) area.addPath(new Path2D(trace(k).d + 'Z'));
  g.save();
  g.clip(area);
  g.fillStyle = t.lit;
  runs.forEach(([a, b], n) => {
    const m = Math.max(3, Math.round(Math.abs(b - a) / 15));
    const at = (x: number, r: number): P => {
      const y = -168 - lift + (x / 150) ** 2 * 74;
      return [x + (x / 210) * r, y + r * (1 - Math.abs(x) / 420)];
    };
    const up: P[] = [];
    const low: P[] = [];
    for (let i = 0; i <= m * 2; i++) {
      const u = i / (m * 2);
      const x = a + (b - a) * u;
      const swell = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6;
      const k = i % 2;
      up.push(at(x, -swell * (k ? 9 + 12 * rnd(i + n * 9) : 5)));
      low.push(at(x, swell * (k ? 12 + 34 * rnd(i * 3 + n * 5) : 7)));
    }
    g.beginPath();
    [...up, ...low.reverse()].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.fill();
  });
  g.restore();
}

/** Strands that leave the parting over the top of a smooth crown. */
function crown(g: G, main: Piece, t: Tone, [x, y]: P) {
  g.save();
  g.clip(new Path2D(trace(main).d + 'Z'));
  for (const [dx, top, end, w] of [
    [-150, -268, -112, 5],
    [-128, -250, -176, 4],
    [-84, -262, -214, 3.4],
    [66, -264, -216, 3.4],
    [116, -252, -178, 4],
    [148, -268, -104, 5],
  ]) {
    const k = Math.sign(dx);
    pen(g, [x + k * 8, y - 8], [x * 0.5 + dx * 0.72, top], [dx, end], w, t.line, 0.3);
  }
  g.restore();
}

/* ---------- fringes: same order as the 3D ones ---------- */
const FRINGE: { part: P; edge: (Bend | Tooth)[]; from?: P }[] = [
  // Revuelto: uneven locks, the longest one between the eyes.
  {
    part: [22, -236],
    edge: [
      [-122, 46, -101, -40, 0.12],
      [-86, 6, -72, -52, 0.1],
      [-30, 14, -34, -46, 0.16],
      [2, 58, 20, -62, 0.1],
      [30, -12, 44, -66, -0.06],
      [92, 6, 92, -44, -0.14],
      [122, 40, 134, -96, -0.12],
    ],
  },
  // Cortina: two wings that open from the parting.
  {
    part: [2, -240],
    edge: [
      [-140, 118, -112, 38, 0.16],
      [-106, 66, -84, -22, 0.16],
      [-74, -2, 2, -178, 0.2],
      [80, -6, 88, -26, -0.2],
      [108, 60, 114, 34, -0.16],
      [140, 112, 140, -96, -0.16],
    ],
  },
  // De lado: one sweep across the forehead.
  {
    part: [58, -232],
    edge: [
      [-138, 88, -112, 16, 0.18],
      [-108, 40, -82, -34, 0.2],
      [-70, 12, -44, -48, 0.2],
      [-24, -2, 54, -168, 0.2],
      [104, -8, 106, -36, -0.22],
      [136, 72, 140, -96, -0.16],
    ],
  },
  // Recto: a blunt line, opened in three places.
  {
    part: [6, -240],
    edge: [
      [-128, 44, -108, -8, 0.06],
      [-60, -4, 0.04],
      [-54, -40, -48, -2, 0.02],
      [6, 0, 0.04],
      [12, -46, 18, 0, 0.02],
      [66, -3, 0.04],
      [71, -36, 77, -4, 0.02],
      [108, -9, 0.03],
      [128, 42, 138, -96, -0.06],
    ],
  },
  // Sobre un ojo: a heavy curtain on one side.
  {
    part: [56, -236],
    edge: [
      [-140, 128, -114, 58, 0.16],
      [-104, 96, -78, 22, 0.18],
      [-44, 78, -36, -10, 0.2],
      [4, 28, 52, -160, 0.2],
      [98, -18, 104, -44, -0.2],
      [134, 66, 140, -96, -0.16],
    ],
  },
  // Corto: small points high on the forehead.
  {
    part: [30, -232],
    edge: [
      [-116, -18, -98, -72, 0.1],
      [-70, -34, -58, -82, 0.16],
      [-14, -26, -8, -84, 0.18],
      [36, -34, 44, -86, 0.14],
      [78, -44, 84, -78, 0.08],
      [116, -22, 132, -110, -0.1],
    ],
  },
];
function fringe(look: Look): Piece {
  const own = (CUTS[look.hair] ?? CUTS[0]).fringe;
  const f = FRINGE[look.fringe ?? own] ?? FRINGE[own];
  return {
    from: [-136, -100],
    edge: [...f.edge, [70, -222, -0.24], [-60, -224, -0.1], [-136, -100, -0.24]],
    to: f.part,
    reach: 0.78,
    open: 3,
  };
}

/** Shade the fringe casts on the forehead. */
export function castShadow(g: G, look: Look) {
  if ((CUTS[look.hair] ?? CUTS[0]).flow === 'back')
    return g.fill(
      new Path2D(
        'M-120 -40 C-100 -130 -60 -148 6 -126 C60 -146 100 -130 120 -40 L120 -200 L-120 -200Z',
      ),
    );
  g.save();
  g.translate(9, 18);
  g.fill(new Path2D(trace(fringe(look)).d));
  g.restore();
}

/* ---------- cuts ---------- */
/** Cropped sides: short strokes over a darker tone. */
function cropped(g: G, t: Tone) {
  for (const k of [-1, 1]) {
    g.save();
    g.scale(k, 1);
    cel(
      g,
      'M84 -196 C138 -186 146 -110 130 -20 L122 34 L108 22 C112 -30 108 -84 84 -130Z',
      t.dark,
      () => {
        for (let i = 0; i < 18; i++) {
          const [x, y] = [92 + rnd(i) * 44, -176 + i * 11];
          pen(g, [x, y], [x + 5, y + 14], [x + 4, y + 28], 3, i % 3 ? t.soft : t.line);
        }
      },
      3,
    );
    g.restore();
  }
}
/** Left side of a contour that is the reflection of its right side. */
function reflect(edge: (Bend | Tooth)[], from: P): (Bend | Tooth)[] {
  const start = (i: number): P => {
    const e = edge[i - 1];
    return !e ? from : e.length !== 5 ? [e[0], e[1]] : [e[2], e[3]];
  };
  return edge
    .map((e, i): Bend | Tooth => {
      const [x, y] = start(i);
      return e.length !== 5 ? [-x, y, e[2]] : [-e[0], e[1], -x, y, -e[4]];
    })
    .reverse();
}
const both = (from: P, edge: (Bend | Tooth)[]) => [...edge, ...reflect(edge, from)];

/** From the left temple over the forehead: every front mass starts like this. */
const LINE: Bend[] = [
  [0, -176, 0.16],
  [112, -56, 0.16],
];
const TEMPLE: P = [-112, -56];
const CROWN: P = [14, -238];
/** Strands that rise from the crown into the tips on top. */
const SWEPT: [P, P, P][] = [
  [
    [44, -226],
    [70, -262],
    [116, -272],
  ],
  [
    [16, -234],
    [-16, -276],
    [14, -304],
  ],
  [
    [-10, -232],
    [-62, -262],
    [-20, -290],
  ],
  [
    [-26, -230],
    [-86, -240],
    [-88, -276],
  ],
  [
    [-40, -222],
    [-128, -232],
    [-168, -120],
  ],
  [
    [-56, -206],
    [-128, -190],
    [-150, -90],
  ],
  [
    [66, -214],
    [140, -196],
    [164, -96],
  ],
];

interface Style {
  back?: Piece[];
  main: Piece;
  /** Loose masses over the main one, under the fringe. */
  over?: Piece[];
  crop?: boolean;
  /** Nothing falls on the forehead but these. */
  bare?: Piece[];
  light: [number, number][];
  lift?: number;
  /** The crown shows its strands. */
  smooth?: boolean;
}
const STYLES: Style[] = [
  // Despeinado: soft and wild, the tips flick out all around.
  {
    back: [
      {
        from: [-120, -60],
        edge: [
          [-138, 104, -96, 78, 0.1],
          [-84, 138, -52, 96, 0.1],
          [-18, 146, 14, 98, 0.06],
          [58, 142, 74, 92, -0.08],
          [130, 116, 120, -60, -0.1],
        ],
        to: [0, -100],
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        [104, 96, 124, 44, -0.04],
        [138, 126, 152, 34, -0.08],
        [196, 78, -0.08, 1],
        [178, -66, 0.1],
        [210, -56, -0.1, 1],
        [98, -248, 0.17],
        [134, -280, -0.1, 1],
        [0, -280, 0.13],
        [26, -318, -0.12, 1],
        [-92, -246, 0.15],
        [-84, -292, -0.12, 1],
        [-208, -66, 0.17],
        [-176, -66, -0.1, 1],
        [-214, 70, 0.1],
        [-154, 34, -0.12, 1],
        [-146, 122, -126, 44, 0.08],
        [-114, 84, -112, -56, 0.08],
      ],
      to: CROWN,
      reach: 0.5,
      lines: SWEPT,
    },
    light: [
      [-130, 26],
      [58, 104],
    ],
  },
  // Largo liso: a straight fall, cut in long blades.
  {
    smooth: true,
    back: [
      {
        from: [-120, -120],
        edge: [
          [-172, 160, 0.05],
          [-196, 560, 0.02],
          [-214, 716, -146, 640, 0.03],
          [-128, 764, -74, 668, 0.04],
          [-30, 790, 22, 676, 0.02],
          [70, 772, 104, 650, -0.02],
          [168, 748, 182, 610, -0.04],
          [218, 690, 190, 480, -0.03],
          [170, 160, 0.03],
          [120, -120, 0.05],
        ],
        to: [0, -160],
        reach: 0.8,
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        ...both(
          [112, -56],
          [
            [120, 60, -0.05],
            [106, 330, 128, 236, -0.03],
            [132, 466, 158, 330, -0.04],
            [186, 440, 178, 200, -0.03],
            [158, -80, 0.03],
            [104, -226, 0.16],
            [0, -270, 0.1],
          ],
        ),
      ],
      to: [2, -240],
      reach: 0.92,
      lines: [
        [
          [138, 180],
          [134, 20],
          [116, -110],
        ],
        [
          [-142, 200],
          [-138, 30],
          [-120, -110],
        ],
      ],
    },
    light: [
      [-132, -30],
      [40, 78],
      [92, 128],
    ],
  },
  // Corto: textured top thrown to one side over cropped temples.
  {
    crop: true,
    main: {
      from: [-116, -76],
      edge: [
        [0, -176, 0.16],
        [116, -78, 0.16],
        [146, -46, -0.02],
        [104, -244, 0.15],
        [146, -272, -0.1, 1],
        [4, -280, 0.13],
        [34, -318, -0.12, 1],
        [-88, -246, 0.15],
        [-78, -292, -0.12, 1],
        [-184, -106, 0.15],
        [-150, -108, -0.1, 1],
        [-148, -44, 0.04],
        [-116, -76, 0.1],
      ],
      to: [36, -232],
      reach: 0.55,
      lines: SWEPT,
    },
    light: [
      [-120, 34],
      [58, 92],
    ],
    lift: 14,
  },
  // Coleta alta.
  {
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        [122, 20, -0.04],
        [104, 236, 130, 90, -0.05],
        [136, 150, 142, -60, -0.05],
        [112, -226, 0.16],
        [66, -272, 0.06],
        [-6, -274, 0.08],
        [-142, -90, 0.24],
        [-140, 40, 0.02],
        [-146, 196, -124, 80, 0.04],
        [-112, 118, -112, -56, 0.05],
      ],
      to: [66, -268],
      lines: [
        [
          [-138, -50],
          [-126, -190],
          [40, -262],
        ],
        [
          [-128, -110],
          [-84, -214],
          [30, -258],
        ],
        [
          [132, -70],
          [138, -180],
          [84, -254],
        ],
        [
          [108, -110],
          [112, -190],
          [78, -252],
        ],
      ],
    },
    light: [
      [-124, 24],
      [84, 122],
    ],
    lift: 14,
  },
  // Hacia atras: combed up and back, two strands loose.
  {
    crop: true,
    main: {
      from: [-108, -104],
      edge: [
        [-60, -156, 0.02],
        [4, -136, -0.14],
        [66, -158, -0.06],
        [108, -108, 0.04],
        [142, -170, 0.06],
        [216, -214, 160, -226, -0.12],
        [250, -286, 158, -276, -0.12],
        [218, -352, 96, -316, -0.1],
        [96, -366, 20, -318, 0.02],
        [-40, -330, 0.06],
        [-136, -240, 0.16],
        [-108, -104, 0.16],
      ],
      to: [-40, -150],
      reach: 0.6,
      lines: [
        [
          [-92, -126],
          [-116, -236],
          [-22, -312],
        ],
        [
          [-60, -152],
          [-70, -250],
          [44, -308],
        ],
        [
          [-24, -142],
          [-20, -240],
          [104, -298],
        ],
        [
          [16, -140],
          [28, -224],
          [138, -268],
        ],
        [
          [58, -154],
          [74, -214],
          [150, -236],
        ],
      ],
    },
    bare: [
      {
        from: [-2, -150],
        edge: [
          [-44, -196, 0.2],
          [-70, 8, 14, -150, 0.26],
        ],
        to: [0, -160],
      },
      {
        from: [22, -150],
        edge: [
          [-4, -182, 0.2],
          [-24, -44, 32, -150, 0.22],
        ],
        to: [0, -160],
      },
    ],
    light: [
      [-104, -34],
      [-8, 60],
    ],
    lift: 58,
  },
  // Ondulado: heavy waves over the shoulders.
  {
    smooth: true,
    back: [
      {
        from: [-120, -140],
        edge: [
          [-196, 30, 0.14],
          [-190, 180, -0.12],
          [-252, 330, 0.16],
          [-226, 440, -0.12],
          [-280, 566, -178, 500, 0.12],
          [-164, 620, -92, 520, 0.14],
          [-40, 632, 24, 524, 0.12],
          [96, 626, 128, 514, -0.12],
          [214, 612, 206, 460, -0.14],
          [286, 520, 236, 380, -0.16],
          [250, 250, 0.16],
          [192, 130, -0.12],
          [196, 0, 0.16],
          [120, -140, 0.14],
        ],
        to: [0, -160],
        reach: 0.7,
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        ...both(
          [112, -56],
          [
            [126, 50, -0.12],
            [112, 150, 0.14],
            [150, 250, -0.14],
            [112, 372, 164, 290, -0.24],
            [190, 420, 208, 280, -0.2],
            [250, 330, 214, 196, -0.22],
            [184, 110, -0.14],
            [196, 0, 0.18],
            [164, -100, -0.02],
            [108, -236, 0.16],
            [0, -282, 0.1],
          ],
        ),
      ],
      to: [20, -240],
      reach: 0.8,
      lines: [
        [
          [158, 180],
          [128, 90],
          [162, -10],
        ],
        [
          [162, -10],
          [170, -110],
          [112, -190],
        ],
        [
          [-158, 180],
          [-128, 90],
          [-162, -10],
        ],
        [
          [-162, -10],
          [-172, -110],
          [-112, -190],
        ],
      ],
    },
    light: [
      [-140, 28],
      [84, 138],
    ],
  },
  // Bob: a clean bell turned in under the jaw.
  {
    smooth: true,
    back: [
      {
        from: [-130, -60],
        edge: [
          [-120, 150, 0.08],
          [120, 150, 0.05],
          [130, -60, 0.08],
        ],
        to: [0, -100],
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        ...both(
          [112, -56],
          [
            [118, 60, -0.04],
            [74, 178, 110, 160, -0.18],
            [92, 214, 146, 176, -0.24],
            [118, 226, 178, 120, -0.26],
            [168, -80, 0.08],
            [108, -232, 0.15],
            [0, -278, 0.1],
          ],
        ),
      ],
      to: [6, -240],
      reach: 0.84,
      lines: [
        [
          [158, 130],
          [166, -20],
          [120, -160],
        ],
        [
          [-160, 120],
          [-166, -30],
          [-118, -164],
        ],
      ],
    },
    light: [
      [-148, 56],
      [90, 146],
    ],
  },
  // Recogido: a loose bun, strands down the temples.
  {
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        [124, 40, -0.06],
        [96, 232, 132, 96, -0.1],
        [152, 168, 144, -50, -0.12],
        [116, -218, 0.18],
        [40, -270, 0.06],
        [-40, -268, 0.05],
        [-146, -80, 0.24],
        [-142, 40, 0],
        [-158, 206, -126, 90, 0.1],
        [-104, 150, -112, -56, 0.1],
      ],
      to: [16, -268],
      lines: [
        [
          [-140, -60],
          [-132, -190],
          [-14, -262],
        ],
        [
          [-124, -120],
          [-92, -210],
          [-4, -258],
        ],
        [
          [136, -70],
          [138, -184],
          [48, -258],
        ],
        [
          [112, -120],
          [106, -194],
          [40, -254],
        ],
      ],
    },
    light: [
      [-122, -50],
      [40, 116],
    ],
    lift: 12,
  },
  // Raya al medio: two wings to the ear, tips turned out.
  {
    smooth: true,
    back: [
      {
        from: [-120, -60],
        edge: [
          [-150, 122, -92, 92, 0.12],
          [-60, 150, -10, 104, 0.1],
          [66, 148, 92, 90, -0.1],
          [146, 120, 120, -60, -0.12],
        ],
        to: [0, -100],
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        ...both(
          [112, -56],
          [
            [108, 128, 132, 66, -0.02],
            [150, 146, 158, 44, -0.1],
            [200, 104, 168, -40, -0.13],
            [166, -110, 0.04],
            [104, -230, 0.15],
            [0, -272, 0.1],
          ],
        ),
      ],
      to: [2, -244],
      reach: 0.72,
    },
    light: [
      [-126, -34],
      [34, 70],
      [84, 122],
    ],
  },
  // Lobo: wild crown over a long nape.
  {
    back: [
      {
        from: [-120, -90],
        edge: [
          [-170, 60, 0.05],
          [-256, 172, -176, 156, 0.2],
          [-262, 292, -160, 246, 0.2],
          [-206, 398, -108, 300, 0.16],
          [-92, 424, -34, 312, 0.1],
          [18, 436, 58, 308, -0.02],
          [130, 412, 128, 280, -0.1],
          [228, 356, 170, 220, -0.18],
          [262, 226, 168, 60, -0.2],
          [120, -90, 0.05],
        ],
        to: [0, -140],
        reach: 0.7,
        back: true,
      },
    ],
    main: {
      from: TEMPLE,
      edge: [
        ...LINE,
        [96, 204, 126, 96, -0.04],
        [148, 244, 164, 70, -0.1],
        [240, 142, -0.1, 1],
        [188, -36, 0.1],
        [242, -14, -0.12, 1],
        [102, -252, 0.18],
        [148, -294, -0.1, 1],
        [2, -284, 0.13],
        [34, -336, -0.12, 1],
        [-96, -248, 0.15],
        [-90, -306, -0.12, 1],
        [-242, -36, 0.17],
        [-188, -40, -0.12, 1],
        [-254, 136, 0.1],
        [-164, 80, -0.14, 1],
        [-154, 240, -126, 98, 0.08],
        [-108, 170, -112, -56, 0.08],
      ],
      to: [20, -238],
      reach: 0.5,
      lines: SWEPT,
    },
    light: [
      [-134, 20],
      [70, 116],
    ],
  },
];
const styleOf = (look: Look) => STYLES[look.hair] ?? STYLES[0];

/** Hair behind the neck and shoulders. */
export function drawBack(g: G, look: Look) {
  const t = toneOf(look);
  const own = CUTS[look.hair] ?? CUTS[0];
  const s = styleOf(look);
  if (own.flow === 'fall') {
    // The skull itself, so no light shows between locks.
    g.fillStyle = t.dark;
    g.fill(new Path2D('M-116 -60 C-124 40 -96 96 -62 112 L62 112 C96 96 124 40 116 -60Z'));
  }
  s.back?.forEach((k, i) => ink(g, k, t, { seed: i }));
  if (own.flow !== 'tie') return;
  if (own.bun) return bun(g, look, t);
  // The tail swings to one side and falls in blades.
  const tail: Piece = {
    from: [44, -262],
    edge: [
      [112, -246, 0.02],
      [188, -120, -0.2],
      [176, 120, -0.06],
      [128, 356, 194, 236, 0.02],
      [186, 452, 236, 300, -0.02],
      [288, 418, 284, 210, -0.12],
      [356, 268, 310, 40, -0.18],
      [288, -230, 0.16],
      [150, -356, 0.2],
      [44, -262, 0.24],
    ],
    to: [150, -300],
    reach: 0.86,
    lines: [
      [
        [84, -270],
        [220, -330],
        [262, -120],
      ],
      [
        [92, -256],
        [206, -270],
        [222, -60],
      ],
    ],
  };
  ink(g, tail, t);
  g.save();
  g.clip(new Path2D(trace(tail).d));
  pen(g, [212, -286], [282, -206], [286, -70], 20, t.lit, 0);
  pen(g, [196, -262], [246, -196], [252, -96], 8, t.lit, 0);
  g.restore();
}
function bun(g: G, look: Look, t: Tone) {
  // Pin through the bun.
  pen(g, [-72, -376], [16, -316], [118, -246], 14, t.line, 1);
  pen(g, [-68, -373], [16, -316], [114, -249], 7, look.aura, 1);
  const knot: Piece = {
    from: [-34, -256],
    edge: [
      [68, -256, 0.1],
      [112, -318, 0.2],
      [146, -352, 88, -362, -0.14],
      [18, -398, 0.18],
      [-48, -412, -46, -368, 0.16],
      [-74, -300, 0.18],
      [-34, -256, 0.18],
    ],
    to: [20, -320],
    reach: 0.4,
    lines: [
      [
        [-62, -326],
        [-10, -396],
        [62, -350],
      ],
      [
        [62, -350],
        [92, -316],
        [44, -286],
      ],
      [
        [-54, -290],
        [-20, -350],
        [30, -330],
      ],
      [
        [30, -330],
        [50, -310],
        [14, -302],
      ],
    ],
  };
  ink(g, knot, t);
  pen(g, [-44, -346], [-10, -386], [34, -376], 13, t.lit, 0);
}
export function drawFront(g: G, look: Look) {
  const t = toneOf(look);
  const s = styleOf(look);
  const own = CUTS[look.hair] ?? CUTS[0];
  if (s.crop) cropped(g, t);
  const top = s.bare ? undefined : fringe(look);
  ink(g, s.main, t, { cast: top ? [top] : s.bare, seed: look.hair + 2 });
  if (top) {
    // The root has no line: it melts into the crown.
    ink(g, top, t, { seed: 4 });
  }
  if (top && s.smooth) crown(g, s.main, t, top.to);
  halo(g, t, top ? [s.main, top] : [s.main], s.light, s.lift);
  s.bare?.forEach((k) => ink(g, k, t));
  if (own.flow === 'tie' && !own.bun) {
    // Band of the tail.
    cel(g, 'M40 -290 L88 -298 L100 -248 L52 -238Z', look.aura, undefined, 4);
    pen(g, [48, -276], [70, -283], [94, -281], 6, mix(look.aura, '#ffffff', 0.6));
  }
}
