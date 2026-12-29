/**
 * NEIVER GAMES. A tear opens in the dark, one cut crosses it and the name is what is left.
 * It is the first thing that loads, so it depends on nothing else of the game.
 */
type P = [x: number, y: number];

/** Letters cut with a blade, on a grid of 10 by 14. */
const GLYPHS: Record<string, [wide: number, ...shapes: P[][]]> = {
  N: [
    10.4,
    [
      [0, 1.4],
      [2.7, 0],
      [2.7, 14],
      [0, 14],
    ],
    [
      [7.7, 0],
      [10.4, 0],
      [10.4, 12.6],
      [7.7, 14],
    ],
    [
      [2.7, 0],
      [7.7, 9.2],
      [7.7, 14],
      [2.7, 4.8],
    ],
  ],
  E: [
    8.4,
    [
      [0, 0],
      [8.4, 0],
      [7, 2.7],
      [2.7, 2.7],
      [2.7, 11.3],
      [8.4, 11.3],
      [7, 14],
      [0, 14],
    ],
    [
      [3.3, 5.7],
      [7.4, 5.7],
      [6.1, 8.3],
      [3.3, 8.3],
    ],
  ],
  I: [
    2.7,
    [
      [0, 1.4],
      [2.7, 0],
      [2.7, 12.6],
      [0, 14],
    ],
  ],
  V: [
    10.6,
    [
      [0, 0],
      [3, 0],
      [5.4, 8.4],
      [7.6, 0],
      [10.6, 0],
      [6.4, 14],
      [4.2, 14],
    ],
  ],
  R: [
    9.2,
    [
      [0, 1.4],
      [2.7, 0],
      [2.7, 14],
      [0, 14],
    ],
    [
      [3.3, 0],
      [7.4, 0],
      [9, 1.6],
      [9, 6.4],
      [7.4, 8.2],
      [3.3, 8.2],
      [3.3, 5.6],
      [6.3, 5.6],
      [6.3, 2.6],
      [3.3, 2.6],
    ],
    [
      [4, 8.8],
      [6.8, 8.8],
      [9.4, 14],
      [6.4, 14],
    ],
  ],
  G: [
    9.4,
    [
      [1.6, 0],
      [9.4, 0],
      [8, 2.7],
      [2.7, 2.7],
      [2.7, 11.3],
      [6.7, 11.3],
      [6.7, 8.6],
      [4.9, 8.6],
      [4.9, 6.2],
      [9.4, 6.2],
      [9.4, 14],
      [0, 14],
      [0, 1.6],
    ],
  ],
  A: [
    10.4,
    [
      [3.8, 0],
      [6.6, 0],
      [10.4, 14],
      [7.5, 14],
      [5.2, 4.6],
      [2.9, 14],
      [0, 14],
    ],
    [
      [4, 9.4],
      [6.4, 9.4],
      [7, 11.6],
      [3.4, 11.6],
    ],
  ],
  M: [
    12.4,
    [
      [0, 1.4],
      [2.7, 0],
      [6.2, 6.6],
      [9.7, 0],
      [12.4, 1.4],
      [12.4, 14],
      [9.7, 14],
      [9.7, 5.6],
      [6.2, 12],
      [2.7, 5.6],
      [2.7, 14],
      [0, 14],
    ],
  ],
  S: [
    8.8,
    [
      [1.6, 0],
      [8.8, 0],
      [7.4, 2.7],
      [2.7, 2.7],
      [2.7, 5.6],
      [7.2, 5.6],
      [8.8, 7.2],
      [8.8, 12.4],
      [7.2, 14],
      [0, 14],
      [1.4, 11.3],
      [6.1, 11.3],
      [6.1, 8.3],
      [1.6, 8.3],
      [0, 6.7],
      [0, 1.6],
    ],
  ],
};
/** The crown of the tale, broken in two. */
const CROWN: P[][] = [
  [
    [-12, -7],
    [-7.6, -1.6],
    [-4.6, -10],
    [-1.4, -2.4],
    [-2.4, 0.6],
    [-0.6, 2.6],
    [-1.6, 6],
    [-9.6, 6],
  ],
  [
    [12, -7],
    [7.6, -1.6],
    [4.6, -10],
    [0, -14],
    [0.4, -3],
    [-0.6, 0.6],
    [1.2, 2.8],
    [0.2, 6],
    [9.6, 6],
  ],
];
const lim = (v: number) => Math.max(0, Math.min(1, v));
const out = (v: number) => 1 - (1 - lim(v)) ** 4;
const soft = (v: number) => lim(v) ** 2 * (3 - 2 * lim(v));
/** When the blade crosses, how long until all is in place, and the whole of it. */
const CUT = 1.12;
const SET = 2.5;
const END = 3.7;

