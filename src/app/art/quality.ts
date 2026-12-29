import { signal } from '@angular/core';

export type Level = 'baja' | 'media' | 'alta' | 'ultra';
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
  /** Metres at which trees and rocks begin to show, and up to which they carry an ink line. */
  sight: number;
  inked: number;
  /** The same for monsters and people. */
  crowd: number;
  /** Metres of land, and how thick the air is over it. */
  land: number;
  air: number;
  /** Half the side of the land where things throw shadows. */
  sun: number;
  /** Relief on the materials and shadows with a soft edge. */
  fine: boolean;
}
export const QUALITY: Record<Level, Quality> = {
  baja: {
    ...{ pixels: 1.1, shadow: 0, every: 1, grass: 2600, reach: 13, detail: 0 },
    ...{ sight: 62, inked: 30, crowd: 40, land: 185, air: 0.0125, sun: 30, fine: false },
  },
  media: {
    ...{ pixels: 1.5, shadow: 1024, every: 2, grass: 8000, reach: 19, detail: 20 },
    ...{ sight: 84, inked: 42, crowd: 48, land: 185, air: 0.0125, sun: 30, fine: false },
  },
  alta: {
    ...{ pixels: 1.75, shadow: 2048, every: 1, grass: 17000, reach: 26, detail: 32 },
    ...{ sight: 112, inked: 60, crowd: 60, land: 195, air: 0.0118, sun: 32, fine: true },
  },
  // For computers: the land opens up to the horizon.
  ultra: {
    ...{ pixels: 2, shadow: 4096, every: 1, grass: 36000, reach: 38, detail: 48 },
    ...{ sight: 160, inked: 85, crowd: 82, land: 240, air: 0.0098, sun: 48, fine: true },
  },
};
export const LEVELS: Level[] = ['baja', 'media', 'alta', 'ultra'];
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
/** What is being used. A phone starts in the middle and a computer at the top. */
const first = (): Level =>
  typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches ? 'ultra' : 'media';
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

/** Shares of the sharpness that are tried before giving up anything else. */
const FINE = [1, 0.86, 0.74];
/** Times the frames and says when the phone cannot keep up. */
export class Pulse {
  private n = 0;
  private sum = 0;
  private fine = 0;
  /** Share of the pixels of the level that are drawn. */
  get share() {
    return FINE[this.fine];
  }
  /** `ms` between two frames. Says what has gone down: only the sharpness, or the whole level. */
  beat(ms: number): 'nitidez' | 'nivel' | null {
    // A pause, not a slow frame.
    if (wanted() !== 'auto' || ms > 400) return null;
    this.sum += ms;
    if (++this.n < 90) return null;
    const mean = this.sum / this.n;
    this.n = this.sum = 0;
    // Fewer pixels go unnoticed, so they are the first to go.
    if (mean > 19.5 && this.fine < FINE.length - 1) {
      this.fine++;
      return 'nitidez';
    }
    const i = LEVELS.indexOf(level());
    // The top level is only worth it when it runs smoothly.
    if (mean < (level() === 'ultra' ? 21 : 27) || !i) return null;
    level.set(LEVELS[i - 1]);
    this.fine = 0;
    return 'nivel';
  }
}
