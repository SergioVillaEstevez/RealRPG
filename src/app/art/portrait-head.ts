import { Look } from '../core/models';
import { CUTS } from './hair';
import { EYE_SHAPES, MOODS, NOSE_SHAPES } from './face-shapes';
import { alpha, blot, cel, G, glow, light, mix, P, pen } from './ink';
import { shade } from './kit';
import { castShadow, drawFront } from './portrait-hair';

export { drawBack } from './portrait-hair';

/*
 * Webtoon head: long sharp face, narrow eyes under a fine lid, a nose told by its shadow,
 * a black shadow under the chin. Expression and marks give each hunter a character.
 * Units: eyes at y = 10, chin at 202 (172 for her), skull half width 118.
 */

/* ---------- face ---------- */
function eye(g: G, look: Look, side: number, closed: boolean, fierce: boolean) {
  const girl = look.body === 'b';
  const kind = look.eyeShape ?? 0;
  const s = EYE_SHAPES[kind] ?? EYE_SHAPES[0];
  const m = MOODS[look.mood ?? 0] ?? MOODS[0];
  const w = s.w * (girl ? 1.2 : 1.16);
  const up = s.up * (girl ? 1.75 : 1.32) * m.lid;
  const lo = s.low * (girl ? 1.45 : 1.15) * m.low;
  const out = s.out * 1.25 + m.slant;
  const r = s.iris * (girl ? 1.62 : 1.3);
  const thick = girl ? 9 : 7;
  const line = '#0d0911';
  const iris = look.eyes ?? look.aura;
  const brow =
    light(look.hairColor) > 0.42 ? mix(shade(look.hairColor, 0.52), '#2a1420', 0.4) : line;
  // Brow: heavy near the nose, a sharp end; the expression moves both ends.
  const lift = side > 0 ? m.one : 0;
  const bi = s.up * 1.3 - (girl ? 19 : 11) + m.inner - lift * 0.5;
  const bo = s.up * 1.3 - (girl ? 21 : 15) + m.outer - lift;
  const fat = girl ? 6.5 : 11;
  g.fillStyle = brow;
  g.fill(
    new Path2D(
      `M${-w + 1} ${bi} C${-w * 0.3} ${(bi + bo) / 2 - 9} ${w * 0.4} ${bo - 9} ${w + 16} ${bo + 7} C${w * 0.5} ${bo + 1} ${-w * 0.2} ${(bi + bo) / 2 + fat * 0.4} ${-w - 2} ${bi + fat}Z`,
    ),
  );
  if (!girl)
    for (let i = 0; i < 4; i++)
      pen(
        g,
        [-w + 4 + i * 7, bi + fat - 3 - i],
        [-w + 5 + i * 8, bi + 1],
        [-w + 9 + i * 9, bi - 6],
        2.4,
        brow,
      );
  if (closed) {
    pen(g, [-w, 6], [0, lo + 10], [w + 8, out + 6], thick, line, 0.2);
    pen(g, [w * 0.7, lo * 0.6 + 2], [w * 0.9, lo + 4], [w + 6, lo + 8], 3.4, line, 1);
    return;
  }
  const upper = `C${-w * 0.62} ${up * 1.24} ${w * 0.26} ${up * 1.52} ${w} ${out}`;
  const lid = new Path2D(
    `M${-w} 7 ${upper} C${w * 0.74} ${lo * 1.25} ${-w * 0.3} ${lo * 1.5} ${-w} 7Z`,
  );
  if (girl) {
    // A touch of colour over the lid.
    const l = g.createLinearGradient(0, up * 1.7, 0, out);
    l.addColorStop(0, alpha(mix(iris, '#c0385e', 0.6), 0));
    l.addColorStop(1, alpha(mix(iris, '#c0385e', 0.6), 0.34));
    g.fillStyle = l;
    g.fill(
      new Path2D(
        `M${-w * 0.4} ${up * 1.1} C${w * 0.1} ${up * 1.9} ${w * 0.9} ${up * 1.4} ${w + 16} ${out - 12} L${w} ${out} C${w * 0.3} ${up * 1.5} ${-w * 0.2} ${up * 1.2} ${-w * 0.4} ${up * 1.1}Z`,
      ),
    );
  }
  g.fillStyle = '#f7f6fb';
  g.fill(lid);
  g.save();
  g.clip(lid);
  const cy = lo * 0.98 - r * 0.8 + (m.lid < 0.8 ? 3 : 0);
  const cx = -2;
  const disc = (k: number, q = k, dy = 0) => {
    g.beginPath();
    g.ellipse(cx, cy + dy, r * k, r * q, 0, 0, 7);
    g.fill();
  };
  // Dark rim, deep top, bright lower half.
  g.fillStyle = mix(iris, '#0c0716', 0.86);
  disc(1, 1.12);
  const l = g.createLinearGradient(0, cy - r, 0, cy + r);
  l.addColorStop(0, mix(iris, '#120c20', fierce ? 0.2 : 0.66));
  l.addColorStop(0.5, iris);
  l.addColorStop(1, mix(iris, '#ffffff', fierce ? 0.6 : 0.5));
  g.fillStyle = l;
  disc(0.86, 0.98);
  // Fibres around the pupil and a crescent of light at the bottom.
  g.strokeStyle = alpha(mix(iris, '#ffffff', 0.55), 0.55);
  g.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const a = 0.25 + (i / 8) * 2.64;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.5);
    g.lineTo(cx + Math.cos(a) * r * 0.76, cy + Math.sin(a) * r * 0.86);
    g.stroke();
  }
  g.fillStyle = alpha(mix(iris, '#ffffff', 0.78), 0.8);
  g.fill(
    new Path2D(
      `M${cx - r * 0.56} ${cy + r * 0.52} Q${cx} ${cy + r * 1.12} ${cx + r * 0.56} ${cy + r * 0.52} Q${cx} ${cy + r * 0.86} ${cx - r * 0.56} ${cy + r * 0.52}Z`,
    ),
  );
  g.fillStyle = '#0a0610';
  // Cats have slits.
  disc(kind === 1 ? 0.18 : fierce ? 0.22 : 0.4, kind === 1 ? 0.62 : 0.46);
  g.fillStyle = 'rgba(46,34,72,.42)';
  g.fill(
    new Path2D(
      `M${-w} 7 ${upper} L${w} ${out + 8} C${w * 0.3} ${up * 0.86} ${-w * 0.45} ${up * 0.6} ${-w} 11Z`,
    ),
  );
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(cx - r * 0.38 * side, cy - r * 0.34, r * 0.27, r * 0.32, 0.25 * side, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(cx + r * 0.42 * side, cy + r * 0.44, r * 0.13, r * 0.15, 0, 0, 7);
  g.fill();
  g.restore();
  if (fierce)
    glow(g, iris, 30, () => {
      g.globalAlpha = 0.55;
      g.fillStyle = mix(iris, '#ffffff', 0.3);
      disc(0.5, 0.5);
      pen(g, [4, cy], [w + 20, out - 8], [w + 74, out - 34], 6, mix(iris, '#ffffff', 0.35), 0.6);
      g.globalAlpha = 1;
    });
  // Upper lid: gains weight outwards and overshoots.
  const wing = girl ? 15 : 10;
  g.fillStyle = line;
  g.fill(
    new Path2D(
      `M${-w - 3} 10 C${-w * 0.62} ${up * 1.24 - 3} ${w * 0.26} ${up * 1.52 - thick} ${w + 2} ${out - thick * 0.7} L${w + wing} ${out - (girl ? 10 : 2)} L${w + 2} ${out + 5} C${w * 0.3} ${up * 1.52 + thick * 0.34} ${-w * 0.5} ${up * 1.24 + 3.4} ${-w - 3} 10Z`,
    ),
  );
  if (girl) {
    pen(g, [w * 0.5, up * 0.92], [w * 0.78, up * 1.06], [w * 0.92, up * 1.34], 4.6, line, 1);
    pen(g, [w * 0.76, up * 0.56], [w * 1.06, up * 0.66], [w + 14, up * 0.98], 5, line, 1);
    pen(g, [w * 0.8, lo * 0.7], [w * 0.9, lo + 1], [w * 0.92, lo + 8], 3, line, 1);
    pen(g, [w * 0.56, lo * 0.98], [w * 0.62, lo + 4], [w * 0.62, lo + 10], 2.6, line, 1);
  }
  pen(g, [w * 0.98, out + 5], [w * 0.7, lo * 1.16], [-w * 0.1, lo * 1.18], 3, line);
  pen(g, [-w - 1, 8], [-w - 5, 11], [-w - 8, 16], 2.8, line, 0.8);
  // Fold above the eye and the hollow under it.
  const fold = alpha(mix(shade(look.skin, 0.42), '#2a1020', 0.4), 0.9);
  pen(g, [-w * 0.55, up * 1.08 - 5], [w * 0.3, up * 1.42 - 10], [w, out - thick - 7], 2.6, fold);
  if (!girl || m.low < 1)
    pen(g, [-w * 0.7, lo + 8], [-w * 0.1, lo + 14], [w * 0.5, lo + 9], 2.2, alpha(fold, 0.5));
}

