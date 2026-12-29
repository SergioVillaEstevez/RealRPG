import { draw, level, luck, Pen, RATE } from './pen';
import type { Instrument } from './score';

/** The instruments. Each one plays a few notes once, and the rest are those a little faster or slower. */

/** Semitones between two that are really played. */
const EVERY = 4;
export const rootOf = (key: number) => Math.round(key / EVERY) * EVERY;
const hz = (key: number) => 440 * 2 ** ((key - 69) / 12);

interface Manner {
  /** Holds the note for as long as it is written, and how long it takes to die afterwards. */
  held: boolean;
  tail: number;
  secs: number;
  rate: number;
  /** To balance some with the others. */
  k: number;
}
const LONG = { held: true, secs: 5.4, rate: 24000 };
const SHORT = { held: false, tail: 0, rate: RATE };
export const MANNERS: Record<Instrument, Manner> = {
  piano: { held: false, tail: 0.5, secs: 3.4, rate: RATE, k: 0.62 },
  harp: { held: false, tail: 0.6, secs: 2.4, rate: RATE, k: 0.75 },
  oud: { held: false, tail: 0.3, secs: 1.8, rate: RATE, k: 0.95 },
  pizz: { ...SHORT, secs: 0.7, k: 0.8 },
  stac: { ...SHORT, secs: 0.42, k: 0.6 },
  strings: { ...LONG, tail: 0.45, k: 0.36 },
  choir: { ...LONG, tail: 0.6, k: 0.36 },
  brass: { ...LONG, tail: 0.16, secs: 4.4, k: 0.54 },
  flute: { ...LONG, tail: 0.2, rate: RATE, k: 0.42 },
  organ: { ...LONG, tail: 0.25, k: 0.3 },
  bass: { ...LONG, tail: 0.1, k: 0.34 },
  bell: { held: false, tail: 1, secs: 2.8, rate: RATE, k: 0.42 },
  taiko: { ...SHORT, secs: 1.1, k: 0.52 },
  boom: { ...SHORT, secs: 1.6, k: 0.42 },
  frame: { ...SHORT, secs: 0.6, k: 0.5 },
  snare: { ...SHORT, secs: 0.4, k: 0.45 },
  hat: { ...SHORT, secs: 0.12, k: 0.4 },
  shaker: { ...SHORT, secs: 0.12, k: 0.4 },
  crash: { ...SHORT, secs: 3, k: 0.4 },
};

/** A string that is plucked: noise going round and round, softer each time. */
export function pluck(f: number, secs: number, bright: number, last: number, seed = 1) {
  const n = Math.ceil(secs * RATE);
  const d = new Float32Array(n);
  // The mean of two neighbours takes half a step more.
  const loop = RATE / f - 0.5;
  const whole = Math.floor(loop);
  const part = loop - whole;
  const line = new Float32Array(whole + 2);
  const r = luck(seed);
  let soft = 0;
  for (let i = 0; i < line.length; i++) {
    soft += (r() * 2 - 1 - soft) * bright;
    line[i] = soft;
  }
  // Fingers do not pluck in the very end of the string.
  const at = Math.floor(line.length * 0.22);
  const raw = line.slice();
  for (let i = 0; i < line.length; i++) line[i] -= raw[(i + line.length - at) % line.length] * 0.7;
  const keep = 0.001 ** (1 / (f * last));
  const past = (i: number) => (i < 0 ? 0 : d[i]);
  for (let i = 0; i < n; i++) {
    const a = past(i - whole) * (1 - part) + past(i - whole - 1) * part;
    const b = past(i - whole - 1) * (1 - part) + past(i - whole - 2) * part;
    d[i] = (i < line.length ? line[i] : 0) + (a + b) * 0.5 * keep;
  }
  const end = Math.floor(RATE * 0.05);
  for (let i = 0; i < end; i++) d[n - 1 - i] *= i / end;
  return d;
}
function plucked(f: number, secs: number, bright: number, last: number): AudioBuffer {
  const d = pluck(f, secs, bright, last);
  const b = new AudioBuffer({ length: d.length, sampleRate: RATE });
  b.getChannelData(0).set(d);
  return level(b);
}

