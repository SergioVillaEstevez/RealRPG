import { ClassId, Item } from '../core/models';
import { paletteOf } from './gear';
import { cel, dusk, edging, G, glow, INK, light, mix, P, pen, rnd, steel } from './ink';
import { shade } from './kit';
import { emblem, gem, horn } from './portrait-gear';
import { along, angleOf, between, curve, Pose, step, tube } from './portrait-pose';

/*
 * Body and clothes of the illustrated hunter: slim, coat open in the wind, any stance.
 * Everything is drawn on a sheet of 740 x 980 whose axis is x = 318; `Sheet` takes it to
 * the units of the figure and, for women, narrows shoulders and waist on the way.
 */
const HER: P[] = [
  [130, 0.9],
  [175, 0.8],
  [260, 0.78],
  [335, 0.74],
  [425, 0.98],
  [560, 1],
  [860, 0.88],
];
type Fold = [number, number, number, number, number, number, number];
export class Sheet {
  constructor(
    readonly g: G,
    readonly girl: boolean,
    /** Lean of the trunk: everything above the hips turns with it. */
    readonly lean = 0,
  ) {}
  /** Limbs already know where they are: neither narrowed nor leaned. */
  private plain = false;
  loose(f: () => void) {
    const was = this.plain;
    this.plain = true;
    f();
    this.plain = was;
  }
  /** Where a point of the trunk ends up on the sheet. */
  put(x: number, y: number): P {
    const [a, b] = this.at(x, y);
    return [a / 2.9 + 318, (b - 155) / 2.9];
  }
  /** Draws something made around `from` at another place, turned and maybe mirrored. */
  place(to: P, turn: number, from: P, f: () => void, sx = 1, sy = 1) {
    const { g } = this;
    this.loose(() => {
      g.save();
      g.translate(...this.at(...to));
      g.rotate(turn);
      g.scale(sx, sy);
      const [x, y] = this.at(...from);
      g.translate(-x, -y);
      f();
      g.restore();
    });
  }
  at(x: number, y: number): P {
    if (this.plain) return [(x - 318) * 2.9, y * 2.9 + 155];
    let k = 1;
    if (this.girl) {
      let i = 1;
      while (i < HER.length - 1 && y > HER[i][0]) i++;
      const [[a, u], [b, v]] = [HER[i - 1], HER[i]];
      const t = Math.min(1, Math.max(0, (y - a) / (b - a)));
      k = u + (v - u) * t * t * (3 - 2 * t);
    }
    const u = Math.min(1, Math.max(0, (480 - y) / 150));
    const w = this.lean * u * u * (3 - 2 * u);
    const [dx, dy] = [(x - 318) * k, y - 440];
    return [
      (dx * Math.cos(w) - dy * Math.sin(w)) * 2.9,
      (440 + dx * Math.sin(w) + dy * Math.cos(w)) * 2.9 + 155,
    ];
  }
  path(d: string) {
    return d.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) =>
      this.at(+x, +y)
        .map((v) => v.toFixed(1))
        .join(' '),
    );
  }
  /** Cloth: soft light from above, thin tinted line, shadows and folds clipped inside. */
  cloth(d: string, c: string, dark: string[] = [], folds: Fold[] = [], line = 3.6) {
    const { g } = this;
    const l = g.createLinearGradient(-500, 500, 500, 2700);
    l.addColorStop(0, mix(c, '#ffffff', 0.07));
    l.addColorStop(0.5, c);
    l.addColorStop(1, dusk(c, 0.16));
    const deep = shadow(c);
    const p = new Path2D(this.path(d));
    g.fillStyle = l;
    g.fill(p);
    g.save();
    g.clip(p);
    g.fillStyle = deep;
    for (const s of dark) g.fill(new Path2D(this.path(s)));
    for (const [a, b, m, n, x, y, w] of folds)
      pen(g, this.at(a, b), this.at(m, n), this.at(x, y), w * 2.9, deep, 0.15);
    g.restore();
    if (!line) return;
    g.strokeStyle = mix(dusk(c, 0.75), INK, 0.6);
    g.lineWidth = line;
    g.lineJoin = 'round';
    g.stroke(p);
  }
  line(a: P, c: P, b: P, w = 1.4, color = INK) {
    pen(this.g, this.at(...a), this.at(...c), this.at(...b), w * 2.9, color);
  }
  trim(d: string, w: number, c: string, lit = false) {
    const draw = () => edging(this.g, this.path(d), w, c);
    if (lit) glow(this.g, c, 18, draw);
    else draw();
  }
  metal(d: string, c: string, x0: number, y0: number, x1: number, y1: number) {
    cel(this.g, this.path(d), steel(this.g, ...this.at(x0, y0), ...this.at(x1, y1), c));
  }
}
const shadow = (c: string) => mix(shade(c, 0.74), '#1a1440', 0.26);
const flesh = (c: string) => mix(shade(c, 0.8), '#9a4a5c', 0.28);

/* ---------- colours ---------- */
export interface Dress {
  coat: string;
  shirt: string;
  pants: string;
  trim: string;
  /** Tall collar instead of lapels. */
  tall: boolean;
  item?: Item;
}
const STYLE: Record<ClassId, [coat: string, shirt: string, tall: boolean]> = {
  guerrero: ['#3a4478', '#eef3fa', false],
  asesino: ['#2e2a44', '#5b5670', false],
  mago: ['#4b3c92', '#ece8f8', true],
  sanador: ['#e9ebf5', '#4a5578', true],
  tanque: ['#56607c', '#d9dde8', true],
  arquero: ['#35594f', '#eeeadd', false],
};
export function dress(cls: ClassId, item?: Item): Dress {
  const [own, shirt, tall] = STYLE[cls];
  const c = item && paletteOf(item);
  const r = item?.rank ?? 0;
  return {
    // The rank dyes the coat; the class still shows through.
    coat: c
      ? mix(own, mix(c.cloth, '#ffffff', 0.08), r ? (cls === 'sanador' ? 0.3 : 0.78) : 0.3)
      : own,
    shirt: c && r ? mix(c.dark, '#3a3850', 0.35) : shirt,
    pants: '#36303f',
    trim: c ? c.trim : '#b9a77c',
    tall,
    item,
  };
}

/* ---------- body ---------- */
export function neck(s: Sheet, skin: string) {
  const dark = flesh(skin);
  s.cloth(
    'M297 118 C299 138 298 150 290 157 C282 163 268 168 256 172 L262 206 L380 206 L388 170 C366 164 350 158 344 150 C341 142 341 130 342 118Z',
    skin,
  );
  cel(
    s.g,
    s.path('M297 126 L342 126 L343 148 C336 160 326 170 322 176 C314 162 304 150 297 142Z'),
    dark,
    undefined,
    0,
  );
  s.line([322, 176], [306, 172], [284, 175], 1.1, dark);
  s.line([328, 176], [346, 170], [366, 174], 1.1, dark);
  s.line([341, 150], [336, 164], [327, 175], 1, dusk(skin, 0.6));
}
export function shirt(s: Sheet, d: Dress) {
  const { g, girl } = s;
  const c = d.shirt;
  s.cloth(
    'M270 166 C282 178 300 183 324 183 C346 182 360 174 370 164 C396 226 382 320 400 408 C350 418 296 418 248 408 C264 320 246 236 262 190Z',
    c,
    [
      'M356 172 C368 240 350 330 366 420 L412 420 L410 160Z',
      girl
        ? 'M266 256 C274 278 294 284 312 274 C300 292 278 294 266 284Z M332 276 C348 284 362 276 372 252 L376 284 C362 294 344 290 332 276Z'
        : 'M268 254 C284 270 304 271 319 258 C304 279 282 282 268 272Z M324 258 C338 270 354 268 368 250 L370 268 C354 280 336 276 324 258Z',
    ],
    [
      // Pulled from the armpits, gathered over the belt.
      [276, 226, 286, 250, 290, 282, 3],
      [366, 226, 352, 250, 350, 276, 3],
      [266, 330, 290, 350, 330, 352, 4],
      [374, 346, 352, 366, 318, 370, 4],
      [262, 372, 284, 390, 312, 394, 5],
      [384, 384, 366, 396, 340, 398, 4],
      [321, 300, 325, 330, 322, 362, 2.4],
    ],
  );
  s.trim('M271 169 C284 181 302 186 324 186 C346 185 360 177 369 167', 5, shadow(c));
  const it = d.item;
  if (!it) return;
  [cuirass, scales, harness][it.variant % 3](s, it, girl);
}
/** Lower edge of a breastplate, from the left armpit to the right one. */
const bustLine = (girl: boolean) =>
  girl
    ? 'C268 250 276 280 300 286 C312 288 318 284 322 278 C328 286 338 288 350 284 C368 278 376 250 374 210'
    : 'C266 250 270 276 296 288 L322 302 L350 288 C372 274 378 250 376 210';
