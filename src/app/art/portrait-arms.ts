import { ELEMENTS, elementOf } from '../core/elements';
import { ClassId, Item } from '../core/models';
import { paletteOf, Palette } from './gear';
import { alpha, blot, both, cel, dusk, edging, G, glow, INK, mix, P, pen, steel } from './ink';
import { element, emblem, gem, horn } from './portrait-gear';

/*
 * Weapons of the illustrated hunter. The grip is at the origin and the business end up.
 * Each class has three designs, one for each noun of data.ts, and every rank adds to them.
 */
const lampOf = (item: Item, c: Palette) => {
  const e = elementOf(item);
  return e ? ELEMENTS[e].color : c.glow;
};

/* ---------- blades ---------- */
/** Corner of an edge: [x in half widths, y along the blade, and the control point of a curve]. */
type Corner = [number, number, number?, number?];
interface Cut {
  right: Corner[];
  left: Corner[];
  /** Where both slopes meet. */
  ridge: number;
  curve: number;
  wide: number;
  long: number;
  guard: 'cross' | 'block' | 'disc' | 'none';
  /** Barbs on the back of the blade rather than on both sides. */
  back?: boolean;
  ring?: boolean;
}
const mirror = (l: Corner[]): Corner[] =>
  l.map(([x, t, a, b]) => (a === undefined ? [-x, t] : [-x, t, -a, b]));
const even = (l: Corner[], rest: Omit<Cut, 'right' | 'left' | 'ridge'>): Cut => ({
  right: l,
  left: mirror(l),
  ridge: 0,
  ...rest,
});
const CLAYMORE = even(
  [
    [0.95, 0],
    [0.85, 0.07],
    [2.1, 0.125],
    [0.95, 0.18],
    [0.84, 0.8],
    [0.62, 0.9],
    [0, 1],
  ],
  { curve: 0, wide: 1, long: 1, guard: 'cross' },
);
const CLEAVER: Cut = {
  right: [
    [0.9, 0],
    [1.05, 0.05],
    [1.75, 0.1],
    [1.85, 0.7, 1.75, 0.4],
    [1.4, 0.86, 1.86, 0.8],
  ],
  left: [
    [-0.9, 0],
    [-1.05, 0.05],
    [-1.2, 0.1],
    [-1.2, 0.8],
    [-0.9, 1],
  ],
  ridge: 0.75,
  curve: 0,
  wide: 1.12,
  long: 0.95,
  guard: 'block',
  back: true,
};
const ODACHI: Cut = {
  right: [
    [0.55, 0],
    [0.62, 0.5, 0.66, 0.25],
    [0.5, 0.86],
    [-0.1, 1, 0.34, 0.95],
  ],
  left: [
    [-0.55, 0],
    [-0.58, 0.5, -0.6, 0.25],
    [-0.55, 0.88],
    [-0.1, 1, -0.42, 0.96],
  ],
  ridge: -0.12,
  curve: 130,
  wide: 0.86,
  long: 1.04,
  guard: 'disc',
  back: true,
};
const LEAF = even(
  [
    [0.8, 0],
    [0.55, 0.12],
    [1.15, 0.52, 0.72, 0.3],
    [0, 1, 0.95, 0.76],
  ],
  { curve: 0, wide: 1.05, long: 1, guard: 'cross' },
);
const FANG: Cut = {
  right: [
    [0.8, 0],
    [0.95, 0.4, 1.05, 0.2],
    [0.2, 1, 0.8, 0.78],
  ],
  left: [
    [-0.8, 0],
    [-1.2, 0.12],
    [-0.95, 0.2],
    [-1.3, 0.3],
    [-1, 0.38],
    [0.2, 1, -0.7, 0.8],
  ],
  ridge: 0.1,
  curve: 190,
  wide: 1.15,
  long: 0.95,
  guard: 'none',
  ring: true,
};
const KUKRI: Cut = {
  right: [
    [0.6, 0],
    [0.5, 0.2],
    [2.3, 0.62, 0.9, 0.42],
    [2.5, 0.8, 2.7, 0.72],
    [1.1, 1, 2, 0.95],
  ],
  left: [
    [-0.7, 0],
    [-1, 0.24],
    [0.1, 0.52, -0.9, 0.42],
    [1.1, 1, 0.55, 0.72],
  ],
  ridge: 0.45,
  curve: 0,
  wide: 1.1,
  long: 0.98,
  guard: 'block',
  back: true,
};
const CUTS: Partial<Record<ClassId, [Cut, Cut, Cut]>> = {
  guerrero: [CLAYMORE, CLEAVER, ODACHI],
  asesino: [LEAF, FANG, KUKRI],
  tanque: [
    { ...LEAF, wide: 1.25 },
    { ...CLEAVER, wide: 0.85 },
    { ...CLAYMORE, wide: 0.95 },
  ],
};

