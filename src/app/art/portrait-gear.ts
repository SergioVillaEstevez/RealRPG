import { ELEMENTS, ElementId } from '../core/elements';
import { Item } from '../core/models';
import { paletteOf, sagaOf } from './gear';
import { alpha, blot, both, cel, dusk, edging, G, glow, INK, mix, P, pen, rnd, steel } from './ink';

/*
 * Metal of the illustrated hunter: helmets, relics and the parts shared with the weapons
 * of portrait-arms.ts. The clothes are in portrait-body.ts.
 */
/** Tapered blade of metal: thick at `a`, a point at `b`. */
export function horn(g: G, a: P, c: P, b: P, w: number, color: string, hot = false) {
  const draw = () => {
    pen(g, a, c, b, w + 8, INK, 1);
    pen(g, a, c, b, w, color, 1);
    pen(
      g,
      [a[0] - w * 0.16, a[1]],
      [c[0] - w * 0.14, c[1]],
      [b[0], b[1] + (a[1] - b[1]) * 0.14],
      w * 0.3,
      mix(color, '#ffffff', 0.65),
      0.8,
    );
  };
  if (hot) glow(g, color, 34, draw);
  else draw();
}
/** Cut stone with a lit face. */
export function gem(g: G, x: number, y: number, w: number, h: number, color: string, halo = 30) {
  glow(g, color, halo, () =>
    cel(
      g,
      `M${x} ${y - h} L${x + w} ${y} L${x} ${y + h} L${x - w} ${y}Z`,
      mix(color, '#ffffff', 0.18),
      () => {
        blot(g, `M${x} ${y - h} L${x - w} ${y} L${x} ${y + h * 0.1}Z`, mix(color, '#ffffff', 0.75));
        blot(g, `M${x} ${y + h} L${x + w} ${y} L${x} ${y + h * 0.1}Z`, dusk(color, 0.3));
      },
      3.4,
    ),
  );
}