/** Peto: one polished plate with a keel, and bands over the belly. */
function cuirass(s: Sheet, it: Item, girl: boolean) {
  const p = paletteOf(it);
  const r = it.rank;
  const low = bustLine(girl);
  for (let i = 0; i < Math.max(0, r - 1); i++) {
    const y = 300 + i * 21;
    s.metal(
      `M272 ${y - 6} L322 ${y + 8} L372 ${y - 10} L372 ${y + 8} L322 ${y + 26} L272 ${y + 12}Z`,
      mix(p.plate, p.dark, i % 2 ? 0.2 : 0.45),
      276,
      y - 6,
      370,
      y + 24,
    );
  }
  s.metal(
    `M268 206 ${low} L372 192 L346 190 L322 206 L300 192 L272 196Z`,
    p.plate,
    262,
    190,
    380,
    300,
  );
  s.line([276, 246], [296, 262], [318, 256], 1.6);
  s.line([326, 256], [350, 262], [370, 244], 1.6);
  // Keel and two sprung lines.
  s.metal('M314 206 L322 198 L330 206 L328 276 L322 296 L316 276Z', p.trim, 312, 200, 332, 290);
  if (r >= 3)
    for (const k of [-1, 1])
      horn(
        s.g,
        s.at(322 + k * 8, 270),
        s.at(322 + k * 34, 252),
        s.at(322 + k * 46, 212),
        20,
        p.trim,
      );
  s.trim(`M268 206 ${low}`, 7, p.trim);
  s.trim('M272 196 L300 192 L322 206 L346 190 L372 192', 6, p.trim);
  if (r >= 2)
    glow(s.g, p.glow, 18, () => {
      s.line([308, 250], [292, 268], [276, 262], 2.6, p.glow);
      s.line([336, 250], [352, 268], [368, 260], 2.6, p.glow);
    });
  emblem(s.g, it, ...s.at(322, 232), 42, r >= 2 ? p.glow : p.trim, r >= 2);
}
/** Coraza: rows of scales from the neck to the belt, under a wide gorget. */
function scales(s: Sheet, it: Item) {
  const p = paletteOf(it);
  const r = it.rank;
  const rows = 9;
  // Bottom to top, so that each row covers the next.
  for (let i = rows - 1; i >= 0; i--) {
    const y = 218 + i * 20;
    const waist = 1 - 0.1 * Math.sin(((i + 1) / rows) * Math.PI);
    for (let j = 0; j < 6 + (i % 2); j++) {
      const x = 322 + (j - (i % 2 ? 3 : 2.5)) * 18 * waist;
      const lit = r >= 4 && (i * 3 + j) % 7 === 0;
      const c = lit ? p.glow : (i + j) % 3 ? p.plate : mix(p.plate, p.trim, 0.45);
      s.metal(
        `M${x - 9.5} ${y - 10} L${x + 9.5} ${y - 10} L${x + 9.5} ${y + 5} L${x} ${y + 17} L${x - 9.5} ${y + 5}Z`,
        c,
        x - 9,
        y - 10,
        x + 9,
        y + 15,
      );
    }
  }
  s.metal(
    'M268 200 L296 178 L322 188 L348 178 L374 198 L366 224 L346 236 L322 262 L298 236 L276 226Z',
    p.plate,
    266,
    180,
    376,
    250,
  );
  s.trim('M268 200 L276 226 L298 236 L322 262 L346 236 L366 224 L374 198', 8, p.trim);
  if (r >= 2)
    glow(s.g, p.glow, 18, () => {
      s.line([284, 204], [298, 216], [308, 218], 2.6, p.glow);
      s.line([360, 203], [346, 216], [336, 218], 2.6, p.glow);
    });
  emblem(s.g, it, ...s.at(322, 220), 46, r >= 2 ? p.glow : p.trim, r >= 2);
}
/** Armadura: full plate, chest, belly and hips. */
function harness(s: Sheet, it: Item, girl: boolean) {
  const p = paletteOf(it);
  const r = it.rank;
  for (let i = 3; i >= 0; i--) {
    const y = 296 + i * 25;
    const k = i * 3;
    for (const [a, b] of [
      [268 + k, 321],
      [323, 376 - k],
    ])
      s.metal(
        `M${a} ${y - (a < 300 ? 8 : 0)} L${b} ${y - (a < 300 ? 0 : 8)} L${b} ${y + (a < 300 ? 28 : 18)} L${a} ${y + (a < 300 ? 18 : 28)}Z`,
        i % 2 ? mix(p.plate, p.dark, 0.35) : p.plate,
        a,
        y - 8,
        b,
        y + 28,
      );
  }
  const low = bustLine(girl);
  s.metal(
    `M264 204 ${low} L376 186 L352 176 L322 190 L292 176 L268 188Z`,
    p.plate,
    260,
    180,
    384,
    300,
  );
  // Two wings of plate over the chest.
  s.metal(
    'M264 204 L318 218 L306 262 L284 268 L268 246Z',
    mix(p.plate, p.trim, 0.3),
    262,
    200,
    320,
    268,
  );
  s.metal(
    'M380 202 L326 218 L338 262 L360 268 L377 244Z',
    mix(p.plate, p.trim, 0.12),
    326,
    200,
    390,
    268,
  );
  s.trim('M264 204 L318 218 L306 262 L284 268 L268 246', 5, p.trim);
  s.trim('M380 202 L326 218 L338 262 L360 268 L377 244', 5, p.trim);
  s.trim(`M264 204 ${low}`, 7, p.trim);
  // Gorget.
  s.metal(
    'M284 166 C300 180 346 180 362 164 L370 186 L322 208 L276 188Z',
    p.dark,
    276,
    164,
    370,
    206,
  );
  s.trim('M276 188 L322 208 L370 186', 7, p.trim);
  if (r >= 2)
    glow(s.g, p.glow, 18, () => {
      s.line([322, 262], [322, 320], [322, 384], 3, p.glow);
      s.line([276, 222], [290, 232], [304, 232], 2.4, p.glow);
      s.line([368, 221], [354, 232], [340, 232], 2.4, p.glow);
    });
  emblem(s.g, it, ...s.at(322, 246), 44, r >= 2 ? p.glow : p.trim, r >= 2);
}
/** What the armour adds over the open coat, at the hips. */
function faulds(s: Sheet, it: Item) {
  if (it.variant % 3 !== 2) return;
  const p = paletteOf(it);
  for (const k of [-1, 1])
    for (let i = it.rank >= 3 ? 1 : 0; i >= 0; i--) {
      const x = (n: number) => 324 + k * (n + i * 9);
      const y = i * 30;
      const d = `M${x(26)} ${418 + y} L${x(76)} ${408 + y} L${x(84)} ${458 + y} L${x(58)} ${486 + y} L${x(30)} ${466 + y}Z`;
      s.metal(
        d,
        i ? mix(p.plate, p.dark, 0.4) : p.plate,
        324 + k * 26,
        410 + y,
        324 + k * 84,
        480 + y,
      );
      s.trim(`M${x(84)} ${458 + y} L${x(58)} ${486 + y} L${x(30)} ${466 + y}`, 6, p.trim);
    }
}
export function belt(s: Sheet, d: Dress) {
  s.cloth('M247 398 C296 410 352 410 402 396 L405 413 C354 427 294 427 246 415Z', '#4a3a34');
  s.metal('M311 400 L340 399 L341 427 L311 428Z', d.trim, 311, 400, 341, 427);
  if (d.item) emblem(s.g, d.item, ...s.at(326, 413.5), 27, d.shirt);
  if (d.item?.rank) faulds(s, d.item);
  if (d.item && d.item.rank >= 1)
    s.cloth('M254 412 C290 438 330 446 372 440 L374 450 C330 458 286 450 252 424Z', '#5b4436');
}
export interface Bones {
  arms: [P, P, P][];
  legs: [P, P, P][];
}
/** Heads of the arm bones: just as far from the neck on both sides. */
export const SHOULDERS: [P, P] = [
  [225, 208],
  [421, 207],
];
export function bones(s: Sheet, pose: Pose): Bones {
  const k = s.girl ? 0.93 : 1;
  return {
    arms: pose.arms.map((a, i) => {
      const from = s.put(...SHOULDERS[i]);
      const elbow = step(from, a.upper, (a.long?.[0] ?? 146) * k);
      return [from, elbow, step(elbow, a.fore, (a.long?.[1] ?? 122) * k)] as [P, P, P];
    }),
    legs: pose.legs.map((l, i) => {
      const from: P = [i ? 363 : 291, 452];
      const knee = step(from, l.thigh, l.long?.[0] ?? 200);
      return [from, knee, step(knee, l.shin, l.long?.[1] ?? 206)] as [P, P, P];
    }),
  };
}
export function legs(s: Sheet, d: Dress, pose: Pose, b: Bones, item?: Item) {
  const w = s.girl ? 0.95 : 1;
  const c = d.pants;
  s.loose(() => {
    for (const i of [1 - pose.near, pose.near]) {
      const [hip, knee, ankle] = b.legs[i];
      const far = i !== pose.near;
      const t = tube(hip, knee, ankle, 41 * w, 27 * w, 17 * w, 39 * w, 28 * w);
      const [, , k, , end] = t.hollow;
      const o = t.bump;
      const f = (p: P, q: P, bow: number, size: number): Fold => [
        ...p,
        (p[0] + q[0]) / 2,
        (p[1] + q[1]) / 2 + bow,
        ...q,
        size,
      ];

      s.cloth(
        t.outline,
        c,
        [t.dark],
        [
          // Behind the knee, over the shoe and from the groin.
          f(k, between(knee, o[1], 0.5), -6, 5),
          f(k, between(knee, o[2], 0.7), 4, 6),
          f(k, between(knee, o[3], 0.5), 8, 5),
          f(between(ankle, t.l[3], 0.5), between(ankle, t.r[4], 0.8), 8, 5),
          f(end, between(o[4], knee, 0.1), 8, 4),
          f(between(hip, t.l[1], 0.6), between(t.r[1], knee, 0.3), 6, 4),
        ],
      );
      // The trouser goes into the boot.
      shoeAt(s, ankle, pose.legs[i], far, item);
      if (item) greave(s, item, b.legs[i], far);
    }
    // Hips over both legs, without a line across the thighs.
    const [l, r] = b.legs;
    const pelvis = `M249 404 C298 416 352 416 402 402 C405 424 408 440 ${r[0][0] + 40} 470 L332 498 L${l[0][0] - 40} 470 C246 440 247 424 249 404Z`;
    s.cloth(
      pelvis,
      c,
      ['M386 398 L416 398 L416 490 L378 490 C384 456 388 426 386 398Z'],
      [
        // Creases that fan out from the crotch.
        [331, 478, 304, 474, 276, 456, 5],
        [332, 480, 360, 476, 388, 458, 5],

        [268, 420, 264, 436, 252, 446, 3],
        [380, 420, 386, 434, 398, 444, 3],
      ],
      0,
    );
    s.line([329, 424], [338, 450], [331, 480], 1.3);
    s.line([331, 476], [332, 492], [331, 512], 1.6);
  });
}
/** High sneaker seen from the front; (x, y) is where the leg enters. */
function shoe(
  s: Sheet,
  x: number,
  y: number,
  k: number,
  c: string,
  toe: string,
  trim: string,
  item?: Item,
) {
  const d = (t: string) =>
    t.replace(
      /(-?[\d.]+) (-?[\d.]+)/g,
      (_, a, b) => `${(x + (a - 328) * k).toFixed(1)} ${(y + (b - 856) * k).toFixed(1)}`,
    );
  const line = (a: P, b: P, w: number, col: string) => {
    const f = ([m, n]: P): P => [x + (m - 328) * k, y + (n - 856) * k];
    s.line(f(a), f([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2]), f(b), w, col);
  };
  s.cloth(
    d(
      'M302 852 C300 880 304 900 302 924 C300 950 304 968 328 970 C352 968 358 950 355 924 C356 900 356 876 351 850 C338 858 316 860 302 852Z',
    ),
    c,
    [d('M344 850 C346 890 344 930 340 972 L364 972 L360 846Z')],
  );
  s.cloth(
    d('M314 856 C312 880 314 900 316 922 L342 922 C344 900 344 880 341 856Z'),
    mix(toe, c, 0.35),
    [d('M334 850 L336 926 L346 926 L346 850Z')],
  );
  for (let i = 0; i < (item ? 0 : 5); i++) {
    const q = 868 + i * 11;
    line([311, q], [345, q + 7], 2.6, '#f2f4f8');
    line([345, q], [311, q + 7], 2.6, '#c9ceda');
  }
  s.cloth(
    d('M302 926 C310 918 346 916 355 924 C358 950 350 968 328 970 C304 968 300 950 302 926Z'),
    toe,
    [d('M338 916 C346 940 342 960 328 972 L362 972 L362 916Z')],
  );
  line([308, 938], [350, 936], 1.2, shadow(toe));
  s.cloth(
    d(
      'M299 946 C302 966 312 971 328 971 C346 970 355 964 358 944 L359 956 C358 974 344 981 328 981 C310 981 298 974 298 958Z',
    ),
    item ? mix(paletteOf(item).dark, '#000000', 0.2) : '#e9ebf0',
  );
  s.trim(d('M303 853 C316 861 338 859 350 851'), 5, trim);
}
/** The same sneaker from the side, looking left. */
function shoeSide(s: Sheet, c: string, toe: string, trim: string, item?: Item) {
  s.cloth(
    'M303 848 C302 880 300 894 286 906 C262 918 236 926 228 944 C224 956 228 964 240 966 L346 966 C356 940 356 900 351 846 C338 856 316 858 303 848Z',
    c,
    ['M334 850 C344 890 340 930 300 970 L360 970 L362 846Z'],
  );
  s.cloth(
    'M303 850 C302 880 300 894 286 906 L300 916 C314 902 320 880 320 854Z',
    mix(toe, c, 0.35),
  );
  for (let i = 0; i < (item ? 0 : 5); i++) {
    const [x, y] = [301 - i * i * 1.1, 864 + i * 10];
    s.line([x, y], [x + 12, y + 1], [x + 24, y + 9], 2.6, '#eef0f6');
  }
  s.cloth(
    'M286 906 C262 918 236 926 228 944 C224 956 228 964 240 966 L262 966 C268 948 276 930 286 906Z',
    toe,
    ['M226 956 C250 950 262 946 276 936 L270 972 L224 972Z'],
  );
  s.cloth(
    'M226 950 C222 972 232 981 250 982 L348 982 C356 978 356 966 353 954 C320 964 262 966 226 950Z',
    item ? mix(paletteOf(item).dark, '#000000', 0.2) : '#e9ebf0',
  );
  if (item?.variant && item.variant % 3 === 2) {
    const p = paletteOf(item);
    horn(s.g, s.at(262, 936), s.at(214, 946), s.at(178, 914), 74, p.trim);
    horn(s.g, s.at(340, 940), s.at(372, 940), s.at(388, 900), 34, p.trim);
  } else if (item?.rank) s.trim('M286 906 C276 930 268 948 262 966', 7, trim);
  s.trim('M303 849 C316 858 338 857 351 847', 5, trim);
}
const shoeTones = (item?: Item) => {
  const p = item && paletteOf(item);
  const r = item?.rank ?? 0;
  return {
    c: p ? mix(item!.variant % 3 ? p.plate : p.cloth, p.dark, 0.3) : '#39466e',
    toe: p ? mix(p.plate, p.trim, r ? 0.5 : 0.2) : '#e8ebf2',
    trim: p ? p.trim : '#5a688f',
  };
};
function shoeAt(s: Sheet, ankle: P, l: Pose['legs'][number], far: boolean, item?: Item) {
  const t = shoeTones(item);
  const [c, toe] = far ? [dusk(t.c, 0.12), dusk(t.toe, 0.12)] : [t.c, t.toe];
  const k = s.girl ? 0.86 : 0.94;
  s.place(
    ankle,
    (l.foot * Math.PI) / 180,
    [327, 862],
    () =>
      l.shoe === 'front'
        ? shoe(s, 328, 856, 1, c, toe, t.trim, item)
        : shoeSide(s, c, toe, t.trim, item),
    l.flip ? -k : k,
    k,
  );
}
/** Shaft of the boot: leather with buckles, plate up to the knee or a slim jointed spike. */
function greave(s: Sheet, item: Item, [, knee, ankle]: P[], far: boolean) {
  const q = paletteOf(item);
  const p = far ? { ...q, plate: dusk(q.plate, 0.12), cloth: dusk(q.cloth, 0.12) } : q;
  const long = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]) / 206;
  s.place(
    knee,
    (-angleOf(knee, ankle) * Math.PI) / 180,
    [306, 650],
    () => [tallBoot, plateGreave, sabaton][item.variant % 3](s, item, p),
    s.girl ? 0.88 : 0.95,
    long,
  );
}
type Tones = ReturnType<typeof paletteOf>;
function tallBoot(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  const c = mix(p.cloth, p.dark, 0.25);
  s.cloth(
    'M270 706 C290 716 322 716 342 706 C340 760 334 810 332 862 L282 862 C280 810 272 760 270 706Z',
    c,
    ['M322 700 C326 760 320 820 318 870 L340 870 L346 700Z'],
    [
      [276, 840, 304, 850, 334, 836, 5],
      [278, 820, 296, 830, 316, 826, 4],
    ],
  );
  for (const y of r >= 3 ? [752, 784, 816] : [762, 808]) {
    s.cloth(`M273 ${y} L339 ${y} L338 ${y + 13} L275 ${y + 13}Z`, mix(p.dark, '#5b3d28', 0.5));
    s.metal(
      `M297 ${y - 3} L315 ${y - 3} L315 ${y + 16} L297 ${y + 16}Z`,
      p.trim,
      297,
      y,
      315,
      y + 15,
    );
  }
  if (r >= 2)
    for (const k of [-1, 1])
      horn(
        s.g,
        s.at(306 + k * 28, 724),
        s.at(306 + k * 58, 712),
        s.at(306 + k * 62, 672 - r * 5),
        26,
        lit(it) ? p.glow : p.trim,
        lit(it),
      );
  // Folded cuff.
  s.cloth(
    'M262 688 C286 700 326 700 350 688 L346 726 C332 734 322 726 306 740 C290 726 280 734 266 726Z',
    p.cloth,
    ['M326 690 L326 734 L352 730 L352 686Z'],
  );
  s.trim('M266 726 C280 734 290 726 306 740 C322 726 332 734 346 726', 6, p.trim);
  s.trim('M262 688 C286 700 326 700 350 688', 6, p.trim);
  emblem(s.g, it, ...s.at(306, 713), 28, r >= 2 ? p.glow : p.trim, r >= 2);
}
function plateGreave(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  if (r >= 3)
    for (const k of [-1, 1])
      horn(
        s.g,
        s.at(306 + k * 27, 712),
        s.at(306 + k * 56, 694),
        s.at(306 + k * 60, 650 - r * 5),
        28,
        lit(it) ? p.glow : p.trim,
        lit(it),
      );
  s.metal('M270 700 L306 680 L342 700 L336 820 L306 852 L276 820Z', p.plate, 268, 690, 346, 840);
  s.metal(
    'M294 698 L306 690 L318 698 L314 822 L306 838 L298 822Z',
    mix(p.plate, p.trim, 0.55),
    292,
    690,
    320,
    830,
  );
  for (const y of r >= 1 ? [742, 786] : [764])
    s.trim(`M273 ${y} L306 ${y + 13} L339 ${y}`, 6, p.trim);
  s.trim('M270 700 L306 680 L342 700', 8, p.trim);
  s.trim('M276 820 L306 852 L336 820', 7, p.trim);
  if (r >= 2) glow(s.g, p.glow, 18, () => s.line([306, 712], [306, 760], [306, 830], 2.8, p.glow));
  s.metal('M306 612 L340 646 L306 692 L272 646Z', p.plate, 276, 618, 336, 686);
  s.trim('M306 612 L340 646 L306 692 L272 646Z', 6, p.trim);
  emblem(s.g, it, ...s.at(306, 651), 36, r >= 2 ? p.glow : p.trim, r >= 2);
}
function sabaton(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  // Segments that narrow towards the ankle, each one ending in a point.
  for (let i = 4; i >= 0; i--) {
    const y = 700 + i * 32;
    const w = 33 - i * 2.4;
    s.metal(
      `M${306 - w} ${y} L306 ${y - 14} L${306 + w} ${y} L${306 + w - 3} ${y + 28} L306 ${y + 50} L${306 - w + 3} ${y + 28}Z`,
      i % 2 ? mix(p.plate, p.dark, 0.38) : p.plate,
      306 - w,
      y - 10,
      306 + w,
      y + 46,
    );
    s.trim(`M${306 - w + 3} ${y + 28} L306 ${y + 50} L${306 + w - 3} ${y + 28}`, 5, p.trim);
  }
  // Wings on the outside of the calf.
  for (let i = 0; i < 1 + (r >> 1); i++)
    for (const k of [-1, 1])
      horn(
        s.g,
        s.at(306 + k * 26, 800 - i * 30),
        s.at(306 + k * 62, 790 - i * 32),
        s.at(306 + k * (64 + r * 2), 734 - i * 40 - r * 3),
        26,
        lit(it) && !i ? p.glow : i % 2 ? p.plate : p.trim,
        lit(it) && !i,
      );
  horn(s.g, s.at(306, 704), s.at(306, 670), s.at(306, 622 - r * 5), 58, p.trim);
  if (r >= 2) gem(s.g, ...s.at(306, 700), 18, 32, p.glow, 24);
}
/** The pair by itself, for the bag. */
export function shoes(s: Sheet, item: Item) {
  const l = { thigh: 0, shin: 0, shoe: 'side', foot: 0 } as const;
  for (const x of [400, 300]) {
    shoeAt(s, [x, 856], l, x > 300, item);
    greave(
      s,
      item,
      [
        [x, 460],
        [x - 2, 650],
        [x, 856],
      ],
      x > 300,
    );
  }
}