function blade(g: G, cut: Cut, L: number, w: number, span: number, grip: number, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const e = elementOf(item);
  const fire = lampOf(item, c);
  const at = (x: number, t: number): P => [cut.curve * t * t * (L / 760) + x * w, -46 - L * t];
  const run = (l: Corner[]) =>
    l
      .map(([x, t, a, b]) =>
        a === undefined
          ? `L${at(x, t).join(' ')}`
          : `Q${at(a, b!).join(' ')} ${at(x, t).join(' ')}`,
      )
      .join(' ');
  // Down the left side the control points belong to the next corner.
  const down = cut.left
    .map((p, i, l): Corner => {
      const next = l[i + 1];
      return next?.[2] === undefined ? [p[0], p[1]] : [p[0], p[1], next[2], next[3]];
    })
    .reverse();
  const form = `${run(cut.right)} ${run(down)}Z`.replace('L', 'M');
  const tip = cut.right[cut.right.length - 1];
  const spine = (t: number, x = cut.ridge) => at(x + (tip[0] - x) * Math.max(0, t - 0.7) * 3.3, t);

  // Fins of the high ranks, behind the blade.
  // Short blades carry fewer.
  const n = Math.max(0, L < 560 ? r - 3 : r - 1);
  for (let i = 0; i < n; i++) {
    const t = 0.1 + i * (cut.back ? 0.15 : 0.1);
    const lit = r === 5 && i % 2 === 0;
    for (const s of cut.back ? [-1] : [-1, 1]) {
      const [x, y] = at(s * 0.7, t);
      horn(
        g,
        [x, y],
        [x + s * w * 1.1, y - L * 0.02],
        [x + s * w * (1.7 - i * 0.12), y - L * 0.15],
        w * 0.62,
        lit ? fire : i % 2 ? c.plate : c.trim,
        lit,
      );
    }
  }
  const [x0] = at(-1.2, 0.5);
  const [x1] = at(1.2, 0.5);
  const light = g.createLinearGradient(x0, 0, x1, 0);
  light.addColorStop(0, mix(c.steel, '#ffffff', 0.55));
  light.addColorStop(1, mix(c.steel, '#ffffff', 0.05));
  glow(g, fire, e || r >= 4 ? 40 : 0, () =>
    cel(
      g,
      form,
      light,
      () => {
        // The slope away from the light, and a bright edge.
        const line = [0, 0.25, 0.5, 0.7, 0.85, 1].map((t) => spine(t));
        blot(
          g,
          `M${line.map((p) => p.join(' ')).join('L')} L${at(4, 1).join(' ')} L${at(4, 0).join(' ')}Z`,
          dusk(c.steel, 0.34),
        );
        for (const t of [0.24, 0.52, 0.78]) {
          const [x, y] = at(cut.ridge, t);
          const q = w * 2;
          blot(
            g,
            `M${x - q} ${y + w} L${x + q} ${y - w * 1.7} l0 ${w * 0.6} L${x - q} ${y + w * 1.6}Z`,
            'rgba(255,255,255,.34)',
          );
        }
        const p = new Path2D(form);
        g.strokeStyle = alpha(mix(c.steel, '#ffffff', 0.75), 0.75);
        g.lineWidth = w * 0.26;
        g.stroke(p);
      },
      5,
    ),
  );
  // Channel down the middle: dark first, lit from rank C.
  const vein = (k: number, col: string) =>
    pen(g, spine(0.06), spine(0.4), spine(0.82), w * k, col, 0.7);
  vein(0.62, dusk(c.steel, 0.62));
  if (r >= 2 || e) glow(g, fire, 18, () => vein(0.36, mix(fire, '#ffffff', 0.3)));
  if (r >= 1) emblem(g, item, ...at(cut.ridge, 0.13), w * 0.62, r >= 2 ? fire : c.trim, r >= 2);
  if (r >= 5)
    for (const [x, t] of [
      [2.3, 0.62],
      [-2.1, 0.74],
      [1.7, 0.92],
      [-1.4, 1.04],
    ] as P[])
      gem(g, ...at(x, t), w * 0.24, w * 0.55, fire, 20);
  if (e) element(g, e, 46 + L * 0.12, 46 + L * 0.92, w * (cut.back ? 1.3 : 1));

  // Grip and pommel.
  cel(
    g,
    `M-14 -40 L14 -40 L16 ${grip * 0.5} L13 ${grip} L-13 ${grip} L-16 ${grip * 0.5}Z`,
    mix(c.dark, '#1b1822', 0.3),
    () => {
      for (let y = -30; y < grip; y += 26)
        pen(g, [-17, y + 12], [0, y + 8], [17, y - 4], 8, r ? c.cloth : c.trim, 1);
    },
  );
  if (cut.ring) {
    const p = new Path2D();
    p.arc(0, grip + 22, 24, 0, 7);
    g.strokeStyle = INK;
    g.lineWidth = 19;
    g.stroke(p);
    g.strokeStyle = c.trim;
    g.lineWidth = 11;
    g.stroke(p);
  } else {
    for (const s of r >= 3 ? [-1, 1] : [])
      horn(g, [0, grip], [s * 26, grip + 8], [s * 30, grip + 42], 16, c.trim);
    if (r >= 2) gem(g, 0, grip + 16, 18, 27, fire, 22);
    else
      cel(
        g,
        `M0 ${grip - 8} L20 ${grip + 12} L0 ${grip + 34} L-20 ${grip + 12}Z`,
        steel(g, -18, grip, 18, grip + 30, c.trim),
      );
  }
  // Guard.
  if (cut.guard === 'disc') {
    const n = 6;
    if (r >= 2)
      for (let i = 0; i < n; i++) {
        const s = i < n / 2 ? -1 : 1;
        const q = (i % (n / 2)) - 1;
        horn(
          g,
          [s * span * 0.4, -42],
          [s * span * 0.8, -42 + q * 10],
          [s * span * 1.02, -46 + q * 38],
          20,
          c.plate,
        );
      }
    cel(
      g,
      `M${-span * 0.72} -42 C${-span * 0.72} -66 ${span * 0.72} -66 ${span * 0.72} -42 C${span * 0.72} -18 ${-span * 0.72} -18 ${-span * 0.72} -42Z`,
      steel(g, -span * 0.7, -60, span * 0.7, -20, c.trim),
    );
    cel(g, `M${-w * 0.7} -74 L${w * 0.7} -74 L${w * 0.62} -46 L${-w * 0.62} -46Z`, c.plate);
  } else if (cut.guard === 'block') {
    both(g, () => {
      if (r >= 1)
        horn(g, [-span * 0.6, -44], [-span * 1.05, -40], [-span * 1.1, -92 - r * 7], 28, c.trim);
      if (r >= 3) horn(g, [-span * 0.6, -36], [-span * 0.95, -22], [-span * 0.95, 22], 22, c.plate);
    });
    cel(
      g,
      `M${-span * 0.86} -62 L${span * 0.86} -62 L${span * 0.7} -26 L${span * 0.22} -14 L${-span * 0.22} -14 L${-span * 0.7} -26Z`,
      steel(g, -span * 0.8, -62, span * 0.8, -14, c.plate),
    );
    edging(g, `M${-span * 0.86} -62 L${span * 0.86} -62`, 7, c.trim);
  } else if (cut.guard === 'cross')
    for (const s of [-1, 1]) {
      if (r >= 2) horn(g, [0, -34], [s * span * 0.6, -26], [s * span * 0.8, 26], 22, c.plate);
      horn(
        g,
        [0, -48],
        [s * span * 0.9, -30],
        [s * span * 1.06, -56 - (r >= 2 ? 70 : r ? 34 : 6)],
        36,
        c.trim,
      );
    }
  else
    cel(
      g,
      `M${-w} -62 L${w} -62 L${w * 0.7} -30 L${-w * 0.7} -30Z`,
      steel(g, -w, -60, w, -30, c.trim),
    );
  if (cut.guard !== 'none') {
    if (r) gem(g, 0, -42, 16, 25, fire, 18);
    else cel(g, 'M0 -64 L15 -42 L0 -20 L-15 -42Z', steel(g, -14, -60, 14, -30, c.plate));
  }
}
/** `long`: length of a greatsword that has to reach the ground. */
export function sword(g: G, cls: ClassId, item: Item, long?: number) {
  const big = 1 + item.rank * 0.05;
  const cut = CUTS[cls]![item.variant % 3];
  const [L, w, span, grip] =
    cls === 'guerrero'
      ? [long ?? 760 * big, 46, 112, 150]
      : cls === 'tanque'
        ? [600 * big, 38, 80, 84]
        : [400 * big, 31, 58, 74];
  // A sword resting on the ground keeps its length whatever the design.
  blade(g, cut, L * (long ? 1 : cut.long), w * cut.wide * big, span * big, grip, item);
}