const tones = (skin: string) => ({
  dark: mix(shade(skin, 0.79), '#8a3a4c', 0.22),
  line: mix(shade(skin, 0.24), '#12070f', 0.55),
});
/** Eyes, nose and mouth: the same pen for the illustration and for the skin of the 3D head. */
export function paintFeatures(
  g: G,
  look: Look,
  o: { turn: number; closed: boolean; fierce?: boolean; flip?: boolean },
) {
  const { turn: T, closed, fierce = false, flip = false } = o;
  const girl = look.body === 'b';
  const { dark, line } = tones(look.skin);
  for (const k of [-1, 1]) {
    g.save();
    g.translate(k * (girl ? 61 : 64) + 14 * T - (k > 0 ? 3 * T : 0), girl ? 14 : 10);
    g.scale(k * (k > 0 ? 1 - 0.13 * T : 1), 1);
    eye(g, look, flip ? -k : k, closed, fierce);
    g.restore();
  }

  g.save();
  if (flip) g.scale(-1, 1);
  // Nose: the shadow of the bridge and a broken line.
  const n = NOSE_SHAPES[look.nose ?? 0] ?? NOSE_SHAPES[0];
  const x = 1 + 21 * T;
  const ny = girl ? 36 + 48 * n.len : 26 + 74 * n.len;
  const nw = (girl ? 13 : 21) * (0.45 + 0.55 * n.wide) * n.out;
  const hump = n.hump * 1400;
  if (girl) {
    blot(g, `M${x - 3} ${ny - 24} L${x + nw} ${ny - 5} L${x - 1} ${ny + 4}Z`, dark);
    pen(g, [x + 1, ny - 13], [x + 5, ny - 2], [x - 4, ny + 3], 3, line);
  } else {
    blot(
      g,
      `M${x - 2} 30 L${x + 6 + hump} ${ny - 52} L${x + nw} ${ny - 20} L${x + 4} ${ny + 3} L${x - 2} ${ny - 4}Z`,
      dark,
    );
    pen(g, [x - 1, 30], [x + 1 + hump, ny - 50], [x, ny - 26], 2.8, line);
    pen(g, [x, ny - 20], [x + 2, ny - 6], [x - 1, ny + 3], 3.6, line, 0.4);
  }
  if (n.wide > 1.2)
    for (const k of [-1, 1])
      pen(g, [x + k * 16, ny - 10], [x + k * 21, ny - 2], [x + k * 13, ny + 1], 2.6, line);
  g.restore();

  mouth(g, look, T, dark, line);
  marks(g, look, T, line, flip);
}

