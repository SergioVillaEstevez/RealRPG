import { MANNERS, play, rootOf } from './band';
import { effect, EFFECTS, Fx } from './effects';
import { draw, luck } from './pen';
import { bar, barsOf, isDrum, Instrument, Piece, TRACKS } from './score';
import type { Air, Hear, Levels } from './sound';

/** One piece being played. */
interface Deck {
  name: Piece;
  out: GainNode;
  /** One for each side of the room that it uses. */
  seats: Map<number, StereoPannerNode>;
  bar: number;
  /** When its next bar starts. */
  next: number;
  over: boolean;
}
/** What blows or runs all the time: filter, frequency, width, loudness and how much it comes and goes. */
const WINDS: Partial<Record<keyof Air, [BiquadFilterType, number, number, number, number]>> = {
  viento: ['bandpass', 420, 0.5, 0.16, 0.6],
  lluvia: ['highpass', 2300, 0.3, 0.085, 0.1],
  agua: ['bandpass', 800, 0.5, 0.13, 0.35],
  cueva: ['lowpass', 150, 0.8, 0.42, 0.4],
  grieta: ['bandpass', 118, 7, 0.95, 0.7],
};
/** What is heard now and then, and how many times in a minute. */
const CALLS: Partial<Record<keyof Air, [Fx, number]>> = {
  pajaros: ['pajaro', 22],
  grillos: ['grillo', 95],
  noche: ['buho', 2.2],
  gotas: ['gota', 20],
  crujidos: ['crujido', 3],
  gente: ['gentio', 34],
  truenos: ['trueno', 1.6],
  lumbre: ['brasas', 60],
};
/** Seconds of music that are always written ahead. */
const AHEAD = 1.5;
const VOICES = 28;

export class Engine {
  private readonly master: DynamicsCompressorNode;
  private readonly music: GainNode;
  /** Goes down for an instant when something enormous sounds. */
  private readonly duck: GainNode;
  private readonly noises: GainNode;
  private readonly room: ConvolverNode;
  private readonly takes = new Map<Fx, AudioBuffer[]>();
  private readonly notes = new Map<string, AudioBuffer>();
  private readonly lastAt = new Map<Fx, number>();
  private sounding = 0;
  private deck: Deck | null = null;
  private wanted: Piece | null = null;
  /** Where each piece was left. */
  private readonly left = new Map<Piece, number>();
  private heat = 0;
  private air: Air = {};
  private readonly winds = new Map<keyof Air, GainNode>();
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(
    readonly c: BaseAudioContext,
    levels: Levels,
  ) {
    this.master = c.createDynamicsCompressor();
    this.master.threshold.value = -10;
    this.master.knee.value = 8;
    this.master.ratio.value = 6;
    this.master.attack.value = 0.004;
    this.master.release.value = 0.18;
    const out = c.createGain();
    out.gain.value = 0.86;
    this.master.connect(out).connect(c.destination);
    this.music = c.createGain();
    this.duck = c.createGain();
    this.noises = c.createGain();
    this.music.connect(this.duck).connect(this.master);
    this.noises.connect(this.master);
    this.room = c.createConvolver();
    this.room.normalize = false;
    this.room.buffer = hall(c, 2.3);
    this.levels(levels);
    this.timer = setInterval(() => this.tick(), 110);
    void this.warm();
  }
  levels({ music, noises }: Levels) {
    const t = this.c.currentTime;
    // The ear is not a ruler.
    this.music.gain.setTargetAtTime(music ** 1.6 * 1.45, t, 0.05);
    this.noises.gain.setTargetAtTime(noises ** 1.6 * 1.25, t, 0.05);
  }
  close() {
    clearInterval(this.timer);
  }

