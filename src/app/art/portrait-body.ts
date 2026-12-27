import { ClassId, Item } from '../core/models';
import { paletteOf } from './gear';
import { cel, dusk, edging, G, glow, INK, mix, P, pen, rnd, steel } from './ink';
import { shade } from './kit';
import { gem, horn } from './portrait-gear';

/*
 * Body and clothes of the illustrated hunter: slim, walking, coat open in the wind.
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
  ) {}
  at(x: number, y: number): P {
    let k = 1;
    if (this.girl) {
      let i = 1;
      while (i < HER.length - 1 && y > HER[i][0]) i++;
      const [[a, u], [b, v]] = [HER[i - 1], HER[i]];
      const t = Math.min(1, Math.max(0, (y - a) / (b - a)));
      k = u + (v - u) * t * t * (3 - 2 * t);
    }
    return [(x - 318) * 2.9 * k, y * 2.9 + 155];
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
  hood: boolean;
  item?: Item;
}
const STYLE: Record<ClassId, [coat: string, shirt: string, hood: boolean]> = {
  guerrero: ['#3a4478', '#eef3fa', true],
  asesino: ['#2e2a44', '#5b5670', true],
  mago: ['#4b3c92', '#ece8f8', false],
  sanador: ['#e9ebf5', '#4a5578', false],
  tanque: ['#56607c', '#d9dde8', false],
  arquero: ['#35594f', '#eeeadd', true],
};
export function dress(cls: ClassId, item?: Item): Dress {
  const [own, shirt, hood] = STYLE[cls];
  const c = item && paletteOf(item);
  const r = item?.rank ?? 0;
  return {
    // The rank dyes the coat; the class still shows through.
    coat: c && r ? mix(own, mix(c.cloth, '#ffffff', 0.1), cls === 'sanador' ? 0.2 : 0.62) : own,
    shirt: c && r ? mix(c.dark, '#3a3850', 0.35) : shirt,
    pants: '#36303f',
    trim: c && r ? c.trim : '#b9a77c',
    hood,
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
    'M270 166 C282 178 300 183 324 183 C346 182 360 174 370 164 C384 230 384 330 396 402 C350 404 300 412 254 424 C256 350 262 250 262 196Z',
    c,
    [
      'M352 170 C350 240 366 330 372 420 L410 420 L400 160Z',
      girl
        ? 'M262 256 C270 278 292 284 312 274 C298 292 274 294 262 284Z M334 276 C350 284 368 276 380 252 L380 288 C364 296 346 290 334 276Z'
        : 'M262 262 C282 276 304 276 318 266 C300 284 280 288 262 282Z',
    ],
    [
      [380, 300, 330, 330, 258, 344, 5],
      [384, 340, 340, 366, 270, 372, 4],
      [262, 392, 300, 384, 350, 352, 5],
      [356, 398, 330, 384, 306, 388, 4],
      [288, 190, 300, 214, 296, 240, 3],
    ],
  );
  s.trim('M271 169 C284 181 302 186 324 186 C346 185 360 177 369 167', 5, shadow(c));
  const it = d.item;
  if (!it?.rank) return;
  // Fitted breastplate over the shirt, richer with the rank.
  const p = paletteOf(it);
  const r = it.rank;
  const low = girl
    ? 'C268 250 276 280 300 286 C312 288 318 284 322 278 C328 286 338 288 350 284 C368 278 376 250 374 210'
    : 'C266 250 270 276 296 288 L322 302 L350 288 C372 274 378 250 376 210';
  s.metal(
    `M268 206 ${low} L372 192 L346 190 L322 206 L300 192 L272 196Z`,
    p.plate,
    262,
    190,
    380,
    300,
  );
  s.line([322, 206], [322, 250], [322, 300], 1.6);
  s.line([276, 246], [296, 262], [318, 256], 1.6);
  s.line([326, 256], [350, 262], [370, 244], 1.6);
  s.trim(`M268 206 ${low}`, 6, p.trim);
  s.trim('M272 196 L300 192 L322 206 L346 190 L372 192', 5, p.trim);
  if (r >= 2) {
    gem(g, ...s.at(322, 224), 22, 42, p.glow, 26);
    glow(g, p.glow, 18, () => {
      s.line([312, 238], [294, 262], [276, 262], 2.4, p.glow);
      s.line([332, 238], [350, 262], [368, 260], 2.4, p.glow);
    });
  }
  if (r >= 3)
    for (const y of [316, 336, 356]) {
      s.metal(
        `M280 ${y} L322 ${y + 8} L366 ${y - 4} L366 ${y + 9} L322 ${y + 22} L280 ${y + 14}Z`,
        mix(p.plate, p.dark, 0.35),
        280,
        y,
        366,
        y + 20,
      );
    }
}
export function belt(s: Sheet, d: Dress) {
  s.cloth('M244 406 C300 396 350 390 398 388 L402 404 C354 406 304 412 244 424Z', '#4a3a34');
  s.metal('M310 393 L334 390 L336 410 L312 413Z', d.trim, 310, 390, 336, 412);
  if (d.item && d.item.rank >= 1)
    s.cloth('M254 412 C290 438 330 446 372 440 L374 450 C330 458 286 450 252 424Z', '#5b4436');
}
export function legs(s: Sheet, d: Dress) {
  const c = d.pants;
  // Far leg first: it steps behind.
  s.cloth(
    'M318 404 C330 450 340 490 346 530 C356 580 370 620 366 652 C360 700 358 745 360 794 C374 802 394 800 406 790 C404 740 420 690 421 640 C420 560 414 480 398 394Z',
    c,
    [
      'M318 400 C340 470 352 540 362 590 C376 640 372 720 372 800 L350 800 L340 560Z',
      'M362 660 C380 672 400 668 422 646 L420 700 C408 740 408 770 408 800 L394 800 C396 740 392 700 362 690Z',
    ],
    [
      [420, 610, 394, 634, 366, 634, 5],
      [420, 632, 396, 654, 368, 664, 6],
      [406, 764, 384, 778, 360, 772, 4],
      [398, 440, 388, 520, 402, 600, 3],
    ],
  );
  s.cloth(
    'M254 420 C254 480 268 560 274 640 C278 720 288 790 300 862 C316 870 334 868 347 860 C346 780 334 700 331 640 C336 570 334 500 332 448 L352 398Z',
    c,
    [
      'M330 440 C318 520 318 590 314 640 C318 720 334 790 334 870 L352 870 L336 640 L338 440Z',
      'M272 640 C290 656 312 654 332 634 L334 668 C316 676 296 676 278 668Z',
    ],
    [
      [256, 434, 290, 446, 326, 428, 6],
      [262, 470, 294, 460, 330, 436, 5],
      [274, 616, 296, 632, 330, 612, 4],
      [288, 790, 312, 806, 342, 788, 5],
      [294, 826, 316, 838, 345, 822, 5],
      [298, 850, 318, 858, 346, 846, 4],
    ],
  );
  s.line([326, 412], [336, 430], [332, 456], 1.2);
  s.line([266, 430], [276, 446], [262, 462], 1);
}
/** High sneaker seen from the front; (x, y) is where the leg enters. */
function shoe(s: Sheet, x: number, y: number, k: number, c: string, toe: string, trim: string) {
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
  for (let i = 0; i < 5; i++) {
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
    '#e9ebf0',
  );
  s.trim(d('M303 853 C316 861 338 859 350 851'), 5, trim);
}
export function shoes(s: Sheet, item?: Item) {
  const p = item && paletteOf(item);
  const r = item?.rank ?? 0;
  const c = p ? mix(p.plate, p.dark, r ? 0.35 : 0.1) : '#39466e';
  const toe = p ? (r ? mix(p.trim, '#ffffff', 0.15) : '#cfc6b8') : '#e8ebf2';
  const trim = p ? p.trim : '#5a688f';
  shoe(s, 383, 788, 0.86, dusk(c, 0.12), dusk(toe, 0.12), trim);
  shoe(s, 325, 856, 1, c, toe, trim);
  if (!p || !r) return;
  // Light greaves strapped over the trousers.
  s.metal(
    'M364 700 L390 684 L416 696 L408 776 L384 792 L364 776Z',
    dusk(p.plate, 0.12),
    360,
    690,
    414,
    790,
  );
  s.trim('M364 700 L390 684 L416 696', 6, p.trim);
  s.trim('M364 776 L384 792 L408 776', 5, p.trim);
  s.metal('M278 706 L306 686 L336 702 L346 826 L324 852 L298 832Z', p.plate, 276, 700, 346, 840);
  s.trim('M278 706 L306 686 L336 702', 7, p.trim);
  s.trim('M298 832 L324 852 L346 826', 6, p.trim);
  if (r >= 2) {
    glow(s.g, p.glow, 18, () => {
      s.line([308, 712], [314, 770], [323, 834], 2.8, p.glow);
      s.line([390, 706], [390, 740], [385, 776], 2.4, p.glow);
    });
    s.metal('M304 630 L328 654 L308 692 L280 660Z', p.plate, 280, 630, 328, 690);
    s.trim('M304 630 L328 654 L308 692 L280 660Z', 5, p.trim);
  }
  if (r >= 3) {
    horn(s.g, s.at(284, 716), s.at(258, 700), s.at(246, 650 - r * 4), 26, p.trim);
    horn(s.g, s.at(412, 706), s.at(434, 690), s.at(442, 650 - r * 4), 24, p.trim);
  }
}