/* ---------- shields: round, tower and kite ---------- */
const SHAPES: ((k: number) => string)[] = [
  (k) => {
    const q = 268 * k;
    return `M${-q} 0 A${q} ${q} 0 1 1 ${q} 0 A${q} ${q} 0 1 1 ${-q} 0Z`;
  },
  (k) => {
    const p = (x: number, y: number) => `${x * k} ${y * k}`;
    return `M${p(-196, -300)} L${p(-120, -318)} L${p(0, -372)} L${p(120, -318)} L${p(196, -300)} L${p(210, 0)} L${p(190, 296)} L${p(0, 376)} L${p(-190, 296)} L${p(-210, 0)}Z`;
  },
  (k) => {
    const p = (x: number, y: number) => `${x * k} ${y * k - 6}`;
    return `M${p(0, -262)} L${p(136, -336)} L${p(238, -218)} C${p(230, 40)} ${p(146, 240)} ${p(0, 386)} C${p(-146, 240)} ${p(-230, 40)} ${p(-238, -218)} L${p(-136, -336)}Z`;
  },
];
export function shield(g: G, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const e = elementOf(item);
  const lamp = lampOf(item, c);
  const shape = SHAPES[v];
  // What sticks out from behind.
  if (v === 0) {
    const n = r >= 2 ? 8 + r * 2 : 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const L = 300 + (i % 2 ? 34 : 60) + r * 5;
      const lit = r === 5 && i % 2 === 0;
      horn(g, [x * 240, y * 240], [x * 280, y * 280], [x * L, y * L], 44, lit ? lamp : c.trim, lit);
    }
  } else
    both(g, () => {
      for (let i = 0; i < Math.max(0, r - 1); i++) {
        const y = -190 + i * 110;
        const up = v === 1 ? 60 : 110;
        const lit = r === 5 && i % 2 === 0;
        horn(
          g,
          [-180 + (v === 2 ? i * 18 : 0), y],
          [-268, y - 20],
          [-292 - r * 4, y - up],
          38,
          lit ? lamp : c.trim,
          lit,
        );
      }
      if (v === 1 && r >= 3) horn(g, [-110, -300], [-128, -370], [-96, -430], 34, c.plate);
    });
  cel(g, shape(1), steel(g, -220, -320, 200, 330, c.trim), undefined, 6);
  cel(g, shape(0.87), steel(g, -190, -280, 190, 300, c.plate), () => {
    blot(g, 'M0 -400 L300 -400 L300 400 L0 400Z', alpha(dusk(c.plate, 0.6), 0.55));
    if (v === 0) {
      // Rays from the boss.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        const [x, y] = [Math.cos(a) * 250, Math.sin(a) * 250];
        blot(
          g,
          `M0 0 L${x - y * 0.12} ${y + x * 0.12} L${x + y * 0.12} ${y - x * 0.12}Z`,
          mix(c.cloth, c.plate, 0.25),
        );
      }
    } else if (v === 1) blot(g, 'M-62 -400 L62 -400 L62 400 L-62 400Z', mix(c.cloth, c.plate, 0.2));
    else {
      blot(
        g,
        'M-260 -400 L0 -120 L260 -400 L260 -210 L0 70 L-260 -210Z',
        mix(c.cloth, c.plate, 0.2),
      );
    }
    blot(g, 'M-190 -40 L-30 -290 L18 -290 L-190 34Z', 'rgba(255,255,255,.22)');
  });
  if (v === 0) {
    const p = new Path2D(shape(0.52));
    g.strokeStyle = INK;
    g.lineWidth = 24;
    g.stroke(p);
    g.strokeStyle = r >= 3 ? lamp : c.trim;
    g.lineWidth = 14;
    if (r >= 3) glow(g, lamp, 20, () => g.stroke(p));
    else g.stroke(p);
  } else if (v === 1) {
    for (const y of [-190, 170]) edging(g, `M-178 ${y} L0 ${y + 24} L178 ${y}`, 17, c.trim);
    if (r >= 3)
      both(g, () =>
        glow(g, lamp, 20, () => pen(g, [-124, -160], [-124, 0], [-124, 160], 13, lamp)),
      );
  } else {
    both(g, () => {
      if (r >= 1) horn(g, [-22, 10], [-150, -30], [-172, -196], 44, c.trim);
      if (r >= 3) glow(g, lamp, 20, () => pen(g, [-176, -120], [-150, 90], [-20, 286], 12, lamp));
    });
  }
  // Rivets on the rim.
  if (v !== 2)
    both(g, () => {
      for (const y of [-200, -70, 70, 200]) {
        const x = v ? -192 : -Math.sqrt(251 * 251 - y * y);
        cel(
          g,
          `M${x - 9} ${y} L${x} ${y - 9} L${x + 9} ${y} L${x} ${y + 9}Z`,
          mix(c.trim, '#ffffff', 0.5),
          undefined,
          3,
        );
      }
    });
  emblem(g, item, 0, -14, v === 0 ? 96 : 112, r >= 2 || e ? lamp : c.trim, r >= 2 || !!e);
}