  /* ---------- what is drawn ahead ---------- */
  /** One at a time, and first whatever is needed now. */
  private readonly jobs: (() => Promise<void>)[] = [];
  private working = false;
  private ask(urgent: boolean, job: () => Promise<void>): Promise<void> {
    return new Promise((done) => {
      const run = () =>
        job()
          .catch(() => {})
          .then(done);
      if (urgent) this.jobs.unshift(run);
      else this.jobs.push(run);
      void this.work();
    });
  }
  private async work() {
    if (this.working) return;
    this.working = true;
    for (let job = this.jobs.shift(); job; job = this.jobs.shift()) await job();
    this.working = false;
  }
  private asked = new Set<Fx>();
  learn(n: Fx, urgent = false): Promise<void> {
    if (this.asked.has(n)) return Promise.resolve();
    this.asked.add(n);
    const e = effect(n);
    return this.ask(urgent, async () => {
      const all: AudioBuffer[] = [];
      for (let i = 0; i < (e.n ?? 1); i++)
        all.push(await draw(e.s, i * 31 + n.length * 7 + n.charCodeAt(0), (p) => e.fn(p, i)));
      this.takes.set(n, all);
    });
  }
  private async warm() {
    for (const n of Object.keys(EFFECTS) as Fx[]) await this.learn(n);
  }
  /** Learns the notes of a piece, so that it starts at once when its moment comes. */
  async prepare(name: Piece, urgent = false) {
    const t = TRACKS[name];
    const all = new Map<string, [Instrument, number]>();
    for (let i = 0; i < barsOf(t); i++)
      for (const n of bar(t, i, 1)) {
        const root = isDrum(n.i) ? 0 : rootOf(n.n);
        const key = n.i + root;
        if (!this.notes.has(key)) all.set(key, [n.i, root]);
      }
    await Promise.all(
      [...all].map(([key, [i, root]]) =>
        this.ask(urgent, async () => {
          if (!this.notes.has(key)) this.notes.set(key, await play(i, root));
        }),
      ),
    );
  }

  /* ---------- noises ---------- */
  fx(n: Fx, { k = 1, pan = 0, far = 0, rate = 1, late = 0 }: Hear = {}) {
    const e = effect(n);
    const now = this.c.currentTime;
    if (k <= 0 || far > 45 || this.sounding >= VOICES) return;
    if (now + late - (this.lastAt.get(n) ?? -9) < (e.gap ?? 25) / 1000) return;
    const all = this.takes.get(n);
    if (!all) {
      // The first time it is a little late, but never so much that it is out of place.
      const asked = performance.now();
      void this.learn(n, true).then(() => {
        if (this.takes.has(n) && performance.now() - asked < 160) this.fx(n, { k, pan, far, rate });
      });
      return;
    }
    this.lastAt.set(n, now + late);
    const s = this.c.createBufferSource();
    s.buffer = all[Math.floor(Math.random() * all.length)];
    s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const g = this.c.createGain();
    g.gain.value = (e.g * k) / (1 + (far / 9) ** 2);
    let last: AudioNode = s;
    if (far > 14) {
      // Far away only the dark part arrives.
      const f = this.c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 9000 / (far / 9);
      last = last.connect(f);
    }
    last = last.connect(g);
    if (pan) {
      const p = this.c.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      last = last.connect(p);
    }
    last.connect(this.noises);
    if (e.room) {
      const r = this.c.createGain();
      r.gain.value = e.room;
      last.connect(r).connect(this.echo());
    }
    this.sounding++;
    s.onended = () => {
      this.sounding--;
      last.disconnect();
    };
    s.start(now + late);
    if (e.g * k > 0.64 && far < 12) {
      const d = this.duck.gain;
      d.cancelScheduledValues(now);
      d.setTargetAtTime(0.5, now + late, 0.03);
      d.setTargetAtTime(1, now + late + Math.min(1.2, e.s * 0.4), 0.4);
    }
  }
  private hall: GainNode | null = null;
  private echo() {
    if (!this.hall) {
      this.hall = this.c.createGain();
      this.hall.connect(this.room);
      this.room.connect(this.noises);
    }
    return this.hall;
  }

  /* ---------- the world by itself ---------- */
  weather(air: Air) {
    this.air = air;
    const t = this.c.currentTime;
    for (const [n, o] of Object.entries(WINDS) as [keyof Air, (typeof WINDS)['viento'] & {}][]) {
      let g = this.winds.get(n);
      const k = air[n] ?? 0;
      if (!g) {
        if (!k) continue;
        this.winds.set(n, (g = this.blow(o)));
      }
      g.gain.setTargetAtTime(k * o[3], t, 0.9);
    }
  }
  private blow([type, f, q, , sway]: [BiquadFilterType, number, number, number, number]) {
    const { c } = this;
    const b = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    filter.Q.value = q;
    const breath = c.createGain();
    breath.gain.value = 1 - sway / 2;
    for (const [speed, k] of [
      [0.07, 0.3],
      [0.19, 0.2],
    ]) {
      const o = c.createOscillator();
      o.frequency.value = speed;
      const g = c.createGain();
      g.gain.value = sway * k;
      o.connect(g).connect(breath.gain);
      const w = c.createGain();
      w.gain.value = f * sway * k;
      o.connect(w).connect(filter.frequency);
      o.start();
    }
    const out = c.createGain();
    out.gain.value = 0;
    s.connect(filter).connect(breath).connect(out).connect(this.noises);
    s.start();
    return out;
  }

