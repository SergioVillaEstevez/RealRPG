import { signal } from '@angular/core';

export type Level = 'baja' | 'media' | 'alta';
export interface Quality {
  /** Most pixels drawn for each point of the screen. */
  pixels: number;
  /** Side of the shadow map; none when it is zero. */
  shadow: number;
  /** Frames between one shadow and the next. */
  every: number;
  /** Tufts of grass and how far they reach. */
  grass: number;
  reach: number;
  /** Metres up to which trees keep every leaf. */
  detail: number;
}
export const QUALITY: Record<Level, Quality> = {
  baja: { pixels: 1.1, shadow: 0, every: 1, grass: 2600, reach: 13, detail: 0 },
  media: { pixels: 1.5, shadow: 1024, every: 2, grass: 8000, reach: 19, detail: 20 },
  alta: { pixels: 1.75, shadow: 2048, every: 1, grass: 17000, reach: 26, detail: 32 },
};
export const LEVELS: Level[] = ['baja', 'media', 'alta'];
const KEY = 'realrpg.quality';

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
const stored = read();
/** What the player asked for; `auto` lets the phone decide. */
export const wanted = signal<Level | 'auto'>(
  LEVELS.includes(stored as Level) ? (stored as Level) : 'auto',
);
/** What is being used. A phone starts in the middle. */
const first = (): Level =>
  typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches ? 'alta' : 'media';
export const level = signal<Level>(wanted() === 'auto' ? first() : (wanted() as Level));

export function choose(l: Level | 'auto') {
  wanted.set(l);
  level.set(l === 'auto' ? first() : l);
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // Without storage it lasts as long as the page.
  }
}

/** Times the frames and says when the phone cannot keep up. */
export class Pulse {
  private n = 0;
  private sum = 0;
  /** `ms` between two frames. True when the level has gone down. */
  beat(ms: number): boolean {
    // A pause, not a slow frame.
    if (wanted() !== 'auto' || ms > 400) return false;
    this.sum += ms;
    if (++this.n < 120) return false;
    const mean = this.sum / this.n;
    this.n = this.sum = 0;
    const i = LEVELS.indexOf(level());
    if (mean < 27 || !i) return false;
    level.set(LEVELS[i - 1]);
    return true;
  }
}