/* ---------- bows: hunting bow, longbow and recurve ---------- */
export function bow(g: G, item: Item) {
  const e = elementOf(item);
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const fire = lampOf(item, c);
  const L = [500, 580, 440][v] * (1 + r * 0.05);
  const cord = [92, 118, 104][v];
  const wood = r ? c.plate : v === 1 ? '#7a4b2a' : v ? '#5b3a24' : '#94653a';
  g.strokeStyle = r >= 2 || e ? mix(fire, '#ffffff', 0.4) : '#f4f2ea';
  g.lineWidth = 6;
  g.stroke(new Path2D(`M${cord} ${-L * 0.985} L${cord} ${L * 0.985}`));
  for (const s of [-1, 1]) {
    const p = (x: number, t: number) => `${x} ${s * L * t}`;
    const at = (x: number, t: number): P => [x, s * L * t];
    if (v === 0) {
      for (let i = 0; i < Math.max(0, r - 1); i++)
        horn(
          g,
          at(-84 + i * 22, 0.42 + i * 0.13),
          at(-138 + i * 20, 0.46 + i * 0.13),
          at(-140 + i * 34, 0.64 + i * 0.13),
          30,
          r === 5 && !i ? fire : c.trim,
          r === 5 && !i,
        );
      cel(
        g,
        `M-22 0 C${p(-46, 0.2)} ${p(-132, 0.36)} ${p(-94, 0.6)} C${p(-58, 0.8)} ${p(28, 0.86)} ${p(104, 1)} C${p(46, 0.76)} ${p(-18, 0.72)} ${p(-42, 0.54)} C${p(-62, 0.38)} ${p(0, 0.2)} 22 0Z`,
        steel(g, -110, 0, 60, s * L * 0.7, wood),
      );
    } else if (v === 1) {
      // One long arch, with feathers of metal by the grip.
      for (let i = 0; i < 1 + r; i++)
        horn(
          g,
          at(-28 - i * 5, 0.1 + i * 0.05),
          at(-120 - i * 6, 0.12 + i * 0.05),
          at(-132 - i * 12, 0.3 + i * 0.065),
          28,
          i % 2 ? c.plate : c.trim,
        );
      cel(
        g,
        `M-26 0 C${p(-96, 0.34)} ${p(-46, 0.72)} ${p(118, 1)} L${p(150, 0.975)} C${p(20, 0.72)} ${p(-34, 0.36)} 24 0Z`,
        steel(g, -110, 0, 90, s * L * 0.8, wood),
      );
      if (r >= 3)
        horn(g, at(108, 0.96), at(170, 0.98), at(196, 0.84), 28, r === 5 ? fire : c.trim, r === 5);
    } else {
      // Limbs forged as blades, folded back on themselves.
      if (r >= 2)
        for (let i = 0; i < r - 1; i++)
          horn(
            g,
            at(-150 + i * 26, 0.3 + i * 0.12),
            at(-200 + i * 26, 0.36 + i * 0.12),
            at(-196 + i * 40, 0.56 + i * 0.13),
            28,
            r === 5 && !(i % 2) ? fire : c.trim,
            r === 5 && !(i % 2),
          );
      cel(
        g,
        `M-30 0 L${p(-150, 0.2)} L${p(-184, 0.42)} C${p(-140, 0.76)} ${p(-20, 0.98)} ${p(150, 0.86)} L${p(196, 1.06)} C${p(150, 1.02)} ${p(130, 0.98)} ${p(104, 1)} C${p(-20, 1.08)} ${p(-80, 0.66)} ${p(-104, 0.42)} L${p(-88, 0.26)} L26 0Z`,
        steel(g, -180, 0, 80, s * L * 0.9, wood),
      );
      edging(
        g,
        `M${p(-150, 0.2)} L${p(-184, 0.42)} C${p(-140, 0.76)} ${p(-20, 0.98)} ${p(150, 0.86)}`,
        7,
        c.trim,
      );
    }
    if (r >= 1) {
      const [a, m, b]: P[] = [
        [at(-22, 0.12), at(-104, 0.42), at(-30, 0.72)],
        [at(-24, 0.1), at(-56, 0.42), at(40, 0.8)],
        [at(-70, 0.14), at(-150, 0.46), at(-30, 0.84)],
      ][v];
      if (r >= 2) glow(g, fire, 18, () => pen(g, a, m, b, 12, mix(fire, '#ffffff', 0.2)));
      else pen(g, a, m, b, 9, c.trim);
    }
    // Horn tips.
    if (v < 2)
      cel(
        g,
        `M${p(cord - 16, 0.94)} L${p(cord + 20, 0.93)} L${p(cord + 34, 1.05)} L${p(cord - 2, 1.02)}Z`,
        c.trim,
      );
  }
  if (e) {
    g.save();
    g.translate(-66, 0);
    element(g, e, L * 0.2, L * 0.8, 20);
    g.scale(1, -1);
    element(g, e, L * 0.2, L * 0.8, 20);
    g.restore();
  }
  cel(g, 'M-28 -68 L22 -68 L26 0 L22 68 L-28 68 L-22 0Z', mix(c.dark, '#1b1822', 0.2), () => {
    for (let y = -66; y < 66; y += 24)
      pen(g, [-30, y + 10], [0, y + 4], [28, y - 6], 8, r ? c.cloth : c.trim, 1);
  });
  for (const y of [-68, 68]) edging(g, `M-32 ${y} L26 ${y}`, 9, c.trim);
  if (r) emblem(g, item, -4, 0, 27, r >= 2 ? fire : c.trim, r >= 2);
}

