/** Draws a sound: noise and tones, each with its own shape, on a sheet that is played back later. */
export const RATE = 32000;

/** Always the same luck for the same seed. */
export function luck(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A value that may slide to another. */
type Slide = number | [number, number];
interface Shape {
  /** Loudness, and seconds until it gets there. */
  g?: number;
  a?: number;
  /** Part of the time that it stays there before it fades. */
  hold?: number;
}
const from = (s: Slide) => (typeof s === 'number' ? s : s[0]);
const to = (s: Slide) => (typeof s === 'number' ? s : s[1]);

export class Pen {
  readonly rnd: () => number;
  private static hiss = new Map<number, AudioBuffer>();

  constructor(
    readonly c: BaseAudioContext,
    seed = 1,
    readonly out: AudioNode = c.destination,
  ) {
    this.rnd = luck(seed);
  }
  /** Something between two values. */
  any(a: number, b: number) {
    return a + (b - a) * this.rnd();
  }
  private slide(p: AudioParam, s: Slide, t: number, d: number) {
    p.setValueAtTime(from(s), t);
    if (typeof s !== 'number') p.exponentialRampToValueAtTime(to(s), t + d);
  }
  private shape(t: number, d: number, { g = 1, a = 0.002, hold = 0 }: Shape) {
    const n = this.c.createGain();
    const up = Math.min(a, d * 0.9);
    n.gain.setValueAtTime(0.0001, t);
    n.gain.linearRampToValueAtTime(g, t + up);
    if (hold) n.gain.setValueAtTime(g, t + up + (d - up) * hold);
    n.gain.exponentialRampToValueAtTime(g * 0.001, t + d);
    n.gain.linearRampToValueAtTime(0, t + d + 0.005);
    return n;
  }
  private static white(c: BaseAudioContext) {
    let b = Pen.hiss.get(c.sampleRate);
    if (!b) {
      b = new AudioBuffer({ length: c.sampleRate * 3, sampleRate: c.sampleRate });
      const d = b.getChannelData(0);
      const r = luck(7);
      for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
      Pen.hiss.set(c.sampleRate, b);
    }
    return b;
  }
  /** Air, dust, blades: noise through a filter that may move. */
  noise(
    t: number,
    d: number,
    o: Shape & { f: Slide; q?: number; type?: BiquadFilterType; low?: number; to?: AudioNode },
  ) {
    const s = this.c.createBufferSource();
    s.buffer = Pen.white(this.c);
    s.loop = true;
    const f = this.c.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    this.slide(f.frequency, o.f, t, d);
    const g = this.shape(t, d, o);
    s.connect(f)
      .connect(g)
      .connect(o.to ?? this.out);
    s.start(t, this.rnd() * 2);
    s.stop(t + d + 0.02);
  }
  tone(
    t: number,
    d: number,
    o: Shape & {
      f: Slide;
      type?: OscillatorType;
      /** How fast and how much the pitch shakes. */
      vib?: [number, number];
      /** Cut of the brightness. */
      cut?: Slide;
      to?: AudioNode;
    },
  ) {
    const s = this.c.createOscillator();
    s.type = o.type ?? 'sine';
    this.slide(s.frequency, o.f, t, d);
    if (o.vib) {
      const v = this.c.createOscillator();
      const k = this.c.createGain();
      v.frequency.value = o.vib[0];
      k.gain.value = o.vib[1];
      v.connect(k).connect(s.detune);
      v.start(t);
      v.stop(t + d);
    }
    const g = this.shape(t, d, o);
    let last: AudioNode = s;
    if (o.cut) {
      const f = this.c.createBiquadFilter();
      f.type = 'lowpass';
      this.slide(f.frequency, o.cut, t, d);
      last = last.connect(f);
    }
    last.connect(g).connect(o.to ?? this.out);
    s.start(t);
    s.stop(t + d + 0.02);
  }
  /** Struck steel: tones that do not agree with each other. */
  metal(t: number, d: number, f: number, g: number, parts = [1, 1.47, 2.09, 2.76, 3.9, 5.2]) {
    parts.forEach((p, i) => {
      const own = f * p * this.any(0.985, 1.015);
      if (own < this.c.sampleRate * 0.46)
        this.tone(t, d / (1 + i * 0.35), { f: own, g: g / (1 + i * 0.55), a: 0.001 });
    });
  }
  /** A clean little bell. */
  chime(t: number, d: number, f: number, g: number) {
    this.tone(t, d, { f, g, a: 0.003 });
    this.tone(t, d * 0.55, { f: f * 2.01, g: g * 0.35, a: 0.002 });
    this.tone(t, d * 0.25, { f: f * 4.1, g: g * 0.18, a: 0.001 });
  }
  /** A body that falls or is hit: what one feels more than hears. */
  thump(t: number, d: number, f: number, g: number) {
    this.tone(t, d, { f: [f * 2.4, f], g, a: 0.002 });
    this.noise(t, 0.03, { f: f * 9, q: 0.7, g: g * 0.5 });
  }
  /** Many small ones: fire, stones, ice, coins. */
  grains(t: number, d: number, n: number, fn: (at: number, k: number) => void) {
    for (let i = 0; i < n; i++) {
      const k = this.rnd() ** 1.5;
      fn(t + k * d, k);
    }
  }
  /** Bends what goes through it until it growls. */
  grit(k: number, to: AudioNode = this.out): AudioNode {
    const w = this.c.createWaveShaper();
    const curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * k);
    w.curve = curve;
    w.connect(to);
    return w;
  }
  /** A throat, or a box: only some tones go through. */
  mouth(fs: [number, number, number][], to: AudioNode = this.out): AudioNode {
    const g = this.c.createGain();
    for (const [f, q, k] of fs) {
      const b = this.c.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = q;
      const v = this.c.createGain();
      v.gain.value = k;
      g.connect(b).connect(v).connect(to);
    }
    return g;
  }
}

/** Draws it once and brings its peak to one, so that how loud things are is decided elsewhere. */
export async function draw(
  secs: number,
  seed: number,
  fn: (p: Pen) => void,
  rate = RATE,
): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(1, Math.ceil(secs * rate), rate);
  fn(new Pen(c, seed));
  return level(await c.startRendering());
}
export function level(b: AudioBuffer): AudioBuffer {
  const d = b.getChannelData(0);
  let top = 0;
  for (const v of d) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < d.length; i++) d[i] /= top;
  return b;
}
