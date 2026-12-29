import { signal } from '@angular/core';
import type { Fx } from './effects';
import type { Engine } from './engine';
import type { Piece } from './score';

/** From none to one. */
export interface Levels {
  music: number;
  noises: number;
}
/** How something is heard. */
export interface Hear {
  k?: number;
  /** From -1, left, to 1. */
  pan?: number;
  /** Metres. */
  far?: number;
  rate?: number;
  /** Seconds from now. */
  late?: number;
}
/** How much there is of each thing around. */
export type Air = Partial<
  Record<
    | 'viento'
    | 'lluvia'
    | 'agua'
    | 'cueva'
    | 'pajaros'
    | 'grillos'
    | 'noche'
    | 'gotas'
    | 'crujidos'
    | 'gente'
    | 'truenos'
    | 'grieta'
    | 'lumbre',
    number
  >
>;
const KEY = 'rpg-sonido';
const FIRST: Levels = { music: 0.7, noises: 0.8 };
export function levelsOf(text: string | null): Levels {
  try {
    const l = JSON.parse(text ?? '') as Partial<Levels> | null;
    const ok = (x: unknown, or: number) =>
      typeof x === 'number' && x >= 0 && x <= 1 ? Math.round(x * 10) / 10 : or;
    return { music: ok(l?.music, FIRST.music), noises: ok(l?.noises, FIRST.noises) };
  } catch {
    return { ...FIRST };
  }
}
const read = () => {
  try {
    return levelsOf(localStorage.getItem(KEY));
  } catch {
    return { ...FIRST };
  }
};

/**
 * All that is heard. Everything is drawn by the game itself, and it only comes once somebody
 * touches something: before that, browsers do not let anything sound.
 */
class Sound {
  readonly levels = signal<Levels>(read());
  private ctx: AudioContext | null = null;
  private engine: Engine | null = null;
  private piece: [Piece | null, number] = [null, 0];
  private around: Air = {};
  private ready: Piece[] = [];

  /** Listens to the first touch, and to when the game is out of sight. */
  listen() {
    const wake = () => this.wake();
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown'])
      addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else void this.ctx?.resume().catch(() => {});
    });
    document.addEventListener('click', (e) => this.touched(e.target), { capture: true });
  }
  wake() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
      return;
    }
    if (typeof AudioContext === 'undefined' || typeof OfflineAudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    void c.resume().catch(() => {});
    import('./engine')
      .then((m) => {
        const e = (this.engine ??= new m.Engine(c, this.levels()));
        e.score(...this.piece);
        e.weather(this.around);
        for (const p of this.ready) void e.prepare(p);
      })
      // Without it the game goes on, only in silence.
      .catch(() => {});
  }
  private touched(t: EventTarget | null) {
    const e = t instanceof Element ? t.closest('button, a, summary, [role=button]') : null;
    if (!e || e.closest('[data-mute]')) return;
    const word = (e.getAttribute('aria-label') ?? '') + e.className;
    if (/cerrar|shut|close/i.test(word)) this.fx('cierra');
    else this.fx(e.closest('nav') ? 'pestana' : 'toque');
  }

  fx(n: Fx, how?: Hear) {
    if (this.levels().noises) this.engine?.fx(n, how);
  }
  /** What should be heard in the background, and how bad things are. */
  score(name: Piece | null, heat = 0) {
    this.piece = [name, heat];
    this.engine?.score(name, heat);
  }
  /** Before anybody touches anything. True when it is sounding, false when the browser says no. */
  async sting(n: Fx): Promise<boolean> {
    this.wake();
    const c = this.ctx;
    if (!c) return false;
    await new Promise((r) => setTimeout(r, 150));
    if (c.state !== 'running' || !this.levels().noises) return false;
    const { Engine } = await import('./engine');
    this.engine ??= new Engine(c, this.levels());
    await this.engine.learn(n, true);
    this.engine.fx(n);
    return true;
  }
  /** Noises that are about to be needed, all at their time. */
  need(...l: Fx[]) {
    for (const n of l) void this.engine?.learn(n, true);
  }
  /** Pieces that may be needed all of a sudden. */
  soon(...l: Piece[]) {
    this.ready = l;
    for (const p of l) void this.engine?.prepare(p);
  }
  air(a: Air) {
    this.around = a;
    this.engine?.weather(a);
  }
  set(change: Partial<Levels>) {
    const l = { ...this.levels(), ...change };
    this.levels.set(l);
    this.engine?.levels(l);
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
    } catch {
      // Only for this time, then.
    }
  }
}
export const sound = new Sound();