/* ---------- coat ---------- */
const HEM_L =
  'M298 150 C284 166 276 184 275 206 C272 280 268 340 257 420 C244 500 212 600 208 660 C206 720 226 770 258 808';
const HEM_R =
  'M352 146 C354 172 354 196 358 220 C366 290 376 340 392 400 C398 450 404 490 418 518 C470 545 520 568 552 590 C600 625 640 680 650 740 C654 780 640 800 612 808';
const linesOf = (r: number) => (r >= 3 ? 9 : 7);
/** Lining, behind the legs. */
export function coatBack(s: Sheet, d: Dress) {
  const c = dusk(d.coat, 0.36);
  s.cloth(
    'M262 380 C240 500 215 590 208 656 C262 640 320 664 372 700 C426 724 490 702 512 672 C520 622 524 600 536 580 L420 390Z',
    c,
    ['M262 400 C250 520 246 600 250 660 L330 690 L340 420Z'],
    [
      [420, 500, 450, 600, 430, 712, 8],
      [440, 500, 490, 590, 486, 690, 7],
      [380, 520, 396, 610, 384, 700, 6],
      [250, 480, 232, 580, 230, 660, 5],
    ],
  );
  if (d.item?.rank) s.trim('M210 650 C262 634 320 658 372 694 C426 718 488 698 510 668', 5, d.trim);
}
export function coatRight(s: Sheet, d: Dress) {
  const r = d.item?.rank ?? 0;
  s.cloth(
    HEM_R +
      ' C650 812 670 780 664 716 C682 650 672 570 620 525 C570 490 500 490 466 462 C450 440 442 420 440 400 L450 200 C440 180 420 166 400 160 C380 154 366 148 352 146Z',
    d.coat,
    [
      'M400 200 C404 290 412 340 428 400 C440 440 450 470 470 480 C440 480 420 450 408 410 C398 360 392 290 388 200Z',
      'M468 462 C540 520 610 560 648 700 C640 650 610 610 552 584 C510 566 470 548 420 518 C450 520 470 510 468 462Z',
    ],
    [
      [470, 474, 560, 500, 636, 620, 8],
      [440, 440, 450, 500, 520, 556, 7],
      [364, 210, 384, 300, 404, 390, 3],
      [660, 600, 676, 680, 652, 790, 7],
      [380, 170, 396, 230, 392, 320, 4],
    ],
  );
  if (r) {
    s.trim(HEM_R, linesOf(r), d.trim);
    if (r >= 3) {
      const p = paletteOf(d.item!);
      s.trim('M664 716 C682 650 672 572 620 528 C586 502 540 496 500 484', 5, p.glow, true);
    }
  }
}
export function coatLeft(s: Sheet, d: Dress) {
  const r = d.item?.rank ?? 0;
  s.cloth(
    HEM_L +
      ' C220 800 186 760 178 700 C180 620 208 520 238 410 C246 350 244 300 244 250 C246 215 250 190 262 170 C274 158 286 152 298 150Z',
    d.coat,
    [
      'M244 330 C256 380 250 430 232 500 C214 570 200 640 206 720 C190 680 200 560 226 470 C240 420 240 380 244 330Z',
    ],
    [
      [266, 240, 254, 330, 246, 420, 4],
      [262, 400, 232, 500, 210, 610, 5],
      [180, 690, 196, 750, 244, 800, 5],
      [286, 170, 268, 220, 264, 300, 4],
    ],
  );
  if (r) s.trim(HEM_L, linesOf(r), d.trim);
}
export function hood(s: Sheet, d: Dress) {
  const c = d.coat;
  if (d.hood) {
    s.cloth(
      'M346 134 C358 126 374 128 386 122 C394 112 410 108 422 114 C446 122 478 134 488 152 C492 174 480 188 452 194 C440 180 422 172 406 166 C386 168 368 178 358 196 C352 176 348 154 346 134Z',
      c,
      [
        'M386 124 C410 132 440 134 462 148 C470 160 462 176 448 190 C456 160 430 150 400 148 C376 148 362 160 356 184 L350 150Z',
      ],
      [
        [392, 118, 430, 124, 474, 156, 5],
        [360, 136, 380, 142, 404, 164, 4],
      ],
    );
    s.cloth(
      'M304 142 C288 146 262 162 252 190 C262 182 272 180 276 192 C282 172 292 160 303 154Z',
      c,
      [],
      [[298, 150, 276, 162, 262, 182, 4]],
    );
  } else {
    // Tall open collar.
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
  }
}
export function sleeveLeft(s: Sheet, d: Dress) {
  s.cloth(
    'M264 168 C246 182 242 210 234 236 C224 262 210 280 203 298 C200 312 206 324 214 334 C222 348 234 350 246 342 C260 330 268 312 272 292 C277 250 280 210 278 182Z',
    d.coat,
    ['M276 200 C262 250 262 290 240 316 C230 326 220 326 212 330 L240 356 L290 300Z'],
    [
      [238, 226, 250, 250, 268, 256, 5],
      [226, 256, 246, 278, 268, 276, 5],
      [206, 300, 224, 304, 248, 296, 5],
      [206, 314, 226, 320, 254, 310, 4],
    ],
  );
  cuff(s, d, 'M203 300 C202 314 208 326 216 336 C222 346 230 348 240 345');
}
export function sleeveRight(s: Sheet, d: Dress) {
  s.cloth(
    'M404 162 C434 170 448 186 452 208 C458 242 472 272 480 302 C482 326 480 342 470 356 C456 362 436 358 422 348 C416 320 408 290 404 262 C398 226 394 196 404 162Z',
    d.coat,
    ['M400 180 C412 240 424 290 440 330 C450 344 462 350 474 350 L466 370 L410 360 L390 240Z'],
    [
      [452, 226, 436, 250, 410, 254, 5],
      [462, 256, 444, 280, 414, 282, 5],
      [480, 306, 460, 320, 424, 316, 6],
      [480, 326, 460, 340, 424, 332, 5],
      [440, 180, 424, 200, 420, 230, 4],
    ],
  );
  cuff(s, d, 'M422 344 C436 354 456 358 470 353');
}
const cuff = (s: Sheet, d: Dress, path: string) => {
  if (d.item?.rank) s.trim(path, 7, d.trim);
};
/** One armoured shoulder over the coat. */
export function shoulder(s: Sheet, d: Dress) {
  const it = d.item;
  const r = it?.rank ?? 0;
  if (!it || r < 2) return;
  const p = paletteOf(it);
  if (r >= 4)
    horn(
      s.g,
      s.at(446, 186),
      s.at(490, 168),
      s.at(498, 96 - r * 4),
      38,
      r === 5 ? p.glow : p.trim,
      r === 5,
    );
  const n = r >= 3 ? 3 : 2;
  for (let i = n - 1; i >= 0; i--) {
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
  gem(s.g, ...s.at(428, 192), 16, 28, p.glow, 22);
}

/* ---------- arms ---------- */
const armColour = (skin: string, gloves?: Item) =>
  gloves ? mix(paletteOf(gloves).dark, '#34303f', 0.45) : skin;
/** Where each hand holds. */
export const GRIP: P = [106, 352];
export const GRIP_LOW: P = [452, 476];

export function forearm(s: Sheet, skin: string, gloves?: Item) {
  s.cloth(
    'M208 306 C186 322 160 336 138 344 L146 374 C176 368 206 356 226 342Z',
    armColour(skin, gloves),
    [],
    [],
  );
  const c = armColour(skin, gloves);
  s.line([222, 338], [190, 358], [150, 368], 4, gloves ? shadow(c) : flesh(c));
}
export function fist(s: Sheet, skin: string, gloves?: Item) {
  const c = armColour(skin, gloves);
  const ink = mix(dusk(c, 0.7), INK, 0.4);
  // Back of the hand, then the fingers wrapped around the grip.
  s.cloth(
    'M144 342 C132 336 122 326 112 320 C104 320 104 328 108 336 L118 344 L118 374 C128 380 138 378 150 374Z',
    c,
    ['M150 362 C140 366 130 364 120 358 L118 380 L152 380Z'],
    [],
    3,
  );
  const tips: [number, number, number][] = [
    [338, 88, 124],
    [350, 84, 124],
    [361, 86, 122],
    [371, 92, 120],
  ];
  for (const [y, a, b] of tips)
    s.cloth(
      `M${b} ${y - 5} C${b - 12} ${y - 8} ${a + 8} ${y - 8} ${a + 1} ${y - 4} C${a - 3} ${y} ${a - 2} ${y + 6} ${a + 4} ${y + 7} C${a + 14} ${y + 8} ${b - 10} ${y + 7} ${b + 4} ${y + 6}Z`,
      c,
      [`M${a - 4} ${y + 3} L${b + 6} ${y + 3} L${b + 6} ${y + 9} L${a - 4} ${y + 9}Z`],
      [],
      2.6,
    );
  s.line([126, 338], [130, 354], [126, 372], 1, ink);
  if (gloves) bracer(s, gloves, 'M202 302 L146 338 L152 374 L222 346Z', [206, 320], [150, 356], 1);
}
function bracer(s: Sheet, it: Item, d: string, a: P, b: P, way: number) {
  const p = paletteOf(it);
  const r = it.rank;
  const edge = d.match(/-?[\d.]+ -?[\d.]+/g)!;
  if (r >= 2) {
    const n = r >= 4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = a[0] + (b[0] - a[0]) * (0.1 + i * 0.35);
      const y = a[1] + (b[1] - a[1]) * (0.1 + i * 0.35);
      horn(
        s.g,
        s.at(x, y - 6 * way),
        s.at(x + 14 * way, y - 30),
        s.at(x + (way > 0 ? 34 : 30) * 1, y - 46 - r * 4),
        22,
        r === 5 ? p.glow : p.trim,
        r === 5,
      );
    }
  }
  s.metal(d, r ? p.plate : mix(p.plate, p.dark, 0.3), a[0], a[1] - 20, b[0], b[1] + 20);
  s.trim(`M${edge[0]} L${edge[3]}`, 7, p.trim);
  s.trim(`M${edge[1]} L${edge[2]}`, 6, p.trim);
  if (r >= 2)
    glow(s.g, p.glow, 16, () =>
      s.line(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2], b, 2.6, p.glow),
    );
}
/** Hand resting in the pocket of the coat. */
export function pocket(s: Sheet, skin: string, d: Dress, gloves?: Item) {
  const c = armColour(skin, gloves);
  s.cloth(
    'M422 344 C420 372 414 394 408 410 C416 426 428 434 440 436 C442 412 454 382 464 354Z',
    c,
    [],
    [],
  );
  s.line([460, 356], [444, 390], [438, 432], 4, gloves ? shadow(c) : flesh(c));
  if (gloves) bracer(s, gloves, 'M418 350 L410 394 L442 408 L464 358Z', [440, 358], [426, 396], -1);
  s.line([402, 404], [416, 430], [446, 440], 2.4, mix(dusk(d.coat, 0.75), INK, 0.6));
  s.cloth('M400 406 C412 426 428 438 446 440 L446 452 C424 450 406 436 398 414Z', d.coat);
}
export function armLow(s: Sheet, skin: string, gloves?: Item) {
  const c = armColour(skin, gloves);
  s.cloth('M424 344 C426 386 432 426 438 460 L464 456 C468 420 470 390 468 352Z', c);
  s.line([464, 356], [460, 400], [458, 456], 5, gloves ? shadow(c) : flesh(c));
}
export function fistLow(s: Sheet, skin: string, gloves?: Item) {
  const c = armColour(skin, gloves);
  const dark = gloves ? shadow(c) : flesh(c);
  s.cloth(
    'M438 454 C430 464 429 484 435 496 C445 504 461 502 467 490 C471 476 469 462 464 452Z',
    c,
    ['M458 450 C464 470 460 490 446 504 L476 504 L476 450Z'],
  );
  for (const y of [467, 477, 487])
    s.line([432, y], [442, y + 3], [456, y], 1.3, mix(dark, INK, 0.45));
  s.cloth('M437 456 C432 468 440 478 452 476 C458 472 456 466 448 466Z', c, [], [], 2.8);
  if (gloves) bracer(s, gloves, 'M424 358 L434 448 L466 444 L470 360Z', [446, 368], [450, 440], -1);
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
export function cape(s: Sheet, item: Item) {
  const p = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const c = mix(p.cloth, '#ffffff', 0.14);
  // Hem from the near corner to the far one, torn as the rank grows.
  const a: P = [70, 800 + r * 8];
  const b: P = [600, 860 + r * 8];
  const n = r >= 2 ? (v === 2 ? 9 : 13) : 6;
  let hem = '';
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const bow = Math.sin(t * Math.PI) * (v === 1 ? -60 : 46);
    const cut = r >= 2 && i % 2 ? 18 + r * 7 + rnd(i) * 14 : 0;
    hem += ` L${a[0] + (b[0] - a[0]) * t} ${a[1] + (b[1] - a[1]) * t + bow - cut}`;
  }
  const edge = `M${a[0]} ${a[1]}${hem} L${b[0]} ${b[1]}`;
  s.cloth(
    `M264 168 C226 260 196 380 180 520 C170 620 168 720 ${a[0]} ${a[1]}${hem} L${b[0]} ${b[1]} C530 780 566 640 524 500 C500 380 470 250 430 172Z`,
    c,
    ['M280 200 C250 400 230 620 210 900 L420 900 C420 700 420 400 400 200Z'],
    [
      [250, 260, 206, 540, 150, 830, 7],
      [256, 300, 232, 600, 210, 850, 7],
      [440, 260, 500, 560, 520, 860, 9],
      [430, 300, 460, 580, 460, 880, 8],
      [460, 300, 540, 600, 580, 850, 7],
    ],
  );
  s.trim(edge, r >= 3 ? 9 : 7, r >= 3 ? p.glow : p.trim, r >= 3);
  s.trim(`M${a[0]} ${a[1]} C168 720 170 620 180 520 C196 380 226 260 262 176`, 6, p.trim);
}
/** Fur collar of the best capes. */
export function fur(s: Sheet, item: Item) {
  if (item.rank < 4) return;
  const c = item.rank === 5 ? '#2c2a3a' : '#f0e8da';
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
