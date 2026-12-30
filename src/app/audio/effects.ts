import { Pen } from './pen';

/** One noise of the game: how long, how loud, how much echo, and how it is drawn. */
interface Effect {
  s: number;
  g: number;
  /** Different takes, so that it does not sound like a machine. */
  n?: number;
  /** Part that goes to the room. */
  room?: number;
  /** Below this many milliseconds from the last one it is not repeated. */
  gap?: number;
  fn: (p: Pen, take: number) => void;
}
const air = (p: Pen, d: number, f: number, g = 1, q = 1.4) => {
  // Up and down: the blade comes and goes.
  p.noise(0, d * 0.55, { f: [f * 0.45, f], q, g, a: d * 0.4 });
  p.noise(d * 0.35, d * 0.65, { f: [f, f * 0.35], q, g: g * 0.8, a: d * 0.08 });
};
const step = (n: number, fn: Effect['fn'], g = 0.16): Effect => ({ s: 0.24, g, n, gap: 90, fn });
const ding = (p: Pen, notes: number[], every: number, d: number, g = 0.6) =>
  notes.forEach((f, i) => p.chime(i * every, d, f, g));
const roar = (p: Pen, d: number, f: number) => {
  const m = p.mouth([
    [f * 6, 2.5, 1],
    [f * 11, 3, 0.7],
    [f * 24, 3, 0.28],
  ]);
  const g = p.grit(3.5, m);
  p.tone(0, d, {
    f: [f * 1.5, f * 0.8],
    type: 'sawtooth',
    g: 0.6,
    a: d * 0.18,
    vib: [27, 160],
    hold: 0.35,
    to: g,
  });
  p.tone(0, d, {
    f: [f * 1.03, f * 0.56],
    type: 'square',
    g: 0.4,
    a: d * 0.22,
    vib: [19, 190],
    hold: 0.3,
    to: g,
  });
  p.noise(0, d, { f: [f * 14, f * 6], q: 0.8, g: 0.5, a: d * 0.2, hold: 0.25, to: m });
};
const steel = (p: Pen, f: number, d: number, g: number) => {
  p.noise(0, 0.02, { f: 6000, q: 0.6, g: g * 0.9, a: 0.001 });
  p.metal(0, d, f, g * 0.5);
};

