import { signal } from '@angular/core';

export type Level = 'baja' | 'media' | 'alta' | 'ultra';
export interface Quality {
  /** Most pixels drawn for each point of the screen. */
  pixels: number;
  /** Most of them in the whole picture, however large the screen is. */
  total: number;
  /** Side of the shadow map; none when it is zero. */
  shadow: number;
  /** Frames between one shadow and the next. */
  every: number;
  /** Tufts of grass and how far they reach. */
  grass: number;
  reach: number;
  /** Metres up to which trees keep every leaf. */
  detail: number;
  /** Share of the leaves that a tree has from up close. */
  leaves: number;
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
    ...{
      pixels: 1.1,
      total: 0.9e6,
      shadow: 0,
      every: 1,
      grass: 2600,
      reach: 13,
      detail: 0,
      leaves: 0.45,
    },
    ...{ sight: 62, inked: 30, crowd: 40, land: 185, air: 0.0125, sun: 30, fine: false },
  },
  media: {
    ...{
      pixels: 1.5,
      total: 1.3e6,
      shadow: 1024,
      every: 2,
      grass: 8000,
      reach: 19,
      detail: 20,
      leaves: 0.45,
    },
    ...{ sight: 84, inked: 42, crowd: 48, land: 185, air: 0.0125, sun: 30, fine: false },
  },
  alta: {
    ...{
      pixels: 1.75,
      total: 2.1e6,
      shadow: 2048,
      every: 1,
      grass: 17000,
      reach: 26,
      detail: 32,
      leaves: 0.75,
    },
    ...{ sight: 112, inked: 60, crowd: 60, land: 195, air: 0.0118, sun: 32, fine: true },
  },
  // For computers: the land opens up to the horizon.
  ultra: {
    ...{
      pixels: 2,
      total: 3e6,
      shadow: 4096,
      every: 1,
      grass: 36000,
      reach: 38,
      detail: 48,
      leaves: 1,
    },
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
/** A screen of a computer: many more pixels, and not always a card for games behind them. */
export const DESK = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
/** Name of the graphics card, if the browser tells. */
function card(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const more = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}
/** Where a computer starts, by its card. */
export function levelOf(name: string): Level {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)) return 'baja';
  if (/\b(rtx|arc)\b|radeon.*\brx [5-9]\d{3}|apple m\d+ (pro|max|ultra)/i.test(name))
    return 'ultra';
  if (/nvidia|geforce|radeon.*\brx\b|apple/i.test(name)) return 'alta';
  // Cards that come inside the processor, and those that do not say their name.
  return 'media';
}
/** The browser draws without the graphics card: nothing here can make that go well. */
export const bareHands = () => DESK && levelOf(card()) === 'baja';
const PACE = 'realrpg.pace';
/** A phone starts in the middle; a computer, where its card says or where it ended last time. */
function first(): Level {
  if (!DESK) return 'media';
  let last: string | null = null;
  try {
    last = localStorage.getItem(PACE);
  } catch {
    // Without storage it is found out again.
  }
  return LEVELS.includes(last as Level) ? (last as Level) : levelOf(card());
}
/** What is being used. */
export const level = signal<Level>(wanted() === 'auto' ? first() : (wanted() as Level));

export function choose(l: Level | 'auto') {
  wanted.set(l);
  try {
    localStorage.removeItem(PACE);
    localStorage.setItem(KEY, l);
  } catch {
    // Without storage it lasts as long as the page.
  }
  level.set(l === 'auto' ? first() : l);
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
    // Two seconds are enough, however few frames there are in them.
    if (++this.n < 90 && (this.sum < 2000 || this.n < 12)) return null;
    const mean = this.sum / this.n;
    this.n = this.sum = 0;
    // Fewer pixels go unnoticed, so they are the first to go.
    if (mean > 19.5 && mean < 32 && this.fine < FINE.length - 1) {
      this.fine++;
      return 'nitidez';
    }
    const i = LEVELS.indexOf(level());
    // The top level is only worth it when it runs smoothly.
    if (mean < (level() === 'ultra' ? 21 : 27) || !i) return null;
    // Very far from going well, one step would only make the wait longer.
    level.set(LEVELS[Math.max(0, i - (mean > 55 ? 2 : 1))]);
    if (DESK)
      try {
        localStorage.setItem(PACE, level());
      } catch {
        // It will be found out again the next time.
      }
    this.fine = 0;
    return 'nivel';
  }
}