/* ---------- coat ---------- */
type Tail = Pose['tails'][number];
const UP_L = 'M298 150 C284 168 276 196 274 226 C271 290 268 340 257 420';
const UP_R = 'M352 146 C360 170 366 196 368 228 C371 290 374 340 392 400';
const linesOf = (r: number) => (r >= 3 ? 9 : 7);
/** Lining, behind the legs. */
export function coatBack(s: Sheet, d: Dress, back: P[]) {
  const hem = [[262, 380] as P, ...back, [398, 392] as P];
  s.cloth(
    along(hem) + 'Z',
    dusk(d.coat, 0.36),
    [],
    back.map(([x, y], i): Fold => {
      const q = back[i + 1] ?? back[i];
      const [u, v] = between([x, y], q, 0.5);
      const from = 268 + (i / back.length) * 126;
      return [from, 400, (from + u) / 2 + (u - 340) * 0.12, (400 + v) / 2, u, v, 7];
    }),
  );
  if (d.item?.rank) s.trim(along(back), 5, d.trim);
}
/** Folds run from the waist to the tip between both edges of the tail. */
function sway(t: Tail): Fold[] {
  return [0.3, 0.66].map((k): Fold => {
    const at = (i: number) => between(t.in[i], t.out[i], k);
    const last = t.in.length - 2;
    const [a, m, b] = [at(0), at(2), at(last)];
    return [...a, m[0] * 1.5 - (a[0] + b[0]) / 4, m[1] * 1.5 - (a[1] + b[1]) / 4, ...b, 8];
  });
}
/** The underside shows where the tail turns over. */
const under = (t: Tail) => {
  const m = t.in.map((p, i) => between(p, t.out[i], 0.24));
  return along(t.in) + curve([...m].reverse()) + 'Z';
};
export function coatRight(s: Sheet, d: Dress, t: Tail) {
  const r = d.item?.rank ?? 0;
  s.cloth(
    UP_R +
      curve(t.in) +
      curve([...t.out].reverse()) +
      ' C413 384 403 356 405 326 C408 296 420 274 424 250 C446 238 456 212 442 194 C432 182 412 172 396 166 C378 160 364 152 352 146Z',
    d.coat,
    ['M408 176 C398 250 382 330 408 424 L450 430 L462 200Z', under(t)],
    [
      [420, 262, 398, 290, 376, 300, 4],
      [404, 336, 392, 352, 378, 356, 4],
      [384, 176, 388, 220, 382, 270, 3],
      ...sway(t),
    ],
  );
  if (!r) return;
  s.trim(UP_R + curve(t.in), linesOf(r), d.trim);
  if (r >= 3) s.trim(along(t.out.slice(1)), 5, paletteOf(d.item!).glow, true);
}
export function coatLeft(s: Sheet, d: Dress, t: Tail) {
  const r = d.item?.rank ?? 0;
  s.cloth(
    UP_L +
      curve(t.in) +
      curve([...t.out].reverse()) +
      ' C247 384 252 356 249 326 C245 296 230 274 226 250 C202 238 194 212 206 194 C216 182 238 174 256 167 C274 161 286 156 298 150Z',
    d.coat,
    [under(t)],
    [
      [230, 262, 248, 288, 268, 298, 4],
      [250, 334, 260, 348, 270, 352, 3],
      [270, 176, 260, 216, 264, 262, 3],
      ...sway(t),
    ],
  );
  if (r) s.trim(UP_L + curve(t.in), linesOf(r), d.trim);
}
/** Coat sleeve pushed up to the middle of the forearm. */
export function sleeve(s: Sheet, d: Dress, [a, b, c]: P[]) {
  const end = between(b, c, 0.34);
  const k = s.girl ? 0.86 : 1;
  const t = tube(a, b, end, 32 * k, 24 * k, 26 * k, 28 * k, undefined, true);
  const fold = (p: P, q: P, w: number): Fold => [
    ...p,
    ...between(p, between(b, q, 0.6), 0.7),
    ...q,
    w,
  ];
  s.loose(() => {
    s.cloth(
      t.outline,
      d.coat,
      [t.dark],
      [
        fold(t.hollow[2], between(b, t.bump[1], 0.55), 6),
        fold(t.hollow[2], between(b, t.bump[2], 0.7), 6),
        fold(t.hollow[3], between(end, t.bump[3], 0.6), 5),
        fold(t.bump[3], between(end, t.hollow[4], 0.4), 4),
        fold(t.hollow[1], between(a, t.bump[1], 0.4), 5),
        fold(t.bump[0], between(a, t.hollow[1], 0.7), 4),
      ],
    );
    // The sleeve grows out of the coat: no line across the shoulder on the inner side.
    const inward = a[0] < 345 ? 1 : -1;
    const seam = t.round.filter(([x]) => (x - a[0]) * inward > 4);
    if (seam.length > 1) {
      s.g.strokeStyle = mix(d.coat, '#ffffff', 0.05);
      s.g.lineWidth = 8;
      s.g.lineCap = 'butt';
      s.g.stroke(new Path2D(s.path(along(seam))));
      s.g.lineCap = 'round';
    }
    if (d.item?.rank) s.trim(`M${t.l[4][0]} ${t.l[4][1]} L${t.r[4][0]} ${t.r[4][1]}`, 8, d.trim);
  });
}
/** Open collar: tall for the scholars and the tank, folded lapels for the rest. */
export function collar(s: Sheet, d: Dress) {
  const c = d.coat;
  const line = d.item?.rank ? d.trim : undefined;
  if (d.tall) {
    s.cloth(
      'M346 156 C350 138 358 124 376 112 C392 124 404 146 408 172 C392 184 372 196 360 222 C354 200 348 178 346 156Z',
      c,
      ['M376 112 C362 134 358 160 362 210 L346 200 L344 130Z'],
    );
    s.cloth(
      'M300 158 C294 142 284 130 270 124 C256 138 248 160 248 184 C258 190 268 200 275 222 C280 198 290 176 300 158Z',
      c,
      ['M270 124 C282 142 284 164 276 206 L306 180 L300 130Z'],
    );
    s.trim('M360 220 C372 194 392 182 406 172 C402 148 392 126 377 115', 5, d.trim);
    s.trim('M275 220 C268 200 258 190 250 184 C250 160 258 140 270 127', 5, d.trim);
    return;
  }
  // Lapels first, then the collar that stands around the neck and folds over them.
  s.cloth(
    'M356 168 L394 188 L386 206 L398 212 C390 244 380 272 370 296 C370 250 366 206 356 168Z',
    c,
    ['M356 168 C368 206 372 250 370 296 L380 270 C380 236 374 204 364 172Z'],
  );
  s.cloth(
    'M292 170 L256 190 L264 207 L252 214 C258 244 264 270 271 292 C272 250 278 208 292 170Z',
    c,
    ['M292 170 C278 208 272 250 271 292 L262 262 C264 232 272 200 284 174Z'],
  );
  s.cloth(
    'M341 134 C352 134 364 142 374 154 C384 164 394 174 400 186 L372 204 C366 186 356 172 346 162Z',
    c,
    ['M341 134 C346 148 358 166 372 204 L360 196 L340 166Z'],
  );
  s.cloth(
    'M301 138 C288 140 276 148 266 160 C258 170 252 178 248 190 L277 206 C282 188 290 176 301 166Z',
    c,
    ['M301 138 C296 154 284 172 277 206 L292 190 L304 166Z'],
  );
  if (!line) return;
  s.trim('M400 186 L372 204 L386 206 L398 212 C390 244 380 272 370 296', 5, line);
  s.trim('M248 190 L277 206 L264 207 L252 214 C258 244 264 270 271 292', 5, line);
}
/** Armoured shoulder over the coat: `from` is the joint and `arm` the angle of the upper arm. */
export function shoulder(s: Sheet, d: Dress, from: P, arm: number, left = false) {
  const it = d.item;
  if (!it?.rank) return;
  const v = it.variant % 3;
  // Only the full armour covers both.
  if (left && v !== 2) return;
  const k = s.girl ? 0.84 : 1;
  const side = left ? -1 : 1;
  const turn = (-Math.max(-10, Math.min(74, arm * side - 14)) * Math.PI * side) / 180;
  s.place(from, turn * 0.8, [424, 200], () => [bands, dome, wing][v](s, it), k * side, k);
}
const lit = (it: Item) => it.rank === 5;
/** Three bands that follow the arm. */
function bands(s: Sheet, it: Item) {
  const p = paletteOf(it);
  const r = it.rank;
  if (r >= 3)
    horn(
      s.g,
      s.at(446, 186),
      s.at(490, 168),
      s.at(498, 106 - r * 6),
      40,
      lit(it) ? p.glow : p.trim,
      lit(it),
    );
  for (let i = r >= 3 ? 2 : r >= 2 ? 1 : 0; i >= 0; i--) {
    const y = i * 21;
    const x = i * 5;
    const low = `C${462 + x} ${212 + y} ${452 + x} ${222 + y} ${446 + x} ${236 + y} C${430 + x} ${220 + y} ${412 + x} ${216 + y} ${396 + x} ${218 + y}`;
    s.metal(
      `M${398 + x} ${166 + y} C${424 + x} ${158 + y} ${454 + x} ${170 + y} ${464 + x} ${200 + y} ${low}Z`,
      i % 2 ? mix(p.plate, p.dark, 0.4) : p.plate,
      396,
      164 + y,
      466,
      230 + y,
    );
    s.trim(`M${464 + x} ${200 + y} ${low}`, 7, p.trim);
  }
  emblem(s.g, it, ...s.at(430, 194), 34, r >= 2 ? p.glow : p.trim, r >= 2);
}
/** A round boss with spikes. */
function dome(s: Sheet, it: Item) {
  const p = paletteOf(it);
  const r = it.rank;
  const n = r >= 2 ? 1 + ((r + 1) >> 1) : 0;
  for (let i = 0; i < n; i++) {
    const a = -1.35 + i * 0.55;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    const L = 62 + r * 7 - i * 5;
    horn(
      s.g,
      s.at(430 + x * 26, 198 + y * 26),
      s.at(430 + x * 44, 198 + y * 44),
      s.at(430 + x * L, 198 + y * L),
      44,
      lit(it) ? p.glow : p.trim,
      lit(it),
    );
  }
  // Leather strips below.
  for (let i = 0; i < 4; i++)
    s.cloth(
      `M${400 + i * 15} 218 L${415 + i * 15} 218 L${417 + i * 16} ${262 - i * 5} L${409 + i * 16} ${272 - i * 5} L${401 + i * 16} ${264 - i * 5}Z`,
      i % 2 ? p.cloth : mix(p.dark, p.cloth, 0.4),
    );
  const disc = (q: number) =>
    `M${430 - q} 200 C${430 - q} ${200 - q * 1.33} ${430 + q} ${200 - q * 1.33} ${430 + q} 200 C${430 + q} ${200 + q * 1.33} ${430 - q} ${200 + q * 1.33} ${430 - q} 200Z`;
  s.metal(disc(38), p.trim, 396, 168, 462, 232);
  s.metal(disc(31), p.plate, 402, 172, 458, 226);
  emblem(s.g, it, ...s.at(430, 200), 48, r >= 2 ? p.glow : p.trim, r >= 2);
}
/** Broad pointed plates that rise like wings. */
function wing(s: Sheet, it: Item) {
  const p = paletteOf(it);
  const r = it.rank;
  for (let i = Math.min(3, r - 1); i >= 1; i--)
    horn(
      s.g,
      s.at(440 + i * 5, 206 - i * 8),
      s.at(478 + i * 7, 196 - i * 14),
      s.at(496 + r * 3 - i * 3, 164 - i * 22 - r * 3),
      46,
      lit(it) && i % 2 ? p.glow : i % 2 ? p.trim : p.plate,
      lit(it) && i % 2 > 0,
    );
  s.metal(
    'M402 204 L470 212 L466 254 L440 272 L410 246Z',
    mix(p.plate, p.dark, 0.4),
    402,
    204,
    470,
    266,
  );
  s.trim('M470 212 L466 254 L440 272 L410 246', 7, p.trim);
  s.metal('M392 168 L432 152 L486 176 L474 214 L440 230 L404 214Z', p.plate, 392, 156, 480, 226);
  s.trim('M392 168 L432 152 L486 176 L474 214 L440 230 L404 214', 7, p.trim);
  emblem(s.g, it, ...s.at(436, 191), 40, r >= 2 ? p.glow : p.trim, r >= 2);
}