/* ---------- emblem of each material ---------- */
const star = (n: number, R: number, r: number) =>
  'M' +
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / n) * Math.PI - Math.PI / 2;
    const q = i % 2 ? r : R;
    return `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  }).join('L') +
  'Z';
const EMBLEMS = [
  // Scar, rivet, chevrons
  'M-34 -40 L-22 -48 L0 -14 L22 -48 L34 -40 L12 0 L34 40 L22 48 L0 14 L-22 48 L-34 40 L-12 0Z',
  'M0 -46 L40 -23 L40 23 L0 46 L-40 23 L-40 -23Z',
  'M0 -50 L42 -10 L42 14 L0 -24 L-42 14 L-42 -10Z M0 -4 L42 36 L42 58 L0 20 L-42 58 L-42 36Z',
  // Spark, leaf, arrow
  star(4, 58, 13),
  'M0 -58 C36 -30 38 12 7 36 L7 58 L-7 58 L-7 36 C-38 12 -36 -30 0 -58Z',
  'M0 -56 L48 4 L16 -6 L16 52 L0 36 L-16 52 L-16 -6 L-48 4Z',
  // Snow, eye, crystals
  star(6, 58, 14),
  'M-58 0 C-26 -44 26 -44 58 0 C26 44 -26 44 -58 0Z',
  'M0 -58 L18 -20 L42 -32 L31 16 L0 52 L-31 16 L-42 -32 L-18 -20Z',
  // Moon, rift, shard
  'M20 -54 C-62 -50 -62 50 20 54 C-20 26 -20 -26 20 -54Z M34 -16 L40 -4 L52 0 L40 4 L34 16 L28 4 L16 0 L28 -4Z',
  'M0 -60 C10 -22 28 -14 17 0 C28 14 8 24 0 60 C-10 24 -28 14 -15 0 C-28 -14 -8 -22 0 -60Z',
  'M-8 -58 L32 -12 L15 52 L-30 22 L-36 -18Z',
  // Crown, phoenix, sun
  'M-48 36 L-54 -32 L-23 -3 L0 -50 L23 -3 L54 -32 L48 36Z',
  'M0 -18 C-14 -46 4 -50 2 -62 C20 -48 18 -30 10 -16 C34 -24 48 -42 54 -56 C62 -8 36 24 11 26 L0 58 L-11 26 C-36 24 -62 -8 -54 -56 C-48 -42 -34 -24 -10 -16Z',
  star(12, 58, 36),
  // Horned mask, falling star, whirl
  'M0 54 L-17 12 C-52 6 -58 -30 -42 -58 C-40 -32 -25 -20 -11 -18 L0 -42 L11 -18 C25 -20 40 -32 42 -58 C58 -30 52 6 17 12Z',
  star(8, 60, 16),
  'M0 -14 C16 -52 52 -40 56 -8 C40 -26 26 -20 13 7 C38 40 12 62 -20 52 C2 44 8 28 -12 7 C-50 10 -56 -30 -36 -46 C-38 -22 -24 -12 0 -14Z',
];
/** Sign of the material: tells two pieces of the same rank apart at a glance. */
export function emblem(
  g: G,
  item: Item,
  x: number,
  y: number,
  size: number,
  color: string,
  lit = false,
) {
  const saga = sagaOf(item);
  const draw = () => {
    g.save();
    g.translate(x, y);
    g.scale(size / 58, size / 58);
    cel(
      g,
      EMBLEMS[saga],
      color,
      () => {
        blot(g, 'M-70 -70 L10 -70 L-34 70 L-70 70Z', mix(color, '#ffffff', 0.5));
        // Pupil of the sentinel, disc of the black sun.
        if (saga === 7 || saga === 14)
          blot(g, 'M-17 0 A17 17 0 1 1 17 0 A17 17 0 1 1 -17 0Z', '#140f1c');
      },
      Math.min(7, 190 / size),
    );
    g.restore();
  };
  if (lit) glow(g, color, 24, draw);
  else draw();
}

/* ---------- head, in the coordinates of the head: the brow is at y = -110 ---------- */
export function crown(g: G, item: Item) {
  [helm, kabuto, diadem][item.variant % 3](g, item);
}
/** Winged helmet: brow plate, cheek guards and a crest. */
function helm(g: G, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  for (let i = 0; i < 1 + (r >> 1); i++)
    horn(
      g,
      [0, -150 + i * 4],
      [0, -190],
      [0, -226 - r * 15 + i * 34],
      44 - i * 8,
      i % 2 ? c.plate : c.trim,
    );
  both(g, () => {
    const n = 2 + (r >= 1 ? 1 : 0) + (r >= 3 ? 1 : 0);
    for (let i = n - 1; i >= 0; i--) {
      const L = 84 + r * 17 - i * 17;
      const y = -112 + i * 23;
      horn(
        g,
        [-140, y],
        [-186 - L * 0.3, y - L * 0.1],
        [-164 - L * 0.62, y - L * 1.12],
        32,
        i % 2 ? c.plate : c.trim,
      );
    }
    if (r >= 5) horn(g, [-90, -160], [-140, -230], [-104, -330], 30, c.glow, true);
    // Cheek guard.
    cel(
      g,
      'M-140 -96 L-172 -92 L-178 -20 L-160 44 L-136 20 L-144 -30Z',
      steel(g, -178, -90, -130, 40, c.plate),
      () => blot(g, 'M-150 -100 L-130 -100 L-130 60 L-158 50Z', alpha(c.dark, 0.5)),
    );
    if (r >= 2) edging(g, 'M-172 -90 L-177 -20 L-160 42', 5, c.trim);
  });
  cel(
    g,
    'M-162 -82 C-156 -146 -92 -176 0 -180 C92 -176 156 -146 162 -82 L112 -112 C78 -126 38 -124 0 -84 C-38 -124 -78 -126 -112 -112Z',
    steel(g, -150, -180, 130, -80, c.plate),
    () => blot(g, 'M-120 -190 L-70 -190 L-104 -90 L-140 -90Z', 'rgba(255,255,255,.3)'),
  );
  edging(
    g,
    'M-162 -82 L-112 -112 C-78 -126 -38 -124 0 -84 C38 -124 78 -126 112 -112 L162 -82',
    8,
    c.trim,
  );
  emblem(g, item, 0, -142, 25, r ? c.glow : c.trim, r >= 2);
}
/** War helmet with a crescent on the brow and flaps at the sides. */
function kabuto(g: G, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  both(g, () => {
    const L = 96 + r * 30;
    if (r >= 3) horn(g, [-60, -150], [-130, -150 - L * 0.5], [-150, -170 - L * 1.02], 26, c.plate);
    horn(
      g,
      [-6, -150],
      [-110 - r * 5, -150 - L * 0.12],
      [-104 - r * 9, -158 - L],
      46,
      r === 5 ? c.glow : c.trim,
      r === 5,
    );
    // Flaps: overlapping plates that open outwards.
    for (let i = r >= 2 ? 2 : 1; i >= 0; i--) {
      const y = i * 38;
      const x = i * 13;
      cel(
        g,
        `M${-134 - x} ${-118 + y} L${-184 - x} ${-134 + y} L${-206 - x} ${-84 + y} L${-140 - x} ${-66 + y}Z`,
        steel(g, -200, -130 + y, -140, -60 + y, i % 2 ? mix(c.plate, c.dark, 0.4) : c.plate),
      );
      edging(g, `M${-206 - x} ${-84 + y} L${-140 - x} ${-66 + y}`, 6, c.trim);
    }
  });
  cel(
    g,
    'M-160 -92 C-150 -158 -84 -186 0 -186 C84 -186 150 -158 160 -92 C110 -124 60 -132 0 -132 C-60 -132 -110 -124 -160 -92Z',
    steel(g, -150, -186, 140, -90, c.plate),
    () => {
      for (const x of [-92, -46, 46, 92])
        pen(g, [x * 1.16, -100], [x, -150], [x * 0.6, -190], 6, dusk(c.plate, 0.6), 0.6);
    },
  );
  // Visor.
  cel(
    g,
    'M-168 -84 C-120 -122 -60 -134 0 -134 C60 -134 120 -122 168 -84 C118 -104 60 -110 0 -108 C-60 -110 -118 -104 -168 -84Z',
    steel(g, -150, -134, 150, -84, c.trim),
  );
  emblem(g, item, 0, -152, 34, r ? c.glow : c.trim, r >= 2);
}
/** A crown proper: points of different height, stones and, at the top, a halo. */
function diadem(g: G, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  if (r >= 4)
    glow(g, c.glow, 30, () => {
      const p = new Path2D();
      p.ellipse(0, -250 - r * 8, 150, 34, 0, 0, 7);
      g.strokeStyle = INK;
      g.lineWidth = 17;
      g.stroke(p);
      g.strokeStyle = mix(c.glow, '#ffffff', 0.3);
      g.lineWidth = 10;
      g.stroke(p);
    });
  const n = 2 + (r >= 1 ? 1 : 0) + (r >= 3 ? 1 : 0);
  both(g, () => {
    for (let i = n; i >= 1; i--) {
      const x = -(i / n) * 134;
      const y = -128 + (i / n) ** 2 * 30;
      const L = (i % 2 ? 46 : 74) + r * (i % 2 ? 7 : 15);
      cel(
        g,
        `M${x - 21} ${y + 8} L${x * 1.1 - 6} ${y - L} L${x + 21} ${y + 2}Z`,
        steel(g, x - 20, y - L, x + 20, y, i % 2 ? c.plate : c.trim),
      );
      if (r >= 1 && i % 2 === 0) gem(g, x * 1.1 - 6, y - L - 8, 9, 13, c.glow, 16);
    }
    if (r >= 5) horn(g, [-142, -96], [-230, -120], [-236, -236], 26, c.glow, true);
  });
  const top = 92 + r * 22;
  cel(
    g,
    `M-30 -122 L-15 ${-146 - top * 0.45} L0 ${-132 - top} L15 ${-146 - top * 0.45} L30 -122Z`,
    steel(g, -28, -130 - top, 28, -120, c.trim),
  );
  cel(
    g,
    'M-154 -82 C-128 -124 -64 -134 0 -134 C64 -134 128 -124 154 -82 L148 -58 C120 -98 62 -108 0 -106 C-62 -108 -120 -98 -148 -58Z',
    steel(g, -150, -130, 150, -60, c.plate),
  );
  edging(g, 'M-154 -82 C-128 -124 -64 -134 0 -134 C64 -134 128 -124 154 -82', 7, c.trim);
  if (r >= 2) both(g, () => gem(g, -92, -104, 9, 13, c.glow, 14));
  emblem(g, item, 0, -128, 27, r ? c.glow : c.trim, r >= 2);
}

/* ---------- relics: orb, eye and heart ---------- */
export function relic(g: G, item: Item, x: number, y: number) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  g.save();
  g.translate(x, y);
  const rings = v === 0 ? 1 + Math.min(2, r >> 1) : 0;
  const arc = (i: number, from: number, to: number) => {
    const p = new Path2D();
    p.ellipse(0, 0, 100 + i * 24, 30 + i * 24, -0.5 + i * 0.9, from, to);
    g.strokeStyle = INK;
    g.lineWidth = 17;
    g.stroke(p);
    g.strokeStyle = c.trim;
    g.lineWidth = 10;
    g.stroke(p);
  };
  for (let i = 0; i < rings; i++) arc(i, Math.PI, Math.PI * 2);
  if (v === 0) {
    glow(g, c.glow, 50, () =>
      cel(g, 'M-66 0 A66 66 0 1 1 66 0 A66 66 0 1 1 -66 0Z', c.glow, () => {
        blot(g, 'M-80 24 C-24 54 40 34 76 -20 L80 80 L-80 80Z', dusk(c.glow, 0.3));
        blot(g, 'M-46 -18 C-38 -46 -14 -54 8 -51 C-10 -38 -28 -22 -32 2Z', '#ffffff');
      }),
    );
    emblem(g, item, 4, 4, 33, mix(c.glow, '#ffffff', 0.72));
  } else if (v === 1) {
    // Metal lids and rays around an eye that never closes.
    const n = 8 + r * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [p, q] = [Math.cos(a), Math.sin(a)];
      const L = (i % 2 ? 26 : 52) + r * 7;
      horn(
        g,
        [p * 92, q * 66],
        [p * 106, q * 80],
        [p * (104 + L), q * (78 + L)],
        22,
        i % 2 ? c.plate : c.trim,
      );
    }
    cel(
      g,
      'M-134 0 C-74 -92 74 -92 134 0 C74 92 -74 92 -134 0Z',
      steel(g, -120, -80, 110, 80, c.plate),
      undefined,
      5,
    );
    cel(g, 'M-104 0 C-56 -62 56 -62 104 0 C56 62 -56 62 -104 0Z', '#f7f1ea', () =>
      blot(g, 'M-110 -70 L110 -70 L110 -14 C50 -50 -50 -50 -110 -10Z', '#b5a3bd'),
    );
    glow(g, c.glow, 40, () =>
      cel(g, 'M-43 0 A43 43 0 1 1 43 0 A43 43 0 1 1 -43 0Z', c.glow, () => {
        blot(g, 'M-50 10 C-10 34 30 24 50 -10 L50 50 L-50 50Z', dusk(c.glow, 0.25));
      }),
    );
    cel(g, 'M0 -38 L12 0 L0 38 L-12 0Z', '#120c18');
    blot(g, 'M-26 -18 A9 9 0 1 1 -8 -18 A9 9 0 1 1 -26 -18Z', '#ffffff');
    if (r >= 2) gem(g, 0, -86, 13, 20, c.glow, 18);
  } else {
    // Crystal heart in a cage of metal.
    both(g, () => {
      for (let i = 0; i < 1 + (r >> 1); i++)
        horn(
          g,
          [-52, 74 - i * 34],
          [-148, 40 - i * 42],
          [-96, -86 - i * 34 - r * 3],
          26,
          i % 2 ? c.plate : c.trim,
        );
    });
    glow(g, c.glow, 54, () =>
      cel(
        g,
        'M0 96 L-78 14 L-84 -36 L-52 -74 L-20 -66 L0 -38 L20 -66 L52 -74 L84 -36 L78 14Z',
        c.glow,
        () => {
          blot(g, 'M-84 -36 L-52 -74 L-20 -66 L-40 -20Z', mix(c.glow, '#ffffff', 0.75));
          blot(g, 'M-84 -36 L-40 -20 L0 96 L-78 14Z', mix(c.glow, '#ffffff', 0.32));
          blot(g, 'M0 -38 L20 -66 L52 -74 L40 -20Z', mix(c.glow, '#ffffff', 0.42));
          blot(g, 'M40 -20 L84 -36 L78 14 L0 96Z', dusk(c.glow, 0.32));
          for (const [m, n] of [
            [-40, -20],
            [40, -20],
          ] as P[])
            pen(g, [m, n], [0, 0], [0, 96], 4, alpha(INK, 0.6), 0.6);
        },
        5,
      ),
    );
    horn(g, [14, -44], [22, -86], [52, -112 - r * 4], 24, c.trim);
    horn(g, [-14, -44], [-18, -82], [-6, -120 - r * 5], 24, c.plate);
    emblem(g, item, 0, 6, 22, '#ffffff');
  }
  for (let i = 0; i < rings; i++) arc(i, 0, Math.PI);
  if (r >= 3)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      gem(g, Math.cos(a) * 190, Math.sin(a) * 190, 12, 24, c.glow, 16);
    }
  g.restore();
}

/* ---------- power of the element along a weapon ---------- */
export function element(g: G, e: ElementId, y0: number, y1: number, w: number) {
  const color = ELEMENTS[e].color;
  const n = Math.max(4, Math.round((y1 - y0) / 80));
  for (let i = 0; i < n; i++) {
    const y = -(y0 + ((y1 - y0) * (i + 0.5)) / n);
    const s = i % 2 ? 1 : -1;
    const k = 0.75 + 0.5 * rnd(i + 3);
    const x = s * w;
    switch (e) {
      case 'fuego':
        horn(
          g,
          [x * 0.8, y + 30],
          [x + s * 56 * k, y],
          [x + s * 20, y - 110 * k],
          30 * k,
          i % 3 ? color : '#ffc23d',
          true,
        );
        break;
      case 'hielo':
        horn(
          g,
          [x * 0.7, y],
          [x + s * 30, y - 20],
          [x + s * 104 * k, y - 84 * k],
          22 * k,
          i % 3 ? color : '#dff8ff',
          true,
        );
        break;
      case 'rayo':
        glow(g, color, 30, () => {
          g.strokeStyle = mix(color, '#ffffff', 0.4);
          g.lineWidth = 7;
          g.lineJoin = 'miter';
          g.stroke(
            new Path2D(
              `M${x * 0.6} ${y + 40} L${x + s * 44 * k} ${y + 14} L${x + s * 12} ${y - 4} L${x + s * 58 * k} ${y - 50}`,
            ),
          );
        });
        break;
      case 'veneno':
        glow(g, color, 24, () =>
          cel(
            g,
            `M${x} ${y - 30} C${x + 20} ${y} ${x + 16} ${y + 26 * k} ${x} ${y + 26 * k} C${x - 16} ${y + 26 * k} ${x - 20} ${y} ${x} ${y - 30}Z`,
            color,
          ),
        );
        break;
      case 'luz':
        if (i % 2) gem(g, s * (w + 34), y, 9, 30, color, 26);
        else
          glow(g, color, 26, () => {
            g.strokeStyle = mix(color, '#ffffff', 0.4);
            g.lineWidth = 7;
            g.beginPath();
            g.ellipse(0, y, w + 40, 17, -0.1, 0, 7);
            g.stroke();
          });
        break;
      case 'sombra':
        horn(
          g,
          [x * 0.6, y + 40],
          [x + s * 70 * k, y + 10],
          [x + s * 24, y - 90 * k],
          28 * k,
          i % 3 ? color : '#1c0f33',
          true,
        );
    }
  }
}