/** Closed mouths are a line with weight at the corners; open ones show teeth. */
function mouth(g: G, look: Look, T: number, dark: string, line: string) {
  const girl = look.body === 'b';
  const kind = look.mouth ?? 0;
  const my = girl ? 119 : 141;
  const mx = 17 * T;
  const w = (girl ? 23 : 34) * ([1, 1.08, 1.05, 0.6, 1, 1.1, 1.12, 1.2][kind] ?? 1);
  const lip = girl ? mix(dark, '#c8385a', 0.55) : dark;
  if (kind === 6 || kind === 7) {
    const grin = kind === 7;
    const low = grin ? 17 : girl ? 27 : 31;
    const p = `M${mx - w} ${my - 6} Q${mx} ${my + (grin ? 3 : 5)} ${mx + w} ${my - (grin ? 11 : 6)} C${mx + w * 0.8} ${my + low * 0.8} ${mx + w * 0.3} ${my + low} ${mx} ${my + low} C${mx - w * 0.4} ${my + low} ${mx - w * 0.8} ${my + low * 0.7} ${mx - w} ${my - 6}Z`;
    cel(
      g,
      p,
      '#4a1322',
      () => {
        if (grin) {
          g.fillStyle = '#f8f7fb';
          g.fillRect(mx - w, my - 14, w * 2, low + 20);
          pen(g, [mx - w, my + 4], [mx, my + 13], [mx + w, my], 2, line, 1);
          for (let i = -3; i <= 3; i++)
            pen(
              g,
              [mx + i * w * 0.27, my - 12],
              [mx + i * w * 0.26, my + 4],
              [mx + i * w * 0.24, my + low],
              1.6,
              alpha(line, 0.7),
              1,
            );
        } else {
          blot(
            g,
            `M${mx - w} ${my - 10} L${mx + w} ${my - 10} L${mx + w * 0.8} ${my + 4} Q${mx} ${my + 12} ${mx - w * 0.8} ${my + 4}Z`,
            '#f8f7fb',
          );
          blot(
            g,
            `M${mx - w * 0.6} ${my + low} Q${mx} ${my + low * 0.44} ${mx + w * 0.6} ${my + low}Z`,
            '#d9566c',
          );
        }
      },
      3,
    );
    for (const k of [-1, 1])
      pen(
        g,
        [mx + k * w, my - 12],
        [mx + k * (w + 5), my - 7],
        [mx + k * (w + 2), my],
        3.4,
        line,
        0.6,
      );
    return;
  }
  const [a, b, c] = [
    [2, 2, -1],
    [-8, -8, 7],
    [3, -11, 2],
    [0, 0, 0],
    [1, 1, 0],
    [0, -9, 3],
  ][kind];
  if (girl || kind === 4)
    blot(
      g,
      `M${mx - w * 0.74} ${my + 1} Q${mx - 6} ${my - 8} ${mx} ${my - 4} Q${mx + 6} ${my - 8} ${mx + w * 0.74} ${my + 1} Q${mx} ${my + (kind === 4 ? 23 : 16) + c} ${mx - w * 0.74} ${my + 1}Z`,
      alpha(lip, girl ? 0.85 : 0.65),
    );
  if (girl)
    pen(
      g,
      [mx - 6, my + 7 + c * 0.5],
      [mx, my + 9 + c * 0.5],
      [mx + 7, my + 6 + c * 0.5],
      3,
      'rgba(255,255,255,.65)',
    );
  const ends: [P, P] = [
    [mx - w, my + a],
    [mx + w, my + b],
  ];
  pen(g, ends[0], [mx, my + c * 1.9], ends[1], girl ? 3.4 : 4.2, line, 0.3);
  // Corners.
  if (!girl)
    for (const [k, e] of [
      [-1, ends[0]],
      [1, ends[1]],
    ] as [number, P][])
      pen(
        g,
        [e[0] - k * 2, e[1] - 3],
        [e[0] + k * 3, e[1]],
        [e[0] + k * 2, e[1] + 5],
        3,
        line,
        0.8,
      );
  if (kind === 5) {
    const tooth = new Path2D(
      `M${mx + w * 0.32} ${my - 1} L${mx + w * 0.68} ${my - 5} L${mx + w * 0.54} ${my + 12}Z`,
    );
    g.fillStyle = '#fff';
    g.fill(tooth);
    g.strokeStyle = line;
    g.lineWidth = 1.8;
    g.stroke(tooth);
  }
  const ly = my + (girl ? 17 : 18);
  pen(g, [mx - w * 0.36, ly], [mx, ly + 4], [mx + w * 0.4, ly - 1], girl ? 3 : 5, dark);
}