/* ---------- arms ---------- */
const armColour = (skin: string, gloves?: Item) =>
  gloves ? mix(paletteOf(gloves).cloth, mix(paletteOf(gloves).dark, '#504a62', 0.4), 0.55) : skin;
/** Bare or gloved forearm, down to the wrist. */
export function forearm(s: Sheet, skin: string, [, b, c]: P[], gloves?: Item) {
  const color = armColour(skin, gloves);
  const k = s.girl ? 0.82 : 1;
  const m = between(b, c, 0.42);
  const t = tube(between(b, c, 0.02), m, c, 17 * k, 19 * k, 11 * k, 19 * k, 16 * k);
  s.loose(() => {
    s.cloth(t.outline, color, [], [], 3.2);
    const far = t.dark;
    s.g.save();
    s.g.clip(new Path2D(s.path(t.outline)));
    s.g.fillStyle = gloves ? shadow(color) : flesh(color);
    s.g.fill(new Path2D(s.path(far)));
    s.g.restore();
  });
  if (gloves) bracer(s, gloves, b, c, k);
}
type Hold = Pose['arms'][number];
/** The hand at the end of the arm. */
export function hand(s: Sheet, skin: string, [, b, c]: P[], a: Hold, gloves?: Item) {
  const color = armColour(skin, gloves);
  const q = wristTurn(a, angleOf(b, c));
  const k = s.girl ? 0.82 : 0.94;
  if (a.hand === 'ease') {
    s.place(c, (-(a.turn ?? a.fore) * Math.PI) / 180, [318, 0], () => ease(s, color), k, k);
    return;
  }
  s.place(
    c,
    q.turn,
    [148, 358],
    () => {
      fist(s, color);
    },
    q.sx * k,
    k,
  );
}
/** The hand is drawn reaching left; mirrored, it reaches right. */
function wristTurn(a: Hold, fore: number) {
  const deg = ((a.turn ?? fore) * Math.PI) / 180;
  const flip = a.flip ? 1 : -1;
  const right = Math.sin(deg) > 0 ? 1 : -1;
  const sx = right * flip > 0 ? 1 : -1;
  const phi = Math.atan2(Math.cos(deg), Math.sin(deg));
  return { sx, turn: sx < 0 ? phi : phi - Math.PI };
}
/** Centre of the closed hand, in the units of the figure. */
export function gripAt(s: Sheet, [, b, c]: P[], a: Hold): P {
  const { sx, turn } = wristTurn(a, angleOf(b, c));
  const k = 2.9 * (s.girl ? 0.84 : 0.96);
  const [x, y] = [-42 * sx * k, -6 * k];
  return [
    (c[0] - 318) * 2.9 + x * Math.cos(turn) - y * Math.sin(turn),
    c[1] * 2.9 + 155 + x * Math.sin(turn) + y * Math.cos(turn),
  ];
}
/** A finger: a bent stroke with its own line, lit from the upper left. */
function finger(s: Sheet, c: string, [a, m, b]: [P, P, P], w: number) {
  const { g } = s;
  const deep = shadeOf(c);
  const go = (dx: number, dy: number, width: number, color: string) => {
    const f = ([x, y]: P) => `${x + dx} ${y + dy}`;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(new Path2D(s.path(`M${f(a)} Q${f(m)} ${f(b)}`)));
  };
  g.lineCap = 'round';
  go(0, 0, w * 2.9 + 6, outlineOf(c));
  go(0, 0, w * 2.9, deep);
  go(-0.9, -0.7, w * 2.9 - 5.4, c);
}
const outlineOf = (c: string) => mix(dusk(c, 0.75), INK, 0.6);
const shadeOf = (c: string) => (light(c) > 0.4 ? flesh(c) : mix(c, '#0c0a14', 0.5));

