import { ELEMENTS, ElementId, elementOf } from '../core/elements';
import { ClassId, Item } from '../core/models';
import { paletteOf, Palette, PROFILE } from './gear';
import { alpha, blot, both, cel, dusk, edging, G, glow, INK, mix, P, pen, rnd, steel } from './ink';

/*
 * Metal of the illustrated hunter: crown, relic, weapons and shield, with the design of
 * their 3D twins. The clothes are in portrait-body.ts.
 */
const SHINE = 'rgba(255,255,255,.28)';
const edge = (c: Palette, r: number) => (r ? c.trim : mix(c.trim, c.plate, 0.35));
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

/* ---------- head: a crown over the hair, in the coordinates of the head ---------- */
export function crown(g: G, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const trim = edge(c, r);
  both(g, () => {
    // Wings over the ears.
    const blades = 2 + Math.floor(r / 2);
    const up = v === 1 ? 0.45 : v === 2 ? 1.25 : 0.85;
    for (let i = blades - 1; i >= 0; i--) {
      const L = 96 + r * 14 - i * 20;
      const y = -84 + i * 20;
      horn(
        g,
        [-146, y],
        [-176 - L * 0.3, y - L * up * 0.2],
        [-168 - L * (1.2 - up * 0.45), y - L * up],
        24,
        i % 2 ? c.plate : trim,
      );
    }
    if (r >= 2) {
      const L = 84 + r * 24;
      horn(
        g,
        [-74, -158],
        [-128 - (v === 1 ? 40 : 0), -190 - L * 0.4],
        [v === 2 ? -146 : -92, -176 - L],
        34,
        r === 5 ? c.glow : c.trim,
        r === 5,
      );
    }
    if (r >= 4) horn(g, [-34, -138], [-44, -170], [-58, -212], 22, c.trim);
  });
  if (r >= 4) horn(g, [0, -136], [0, -180], [0, -246], 26, c.trim);
  const band = 'M-150 -94 C-128 -136 -64 -142 0 -120 C64 -142 128 -136 150 -94';
  if (r >= 1) {
    g.save();
    g.translate(0, -17);
    edging(g, band, 6, c.plate);
    g.restore();
  }
  edging(g, band, 15, trim);
  both(g, () => {
    if (r >= 2) gem(g, -148, -88, 15, 19, c.glow, 18);
    else cel(g, 'M-148 -110 L-130 -88 L-148 -66 L-166 -88Z', steel(g, -166, -110, -130, -66, trim));
  });
  if (r >= 2) gem(g, 0, -122, 17, 34, c.glow);
}

export function relic(g: G, item: Item, x: number, y: number) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  g.save();
  g.translate(x, y);
  const rings = 1 + Math.min(2, r >> 1);
  const arc = (i: number, from: number, to: number) => {
    const p = new Path2D();
    p.ellipse(0, 0, 92 + i * 24, 30 + i * 22, -0.5 + i * 0.9, from, to);
    g.strokeStyle = INK;
    g.lineWidth = 14;
    g.stroke(p);
    g.strokeStyle = c.trim;
    g.lineWidth = 7;
    g.stroke(p);
  };
  for (let i = 0; i < rings; i++) arc(i, Math.PI, Math.PI * 2);
  if (v === 1)
    glow(g, c.glow, 50, () => {
      cel(g, 'M-50 0 A50 50 0 1 1 50 0 A50 50 0 1 1 -50 0Z', c.glow, () => {
        blot(g, 'M-60 20 C-20 40 30 30 60 -10 L60 60 L-60 60Z', dusk(c.glow, 0.25));
        blot(g, 'M-34 -14 C-28 -34 -10 -40 6 -38 C-8 -28 -20 -16 -24 2Z', '#ffffff');
      });
    });
  else gem(g, 0, 0, v === 2 ? 50 : 42, v === 2 ? 58 : 72, c.glow, 50);
  for (let i = 0; i < rings; i++) arc(i, 0, Math.PI);
  if (r >= 3)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      gem(g, Math.cos(a) * 160, Math.sin(a) * 160, 11, 22, c.glow, 16);
    }
  g.restore();
}