  /* ---------- music ---------- */
  score(name: Piece | null, heat = 0) {
    this.heat = heat;
    if (name === this.wanted) return;
    this.wanted = name;
    if (!name) return this.fade(1.6);
    void this.prepare(name, true).then(() => this.wanted === name && this.start(name));
  }
  private fade(secs: number) {
    const d = this.deck;
    if (!d) return;
    this.deck = null;
    d.over = true;
    this.left.set(d.name, d.bar);
    d.out.gain.setTargetAtTime(0, this.c.currentTime, secs / 3);
    setTimeout(() => d.out.disconnect(), secs * 1000 + 1200);
  }
  private start(name: Piece) {
    const { c } = this;
    const t = TRACKS[name];
    // Danger comes at once; peace takes its time.
    const quick = t.bpm > 135;
    const old = this.deck;
    this.fade(quick ? 0.7 : 2.4);
    const out = c.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, c.currentTime, quick ? 0.06 : 0.7);
    out.connect(this.music);
    const wet = c.createGain();
    wet.gain.value = t.room * 0.55;
    const r = c.createConvolver();
    r.normalize = false;
    r.buffer = this.room.buffer;
    out.connect(wet).connect(r).connect(this.music);
    // A fight always starts from its beginning, and the road goes on where it was.
    const at = quick ? 0 : (this.left.get(name) ?? 0);
    const next = c.currentTime + (quick || !old ? 0.08 : 0.9);
    this.deck = { name, out, seats: new Map(), bar: at, next, over: false };
    this.tick();
  }
  private tick() {
    const { c } = this;
    if ('state' in c && c.state !== 'running') return;
    for (const [n, [fx, often]] of Object.entries(CALLS) as [keyof Air, [Fx, number]][]) {
      const k = this.air[n] ?? 0;
      if (k && Math.random() < (often * k * 0.11) / 60)
        this.fx(fx, { pan: Math.random() * 1.6 - 0.8, far: 2 + Math.random() * 11 });
    }
    const d = this.deck;
    if (!d) return;
    const t = TRACKS[d.name];
    const beat = 60 / t.bpm;
    // It was asleep: what did not sound is not played all at once.
    if (d.next < c.currentTime - 0.05) d.next = c.currentTime + 0.05;
    while (d.next < c.currentTime + AHEAD) {
      this.write(d, d.next, beat);
      d.next += t.beats * beat;
      d.bar++;
    }
  }
  private write(d: Deck, at: number, beat: number) {
    for (const n of bar(TRACKS[d.name], d.bar, this.heat)) {
      const drum = isDrum(n.i);
      const root = drum ? 0 : rootOf(n.n);
      const b = this.notes.get(n.i + root);
      if (!b) continue;
      const m = MANNERS[n.i];
      const s = this.c.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = drum ? 0.98 + Math.random() * 0.04 : 2 ** ((n.n - root) / 12);
      const g = this.c.createGain();
      // Nobody plays like a clock.
      const t = Math.max(this.c.currentTime, at + n.t * beat + (Math.random() - 0.5) * 0.01);
      const loud = n.g * m.k * (0.93 + Math.random() * 0.14);
      g.gain.setValueAtTime(loud, t);
      const long = n.d * beat;
      s.start(t);
      if (m.held || (m.tail && n.i === 'piano')) {
        const end = t + (m.held ? long : Math.max(long * 1.6, 0.5));
        g.gain.setValueAtTime(loud, end);
        g.gain.exponentialRampToValueAtTime(loud * 0.002, end + m.tail);
        s.stop(end + m.tail + 0.02);
      }
      s.connect(g).connect(this.seat(d, n.pan));
    }
  }
  private seat(d: Deck, pan: number) {
    let p = d.seats.get(pan);
    if (!p) {
      p = this.c.createStereoPanner();
      p.pan.value = pan;
      p.connect(d.out);
      d.seats.set(pan, p);
    }
    return p;
  }
}

/** The echo of a big stone room, darker as it dies. */
export function hall(c: BaseAudioContext, secs: number): AudioBuffer {
  const n = Math.floor(c.sampleRate * secs);
  const b = c.createBuffer(2, n, c.sampleRate);
  for (let side = 0; side < 2; side++) {
    const d = b.getChannelData(side);
    const r = luck(11 + side);
    let soft = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const dark = 0.75 - 0.65 * Math.sqrt(k);
      soft += (r() * 2 - 1 - soft) * dark;
      const early = i < c.sampleRate * 0.018 ? 0 : 1;
      d[i] = soft * early * Math.exp(-6.2 * k) * (1 - k);
      sum += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) d[i] *= g;
  }
  return b;
}