/** Piece of a hand: only the first stretch of its contour is inked. */
function part(s: Sheet, c: string, edge: string, rest: string, dark?: string) {
  const { g } = s;
  s.cloth(edge + rest, c, [], [], 0);
  if (dark) {
    g.save();
    g.clip(new Path2D(s.path(edge + rest)));
    g.fillStyle = shadeOf(c);
    g.fill(new Path2D(s.path(dark)));
    g.restore();
  }
  g.strokeStyle = outlineOf(c);
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.stroke(new Path2D(s.path(edge)));
}
/** Hanging hand seen from the side of the thumb, fingers loose. The wrist is at (318, 0). */
function ease(s: Sheet, c: string) {
  const ink = outlineOf(c);
  // From the little finger to the index: each one covers part of the last.
  finger(
    s,
    c,
    [
      [333, 26],
      [338, 40],
      [333, 51],
    ],
    6.4,
  );
  finger(
    s,
    c,
    [
      [328, 28],
      [334, 46],
      [328, 59],
    ],
    7,
  );
  finger(
    s,
    c,
    [
      [321, 29],
      [327, 49],
      [321, 63],
    ],
    7.4,
  );
  finger(
    s,
    c,
    [
      [313, 29],
      [319, 46],
      [313, 60],
    ],
    7.4,
  );
  part(
    s,
    c,
    'M329 -1 C334 8 337 18 336.5 29',
    ' C334 35 328 36 324 35 C318 37 311 37 309 32 C305 20 305 8 307 -1 C313 -4 323 -4 329 -1Z',
    'M322.5 -6 C325 8 331 20 329 38 L342 38 L342 -6Z',
  );
  // Knuckles.
  s.line([316.5, 29], [317, 34], [318, 40], 1.1, ink);
  s.line([324.5, 29], [325.5, 34], [327, 40], 1.1, ink);
  s.line([331, 28], [332.5, 32], [334, 37], 1, ink);
  // The thumb rests against the index finger.
  finger(
    s,
    c,
    [
      [308, 14],
      [301, 27],
      [306, 41],
    ],
    7.4,
  );
  part(s, c, 'M307 -1 C305 6 302 11 300.5 17', ' C304 22 308 22 312 20 C316 14 315 4 313 -2Z');
  s.line([312, 12], [313, 19], [309.5, 26], 1.2, ink);
}
/** Fist seen from the back of the hand, reaching left; what it holds runs behind the knuckles. */
function fist(s: Sheet, c: string) {
  const ink = outlineOf(c);
  const deep = shadeOf(c);
  // First joints of the fingers, folded over the grip.
  const rows: [number, number, number, number][] = [
    [376, 111, 95, 8.4],
    [367, 107, 89, 9.2],
    [357.5, 105, 86, 9.8],
    [347.5, 106, 88, 9.8],
  ];
  for (const [y, x, end, w] of rows) {
    const h = w / 2;
    const d = `M${x + 8} ${y - h} L${end + 5} ${y - h} C${end} ${y - h} ${end - 2} ${y - h * 0.4} ${end - 2} ${y + 0.5} C${end - 2} ${y + h * 0.7} ${end} ${y + h} ${end + 5} ${y + h} L${x + 8} ${y + h}Z`;
    s.cloth(d, c, [], [], 3);
    s.g.save();
    s.g.clip(new Path2D(s.path(d)));
    s.g.fillStyle = deep;
    // They turn away at the second joint.
    s.g.fill(
      new Path2D(
        s.path(
          `M${end - 4} ${y - h} L${end + 3.5} ${y - h} C${end + 5} ${y} ${end + 5} ${y + h * 0.3} ${end + 7} ${y + h * 0.45} L${x + 10} ${y + h * 0.5} L${x + 10} ${y + 9} L${end - 4} ${y + 9}Z`,
        ),
      ),
    );
    s.g.restore();
  }
  // Back of the hand, open at the wrist so that it grows out of the arm.
  part(
    s,
    c,
    'M151 347 C143 346 132 342 122 341 C114 340 107 341 104 344 C101 347 101 351 103 353 C100 355 100 360 103 363 C101 366 103 370 106 372 C105 376 108 381 114 381 C126 381 140 375 150 369',
    ' C159 366 160 350 151 347Z',
    'M160 361 C142 368 126 373 104 372 L104 386 L160 386Z',
  );
  // Tendons fade from the knuckles.
  s.line([104, 353], [111, 353], [119, 354], 1.2, deep);
  s.line([104, 363], [111, 362], [119, 361], 1.2, deep);
  // Thumb closing over the index finger.
  part(
    s,
    c,
    'M131 344 C125 337 119 333 112 332 C104 331 97 333 95 337 C94 342 98 345 104 345 C112 345 118 347 124 352',
    ' C132 358 142 358 144 352 C142 348 136 346 131 344Z',
  );
  s.line([112, 344.5], [105, 345], [98, 342], 2, deep);
  s.line([111, 334], [113, 337], [112, 340], 1, ink);
}
/** Gauntlet with a bell cuff, long bracer with a fin, or claws. */
function bracer(s: Sheet, it: Item, elbow: P, wrist: P, k: number) {
  const p = paletteOf(it);
  const long = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]) / 108;
  s.place(
    elbow,
    (-angleOf(elbow, wrist) * Math.PI) / 180,
    [100, 100],
    () => [cuff, fins, claws][it.variant % 3](s, it, p),
    // Blades and horns always point away from the body.
    elbow[0] > 324 ? -k : k,
    long,
  );
}
function cuff(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  for (let i = 2; i >= 0; i--) {
    const y = 158 + i * 17;
    const w = 24 - i * 2.4;
    s.metal(
      `M${100 - w} ${y} L${100 + w} ${y} L${99 + w} ${y + 15} L100 ${y + 24} L${101 - w} ${y + 15}Z`,
      i % 2 ? mix(p.plate, p.dark, 0.35) : p.plate,
      100 - w,
      y,
      100 + w,
      y + 20,
    );
  }
  if (r >= 2)
    for (const q of [-1, 1])
      horn(
        s.g,
        s.at(100 + q * 28, 136),
        s.at(100 + q * 50, 130),
        s.at(100 + q * 52, 92 - r * 4),
        24,
        lit(it) ? p.glow : p.trim,
        lit(it),
      );
  s.metal(
    'M62 120 L82 128 L100 116 L118 128 L138 120 L128 164 L100 176 L72 164Z',
    p.plate,
    62,
    118,
    138,
    172,
  );
  s.trim('M62 120 L82 128 L100 116 L118 128 L138 120', 8, p.trim);
  s.trim('M72 164 L100 176 L128 164', 6, p.trim);
  emblem(s.g, it, ...s.at(100, 146), 34, r >= 2 ? p.glow : p.trim, r >= 2);
}
function fins(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  // Blades along the outer side.
  for (let i = 0; i < 1 + ((r + 1) >> 1); i++)
    horn(
      s.g,
      s.at(80, 184 - i * 22),
      s.at(50, 172 - i * 24),
      s.at(38 - r, 118 - i * 26 - r * 3),
      34,
      lit(it) && i % 2 === 0 ? p.glow : i % 2 ? p.plate : p.trim,
      lit(it) && i % 2 === 0,
    );
  s.metal(
    'M74 112 C90 122 110 122 126 112 L117 204 C106 212 94 212 83 204Z',
    p.plate,
    74,
    108,
    128,
    204,
  );
  s.metal(
    'M90 122 L110 122 L106 200 L100 208 L94 200Z',
    mix(p.plate, p.trim, 0.5),
    88,
    118,
    112,
    204,
  );
  for (const y of [134, 182]) {
    s.cloth(
      `M76 ${y} C92 ${y + 9} 108 ${y + 9} 124 ${y} L123 ${y + 12} C108 ${y + 20} 92 ${y + 20} 78 ${y + 12}Z`,
      p.cloth,
    );
    s.metal(`M93 ${y + 4} L107 ${y + 4} L107 ${y + 21} L93 ${y + 21}Z`, p.trim, 93, y, 107, y + 20);
  }
  s.trim('M73 113 C90 123 110 123 127 113', 7, p.trim);
  s.trim('M83 203 C94 211 106 211 117 203', 7, p.trim);
  if (r >= 2) gem(s.g, ...s.at(100, 167), 17, 30, p.glow, 22);
}
function claws(s: Sheet, it: Item, p: Tones) {
  const r = it.rank;
  // They start at the wrist and pass over the knuckles.
  const n = r >= 3 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const x = 100 + (i - (n - 1) / 2) * 15;
    horn(
      s.g,
      s.at(x, 196),
      s.at(x + (x - 100) * 0.9 - 6, 258),
      s.at(x + (x - 100) * 0.5 + 8, 304 + r * 7),
      30,
      lit(it) ? p.glow : mix(p.steel, p.trim, 0.25),
      lit(it),
    );
  }
  for (let i = 3; i >= 0; i--) {
    const y = 124 + i * 20;
    const w = 27 - i * 2;
    s.metal(
      `M${100 - w} ${y} L100 ${y + 11} L${100 + w} ${y} L${99 + w} ${y + 19} L100 ${y + 32} L${101 - w} ${y + 19}Z`,
      i % 2 ? mix(p.plate, p.dark, 0.4) : p.plate,
      100 - w,
      y,
      100 + w,
      y + 26,
    );
    s.trim(`M${101 - w} ${y + 19} L100 ${y + 32} L${99 + w} ${y + 19}`, 4, p.trim);
  }
  if (r >= 2) horn(s.g, s.at(78, 140), s.at(54, 134), s.at(50, 92 - r * 4), 28, p.trim);
  emblem(s.g, it, ...s.at(100, 152), 30, r >= 2 ? p.glow : p.trim, r >= 2);
}