export const EFFECTS = {
  /* ---------- blows in the air ---------- */
  tajo: { s: 0.34, g: 0.34, n: 3, room: 0.06, fn: (p) => air(p, 0.26, p.any(1500, 2100)) },
  daga: {
    s: 0.22,
    g: 0.26,
    n: 3,
    room: 0.05,
    gap: 45,
    fn: (p) => air(p, 0.15, p.any(2700, 3600), 1, 1.8),
  },
  golpeo: { s: 0.24, g: 0.26, n: 3, gap: 45, fn: (p) => air(p, 0.17, p.any(700, 950), 1, 1.1) },
  mandoble: {
    s: 0.6,
    g: 0.42,
    n: 2,
    room: 0.1,
    fn: (p) => {
      air(p, 0.46, p.any(800, 1050), 1, 1.2);
      p.tone(0.04, 0.36, { f: [95, 60], g: 0.35, a: 0.16 });
    },
  },
  carga: {
    s: 1,
    g: 0.3,
    room: 0.2,
    fn: (p) => {
      p.tone(0, 0.95, { f: [110, 420], type: 'sawtooth', g: 0.25, a: 0.7, cut: [300, 2600] });
      p.noise(0, 0.95, { f: [500, 4200], q: 2.4, g: 0.5, a: 0.8 });
    },
  },
  listo: {
    s: 0.7,
    g: 0.3,
    room: 0.3,
    fn: (p) => {
      p.chime(0, 0.65, 1568, 0.6);
      p.noise(0, 0.12, { f: 5000, g: 0.3 });
    },
  },
  arco: {
    s: 0.4,
    g: 0.34,
    n: 2,
    room: 0.06,
    fn: (p) => {
      p.tone(0, 0.16, { f: [p.any(230, 260), 120], type: 'triangle', g: 0.8, vib: [60, 90] });
      p.noise(0, 0.03, { f: 2400, g: 0.7 });
      p.noise(0.02, 0.3, { f: [3600, 1500], q: 2.6, g: 0.5, a: 0.03 });
    },
  },
  orbe: {
    s: 0.5,
    g: 0.3,
    n: 2,
    room: 0.22,
    fn: (p) => {
      p.tone(0, 0.42, { f: [p.any(480, 560), 1250], g: 0.5, a: 0.03, vib: [24, 120] });
      p.noise(0, 0.4, { f: [900, 3200], q: 3, g: 0.6, a: 0.05 });
    },
  },
  luz: {
    s: 0.8,
    g: 0.26,
    n: 2,
    room: 0.4,
    fn: (p) => {
      ding(p, [1175, 1760, 2349], 0.045, 0.6, 0.5);
      p.noise(0, 0.4, { f: [3000, 7000], q: 1.5, g: 0.25, a: 0.1 });
    },
  },

  /* ---------- what they hit ---------- */
  impacto: {
    s: 0.36,
    g: 0.46,
    n: 4,
    gap: 40,
    room: 0.05,
    fn: (p) => {
      p.thump(0, 0.17, p.any(74, 92), 0.9);
      p.noise(0, 0.07, { f: [p.any(2600, 3400), 900], q: 0.8, g: 0.8, a: 0.001 });
      p.noise(0.012, 0.16, { f: [900, 320], q: 0.9, g: 0.5 });
    },
  },
  punyo: {
    s: 0.26,
    g: 0.46,
    n: 3,
    gap: 40,
    fn: (p) => {
      p.thump(0, 0.14, p.any(92, 116), 1);
      p.noise(0, 0.05, { f: [1500, 500], q: 0.8, g: 0.8, a: 0.001 });
    },
  },
  mazazo: {
    s: 0.7,
    g: 0.62,
    n: 3,
    room: 0.12,
    gap: 50,
    fn: (p) => {
      p.thump(0, 0.42, p.any(48, 56), 1);
      p.noise(0, 0.12, { f: [3200, 600], q: 0.6, g: 0.85, a: 0.001 });
      p.noise(0.02, 0.4, { f: [500, 130], q: 0.8, g: 0.5 });
      p.grains(0.05, 0.3, 9, (t) => p.noise(t, 0.03, { f: p.any(900, 2600), q: 3, g: 0.14 }));
    },
  },
  critico: {
    s: 0.8,
    g: 0.52,
    n: 2,
    room: 0.18,
    fn: (p) => {
      p.thump(0, 0.36, 58, 0.9);
      p.noise(0, 0.1, { f: [5200, 1400], q: 0.7, g: 0.9, a: 0.001 });
      p.metal(0.004, 0.6, p.any(1150, 1300), 0.24);
    },
  },
  bloqueo: {
    s: 0.6,
    g: 0.5,
    n: 3,
    room: 0.12,
    fn: (p) => {
      steel(p, p.any(420, 500), 0.42, 0.8);
      p.thump(0, 0.18, 88, 0.8);
    },
  },
  parada: {
    s: 1.5,
    g: 0.56,
    n: 2,
    room: 0.3,
    fn: (p) => {
      steel(p, p.any(1020, 1120), 1.3, 0.9);
      p.metal(0.012, 1, 1580, 0.3);
      p.thump(0, 0.2, 100, 0.5);
      p.noise(0.02, 0.5, { f: [8000, 3500], q: 1, g: 0.2, a: 0.02 });
    },
  },
  postura: {
    s: 1.6,
    g: 0.56,
    room: 0.3,
    fn: (p) => {
      p.thump(0, 0.6, 46, 1);
      p.metal(0, 1.4, 190, 0.5, [1, 1.52, 2.4, 3.1, 4.6]);
      p.grains(0, 0.5, 16, (t, k) => p.metal(t, 0.16, p.any(2200, 5200), 0.12 * (1 - k)));
    },
  },
  dolor: {
    s: 0.4,
    g: 0.5,
    n: 3,
    fn: (p) => {
      p.thump(0, 0.24, p.any(64, 76), 1);
      p.noise(0, 0.12, { f: [1300, 350], q: 0.9, g: 0.8, a: 0.001 });
    },
  },
  derribo: {
    s: 0.8,
    g: 0.6,
    n: 2,
    room: 0.1,
    fn: (p) => {
      p.thump(0, 0.5, 42, 1);
      p.noise(0, 0.22, { f: [2000, 250], q: 0.6, g: 0.8, a: 0.001 });
      p.thump(0.3, 0.2, 60, 0.4);
    },
  },

  /* ---------- getting out of the way ---------- */
  rueda: {
    s: 0.6,
    g: 0.3,
    n: 2,
    fn: (p) => {
      p.noise(0, 0.22, { f: [500, 1500], q: 0.9, g: 0.6, a: 0.08 });
      p.noise(0.14, 0.36, { f: [900, 260], q: 0.8, g: 0.8, a: 0.05 });
      p.thump(0.2, 0.13, 78, 0.5);
      p.grains(0.16, 0.28, 8, (t) => p.noise(t, 0.03, { f: p.any(600, 1800), g: 0.3 }));
    },
  },
  sombra: {
    s: 0.9,
    g: 0.42,
    room: 0.3,
    fn: (p) => {
      // Swallowed first, and given back afterwards.
      p.noise(0, 0.26, { f: [300, 2400], q: 1.6, g: 0.7, a: 0.24 });
      p.tone(0, 0.27, { f: [170, 48], g: 0.6, a: 0.05 });
      p.noise(0.27, 0.45, { f: [2600, 240], q: 1.1, g: 0.8, a: 0.004 });
      p.thump(0.27, 0.36, 50, 0.7);
      p.tone(0.27, 0.55, { f: [660, 220], type: 'triangle', g: 0.14, vib: [9, 60] });
    },
  },
  parpadeo: {
    s: 0.7,
    g: 0.36,
    room: 0.35,
    fn: (p) => {
      p.tone(0, 0.12, { f: [400, 2600], g: 0.5 });
      p.tone(0.12, 0.4, { f: [2600, 700], g: 0.35, vib: [30, 90] });
      p.noise(0.08, 0.3, { f: [6000, 1800], q: 1.6, g: 0.5 });
    },
  },
  perfecta: {
    s: 1.2,
    g: 0.36,
    room: 0.4,
    fn: (p) => {
      p.noise(0, 0.7, { f: [5200, 420], q: 1.2, g: 0.7, a: 0.03 });
      p.chime(0, 1, 1397, 0.4);
      p.chime(0.05, 1, 2093, 0.3);
    },
  },
  nova: {
    s: 1.4,
    g: 0.5,
    room: 0.35,
    fn: (p) => {
      p.noise(0, 0.12, { f: [800, 4000], q: 1.4, g: 0.4, a: 0.1 });
      p.thump(0.11, 0.6, 52, 1);
      p.noise(0.11, 0.6, { f: [5000, 500], q: 0.7, g: 0.6 });
      [784, 1175, 1568].forEach((f) => p.chime(0.11, 1.1, f, 0.22));
    },
  },
  guardia: {
    s: 0.3,
    g: 0.22,
    fn: (p) => {
      p.metal(0, 0.24, 620, 0.4);
      p.noise(0, 0.14, { f: 1700, g: 0.4 });
    },
  },

  /* ---------- feet ---------- */
  hierba: step(4, (p) => {
    p.noise(0, 0.11, { f: [p.any(2300, 3100), 1400], q: 0.7, g: 0.7, a: 0.02 });
    p.thump(0.005, 0.07, 84, 0.5);
  }),
  piedra: step(4, (p) => {
    p.noise(0, 0.03, { f: p.any(1900, 2500), q: 1.4, g: 0.8, a: 0.001 });
    p.thump(0, 0.07, 122, 0.7);
    p.noise(0.05, 0.07, { f: 3200, q: 0.8, g: 0.14 });
  }),
  madera: step(4, (p) => {
    p.tone(0, 0.09, { f: [p.any(210, 250), 160], type: 'triangle', g: 0.9 });
    p.noise(0, 0.03, { f: 1300, q: 1.2, g: 0.6 });
  }),
  nieve: step(4, (p) => {
    p.grains(0, 0.12, 14, (t) => p.noise(t, 0.022, { f: p.any(1600, 4600), q: 2, g: 0.4 }));
    p.noise(0, 0.14, { f: [1000, 500], g: 0.5, a: 0.03 });
  }),
  arena: step(
    4,
    (p) => p.noise(0, 0.17, { f: [p.any(3400, 4300), 1500], q: 0.6, g: 0.8, a: 0.04 }),
    0.13,
  ),
  agua: step(
    4,
    (p) => {
      p.noise(0, 0.2, { f: [1400, 600], q: 0.9, g: 0.7, a: 0.01 });
      p.grains(0.02, 0.15, 5, (t) =>
        p.tone(t, 0.05, { f: [p.any(500, 900), p.any(1100, 1800)], g: 0.3 }),
      );
    },
    0.2,
  ),
  salto: {
    s: 0.34,
    g: 0.24,
    n: 2,
    fn: (p) => {
      p.noise(0, 0.28, { f: [450, 1500], q: 1, g: 0.8, a: 0.05 });
      p.thump(0, 0.08, 95, 0.5);
    },
  },
  aterriza: {
    s: 0.34,
    g: 0.3,
    n: 2,
    fn: (p) => {
      p.thump(0, 0.16, 76, 0.9);
      p.noise(0, 0.16, { f: [1100, 350], q: 0.8, g: 0.6 });
    },
  },
  caida: {
    s: 0.8,
    g: 0.52,
    room: 0.08,
    fn: (p) => {
      p.thump(0, 0.46, 46, 1);
      p.noise(0, 0.34, { f: [1600, 220], q: 0.6, g: 0.8 });
      p.grains(0.05, 0.4, 14, (t) => p.noise(t, 0.03, { f: p.any(500, 2200), q: 2, g: 0.2 }));
    },
  },
  frena: { s: 0.4, g: 0.2, fn: (p) => p.noise(0, 0.36, { f: [2400, 900], q: 0.8, g: 1, a: 0.03 }) },
  // The strength gathers, breaks the air and stays as a rumble that goes away.
  vuela: {
    s: 1.5,
    g: 0.5,
    room: 0.18,
    fn: (p) => {
      p.noise(0, 0.16, { f: [300, 1900], q: 1.1, g: 0.5, a: 0.1 });
      p.thump(0.13, 0.55, 44, 1);
      p.noise(0.13, 1.1, { f: [2600, 260], q: 0.6, g: 0.85 });
      p.tone(0.13, 0.7, { f: [150, 420], type: 'triangle', g: 0.22 });
      p.grains(0.18, 0.8, 16, (t) => p.noise(t, 0.035, { f: p.any(700, 2600), q: 2, g: 0.16 }));
    },
  },
  estalla: {
    s: 1.4,
    g: 0.5,
    room: 0.25,
    fn: (p) => {
      p.thump(0, 0.4, 58, 1);
      p.noise(0, 0.07, { f: [4200, 1800], q: 0.7, g: 0.9 });
      p.noise(0.03, 1.25, { f: [1700, 320], q: 0.7, g: 0.75, a: 0.03 });
    },
  },
  casco: step(
    3,
    (p) => {
      p.tone(0, 0.06, { f: [p.any(320, 380), 210], type: 'triangle', g: 0.9 });
      p.thump(0, 0.1, 82, 0.8);
    },
    0.24,
  ),

  /* ---------- the powers ---------- */
  fuego: {
    s: 1.3,
    g: 0.5,
    n: 2,
    room: 0.15,
    fn: (p) => {
      p.noise(0, 1.1, { f: [1500, 260], q: 0.6, g: 0.9, a: 0.05 });
      p.thump(0.02, 0.5, 52, 0.8);
      p.grains(0.05, 1, 34, (t, k) =>
        p.noise(t, 0.018, { f: p.any(1800, 6000), q: 2, g: 0.45 * (1 - k * 0.6) }),
      );
    },
  },
  hielo: {
    s: 1.4,
    g: 0.44,
    n: 2,
    room: 0.3,
    fn: (p) => {
      p.noise(0, 0.08, { f: 5200, q: 0.8, g: 0.9, a: 0.001 });
      p.grains(0, 0.7, 26, (t, k) => p.chime(t, 0.22, p.any(1900, 5600), 0.3 * (1 - k * 0.7)));
      p.noise(0, 1.2, { f: [7000, 2600], q: 1.2, g: 0.25, a: 0.06 });
    },
  },
  rayo: {
    s: 1.2,
    g: 0.52,
    n: 2,
    room: 0.22,
    fn: (p) => {
      const g = p.grit(5);
      p.noise(0, 0.06, { f: 4200, q: 0.5, g: 1, a: 0.001 });
      for (let i = 0; i < 7; i++)
        p.tone(i * 0.028, 0.03, { f: p.any(60, 170), type: 'sawtooth', g: 0.4, to: g });
      p.noise(0.03, 0.26, { f: [6500, 1300], q: 0.8, g: 0.7 });
      p.noise(0.08, 1, { f: [320, 70], type: 'lowpass', g: 0.9, a: 0.03 });
    },
  },
  veneno: {
    s: 1,
    g: 0.42,
    n: 2,
    room: 0.12,
    fn: (p) => {
      p.noise(0, 0.8, { f: [3200, 900], q: 1, g: 0.4, a: 0.08 });
      p.grains(0, 0.75, 16, (t) =>
        p.tone(t, 0.07, { f: [p.any(180, 420), p.any(500, 950)], g: 0.45 }),
      );
    },
  },
  bendicion: {
    s: 1.9,
    g: 0.42,
    room: 0.5,
    fn: (p) => {
      ding(p, [587, 740, 880, 1175, 1480], 0.07, 1.3, 0.4);
      [294, 440, 587].forEach((f) =>
        p.tone(0, 1.7, { f, type: 'triangle', g: 0.14, a: 0.3, vib: [5, 9] }),
      );
    },
  },
  vacio: {
    s: 1.6,
    g: 0.5,
    n: 2,
    room: 0.4,
    fn: (p) => {
      p.tone(0, 1.4, { f: [120, 34], g: 0.9, a: 0.04 });
      p.noise(0, 1.2, { f: [240, 1900], q: 2.5, g: 0.5, a: 0.6 });
      p.tone(0.05, 1.2, {
        f: [311, 196],
        type: 'sawtooth',
        g: 0.12,
        a: 0.2,
        vib: [7, 70],
        cut: 1400,
      });
    },
  },
  seismo: {
    s: 1.6,
    g: 0.64,
    n: 2,
    room: 0.12,
    fn: (p) => {
      p.thump(0, 0.9, 36, 1);
      p.noise(0, 1.1, { f: [420, 80], type: 'lowpass', g: 1, a: 0.01 });
      p.grains(0.04, 1, 30, (t, k) =>
        p.noise(t, 0.05, { f: p.any(280, 1500), q: 2, g: 0.4 * (1 - k * 0.7) }),
      );
    },
  },
  filos: {
    s: 0.7,
    g: 0.42,
    n: 2,
    room: 0.16,
    fn: (p) => {
      p.noise(0, 0.32, { f: [900, 5200], q: 1.6, g: 0.9, a: 0.1 });
      p.metal(0.12, 0.5, 1500, 0.24);
      p.noise(0.14, 0.4, { f: [4500, 900], q: 1.2, g: 0.6 });
    },
  },
  definitiva: {
    s: 2.6,
    g: 0.68,
    room: 0.35,
    fn: (p) => {
      p.noise(0, 0.42, { f: [260, 5200], q: 1.4, g: 0.7, a: 0.4 });
      p.thump(0.4, 1.4, 33, 1);
      p.noise(0.4, 1.5, { f: [3600, 130], q: 0.5, g: 0.8, a: 0.004 });
      [147, 220, 294, 440].forEach((f) =>
        p.tone(0.4, 2, { f, type: 'sawtooth', g: 0.1, a: 0.03, cut: [2600, 300] }),
      );
    },
  },

  /* ---------- the others ---------- */
  aviso: {
    s: 0.6,
    g: 0.32,
    gap: 120,
    room: 0.12,
    fn: (p) => {
      p.tone(0, 0.5, { f: [330, 660], type: 'sawtooth', g: 0.35, a: 0.2, cut: [700, 2600] });
      p.metal(0.02, 0.3, 1700, 0.24);
    },
  },
  zarpazo: {
    s: 0.4,
    g: 0.4,
    n: 3,
    fn: (p) =>
      [0, 0.035, 0.07].forEach((t) =>
        p.noise(t, 0.2, { f: [p.any(1500, 2200), 600], q: 1.5, g: 0.8, a: 0.04 }),
      ),
  },
  escupe: {
    s: 0.4,
    g: 0.34,
    n: 2,
    fn: (p) => {
      p.noise(0, 0.12, { f: [600, 1900], q: 2, g: 0.8 });
      p.tone(0.02, 0.28, { f: [520, 190], g: 0.5, vib: [22, 160] });
    },
  },
  rugido: { s: 1.1, g: 0.5, n: 3, room: 0.2, gap: 250, fn: (p) => roar(p, 0.95, p.any(74, 118)) },
  grunyido: {
    s: 0.5,
    g: 0.3,
    n: 3,
    room: 0.08,
    gap: 180,
    fn: (p) => roar(p, 0.38, p.any(105, 165)),
  },
  bramido: {
    s: 2.6,
    g: 0.72,
    n: 2,
    room: 0.4,
    gap: 600,
    fn: (p) => {
      roar(p, 2.3, p.any(42, 54));
      p.noise(0, 2, { f: [260, 90], type: 'lowpass', g: 0.5, a: 0.3 });
    },
  },
  estallido: {
    s: 1.7,
    g: 0.66,
    n: 2,
    room: 0.2,
    fn: (p) => {
      p.noise(0, 0.1, { f: 2600, q: 0.5, g: 1, a: 0.001 });
      p.thump(0, 0.9, 38, 1);
      p.noise(0.01, 1.4, { f: [1900, 90], type: 'lowpass', g: 0.9, a: 0.004 });
      p.grains(0.1, 1.2, 18, (t) => p.noise(t, 0.04, { f: p.any(500, 2400), q: 2, g: 0.16 }));
    },
  },
  mecha: {
    s: 0.6,
    g: 0.16,
    gap: 200,
    fn: (p) => p.noise(0, 0.55, { f: [3000, 6500], q: 1.4, g: 1, a: 0.3 }),
  },
  muere: {
    s: 1.3,
    g: 0.46,
    n: 2,
    room: 0.3,
    fn: (p) => {
      roar(p, 0.5, p.any(66, 92));
      p.noise(0.2, 0.9, { f: [900, 4600], q: 1.4, g: 0.35, a: 0.35 });
      p.grains(0.3, 0.8, 12, (t) => p.chime(t, 0.3, p.any(1200, 3600), 0.1));
    },
  },

  /* ---------- what happens to one ---------- */
  caes: {
    s: 3,
    g: 0.6,
    room: 0.5,
    fn: (p) => {
      p.thump(0, 1, 38, 1);
      [294, 233, 175, 147].forEach((f, i) =>
        p.tone(i * 0.34, 1.8, { f, type: 'triangle', g: 0.4, a: 0.02 }),
      );
      p.tone(1.02, 1.9, { f: 73.4, type: 'sawtooth', g: 0.2, a: 0.1, cut: [700, 120] });
    },
  },
  revive: {
    s: 2.2,
    g: 0.46,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 0.9, { f: [300, 6000], q: 1.2, g: 0.4, a: 0.7 });
      ding(p, [294, 440, 587, 880, 1175], 0.11, 1.5, 0.45);
    },
  },
  cura: { s: 1.1, g: 0.3, room: 0.35, fn: (p) => ding(p, [659, 880, 1319], 0.07, 0.8) },
  pocion: {
    s: 1.2,
    g: 0.36,
    room: 0.2,
    fn: (p) => {
      p.noise(0, 0.03, { f: 1500, q: 3, g: 0.8 });
      [0.1, 0.24, 0.38].forEach((t) => p.tone(t, 0.09, { f: [240, 520], g: 0.6 }));
      ding(p, [784, 1047, 1568], 0.06, 0.6, 0.3);
    },
  },
  forma: {
    s: 2,
    g: 0.6,
    room: 0.35,
    fn: (p) => {
      p.noise(0, 0.6, { f: [200, 3600], q: 1.2, g: 0.7, a: 0.55 });
      p.tone(0, 0.62, { f: [60, 240], type: 'sawtooth', g: 0.3, a: 0.5, cut: [300, 2200] });
      p.thump(0.6, 1, 38, 1);
      p.noise(0.6, 1.1, { f: [3000, 160], q: 0.6, g: 0.7 });
    },
  },
  captura: {
    s: 1.5,
    g: 0.42,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 0.7, { f: [4500, 500], q: 2, g: 0.5, a: 0.4 });
      p.tone(0, 0.7, { f: [900, 260], g: 0.35, a: 0.2, vib: [8, 70] });
      [587, 880, 1175, 1760].forEach((f, i) => p.chime(0.62 + i * 0.05, 0.7, f, 0.35));
    },
  },
  arma: {
    s: 0.8,
    g: 0.34,
    n: 2,
    room: 0.15,
    fn: (p) => {
      p.noise(0, 0.26, { f: [2200, 6200], q: 2.2, g: 0.8, a: 0.2 });
      p.metal(0.2, 0.55, 1850, 0.4);
    },
  },
  silba: {
    s: 0.8,
    g: 0.3,
    room: 0.25,
    fn: (p) => {
      p.tone(0, 0.28, { f: [1300, 2000], g: 0.7, a: 0.04 });
      p.tone(0.32, 0.36, { f: [2100, 1450], g: 0.7, a: 0.03 });
    },
  },

  /* ---------- finds ---------- */
  cofre: {
    s: 2.1,
    g: 0.46,
    room: 0.3,
    fn: (p) => {
      p.metal(0, 0.1, 900, 0.4);
      for (let i = 0; i < 9; i++)
        p.tone(0.08 + i * 0.035, 0.04, {
          f: p.any(150, 300),
          type: 'sawtooth',
          g: 0.18,
          cut: 1100,
        });
      p.thump(0.42, 0.2, 90, 0.7);
      [784, 988, 1175, 1568].forEach((f, i) => p.chime(0.5 + i * 0.09, 1.1, f, 0.4));
      p.grains(0.5, 1, 14, (t) => p.chime(t, 0.3, p.any(2400, 5200), 0.12));
    },
  },
  monedas: {
    s: 0.8,
    g: 0.26,
    n: 2,
    room: 0.1,
    gap: 150,
    fn: (p) => p.grains(0, 0.42, 9, (t) => p.metal(t, 0.22, p.any(2900, 4300), 0.4, [1, 1.5, 2.3])),
  },
  recoge: {
    s: 0.5,
    g: 0.26,
    n: 2,
    room: 0.12,
    fn: (p) => {
      p.noise(0, 0.1, { f: [1800, 3200], g: 0.4, a: 0.03 });
      p.chime(0.05, 0.4, p.any(980, 1080), 0.6);
      p.chime(0.12, 0.36, 1568, 0.4);
    },
  },
  raro: {
    s: 2,
    g: 0.4,
    room: 0.45,
    fn: (p) => {
      ding(p, [740, 988, 1175, 1480, 1976], 0.08, 1.3, 0.5);
      p.noise(0.1, 1.2, { f: [4000, 8500], q: 1.4, g: 0.12, a: 0.4 });
    },
  },
  legendario: {
    s: 3.2,
    g: 0.56,
    room: 0.5,
    fn: (p) => {
      p.thump(0, 0.9, 40, 0.9);
      [294, 370, 440, 587].forEach((f) =>
        p.tone(0, 2.8, { f, type: 'sawtooth', g: 0.12, a: 0.04, cut: [3200, 500] }),
      );
      ding(p, [587, 740, 880, 1175, 1480, 1760, 2349], 0.1, 1.6, 0.34);
    },
  },
  hachazo: {
    s: 0.4,
    g: 0.46,
    n: 3,
    room: 0.08,
    fn: (p) => {
      p.tone(0, 0.12, { f: [p.any(270, 320), 170], type: 'triangle', g: 1 });
      p.noise(0, 0.05, { f: [2600, 1000], q: 0.8, g: 0.9, a: 0.001 });
      p.grains(0.03, 0.22, 7, (t) => p.noise(t, 0.02, { f: p.any(1400, 3000), q: 3, g: 0.25 }));
    },
  },
  picazo: {
    s: 0.7,
    g: 0.42,
    n: 3,
    room: 0.16,
    fn: (p) => {
      steel(p, p.any(1450, 1700), 0.45, 0.7);
      p.grains(0.03, 0.3, 9, (t) => p.noise(t, 0.03, { f: p.any(700, 2400), q: 2.5, g: 0.3 }));
    },
  },
  tala: {
    s: 2,
    g: 0.5,
    room: 0.12,
    fn: (p) => {
      for (let i = 0; i < 12; i++)
        p.noise(i * 0.05 + p.any(0, 0.03), 0.04, { f: p.any(700, 1900), q: 3, g: 0.2 + i * 0.03 });
      p.noise(0.2, 0.75, { f: [900, 2200], q: 0.7, g: 0.45, a: 0.6 });
      p.thump(0.88, 0.5, 48, 1);
      p.noise(0.88, 0.8, { f: [2400, 500], q: 0.6, g: 0.7, a: 0.005 });
    },
  },
  salpica: {
    s: 0.9,
    g: 0.36,
    n: 2,
    fn: (p) => {
      p.noise(0, 0.5, { f: [2600, 700], q: 0.7, g: 0.8, a: 0.01 });
      p.grains(0.08, 0.6, 14, (t) =>
        p.tone(t, 0.06, { f: [p.any(400, 900), p.any(1000, 2200)], g: 0.28 }),
      );
    },
  },
  forja: {
    s: 1.4,
    g: 0.46,
    room: 0.25,
    fn: (p) =>
      [0, 0.26, 0.52].forEach((t, i) => {
        p.metal(t, 0.7, 1250 * (i === 2 ? 1.12 : 1), 0.6);
        p.noise(t, 0.03, { f: 3800, g: 0.7 });
      }),
  },
  rompe: {
    s: 0.9,
    g: 0.42,
    room: 0.15,
    fn: (p) => {
      p.noise(0, 0.06, { f: 3000, q: 0.6, g: 1, a: 0.001 });
      p.grains(0, 0.6, 16, (t) => p.metal(t, 0.14, p.any(900, 3400), 0.24));
      p.tone(0.05, 0.6, { f: [220, 110], type: 'triangle', g: 0.4 });
    },
  },
  portal: {
    s: 2.4,
    g: 0.42,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 2.2, { f: [220, 1500], q: 2.4, g: 0.7, a: 0.8 });
      p.tone(0, 2.2, {
        f: [55, 82],
        type: 'sawtooth',
        g: 0.3,
        a: 0.5,
        cut: [240, 900],
        vib: [5, 30],
      });
      p.tone(0.3, 1.8, { f: [440, 660], g: 0.14, a: 0.6, vib: [6, 40] });
    },
  },
  puerta: {
    s: 0.9,
    g: 0.36,
    room: 0.15,
    fn: (p) => {
      for (let i = 0; i < 8; i++)
        p.tone(i * 0.045, 0.05, { f: p.any(180, 330), type: 'sawtooth', g: 0.16, cut: 900 });
      p.thump(0.42, 0.24, 78, 0.9);
      p.noise(0.42, 0.06, { f: 1500, g: 0.5 });
    },
  },
  piedras: {
    s: 1.1,
    g: 0.34,
    room: 0.4,
    fn: (p) => {
      p.chime(0, 1, 523, 0.8);
      p.tone(0, 0.8, { f: 262, type: 'triangle', g: 0.3 });
    },
  },

  /* ---------- great moments ---------- */
  nivel: {
    s: 3.2,
    g: 0.56,
    room: 0.45,
    fn: (p) => {
      // The first notes of the theme of the hunter, now that the sun is out.
      [440, 587, 659, 740].forEach((f, i) => {
        const t = [0, 0.16, 0.3, 0.44][i];
        const d = i === 3 ? 2.4 : 0.4;
        p.tone(t, d, { f, type: 'sawtooth', g: 0.26, a: 0.012, cut: [4200, 900], vib: [5, 8] });
        p.tone(t, d, { f: f * 2, type: 'triangle', g: 0.16, a: 0.01 });
      });
      [147, 220, 294, 440].forEach((f) =>
        p.tone(0.44, 2.5, { f, type: 'sawtooth', g: 0.1, a: 0.02, cut: [2800, 400] }),
      );
      p.thump(0.44, 0.9, 48, 0.8);
      p.grains(0.5, 1.6, 18, (t) => p.chime(t, 0.4, p.any(1800, 4600), 0.07));
    },
  },
  logro: {
    s: 1.8,
    g: 0.4,
    room: 0.35,
    fn: (p) => {
      ding(p, [587, 880, 1175], 0.1, 1.2, 0.5);
      [294, 440].forEach((f) => p.tone(0.2, 1.4, { f, type: 'triangle', g: 0.2, a: 0.05 }));
    },
  },
  leyenda: {
    s: 4.2,
    g: 0.74,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 1.1, { f: [120, 2400], q: 1.1, g: 0.5, a: 1 });
      for (const t of [1.1, 2.1]) {
        p.thump(t, 1.5, 32, 1);
        [82.4, 123.5, 164.8, 233].forEach((f) =>
          p.tone(t, 1.7, { f, type: 'sawtooth', g: 0.17, a: 0.03, cut: [1900, 220] }),
        );
        p.metal(t, 1.6, 165, 0.2, [1, 1.5, 2.3, 3.4]);
      }
    },
  },

  /* ---------- menus ---------- */
  toque: {
    s: 0.12,
    g: 0.13,
    gap: 40,
    fn: (p) => {
      p.tone(0, 0.07, { f: [1500, 1150], type: 'triangle', g: 0.7, a: 0.001 });
      p.noise(0, 0.015, { f: 4200, g: 0.4, a: 0.001 });
    },
  },
  pestana: {
    s: 0.34,
    g: 0.18,
    gap: 60,
    room: 0.1,
    fn: (p) => {
      p.noise(0, 0.14, { f: [1200, 5200], q: 1.8, g: 0.6, a: 0.09 });
      p.chime(0.07, 0.24, 1175, 0.5);
    },
  },
  abre: {
    s: 0.4,
    g: 0.18,
    room: 0.12,
    fn: (p) => {
      p.noise(0, 0.16, { f: [700, 3200], q: 1.4, g: 0.5, a: 0.1 });
      ding(p, [587, 880], 0.06, 0.28);
    },
  },
  cierra: {
    s: 0.36,
    g: 0.16,
    room: 0.1,
    fn: (p) => {
      p.noise(0, 0.16, { f: [3000, 700], q: 1.4, g: 0.5 });
      ding(p, [880, 587], 0.05, 0.24);
    },
  },
  avisa: { s: 0.5, g: 0.17, gap: 200, room: 0.2, fn: (p) => ding(p, [988, 1319], 0.07, 0.36) },
  niega: {
    s: 0.4,
    g: 0.2,
    gap: 200,
    fn: (p) =>
      [0, 0.12].forEach((t) => p.tone(t, 0.12, { f: 185, type: 'square', g: 0.5, cut: 1100 })),
  },
  equipa: {
    s: 0.6,
    g: 0.3,
    n: 2,
    room: 0.1,
    fn: (p) => {
      p.noise(0, 0.12, { f: [900, 2200], g: 0.6, a: 0.04 });
      p.metal(0.06, 0.4, p.any(900, 1150), 0.45);
      p.thump(0.06, 0.1, 110, 0.5);
    },
  },
  aprende: {
    s: 1.5,
    g: 0.38,
    room: 0.4,
    fn: (p) => {
      p.noise(0, 0.5, { f: [600, 5200], q: 1.6, g: 0.5, a: 0.4 });
      ding(p, [587, 880, 1175, 1760], 0.09, 0.9, 0.4);
      p.thump(0.36, 0.5, 58, 0.6);
    },
  },
  habla: {
    s: 0.08,
    g: 0.07,
    n: 4,
    gap: 62,
    fn: (p, k) =>
      p.tone(0, 0.055, { f: [330, 370, 415, 294][k], type: 'triangle', g: 1, a: 0.006 }),
  },
  pagina: {
    s: 0.4,
    g: 0.24,
    n: 2,
    fn: (p) => {
      p.noise(0, 0.2, { f: [2000, 5000], q: 0.7, g: 0.6, a: 0.12 });
      p.noise(0.16, 0.14, { f: [4000, 1500], q: 0.8, g: 0.6 });
    },
  },

  /* ---------- the world by itself ---------- */
  pajaro: {
    s: 1.1,
    g: 0.1,
    n: 6,
    room: 0.35,
    fn: (p, k) => {
      const f = p.any(2400, 4400);
      const n = 2 + (k % 4);
      let t = 0;
      for (let i = 0; i < n; i++) {
        const d = p.any(0.05, 0.15);
        p.tone(t, d, {
          f: [f * p.any(0.8, 1.2), f * p.any(0.85, 1.35)],
          g: 0.8,
          a: 0.02,
          vib: k % 2 ? [32, 160] : undefined,
        });
        t += d + p.any(0.02, 0.09);
      }
    },
  },
  grillo: {
    s: 0.7,
    g: 0.045,
    n: 3,
    fn: (p) => {
      const f = p.any(4200, 5000);
      for (let i = 0; i < 9; i++) p.tone(i * 0.06, 0.035, { f, g: 0.8, a: 0.008 });
    },
  },
  buho: {
    s: 1.5,
    g: 0.1,
    room: 0.6,
    fn: (p) => {
      p.tone(0, 0.3, { f: [390, 350], g: 0.8, a: 0.08 });
      p.tone(0.55, 0.75, { f: [400, 330], g: 0.9, a: 0.1, vib: [6, 25] });
    },
  },
  gota: {
    s: 0.5,
    g: 0.12,
    n: 4,
    room: 0.9,
    fn: (p) => p.tone(0, 0.09, { f: [p.any(700, 1100), p.any(1500, 2400)], g: 1, a: 0.004 }),
  },
  crujido: {
    s: 1.4,
    g: 0.12,
    n: 2,
    room: 0.7,
    fn: (p) => p.grains(0, 1.1, 14, (t) => p.noise(t, 0.05, { f: p.any(200, 900), q: 3, g: 0.6 })),
  },
  trueno: {
    s: 3.4,
    g: 0.34,
    n: 2,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 0.3, { f: [900, 200], q: 0.6, g: 0.6, a: 0.02 });
      p.noise(0.05, 3.2, { f: [260, 45], type: 'lowpass', g: 1, a: 0.2, hold: 0.25 });
    },
  },
  gentio: {
    s: 1.6,
    g: 0.05,
    n: 4,
    room: 0.5,
    fn: (p) => {
      // Somebody says something, too far away to know what.
      const m = p.mouth([
        [p.any(420, 620), 4, 1],
        [p.any(1000, 1500), 6, 0.5],
      ]);
      let t = 0;
      for (let i = 0; i < 6; i++) {
        const d = p.any(0.09, 0.22);
        p.tone(t, d, {
          f: [p.any(120, 210), p.any(110, 200)],
          type: 'sawtooth',
          g: 0.7,
          a: 0.03,
          to: m,
        });
        t += d + p.any(0.02, 0.08);
      }
    },
  },
  /* ---------- the scenes of the tale ---------- */
  brasas: {
    s: 0.5,
    g: 0.1,
    n: 4,
    fn: (p) => {
      p.grains(0, 0.4, 7, (t) =>
        p.noise(t, 0.015, { f: p.any(1500, 5200), q: 2, g: 0.7, a: 0.001 }),
      );
      p.noise(0, 0.45, { f: [420, 260], q: 0.7, g: 0.16, a: 0.15 });
    },
  },
  titulo: {
    s: 3.4,
    g: 0.6,
    room: 0.5,
    fn: (p) => {
      p.thump(0, 1.4, 34, 1);
      p.noise(0, 0.5, { f: [900, 160], q: 0.5, g: 0.5, a: 0.002 });
      p.metal(0.02, 2.8, 146, 0.2, [1, 1.5, 2.01, 3.02, 4.1]);
      p.noise(0.05, 2.2, { f: [5200, 2400], q: 1.6, g: 0.07, a: 0.3 });
    },
  },
  rasga: {
    s: 2.6,
    g: 0.42,
    n: 2,
    room: 0.4,
    fn: (p) => {
      p.noise(0, 1.1, { f: [260, 3400], q: 1.6, g: 0.7, a: 0.8 });
      p.grains(0.1, 1.1, 34, (t) => p.noise(t, 0.03, { f: p.any(900, 5200), q: 3, g: 0.5 }));
      p.tone(0.7, 1.8, { f: [170, 41], type: 'sawtooth', g: 0.5, a: 0.25, cut: [1600, 160] });
      p.tone(0.7, 1.7, { f: [176, 43], g: 0.6, a: 0.2, vib: [5, 60] });
    },
  },
  latido: {
    s: 0.8,
    g: 0.5,
    fn: (p) => {
      p.tone(0, 0.2, { f: [78, 42], g: 1, a: 0.008 });
      p.tone(0.24, 0.26, { f: [66, 36], g: 0.75, a: 0.01 });
      p.noise(0, 0.06, { f: 130, q: 0.8, g: 0.4 });
    },
  },
  susurro: {
    s: 1.9,
    g: 0.26,
    n: 3,
    room: 0.6,
    fn: (p) => {
      // Breath shaped by a mouth: almost a word.
      let t = 0.05;
      for (let i = 0; i < 5; i++) {
        const d = p.any(0.14, 0.34);
        const m = p.mouth([
          [p.any(480, 900), 6, 1],
          [p.any(1300, 2300), 9, 0.9],
          [p.any(2900, 3600), 9, 0.5],
        ]);
        p.noise(t, d, { f: 1800, q: 0.2, g: 1, a: d * 0.35, to: m });
        if (i % 2) p.noise(t, 0.09, { f: 6200, q: 1.6, g: 0.3, a: 0.03 });
        t += d + p.any(0.01, 0.08);
      }
    },
  },
  tambor: {
    s: 1.5,
    g: 0.55,
    n: 3,
    room: 0.5,
    gap: 60,
    fn: (p) => {
      p.tone(0, 1.1, { f: [104, 56], g: 1, a: 0.003 });
      p.tone(0, 0.5, { f: [182, 121], g: 0.3, a: 0.002 });
      p.noise(0, 0.05, { f: 700, q: 0.6, g: 0.5, a: 0.001 });
    },
  },
  nana: {
    s: 4.9,
    g: 0.34,
    room: 0.55,
    fn: (p) => {
      // A few deep throats that sing a child to sleep.
      const m = p.mouth([
        [370, 5, 1],
        [760, 6, 0.45],
      ]);
      const notes = [
        [147, 0.8],
        [175, 0.4],
        [165, 0.8],
        [131, 0.4],
        [147, 1.1],
        [110, 1.1],
      ];
      let t = 0;
      for (const [f, d] of notes) {
        for (const k of [1, 1.006, 0.5])
          p.tone(t, d * 1.12, {
            ...{ f: f * k, type: 'sawtooth' as const, g: 0.35, a: 0.12, hold: 0.5 },
            ...{ vib: [4.6, 14] as [number, number], to: m },
          });
        t += d;
      }
    },
  },
  campana: {
    s: 4.2,
    g: 0.34,
    room: 0.6,
    fn: (p) => {
      p.metal(0, 4, 196, 0.4, [1, 2, 2.4, 3, 4.02, 5.3]);
      p.tone(0, 4, { f: 98, g: 0.3, a: 0.01 });
      p.noise(0, 0.03, { f: 2600, g: 0.3 });
    },
  },
  hilo: {
    s: 1.6,
    g: 0.34,
    n: 2,
    room: 0.35,
    fn: (p) => {
      // The thread runs, tightens and holds.
      p.noise(0, 0.62, { f: [1700, 4600], q: 5, g: 0.6, a: 0.4 });
      p.tone(0.05, 0.6, { f: [190, 620], type: 'sawtooth', g: 0.12, a: 0.5, vib: [38, 80] });
      p.tone(0.62, 0.9, { f: [330, 322], type: 'triangle', g: 0.7, a: 0.002, vib: [9, 22] });
      p.tone(0.62, 0.5, { f: 988, g: 0.2, a: 0.002 });
    },
  },
  aliento: {
    s: 3,
    g: 0.4,
    room: 0.35,
    fn: (p) => {
      p.noise(0, 1.2, { f: [160, 420], q: 0.9, g: 0.7, a: 0.9 });
      p.noise(1.3, 1.6, { f: [520, 130], q: 0.7, g: 1, a: 0.2, hold: 0.2 });
      p.tone(1.3, 1.5, { f: [58, 40], type: 'sawtooth', g: 0.4, a: 0.2, vib: [21, 120], cut: 420 });
    },
  },
  tropel: {
    s: 3.2,
    g: 0.3,
    n: 2,
    room: 0.3,
    fn: (p) =>
      p.grains(0, 3, 30, (t) => {
        p.noise(t, 0.07, { f: p.any(180, 460), q: 0.9, g: p.any(0.3, 0.9), a: 0.004 });
        p.noise(t + 0.04, 0.05, { f: p.any(1200, 2600), q: 1, g: 0.16 });
      }),
  },
  acero: {
    s: 2.4,
    g: 0.42,
    room: 0.45,
    fn: (p) => {
      steel(p, 620, 1.6, 0.8);
      p.noise(0.1, 0.5, { f: [3600, 1500], q: 3, g: 0.3, a: 0.1 });
      p.thump(0.5, 0.3, 80, 0.7);
      steel(p, 410, 1.2, 0.4);
    },
  },
  apaga: {
    s: 1.4,
    g: 0.36,
    room: 0.4,
    fn: (p) => {
      p.noise(0, 0.35, { f: [900, 300], q: 0.8, g: 0.9, a: 0.05 });
      p.noise(0.2, 1, { f: [5200, 7600], q: 1.5, g: 0.16, a: 0.05 });
    },
  },
  porton: {
    s: 4.4,
    g: 0.5,
    room: 0.55,
    fn: (p) => {
      p.thump(0, 0.6, 44, 0.9);
      for (let i = 0; i < 16; i++)
        p.tone(0.3 + i * 0.19, 0.16, {
          ...{ f: p.any(54, 92), type: 'sawtooth' as const, g: 0.4, a: 0.03, cut: 520 },
        });
      p.noise(0.3, 3.2, { f: [140, 260], q: 0.8, g: 0.6, a: 0.6, hold: 0.5 });
      p.thump(3.5, 0.8, 36, 1);
    },
  },
  /** The mark of the house: a tear in the dark, a cut, and the steel that is left ringing. */
  estudio: {
    s: 4.6,
    g: 0.6,
    room: 0.5,
    fn: (p) => {
      p.noise(0, 1, { f: [180, 2600], q: 1.8, g: 0.35, a: 0.85 });
      p.tone(0, 1.02, { f: [38, 76], g: 0.6, a: 0.9 });
      p.grains(0.2, 0.8, 18, (t) => p.noise(t, 0.02, { f: p.any(2000, 6000), q: 3, g: 0.3 }));
      p.noise(1, 0.3, { f: [2200, 7200], q: 1, g: 0.8, a: 0.05 });
      p.thump(1.12, 1.5, 36, 1);
      p.metal(1.12, 3, 220, 0.24, [1, 1.5, 2, 2.99, 4.02]);
      for (const f of [146.8, 220, 293.7, 349.2])
        p.tone(1.3, 3.1, { f, type: 'sawtooth', g: 0.09, a: 0.5, hold: 0.2, cut: [1800, 300] });
    },
  },
} satisfies Record<string, Effect>;
export type Fx = keyof typeof EFFECTS;
export const effect = (n: Fx): Effect => EFFECTS[n];