/** Scars, freckles and paint: the order is that of MARKS. */
function marks(g: G, look: Look, T: number, line: string, flip: boolean) {
  const girl = look.body === 'b';
  const o = 14 * T;
  const cheek = girl ? 74 : 82;
  const wound = mix(shade(look.skin, 0.72), '#a2303c', 0.5);
  const x = girl ? 61 : 64;
  g.save();
  if (flip) g.scale(-1, 1);
  switch (look.mark ?? 0) {
    case 1:
      // Cut through brow and eye.
      pen(g, [-x + o + 14, -62], [-x + o + 2, 0], [-x + o - 6, 74], 9, wound, 0.2);
      pen(
        g,
        [-x + o + 14, -58],
        [-x + o + 2, 0],
        [-x + o - 6, 70],
        3.4,
        mix(look.skin, '#ffffff', 0.55),
      );
      break;
    case 2:
      pen(g, [-92 + o, cheek - 16], [-64 + o, cheek - 2], [-34 + o, cheek - 14], 7, wound, 0.2);
      for (const i of [-78, -62, -48])
        pen(
          g,
          [i + o + 3, cheek - 21],
          [i + o, cheek - 10],
          [i + o - 3, cheek + 2],
          3.4,
          wound,
          0.5,
        );
      break;
    case 3:
      g.fillStyle = mix(line, '#4a2018', 0.4);
      g.beginPath();
      g.arc(x + o - 8, girl ? 58 : 60, 3.8, 0, 7);
      g.fill();
      break;
    case 4:
      g.fillStyle = alpha(mix(shade(look.skin, 0.62), '#a0452c', 0.5), 0.75);
      for (let i = 0; i < 17; i++) {
        const u = (i / 16) * 2 - 1;
        g.beginPath();
        g.arc(
          u * 78 + o,
          cheek - 18 + ((i * 7) % 4) * 6 - Math.abs(u) * 6,
          2.3 + (i % 3) * 0.5,
          0,
          7,
        );
        g.fill();
      }
      break;
    case 5:
      // Plaster over the nose.
      g.save();
      g.translate(1 + 21 * T, girl ? 54 : 60);
      g.rotate(-0.1);
      cel(
        g,
        'M-30 -9 Q-36 0 -30 9 L30 9 Q36 0 30 -9Z',
        '#f1d3ac',
        () => blot(g, 'M-10 -12 L10 -12 L10 12 L-10 12Z', '#dcb283'),
        2.6,
      );
      g.restore();
      break;
    case 6:
      // Blades of light under the eyes.
      glow(g, look.aura, 16, () => {
        for (const k of [-1, 1]) {
          const q = k * x + o;
          pen(
            g,
            [q - k * 20, 40],
            [q + k * 4, cheek - 22],
            [q + k * 14, cheek + 22],
            11,
            look.aura,
            0.3,
          );
          pen(g, [q + k * 12, 36], [q + k * 28, 52], [q + k * 32, cheek + 2], 8, look.aura, 0.3);
        }
      });
      break;
    case 7:
      // War paint: a band across the face.
      g.fillStyle = alpha(mix(look.aura, '#200a18', 0.25), 0.62);
      g.fill(
        new Path2D(
          `M${-106 + o} 38 L${-30 + o} 44 L${o} 36 L${34 + o} 44 L${98 + o} 38 L${92 + o} 58 L${40 + o} 62 L${o} 54 L${-40 + o} 62 L${-100 + o} 58Z`,
        ),
      );
  }
  g.restore();
}