/* ---------- what sets each class apart ---------- */
export function scarf(s: Sheet, c: string, back: boolean) {
  if (back)
    s.cloth(
      'M352 150 C410 150 470 100 560 124 C530 130 540 146 580 158 C520 186 440 196 360 172Z',
      dusk(c, 0.22),
      [],
      [
        [370, 162, 450, 160, 540, 142, 5],
        [380, 172, 460, 176, 550, 158, 4],
      ],
    );
  else
    s.cloth(
      'M288 142 C304 156 338 156 352 138 C368 150 372 170 352 182 C330 192 300 190 284 178 C274 166 278 150 288 142Z',
      c,
      ['M330 164 C346 160 358 150 364 140 L380 180 L320 196 C334 184 338 174 330 164Z'],
      [
        [284, 158, 316, 176, 356, 158, 4],
        [286, 170, 316, 186, 356, 172, 3],
      ],
    );
}
export function strap(s: Sheet, metal: string) {
  s.cloth(
    'M364 172 L380 178 C346 260 306 340 262 402 L254 388 C300 326 336 250 364 172Z',
    '#6a4a30',
    ['M380 178 C346 260 306 340 262 402 L258 396 C304 332 342 252 373 175Z'],
  );
  s.metal('M318 270 L336 280 L326 300 L308 288Z', metal, 308, 270, 336, 300);
}
export function quiver(s: Sheet, aura: string, metal: string) {
  for (let i = 0; i < 5; i++) {
    const x = 408 + i * 9;
    const y = 88 + (i % 2) * 14 + i * 5;
    const c = i % 2 ? '#eef2f8' : aura;
    s.line([x - 30, y + 90], [x - 14, y + 50], [x, y], 2.4, '#cbb894');
    s.cloth(
      `M${x + 6} ${y - 14} L${x + 10} ${y + 6} L${x - 4} ${y + 34} L${x - 11} ${y + 28} L${x - 6} ${y + 2}Z`,
      c,
    );
  }
  s.cloth('M392 130 L442 152 L380 300 L340 280Z', '#6a4a30');
  s.trim('M392 132 L441 154', 9, metal);
}
/** Embroidered bands of the healer and chains of the mage. */
export function regalia(s: Sheet, cls: ClassId, aura: string, metal: string) {
  if (cls === 'sanador') {
    s.cloth(
      'M278 206 L292 200 C290 290 284 400 272 520 L262 536 L254 518 C268 400 276 300 278 206Z',
      '#f6f3ea',
    );
    s.cloth(
      'M358 200 L372 206 C382 290 394 400 398 520 L388 536 L378 520 C374 400 368 300 358 200Z',
      '#f6f3ea',
    );
    s.trim('M283 214 C280 300 274 400 262 522', 5, metal);
    s.trim('M366 214 C374 300 384 400 388 522', 5, metal);
    gem(s.g, ...s.at(264, 500), 13, 28, aura, 18);
    gem(s.g, ...s.at(387, 500), 13, 28, aura, 18);
  } else {
    s.trim('M276 214 C296 244 340 246 364 212', 4, metal);
    s.trim('M276 214 C298 262 342 262 364 212', 4, metal);
    gem(s.g, ...s.at(320, 252), 17, 32, aura, 24);
  }
}