/** Draws the word with its left top corner at 0,0 and gives back its width. */
function word(text: string, gap: number, each: (shapes: P[][], x: number, i: number) => void) {
  let x = 0;
  [...text].forEach((l, i) => {
    const [wide, ...shapes] = GLYPHS[l];
    each(shapes, x, i);
    x += wide + gap;
  });
  return x - gap;
}
function trace(c: CanvasRenderingContext2D, shapes: P[][], dx = 0, dy = 0) {
  c.beginPath();
  for (const s of shapes) {
    s.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
    c.closePath();
  }
}

export interface Studio {
  /** Once nothing moves any more: the time to do heavy things. */
  still: Promise<void>;
  /** Goes away, but never before it has been seen. */
  leave(): void;
}
/** `cue` comes when it may begin: that way its sound, when there is one, comes at its time. */
export function studio(cue: Promise<unknown>): Studio {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = document.createElement('div');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', 'NEIVER GAMES');
  box.style.cssText =
    'position:fixed;inset:0;z-index:999;background:#000;transition:opacity .5s;cursor:pointer;touch-action:none';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  box.append(canvas);
  document.body.append(box);
  const c = canvas.getContext('2d')!;
  let [w, h] = [0, 0];
  const size = () => {
    const k = Math.min(2, devicePixelRatio || 1);
    [w, h] = [innerWidth, innerHeight];
    [canvas.width, canvas.height] = [w * k, h * k];
    c.setTransform(k, 0, 0, k, 0, 0);
  };
  size();
  addEventListener('resize', size);

  // The edge of the tear: always the same one.
  const jag = Array.from({ length: 41 }, (_, i) => Math.sin(i * 12.9898) * 43758.5453);
  const rough = (i: number) => (jag[i % 41] - Math.floor(jag[i % 41])) * 2 - 1;
  const dust = Array.from({ length: 130 }, () => ({
    a: Math.random() * 6.283,
    d: 0.25 + Math.random() * 0.9,
    s: Math.random() ** 3 * 2.4 + 0.5,
    v: 0.3 + Math.random(),
    hot: Math.random() < 0.3,
  }));

  function draw(t: number) {
    const u = Math.min(w / 74, h / 47, 15);
    const [cx, cy] = [w / 2, h / 2];
    const after = t - CUT;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    c.save();
    // The blow shakes everything for an instant, and then one slowly gets closer.
    const shake = after > 0 ? Math.exp(-after * 9) * 9 : 0;
    c.translate(cx + Math.sin(t * 90) * shake, cy + Math.cos(t * 77) * shake);
    const near = 1 + soft(after / 5) * 0.05;
    c.scale(near, near);

    /* The tear */
    const open = soft((t - 0.1) / 0.95);
    const shut = after > 0 ? Math.exp(-after * 3.4) : 1;
    const tall = u * 19 * out((t - 0.05) / 0.8);
    if (open > 0 && shut > 0.01) {
      const wide = u * (0.12 + open * 2.4) * shut;
      const edge = (k: number) => {
        c.beginPath();
        for (const s of [-1, 1])
          for (let i = 0; i <= 40; i++) {
            const y = (s < 0 ? i : 40 - i) / 20 - 1;
            const lens = (1 - Math.abs(y) ** 1.7) * wide * k;
            const j = rough(i + (s > 0 ? 17 : 0)) * u * 0.5 * (1 - Math.abs(y));
            const flow = Math.sin(t * 9 + i * 0.8) * u * 0.08;
            c.lineTo(s * lens + j * (0.35 + open) * shut + flow, y * tall);
          }
        c.closePath();
      };
      c.globalCompositeOperation = 'lighter';
      const halo = c.createRadialGradient(0, 0, 0, 0, 0, tall);
      halo.addColorStop(0, `rgba(126,86,255,${0.5 * open * shut})`);
      halo.addColorStop(0.35, `rgba(58,70,220,${0.2 * open * shut})`);
      halo.addColorStop(1, 'rgba(20,20,90,0)');
      c.fillStyle = halo;
      c.fillRect(-w, -h, w * 2, h * 2);
      c.shadowColor = '#7a5cff';
      c.shadowBlur = u * 3;
      c.fillStyle = '#5a3cf0';
      edge(1.25);
      c.fill();
      c.shadowBlur = u;
      c.fillStyle = '#8fdcff';
      edge(0.8);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#ffffff';
      edge(0.42);
      c.fill();
    }
    /* Sparks: first they are drawn in, and the cut throws them out. */
    c.globalCompositeOperation = 'lighter';
    for (const p of dust) {
      const pull = after < 0 ? (1 - ((t * p.v * 0.6 + p.d) % 1)) * 0.9 : 0;
      const fly = after < 0 ? pull : p.d * 0.2 + out(after / (1.6 + p.v)) * p.d * 1.1;
      const live = after < 0 ? open * (1 - pull) : Math.exp(-after * (0.35 + p.v * 0.7));
      if (live < 0.02) continue;
      const r = fly * Math.max(w, h) * 0.62;
      const y = Math.sin(p.a) * r - (after > 0 ? after * after * -4 : 0);
      c.fillStyle = p.hot ? '#ffd98a' : '#8fa8ff';
      c.globalAlpha = live;
      const s = p.s * u * 0.11;
      c.beginPath();
      c.ellipse(
        Math.cos(p.a) * r,
        y,
        s * (after < 0 ? 1 : 1 + 5 * Math.exp(-after * 5)),
        s,
        p.a,
        0,
        6.3,
      );
      c.fill();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';

    /* The name */
    if (after > 0) {
      const k = (u * 60) / word('NEIVER', 2.2, () => {});
      const wide = word('NEIVER', 2.2, () => {});
      c.save();
      c.scale(k, k);
      c.transform(1, 0, -0.14, 1, 0, 0);
      const heat = Math.exp(-after * 2.1);
      const apart = (1 - out(after / 0.7)) * 9;
      // Two halves, one at each side of the cut, that slide back together.
      for (const s of [-1, 1]) {
        c.save();
        c.beginPath();
        c.moveTo(-90, 9.4);
        c.lineTo(90, -9.4);
        c.lineTo(90, s * 80);
        c.lineTo(-90, s * 80);
        c.closePath();
        c.clip();
        c.translate(s * apart * 1.6, s * 0.16 - s * apart * 0.17);
        word('NEIVER', 2.2, (shapes, x) => {
          trace(c, shapes, x - wide / 2, -7);
          const g = c.createLinearGradient(0, -7, 0, 7);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.52, '#dfe6ff');
          g.addColorStop(0.54, '#9fb0ea');
          g.addColorStop(1, '#eef2ff');
          c.fillStyle = g;
          c.shadowColor = `rgba(122,92,255,${0.35 + heat * 0.65})`;
          c.shadowBlur = (6 + heat * 40) * Math.min(2, devicePixelRatio || 1);
          c.fill();
          c.shadowBlur = 0;
          if (heat < 0.03) return;
          c.globalAlpha = heat;
          c.fillStyle = '#fff';
          c.fill();
          c.globalAlpha = 1;
        });
        c.restore();
      }
      // A glint that runs along the steel.
      const run = (after - 0.95) / 0.8;
      if (run > 0 && run < 1) {
        c.save();
        word('NEIVER', 2.2, (shapes, x) => {
          c.save();
          trace(c, shapes, x - wide / 2, -7);
          c.clip();
          const at = (run * 1.4 - 0.7) * wide;
          const g = c.createLinearGradient(at - 6, 0, at + 6, 2);
          g.addColorStop(0, 'rgba(120,220,255,0)');
          g.addColorStop(0.5, 'rgba(120,220,255,.95)');
          g.addColorStop(1, 'rgba(120,220,255,0)');
          c.fillStyle = g;
          c.fillRect(-wide, -9, wide * 2, 18);
          c.restore();
        });
        c.restore();
      }
      /* GAMES, between two lines */
      const come = out((after - 0.45) / 0.8);
      if (come > 0) {
        const gap = 9 + (1 - come) * 9;
        const all = word('GAMES', gap, () => {});
        c.save();
        c.translate(0, 13.2);
        c.scale(0.3, 0.3);
        c.globalAlpha = come;
        c.fillStyle = '#a9b6ff';
        word('GAMES', gap, (shapes, x) => {
          trace(c, shapes, x - all / 2, -7);
          c.fill();
        });
        for (const s of [-1, 1]) {
          const [from, to] = [all / 2 + 7, all / 2 + 7 + 62 * come];
          trace(c, [
            [
              [s * from, -1],
              [s * to, 0],
              [s * from, 1],
            ],
          ]);
          c.fill();
        }
        c.restore();
      }
      /* The crown, whose halves never quite meet again */
      const rise = out((after - 0.2) / 0.9);
      if (rise > 0) {
        c.save();
        c.translate(0, -17.6 + (1 - rise) * 3);
        c.scale(0.44, 0.44);
        c.globalAlpha = rise;
        CROWN.forEach((s, i) => {
          c.save();
          c.translate((i ? 1 : -1) * (0.9 + (1 - rise) * 7), i ? 0.5 : 0);
          c.rotate((i ? 1 : -1) * (0.05 + (1 - rise) * 0.4));
          trace(c, [s]);
          c.fillStyle = '#ffd98a';
          c.shadowColor = '#ff9a3c';
          c.shadowBlur = 18;
          c.fill();
          c.restore();
        });
        c.restore();
      }
      c.restore();
    }
    c.restore();
    /* The blade itself */
    const cut = (t - CUT + 0.09) / 0.42;
    if (cut > 0 && cut < 1) {
      c.save();
      c.translate(cx, cy);
      c.rotate(-0.205);
      c.globalCompositeOperation = 'lighter';
      const long = Math.max(w, h) * 1.1;
      const [from, to] = [
        -long + 2 * long * out((cut - 0.12) / 0.6),
        -long + 2 * long * out(cut * 4),
      ];
      const thick = u * 0.95 * (1 - cut) ** 1.4;
      for (const [k, color] of [
        [2.6, 'rgba(110,80,255,.55)'],
        [1.2, 'rgba(130,220,255,.9)'],
        [0.5, '#fff'],
      ] as const) {
        trace(c, [
          [
            [from, 0],
            [(from + to) / 2, -thick * k],
            [to, 0],
            [(from + to) / 2, thick * k],
          ],
        ]);
        c.fillStyle = color;
        c.fill();
      }
      c.restore();
    }
    if (after > 0 && after < 0.22) {
      c.fillStyle = `rgba(226,232,255,${(1 - after / 0.22) * 0.75})`;
      c.fillRect(0, 0, w, h);
    }
  }

  let [t, last, raf, going, gone] = [0, 0, 0, false, false];
  let quiet = () => {};
  const still = new Promise<void>((r) => (quiet = r));
  const close = () => {
    if (gone) return;
    gone = true;
    box.style.opacity = '0';
    box.style.pointerEvents = 'none';
    setTimeout(() => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('keydown', hurry);
      box.remove();
    }, 520);
  };
  const frame = (now: number) => {
    // What the machine takes to think is not skipped, it is only waited for.
    t += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(t);
    if (t > SET) quiet();
    if (t > END && going) close();
    raf = requestAnimationFrame(frame);
  };
  const hurry = () => {
    t = Math.max(t, END);
  };
  box.addEventListener('pointerdown', hurry);
  addEventListener('keydown', hurry);
  void cue.then(() => {
    if (calm) t = SET;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  });
  return { still, leave: () => (going = true) };
}