export function drawHead(g: G, look: Look, closed: boolean, fierce: boolean) {
  const girl = look.body === 'b';
  const skin = look.skin;
  const { dark, line } = tones(skin);
  // How far the face turns to the right: features slide, the far side narrows.
  const T = girl ? 0.4 : 0.35;
  const chin = girl ? 172 : 202;
  const jaw = girl ? 94 : 118;
  const jw = girl ? 88 : 99;
  const tip = girl ? 15 : 19;
  const cx = 15 * T;
  const outline = `M${-117 + 3 * T} -80 C${-120 + 3 * T} 0 ${-jw - 14 + 5 * T} ${jaw - 50} ${-jw + 8 * T} ${jaw} C${-jw + (girl ? 8 : 15) + 9 * T} ${jaw + (girl ? 42 : 34)} ${-tip - 26 + cx} ${chin - 14} ${-tip + cx} ${chin - 4} Q${cx} ${chin + 6} ${tip + cx} ${chin - 4} C${tip + 26 + cx} ${chin - 14} ${jw - (girl ? 8 : 16) - 2 * T} ${jaw + (girl ? 42 : 34)} ${jw - 5 * T} ${jaw} C${jw + 14 - 7 * T} ${jaw - 50} ${118 - 10 * T} 0 ${116 - 9 * T} -80 C112 -212 -112 -212 ${-117 + 3 * T} -80Z`;

  // The solid black under the chin.
  const nk = girl ? 48 : 73;
  blot(
    g,
    `M${-nk} ${jaw + 10} L${-nk} ${jaw + 40} C${-nk + 20} ${chin + 6} ${-20 + cx} ${chin + 34} ${cx} ${chin + 38} C${26 + cx} ${chin + 36} ${nk - 8} ${chin + 10} ${nk} ${jaw + 56} L${nk} ${jaw + 10}Z`,
    '#120c14',
  );

  // Ears, unless the hair covers them. The far one turns out of sight.
  const flow = (CUTS[look.hair] ?? CUTS[0]).flow;
  const bare = flow !== 'fall' || [0, 2].includes(look.hair);
  for (const k of [-1, 1]) {
    if (!bare || (k > 0 && girl && flow === 'fall')) continue;
    g.save();
    g.scale(k, 1);
    g.translate(k > 0 ? -15 * T : -3 * T, 0);
    cel(
      g,
      'M108 -8 C120 -38 154 -34 157 -2 C158 32 140 70 118 78 C110 80 108 60 108 40Z',
      k > 0 ? mix(skin, dark, 0.6) : skin,
      () => blot(g, 'M112 8 C122 -20 142 -18 143 4 C143 26 130 44 122 56 L108 60Z', dark),
      2.8,
    );
    pen(g, [120, -12], [148, -26], [147, 6], 2.6, line);
    pen(g, [147, 6], [144, 30], [126, 42], 2.6, line);
    pen(g, [124, 10], [136, 16], [124, 34], 2.4, line);
    g.restore();
  }

  cel(
    g,
    outline,
    skin,
    () => {
      // One hard shadow from temple to chin.
      blot(
        g,
        girl
          ? `M140 -120 L92 -60 C88 -10 96 20 86 52 C78 92 62 120 ${34 + cx} 160 L${6 + cx} 204 L150 220Z`
          : `M140 -120 L88 -60 C82 -20 94 10 84 44 L72 78 C74 116 58 152 ${30 + cx} 190 L${2 + cx} 230 L150 240Z`,
        dark,
      );
      // The hair drops its own shape on the forehead.
      g.fillStyle = dark;
      castShadow(g, look);
      // Cheekbone.
      if (!girl) pen(g, [-96, 74], [-78, 100], [-54, 112], 5, alpha(dark, 0.7));
      if (girl)
        for (const x of [-62, 78]) {
          const b = g.createRadialGradient(x, 58, 2, x, 58, 34);
          b.addColorStop(0, 'rgba(226,84,100,.2)');
          b.addColorStop(1, 'rgba(226,84,100,0)');
          g.fillStyle = b;
          g.fillRect(x - 40, 18, 80, 80);
        }
    },
    3.4,
  );

  paintFeatures(g, look, { turn: T, closed, fierce });
  drawFront(g, look);
}