/* ---------- cape: a second cloth, flying behind the coat ---------- */
export function cape(s: Sheet, item: Item, { wind, long }: Pose['cape']) {
  // Shear: the lower it hangs, the further the wind takes it.
  const [, y] = s.at(318, 180);
  s.g.save();
  s.g.transform(1, 0, wind, long, -y * wind, y * (1 - long));
  drape(s, item);
  s.g.restore();
}
function drape(s: Sheet, item: Item) {
  const p = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const c = mix(p.cloth, '#ffffff', 0.08);
  const warm = lit(item) || r >= 3;
  const border = warm ? p.glow : p.trim;
  // Hem from the near corner to the far one.
  const low = v === 1 ? 760 : 800;
  const a: P = [v === 1 ? 104 : 70, low + r * 8];
  const b: P = [v === 1 ? 566 : 600, low + 60 + r * 8];
  const pt = (t: number, dy: number) =>
    `${a[0] + (b[0] - a[0]) * t} ${a[1] + (b[1] - a[1]) * t + dy}`;
  let hem = '';
  if (v === 2) {
    // Banner: long tails split between them, each one ending in two points.
    const n = 3;
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [i / n, (i + 1) / n];
      const m = (t0 + t1) / 2;
      const down = i === 1 ? 74 : 24;
      hem += ` L${pt(t0 + 0.04, down)} L${pt(m, down - 74)} L${pt(t1 - 0.04, down)}`;
      if (i < n - 1) hem += ` L${pt(t1, -190 - r * 8)}`;
    }
  } else if (v === 1) {
    // Heavy cloth: wide waves.
    for (let i = 0; i < 4; i++) hem += ` Q${pt((i + 0.5) / 4, 66)} ${pt((i + 1) / 4, 0)}`;
  } else {
    const n = r >= 2 ? 13 : 7;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const cut = i % 2 ? (r >= 2 ? 22 + r * 8 + rnd(i) * 14 : 10) : 0;
      hem += ` L${pt(t, Math.sin(t * Math.PI) * 46 - cut)}`;
    }
  }
  const edge = `M${a[0]} ${a[1]}${hem} L${b[0]} ${b[1]}`;
  s.cloth(
    `M264 168 C226 260 196 380 180 520 C170 620 ${a[0] + 60} 720 ${a[0]} ${a[1]}${hem} L${b[0]} ${b[1]} C530 780 566 640 524 500 C500 380 470 250 430 172Z`,
    c,
    ['M300 200 C284 400 262 620 236 900 L330 940 C340 700 340 420 330 200Z'],
    [
      [250, 260, 206, 540, 150, 830, 7],
      [256, 300, 232, 600, 210, 850, 7],
      [440, 260, 500, 560, 520, 860, 9],
      [430, 300, 460, 580, 460, 880, 8],
      [460, 300, 540, 600, 580, 850, 7],
    ],
  );
  s.trim(edge, r >= 3 ? 11 : 8, border, warm);
  if (r >= 1) {
    // A second border, woven.
    s.g.save();
    s.g.translate(0, -74);
    s.trim(edge, 4, p.trim);
    s.g.restore();
  }
  s.trim(`M${a[0]} ${a[1]} C${a[0] + 60} 720 170 620 180 520 C196 380 226 260 262 176`, 7, p.trim);
  if (v === 2) {
    // The field of the banner.
    s.cloth('M250 330 L450 330 L470 590 L356 660 L228 590Z', mix(p.plate, p.cloth, 0.3));
    s.trim('M250 330 L450 330 L470 590 L356 660 L228 590Z', 7, p.trim);
  }
  const mark = v === 1 ? [350, 600, 150] : v ? [350, 480, 215] : [346, 470, 185];
  emblem(s.g, item, ...s.at(mark[0], mark[1]), mark[2], r >= 2 ? p.glow : p.trim, r >= 2);
  if (v === 1) {
    // Short second layer over the shoulders.
    const top = 'M194 372 C240 410 280 366 330 404 C380 370 440 410 496 366';
    s.cloth(
      `M262 166 C232 226 208 300 194 372 C240 410 280 366 330 404 C380 370 440 410 496 366 C484 290 462 224 432 170Z`,
      mix(p.cloth, p.plate, 0.45),
      ['M330 170 C344 250 344 340 336 410 L300 400 C312 330 312 250 306 170Z'],
      [
        [262, 210, 238, 290, 226, 380, 7],
        [420, 210, 446, 290, 452, 386, 8],
      ],
    );
    s.trim(top, 9, p.trim);
  }
  // Clasps.
  for (const [x, y] of [
    [268, 178],
    [426, 180],
  ] as P[])
    gem(s.g, ...s.at(x, y), 26, 36, r ? p.glow : p.trim, r >= 2 ? 22 : 0);
}
/** Fur collar of the best capes. */
export function fur(s: Sheet, item: Item) {
  // The mantle always has it; the others, from rank A.
  if (item.rank < 4 && item.variant % 3 !== 1) return;
  const p = paletteOf(item);
  const c = item.rank === 5 ? mix(p.dark, '#6a6488', 0.35) : mix('#f0e8da', p.trim, 0.25);
  for (const [x0, y0, x1, y1, w] of [
    [298, 146, 246, 200, 1],
    [348, 142, 446, 196, -1],
  ]) {
    let out = '';
    let back = '';
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t * t;
      out += `L${x - 5 * w} ${y - 20 - (i % 2) * 7} L${x} ${y - 9} `;
      back = `L${x + 5 * w} ${y + 24 + (i % 2) * 9} L${x} ${y + 12} ` + back;
    }
    s.cloth(
      `M${x0} ${y0} ${out}${back}Z`,
      c,
      [],
      [[x0, y0 + 10, (x0 + x1) / 2, y0 + 16, x1, y1 + 8, 8]],
    );
  }
}