/* ---------- weapons: the grip is at the origin, the business end up ---------- */
function element(g: G, e: ElementId, y0: number, y1: number, w: number) {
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
/** Two slopes meeting in the middle: one takes the light. */
function facets(g: G, w: number, base: string) {
  const l = g.createLinearGradient(-w * 1.2, 0, w * 1.2, 0);
  l.addColorStop(0, mix(base, '#ffffff', 0.6));
  l.addColorStop(0.49, mix(base, '#ffffff', 0.12));
  l.addColorStop(0.51, dusk(base, 0.12));
  l.addColorStop(1, dusk(base, 0.4));
  return l;
}
function blade(g: G, L: number, w: number, curve: number, span: number, grip: number, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const e = elementOf(item);
  const fire = e ? ELEMENTS[e].color : c.glow;
  const base = r === 5 ? '#34323f' : r === 4 ? '#efe3c6' : r ? '#c3cee0' : '#b4bccb';
  // Outline through the same widths as the 3D blade, bent by `curve`.
  const at = (t: number, k: number): P => [curve * t * t + k * w, -46 - L * t];
  const prof = PROFILE[v];
  const smooth = (side: number, q = 1) => {
    const p = prof.map(([t, k]) => at(t * (q < 1 ? 0.9 : 1), k * side * q));
    if (side < 0) p.reverse();
    return p.map(([x, y], i) => {
      if (!i) return `L${x} ${y}`;
      const [a, b] = p[i - 1];
      return `Q${a + (x - a) * 0.35} ${b + (y - b) * 0.6} ${x} ${y}`;
    });
  };
  const form = (q: number) =>
    ('M0 -46 ' + [...smooth(1, q), ...smooth(-1, q)].join(' ') + 'Z').replace('M0 -46 L', 'M');
  for (let i = 0; i < Math.max(0, r - 2); i++) {
    const y = -46 - L * (0.08 + i * 0.1);
    horn(
      g,
      [-w * 0.6, y],
      [-w * 1.9, y - 26],
      [-w * 2, y - L * 0.14],
      w * 0.55,
      r === 5 && !i ? c.glow : c.trim,
      r === 5 && !i,
    );
  }
  glow(g, fire, e ? 46 : 0, () =>
    cel(g, form(1), facets(g, w, base), () => {
      for (const t of [0.2, 0.5, 0.74]) {
        const [x, y] = at(t, 0);
        blot(
          g,
          `M${x - w * 1.6} ${y + w} L${x + w * 1.6} ${y - w * 1.4} l0 ${w * 0.5} L${x - w * 1.6} ${y + w * 1.6}Z`,
          'rgba(255,255,255,.34)',
        );
      }
    }),
  );
  cel(g, form(0.36), dusk(base, 0.55));
  if (r >= 2 || e)
    glow(g, fire, 18, () =>
      pen(g, at(0.02, 0), at(0.45, 0), at(0.84, 0), w * 0.36, mix(fire, '#ffffff', 0.25), 0.6),
    );
  if (e) element(g, e, 46 + L * 0.12, 46 + L * 0.92, w);
  // Grip, pommel and guard.
  cel(
    g,
    `M-13 -40 L13 -40 L15 ${grip * 0.5} L12 ${grip} L-12 ${grip} L-15 ${grip * 0.5}Z`,
    mix(c.dark, '#1b1822', 0.5),
    () => {
      for (let y = -30; y < grip; y += 26)
        pen(g, [-16, y + 12], [0, y + 8], [16, y - 4], 7, c.trim, 1);
    },
  );
  if (r >= 2) gem(g, 0, grip + 14, 17, 24, c.glow, 22);
  else
    cel(
      g,
      `M0 ${grip - 8} L18 ${grip + 12} L0 ${grip + 32} L-18 ${grip + 12}Z`,
      steel(g, -18, grip, 18, grip + 30, c.trim),
    );
  for (const s of [-1, 1]) {
    if (r >= 2) horn(g, [0, -34], [s * span * 0.6, -26], [s * span * 0.8, 22], 20, c.plate);
    horn(
      g,
      [0, -48],
      [s * span * 0.9, -34],
      [s * span, -50 - (r >= 2 ? 66 : r ? 30 : 6)],
      32,
      c.trim,
    );
  }
  if (r) gem(g, 0, -46, 15, 24, c.glow, 18);
  else cel(g, 'M0 -66 L15 -46 L0 -24 L-15 -46Z', steel(g, -14, -60, 14, -30, c.plate));
}
export function sword(g: G, cls: ClassId, item: Item) {
  const big = 1 + item.rank * 0.05;
  if (cls === 'guerrero')
    blade(g, 760 * big, 46 * big, item.variant % 3 ? 34 : 0, 106 * big, 150, item);
  else if (cls === 'tanque') blade(g, 600 * big, 34 * big, 0, 80, 84, item);
  else blade(g, 380 * big, 26 * big, item.variant % 3 === 2 ? 104 : 50, 50, 74, item);
}
export function shield(g: G, item: Item) {
  const e = elementOf(item);
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const lamp = e ? ELEMENTS[e].color : c.glow;
  if (r >= 4)
    both(g, () => {
      for (let i = 0; i < 3; i++)
        horn(g, [-190, -150 + i * 120], [-270, -180 + i * 120], [-300, -280 + i * 120], 32, c.trim);
    });
  const shape = (k: number) => {
    const p = (x: number, y: number) => `${x * k * 230} ${y * k * 330 - 10}`;
    const half = (s: number) =>
      v === 1
        ? [p(s * 0.42, -0.72), p(s * 0.94, -0.86)]
        : v === 2
          ? [p(s * 0.62, -0.98), p(s * 0.94, -0.6)]
          : [p(s * 0.5, -0.92), p(s * 0.94, -0.7)];
    const [a, b] = half(1);
    const [m, n] = half(-1);
    return `M${p(0, v === 2 ? -0.7 : -0.98)} L${a} L${b} C${p(0.92, 0.1)} ${p(0.62, 0.72)} ${p(0, 1.14)} C${p(-0.62, 0.72)} ${p(-0.92, 0.1)} ${n} L${m}Z`;
  };
  cel(g, shape(1), steel(g, -220, -320, 200, 330, c.trim), undefined, 6);
  cel(g, shape(0.85), steel(g, -190, -280, 190, 300, c.plate), () => {
    blot(g, 'M0 -400 L300 -400 L300 100 L0 400Z', alpha(dusk(c.plate, 0.6), 0.6));
    blot(g, 'M-150 -60 L-40 -190 L-8 -190 L-150 -14Z', SHINE);
  });
  both(g, () => {
    cel(g, 'M-7 -180 L-50 -90 L-140 -150 L-70 40 L-7 240Z', steel(g, -140, -180, 0, 200, c.trim));
    if (r >= 3) glow(g, lamp, 20, () => pen(g, [-160, -190], [-164, 60], [-30, 260], 10, lamp));
  });
  if (r >= 2 || e) gem(g, 0, -40, 34, 60, lamp, 40);
  else cel(g, 'M0 -96 L32 -40 L0 16 L-32 -40Z', steel(g, -30, -90, 30, 10, c.trim));
}
/** `pull` is how far the string is drawn, with an arrow on it. */
export function bow(g: G, item: Item, pull = 0) {
  const e = elementOf(item);
  const c = paletteOf(item);
  const r = item.rank;
  const fire = e ? ELEMENTS[e].color : c.glow;
  const L = 500 * (1 + r * 0.05);
  const wood = r >= 4 ? c.plate : r ? c.trim : '#6b4a2e';
  g.strokeStyle = r >= 2 || e ? mix(fire, '#ffffff', 0.4) : '#dfe6ee';
  g.lineWidth = 5;
  g.stroke(new Path2D(`M92 ${-L} L${92 + pull} 0 L92 ${L}`));
  for (const s of [-1, 1]) {
    if (r >= 3)
      for (let i = 0; i < 2; i++)
        horn(
          g,
          [-66 + i * 30, s * L * (0.4 + i * 0.26)],
          [-110 + i * 30, s * L * (0.5 + i * 0.26)],
          [-104 + i * 34, s * L * (0.66 + i * 0.26)],
          24,
          c.trim,
        );
    cel(
      g,
      `M-18 0 C-40 ${s * L * 0.2} -120 ${s * L * 0.36} -84 ${s * L * 0.6} C-50 ${s * L * 0.8} 30 ${s * L * 0.86} 98 ${s * L} C40 ${s * L * 0.78} -20 ${s * L * 0.72} -44 ${s * L * 0.54} C-64 ${s * L * 0.38} -6 ${s * L * 0.2} 18 0Z`,
      steel(g, -110, 0, 60, s * L * 0.7, wood),
    );
    if (r >= 2)
      glow(g, fire, 18, () =>
        pen(g, [-20, s * 60], [-104, s * L * 0.42], [-30, s * L * 0.74], 9, fire),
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
  cel(g, 'M-24 -62 L20 -62 L24 0 L20 62 L-24 62 L-18 0Z', mix(c.dark, '#1b1822', 0.4), () => {
    for (let y = -60; y < 60; y += 24) pen(g, [-26, y + 10], [0, y + 4], [26, y - 6], 6, c.trim, 1);
  });
  if (!pull) return;
  cel(g, `M${92 + pull} -5 L-190 -5 L-190 5 L${92 + pull} 5Z`, '#d9c7a2', undefined, 3);
  glow(g, fire, r >= 2 || e ? 40 : 0, () =>
    cel(g, 'M-280 0 L-180 -26 L-200 0 L-180 26Z', r >= 2 || e ? fire : '#c9d2e0'),
  );
  for (const s of [-1, 1])
    cel(
      g,
      `M${60 + pull} 0 L${84 + pull} ${s * 26} L${-6 + pull} ${s * 26} L${-36 + pull} 0Z`,
      s > 0 ? dusk(fire, 0.3) : fire,
      undefined,
      3,
    );
}
export function staff(g: G, cls: ClassId, item: Item) {
  const e = elementOf(item);
  const c = paletteOf(item);
  const r = item.rank;
  const fire = e ? ELEMENTS[e].color : r ? c.glow : '#4f7fd6';
  const y = cls === 'mago' ? -820 : -700;
  cel(
    g,
    `M-13 700 L-15 ${y + 90} L15 ${y + 90} L13 700Z`,
    steel(g, -15, 0, 15, 0, r >= 2 ? c.dark : '#6b4a34'),
    () => {
      for (let q = -60; q < 60; q += 26)
        pen(g, [-16, q + 12], [0, q + 8], [16, q - 4], 7, c.trim, 1);
    },
  );
  cel(g, 'M0 660 L22 700 L0 800 L-22 700Z', steel(g, -20, 660, 20, 780, c.trim));
  const wood = r ? c.trim : '#6b4a34';
  if (cls === 'mago') {
    for (const s of [-1, 1]) {
      if (r >= 3) horn(g, [s * 104, y + 10], [s * 150, y - 10], [s * 190, y - 80], 26, c.trim);
      horn(g, [0, y + 160], [s * 210, y + 40], [s * 26, y - 200 - r * 14], 44, wood);
    }
    gem(g, 0, y - 10, 48, 84, fire, 70);
  } else {
    const n = 4 + r;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      const L = 70 + r * 14;
      horn(
        g,
        [cx * 120, y + cy * 120],
        [cx * (120 + L / 2), y + cy * (120 + L / 2)],
        [cx * (120 + L), y + cy * (120 + L)],
        26,
        i % 2 && r >= 2 ? fire : c.trim,
        i % 2 > 0 && r >= 2,
      );
    }
    const ring = new Path2D();
    ring.arc(0, y, 126, 0, 7);
    g.strokeStyle = INK;
    g.lineWidth = 27;
    g.stroke(ring);
    g.strokeStyle = steel(g, -120, y - 120, 120, y + 120, wood);
    g.lineWidth = 19;
    g.stroke(ring);
    gem(g, 0, y, 58, 80, fire, 70);
  }
  if (e) {
    g.save();
    g.translate(0, y + 130);
    element(g, e, 0, 300, 90);
    g.restore();
  }
}

/** Light gathering over an open hand. */
export function spell(g: G, x: number, y: number, color: string, soft: boolean) {
  g.save();
  g.translate(x, y);
  const l = g.createRadialGradient(0, 0, 6, 0, 0, 230);
  l.addColorStop(0, alpha(mix(color, '#ffffff', 0.7), 0.95));
  l.addColorStop(0.2, alpha(color, 0.6));
  l.addColorStop(1, alpha(color, 0));
  g.fillStyle = l;
  g.fillRect(-230, -230, 460, 460);
  glow(g, color, 40, () => {
    g.strokeStyle = mix(color, '#ffffff', 0.55);
    for (const [r, w, a, b] of [
      [96, 6, 0.3, 5],
      [122, 3, 2, 7.2],
      [150, 5, 3.4, 5.2],
    ]) {
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(0, 0, r, soft ? r * 0.42 : r, soft ? 0 : -0.4, a, b);
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(0, 0, 30, 0, 7);
    g.fill();
  });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const d = 110 + rnd(i + 5) * 110;
    gem(
      g,
      Math.cos(a) * d,
      Math.sin(a) * d - (soft ? 60 : 0),
      5 + rnd(i) * 6,
      11 + rnd(i) * 12,
      color,
      14,
    );
  }
  g.restore();
}