/** Several that play the same note, never quite the same. */
function together(
  p: Pen,
  f: number,
  n: number,
  d: number,
  o: { a: number; g: number; cut: number; vib: number; to?: AudioNode },
) {
  for (let i = 0; i < n; i++)
    p.tone(p.any(0, 0.03), d - 0.05, {
      f: f * 2 ** (((i / (n - 1)) * 2 - 1) * 0.0085 + p.any(-0.0015, 0.0015)),
      type: 'sawtooth',
      g: o.g / n,
      a: o.a * p.any(0.8, 1.2),
      hold: 0.985,
      cut: o.cut,
      vib: [p.any(4.6, 6), o.vib],
      to: o.to,
    });
}
const SOUNDS: Record<Instrument, (key: number) => AudioBuffer | Promise<AudioBuffer>> = {
  harp: (k) => plucked(hz(k), 2.4, 0.42, 2.6),
  oud: (k) => plucked(hz(k), 1.8, 0.75, 1.5),
  pizz: (k) => plucked(hz(k), 0.7, 0.3, 0.5),
  piano: (k) =>
    draw(3.4, k, (p) => {
      const f = hz(k);
      const last = Math.min(3.2, 3.2 * (330 / f) ** 0.3);
      for (let n = 1; n <= 11; n++) {
        const own = f * n * Math.sqrt(1 + 0.00035 * n * n);
        if (own > 11000) break;
        const g = (n === 1 ? 1 : 0.85) / n ** 1.25 / (1 + (f / 1400) * (n - 1));
        for (const s of [-1, 1])
          p.tone(0, last / (1 + 0.32 * (n - 1)), { f: own * (1 + s * 0.0004), g: g / 2, a: 0.003 });
      }
      p.noise(0, 0.05, { f: Math.min(3200, f * 4), q: 0.7, g: 0.16, a: 0.001 });
      p.tone(0, 0.09, { f: 92, g: 0.12 });
    }),
  bell: (k) =>
    draw(2.8, k, (p) => {
      const f = hz(k);
      [1, 2.76, 5.4, 8.9].forEach(
        (n, i) =>
          f * n < 14000 &&
          p.tone(0, 2.6 / (1 + i * 1.1), { f: f * n, g: [1, 0.42, 0.2, 0.1][i], a: 0.002 }),
      );
    }),
  strings: (k) =>
    draw(
      5.4,
      k,
      (p) => {
        const f = hz(k);
        together(p, f, 6, 5.3, { a: 0.16, g: 1, cut: Math.min(6500, 1300 + f * 3), vib: 9 });
        p.noise(0, 5.2, { f: Math.min(5200, f * 5), q: 0.8, g: 0.018, a: 0.2, hold: 0.98 });
      },
      24000,
    ),
  stac: (k) =>
    draw(0.42, k, (p) => {
      const f = hz(k);
      for (let i = 0; i < 4; i++)
        p.tone(p.any(0, 0.008), 0.34, {
          f: f * (1 + (i - 1.5) * 0.003),
          type: 'sawtooth',
          g: 0.25,
          a: 0.008,
          cut: [Math.min(8000, 2200 + f * 5), 500],
        });
      p.noise(0, 0.05, { f: Math.min(5000, f * 6), g: 0.2, a: 0.002 });
    }),
  choir: (k) =>
    draw(
      5.4,
      k,
      (p) => {
        const f = hz(k);
        const m = p.mouth([
          [620, 3.5, 1],
          [1050, 5, 0.6],
          [2650, 7, 0.22],
          [Math.max(220, f), 1.6, 0.5],
        ]);
        together(p, f, 7, 5.3, { a: 0.26, g: 1, cut: 5000, vib: 16, to: m });
        p.noise(0, 5.2, { f: 2300, q: 0.7, g: 0.03, a: 0.3, hold: 0.98 });
      },
      24000,
    ),
  brass: (k) =>
    draw(
      4.4,
      k,
      (p) => {
        const f = hz(k);
        const g = p.grit(1.5);
        for (const s of [-1, 0, 1]) {
          const own = f * (1 + s * 0.0028);
          // It opens with a bite, and then it only sings.
          p.tone(0, 4.3, {
            f: own,
            type: 'sawtooth',
            g: 0.24,
            a: 0.045,
            hold: 0.98,
            cut: Math.min(4200, 700 + f * 2.6),
            vib: [5.2, 6],
            to: g,
          });
          p.tone(0, 0.5, {
            f: own,
            type: 'sawtooth',
            g: 0.2,
            a: 0.03,
            cut: [Math.min(9000, f * 9), f * 2],
            to: g,
          });
        }
      },
      24000,
    ),
  flute: (k) =>
    draw(5.4, k, (p) => {
      const f = hz(k);
      [1, 0.26, 0.1, 0.03].forEach((g, i) =>
        p.tone(0, 5.3, { f: f * (i + 1), g, a: 0.06 + i * 0.02, hold: 0.985, vib: [5.1, 13] }),
      );
      p.noise(0, 5.2, { f: f * 2, q: 1.8, g: 0.07, a: 0.05, hold: 0.98 });
      p.noise(0, 0.09, { f: f * 3, q: 1, g: 0.22, a: 0.02 });
    }),
  organ: (k) =>
    draw(
      5.4,
      k,
      (p) => {
        const f = hz(k);
        [
          [0.5, 0.5],
          [1, 1],
          [2, 0.6],
          [3, 0.26],
          [4, 0.34],
          [6, 0.12],
          [8, 0.16],
        ].forEach(
          ([n, g]) =>
            f * n < 10000 &&
            p.tone(0, 5.3, { f: f * n * p.any(0.9992, 1.0008), g, a: 0.03, hold: 0.985 }),
        );
        p.noise(0, 0.06, { f: f * 4, g: 0.2, a: 0.01 });
      },
      24000,
    ),
  bass: (k) =>
    draw(
      5.4,
      k,
      (p) => {
        const f = hz(k);
        p.tone(0, 5.3, { f, g: 0.8, a: 0.012, hold: 0.985 });
        p.tone(0, 5.3, {
          f,
          type: 'sawtooth',
          g: 0.6,
          a: 0.012,
          hold: 0.985,
          cut: Math.min(1500, 420 + f * 6),
        });
      },
      24000,
    ),
  taiko: () =>
    draw(1.1, 3, (p) => {
      p.tone(0, 0.9, { f: [138, 66], g: 1, a: 0.002 });
      p.tone(0, 0.4, { f: [250, 160], g: 0.3, a: 0.002 });
      p.noise(0, 0.09, { f: [1900, 500], q: 0.6, g: 0.7, a: 0.001 });
      p.noise(0.01, 0.5, { f: 180, q: 1, g: 0.4 });
    }),
  boom: () =>
    draw(1.6, 4, (p) => {
      p.tone(0, 1.5, { f: [96, 41], g: 1, a: 0.003 });
      p.noise(0, 0.05, { f: 900, q: 0.6, g: 0.4, a: 0.001 });
    }),
  frame: () =>
    draw(0.6, 5, (p) => {
      p.tone(0, 0.42, { f: [150, 98], g: 0.8, a: 0.002 });
      p.noise(0, 0.1, { f: [2400, 1100], q: 0.8, g: 0.6, a: 0.001 });
      p.metal(0, 0.2, 3100, 0.06);
    }),
  snare: () =>
    draw(0.4, 6, (p) => {
      p.tone(0, 0.14, { f: [240, 170], type: 'triangle', g: 0.6, a: 0.001 });
      p.noise(0, 0.26, { f: 1900, type: 'highpass', q: 0.5, g: 0.7, a: 0.001 });
    }),
  hat: () => draw(0.12, 7, (p) => p.noise(0, 0.07, { f: 7500, type: 'highpass', g: 1, a: 0.001 })),
  shaker: () => draw(0.12, 8, (p) => p.noise(0, 0.1, { f: 6200, q: 1.1, g: 1, a: 0.03 })),
  crash: () =>
    draw(3, 9, (p) => {
      p.noise(0, 2.9, { f: [6500, 4200], q: 0.4, g: 1, a: 0.002 });
      p.metal(0, 2, 2900, 0.12);
    }),
};
export const play = (i: Instrument, key: number) => SOUNDS[i](key);