/* ---------- staffs and sceptres ---------- */
/** `foot` is where the shaft ends, below the grip. */
export function staff(g: G, cls: ClassId, item: Item, foot = 700) {
  const e = elementOf(item);
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const mage = cls === 'mago';
  const fire = lampOf(item, c);
  const y = mage ? -820 : -700;
  const wood = r >= 2 ? c.dark : ['#7d5434', '#5d4a44', '#6d5a34'][v];
  const neck = y + (mage ? 100 : v === 1 ? 120 : 80);
  cel(
    g,
    `M-15 ${foot} L-18 ${neck} L18 ${neck} L15 ${foot}Z`,
    steel(g, -18, 0, 18, 0, wood),
    () => {
      for (let q = -60; q < 60; q += 26)
        pen(g, [-20, q + 12], [0, q + 8], [20, q - 4], 8, c.trim, 1);
      // A ribbon of the cloth climbs up to the head.
      if (r >= 1)
        for (let q = neck + 40; q < neck + 260; q += 44)
          pen(g, [-20, q + 20], [0, q + 12], [20, q - 10], 10, c.cloth, 1);
    },
  );
  cel(
    g,
    `M0 ${foot - 40} L22 ${foot} L0 ${foot + 100} L-22 ${foot}Z`,
    steel(g, -20, foot - 40, 20, foot + 80, c.trim),
  );
  const orb = (x: number, q: number, R: number) =>
    glow(g, fire, 60, () =>
      cel(
        g,
        `M${x - R} ${q} A${R} ${R} 0 1 1 ${x + R} ${q} A${R} ${R} 0 1 1 ${x - R} ${q}Z`,
        fire,
        () => {
          blot(
            g,
            `M${x - R * 1.2} ${q + R * 0.4} C${x - R * 0.3} ${q + R * 0.8} ${x + R * 0.6} ${q + R * 0.5} ${x + R * 1.2} ${q - R * 0.3} L${x + R * 1.2} ${q + R * 1.2} L${x - R * 1.2} ${q + R * 1.2}Z`,
            dusk(fire, 0.25),
          );
          blot(
            g,
            `M${x - R * 0.7} ${q - R * 0.2} C${x - R * 0.55} ${q - R * 0.7} ${x - R * 0.1} ${q - R * 0.85} ${x + R * 0.15} ${q - R * 0.8} C${x - R * 0.2} ${q - R * 0.6} ${x - R * 0.4} ${q - R * 0.3} ${x - R * 0.5} ${q}Z`,
            '#ffffff',
          );
        },
      ),
    );
  if (mage && v === 0) {
    // A flame of metal closed around the stone.
    for (const s of [-1, 1]) {
      for (let i = 0; i < Math.max(0, r - 1); i++)
        horn(
          g,
          [s * 104, y + 50 - i * 60],
          [s * 168, y + 20 - i * 60],
          [s * (190 - i * 10), y - 74 - i * 64],
          30,
          r === 5 && i % 2 ? fire : c.plate,
          r === 5 && i % 2 > 0,
        );
      horn(g, [0, y + 170], [s * 232, y + 40], [s * 30, y - 214 - r * 14], 54, r ? c.trim : wood);
    }
    gem(g, 0, y - 10, 56, 96, fire, 70);
  } else if (mage && v === 1) {
    // Crescent moon with a star inside and crystals hanging from the tips.
    const R = 150 + r * 7;
    const k = R / 150;
    for (const s of [-1, 1]) {
      const x = s * 118 * k;
      g.strokeStyle = c.trim;
      g.lineWidth = 6;
      g.stroke(new Path2D(`M${x} ${y - 40} L${x} ${y + 96}`));
      gem(g, x, y + 112, 17, 34, fire, 24);
      if (r >= 3)
        horn(g, [s * 110 * k, y + 60], [s * 200 * k, y + 60], [s * 214 * k, y - 60], 30, c.plate);
    }
    cel(
      g,
      `M${-120 * k} ${y - 120 * k} C${-210 * k} ${y + 60 * k} ${-90 * k} ${y + 150 * k} 0 ${y + 150 * k} C${90 * k} ${y + 150 * k} ${210 * k} ${y + 60 * k} ${120 * k} ${y - 120 * k} C${130 * k} ${y + 20 * k} ${70 * k} ${y + 74 * k} 0 ${y + 74 * k} C${-70 * k} ${y + 74 * k} ${-130 * k} ${y + 20 * k} ${-120 * k} ${y - 120 * k}Z`,
      steel(g, -150, y - 120, 150, y + 150, r ? c.trim : c.plate),
    );
    glow(g, fire, 60, () => {
      g.save();
      g.translate(0, y - 26);
      const q = 1.25 + r * 0.09;
      g.scale(q, q);
      cel(g, 'M0 -72 L16 -18 L62 0 L16 18 L0 72 L-16 18 L-62 0 L-16 -18Z', fire, () => {
        blot(g, 'M0 -72 L0 0 L-62 0 L-16 -18Z', mix(fire, '#ffffff', 0.75));
        blot(g, 'M0 72 L0 0 L62 0 L16 18Z', dusk(fire, 0.25));
      });
      g.restore();
    });
    if (r >= 1) emblem(g, item, 0, y + 112 * k, 26, c.plate);
  } else if (mage) {
    // Living wood: roots that twist and close on an orb.
    const bark = r >= 3 ? c.plate : r ? mix(c.plate, '#6d4a30', 0.4) : '#7d5a38';
    horn(g, [14, y + 190], [150, y + 150], [178, y + 20 - r * 8], 36, bark);
    horn(g, [-10, y + 190], [-90, y + 170], [-150, y + 70], 30, bark);
    if (r >= 2)
      horn(
        g,
        [120, y + 110],
        [220, y + 60],
        [236, y - 60 - r * 10],
        30,
        r === 5 ? fire : c.trim,
        r === 5,
      );
    horn(g, [0, y + 170], [180, y + 10], [40, y - 170 - r * 14], 50, bark);
    orb(0, y, 74);
    horn(g, [0, y + 170], [-214, y + 30], [-60, y - 130 - r * 12], 58, bark);
    horn(g, [0, y + 150], [-30, y + 60], [-2, y + 26], 34, r ? c.trim : bark);
    if (r >= 2)
      for (const q of [90, 130])
        pen(g, [-60, y + q], [0, y + q + 26], [60, y + q - 6], 15, c.trim, 0.8);
  } else if (v === 0) {
    // Wings open around the light.
    both(g, () => {
      const n = 3 + (r >> 1);
      for (let i = n - 1; i >= 0; i--) {
        const L = 150 + r * 16 - i * 22;
        horn(
          g,
          [-28, y + 66 + i * 14],
          [-90 - L * 0.5, y + 74 + i * 20],
          [-44 - L, y - 40 - L * 0.36 + i * 52],
          38,
          i % 2 ? c.plate : c.trim,
        );
      }
    });
    if (r >= 3)
      glow(g, fire, 26, () => {
        const p = new Path2D();
        p.ellipse(0, y - 132, 82, 20, 0, 0, 7);
        g.strokeStyle = mix(fire, '#ffffff', 0.4);
        g.lineWidth = 11;
        g.stroke(p);
      });
    gem(g, 0, y - 6, 54, 92, fire, 70);
    emblem(g, item, 0, y + 92, 30, c.trim);
  } else if (v === 1) {
    // The sun: a ring with rays that never stops burning.
    const n = 8 + r * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      const L = (i % 2 ? 50 : 84) + r * 11;
      const lit = i % 2 > 0 && r >= 2;
      horn(
        g,
        [cx * 118, y + cy * 118],
        [cx * (120 + L / 2) - cy * 14, y + cy * (120 + L / 2) + cx * 14],
        [cx * (120 + L), y + cy * (120 + L)],
        36,
        lit ? fire : i % 2 ? c.plate : c.trim,
        lit,
      );
    }
    const ring = new Path2D();
    ring.arc(0, y, 122, 0, 7);
    g.strokeStyle = INK;
    g.lineWidth = 36;
    g.stroke(ring);
    g.strokeStyle = steel(g, -120, y - 120, 120, y + 120, r ? c.trim : c.plate);
    g.lineWidth = 27;
    g.stroke(ring);
    orb(0, y, 66);
    emblem(g, item, 2, y + 2, 32, mix(fire, '#ffffff', 0.72));
  } else {
    // Shepherd's crook with a lantern.
    const hook = new Path2D(
      `M0 ${y + 130} C-10 ${y + 20} -130 ${y - 20} -116 ${y - 130} C-104 ${y - 236} 60 ${y - 250} 104 ${y - 150} C134 ${y - 76} 84 ${y - 30} 44 ${y - 52}`,
    );
    for (let i = 0; i < Math.max(0, r - 1); i++)
      horn(
        g,
        [-108 + i * 34, y - 150 - i * 34],
        [-170 + i * 36, y - 180 - i * 44],
        [-176 + i * 52, y - 250 - i * 34],
        34,
        r === 5 && i % 2 === 0 ? fire : c.plate,
        r === 5 && i % 2 === 0,
      );
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 50;
    g.stroke(hook);
    g.strokeStyle = r ? c.trim : wood;
    g.lineWidth = 41;
    g.stroke(hook);
    g.strokeStyle = alpha('#ffffff', 0.4);
    g.lineWidth = 9;
    g.save();
    g.translate(-8, -8);
    g.stroke(hook);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.stroke(new Path2D(`M42 ${y - 50} L42 ${y - 6}`));
    gem(g, 42, y + 52, 40, 60, fire, 60);
    cel(g, `M6 ${y + 12} L42 ${y - 18} L78 ${y + 12}Z`, steel(g, 6, y - 18, 78, y + 12, c.trim));
    cel(
      g,
      `M14 ${y + 96} L70 ${y + 96} L58 ${y + 118} L26 ${y + 118}Z`,
      steel(g, 14, y + 96, 70, y + 118, c.trim),
    );
    if (r >= 1) emblem(g, item, 0, y + 170, 28, r >= 2 ? fire : c.trim, r >= 2);
  }
  if (e) {
    g.save();
    g.translate(0, y + 130);
    element(g, e, 0, 300, 90);
    g.restore();
  }
}
