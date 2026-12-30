import { Injectable, signal } from '@angular/core';

/** What the player has in the hands: it is whatever was used last. */
export type Device = 'touch' | 'keys' | 'pad';

/** Places of the buttons in the standard layout every browser gives. */
export const PAD = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  select: 8,
  start: 9,
  l3: 10,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;
export type PadKey = keyof typeof PAD;
const XBOX: Record<PadKey, string> = {
  a: 'A',
  b: 'B',
  x: 'X',
  y: 'Y',
  lb: 'LB',
  rb: 'RB',
  lt: 'LT',
  rt: 'RT',
  select: 'Vista',
  start: 'Menú',
  l3: 'L3',
  r3: 'R3',
  up: '▲',
  down: '▼',
  left: '◀',
  right: '▶',
};
const SONY: Record<PadKey, string> = {
  ...XBOX,
  a: '✕',
  b: '○',
  x: '□',
  y: '△',
  lb: 'L1',
  rb: 'R1',
  lt: 'L2',
  rt: 'R2',
  select: 'Panel táctil',
  start: 'Options',
};
/** What one does, with its key and its button, and the one to be held meanwhile. */
type Way = { key: string; pad: PadKey; hold?: PadKey; text: string };
const WAYS = {
  hit: { key: 'Clic', pad: 'rb', text: 'Atacar; mantenido, golpe cargado o apuntar con el arco' },
  heavy: { key: 'Clic der.', pad: 'rt', text: 'Golpe fuerte; con el arco, apuntar' },
  dodge: { key: 'Mayús', pad: 'b', text: 'Esquivar; mantenido, correr o volar a toda velocidad' },
  jump: { key: 'Espacio', pad: 'a', text: 'Saltar; en el aire o mantenido, volar y subir' },
  sink: { key: 'X', pad: 'lt', text: 'Volando: bajar hasta posarse' },
  use: { key: 'E', pad: 'y', text: 'Hablar, abrir, recoger' },
  lock: { key: 'Q', pad: 'r3', text: 'Fijar al enemigo' },
  one: { key: '1', hold: 'lb', pad: 'x', text: 'Primera habilidad' },
  two: { key: '2', hold: 'lb', pad: 'y', text: 'Segunda habilidad' },
  ult: { key: '3', hold: 'lb', pad: 'b', text: 'Definitiva' },
  art: { key: '5', hold: 'lb', pad: 'a', text: 'Arte de sellos' },
  boon: { key: '4', pad: 'lt', text: 'Poder de los Siete' },
  arms: { key: 'R', pad: 'down', text: 'Cambiar de arma' },
  form: { key: 'F', pad: 'left', text: 'Transformarse' },
  potion: { key: 'H', pad: 'x', text: 'Beber poción' },
  mount: { key: 'G', pad: 'right', text: 'Montura' },
  map: { key: 'M', pad: 'select', text: 'Mapa del mundo' },
  menu: { key: 'Tab', pad: 'start', text: 'Menú' },
  bag: { key: 'I', pad: 'up', text: 'Mochila y construir' },
  camera: { key: 'C', pad: 'r3', text: 'Ver a tu personaje' },
} satisfies Record<string, Way>;
export type Cue = keyof typeof WAYS;
export const CUES: Record<Cue, Way> = WAYS;
const CHORDS = Object.values(CUES).filter((c) => c.hold);

/** A stick as it was read: nothing near the middle, and full before the edge. */
export function stick(x: number, y: number): { x: number; y: number } {
  const l = Math.hypot(x, y);
  if (l < 0.18) return { x: 0, y: 0 };
  const k = Math.min(1, (l - 0.18) / 0.74) / l;
  return { x: x * k, y: y * k };
}

const isSony = (id: string) => /054c|sony|playstation|dualshock|dualsense/i.test(id);
/** What is pressed and where the sticks are, always in the standard order. */
export function readPad(p: Pick<Gamepad, 'id' | 'mapping' | 'buttons' | 'axes'>): {
  now: boolean[];
  axes: number[];
} {
  const raw = p.buttons.map((b) => b.pressed || b.value > 0.4);
  const ax = [...p.axes];
  if (p.mapping !== 'standard' && isSony(p.id) && ax.length >= 6) {
    // Some browsers give the PlayStation one as it comes: square first, and the cross as an axis.
    const [x, a, b, y, lb, rb, lt, rt, select, start, l3, r3, , touch] = raw;
    // From -1, up, clockwise in steps of 2/7; out of range when nothing is pressed.
    const h = ax.length > 9 ? Math.round(((ax[9] + 1) * 7) / 2) : 9;
    const hat = [
      [0, 1, 7],
      [3, 4, 5],
      [5, 6, 7],
      [1, 2, 3],
    ].map((l) => l.includes(h));
    return {
      now: [a, b, x, y, lb, rb, lt, rt, select || touch, start, l3, r3, ...hat],
      axes: [ax[0], ax[1], ax[2], ax[5]],
    };
  }
  // The touch panel of the PlayStation ones opens the map too.
  if (isSony(p.id) && raw[17]) raw[PAD.select] = true;
  return { now: raw, axes: ax };
}

/** The best place to go from a box in one direction, or -1. */
export function beyond(from: DOMRect, all: DOMRect[], dx: number, dy: number): number {
  const mid = (r: DOMRect) => [r.x + r.width / 2, r.y + r.height / 2];
  const [fx, fy] = mid(from);
  let best = -1;
  let least = Infinity;
  all.forEach((r, i) => {
    const [x, y] = mid(r);
    const ahead = (x - fx) * dx + (y - fy) * dy;
    if (ahead < 4) return;
    // Sideways, only what is not already in line with the box counts.
    const gap = dx
      ? Math.max(0, r.top - from.bottom, from.top - r.bottom)
      : Math.max(0, r.left - from.right, from.left - r.right);
    const off = Math.abs(dx ? y - fy : x - fx);
    const cost = ahead + gap * 3 + off * 0.35;
    if (cost < least) [best, least] = [i, cost];
  });
  return best;
}

/** One reading of the gamepad, and what changed since the last one. */
export class PadState {
  constructor(
    readonly move: { x: number; y: number },
    readonly view: { x: number; y: number },
    private readonly now: boolean[],
    private readonly old: boolean[],
  ) {}
  held(k: PadKey) {
    return !!this.now[PAD[k]];
  }
  hit(k: PadKey) {
    return !!this.now[PAD[k]] && !this.old[PAD[k]];
  }
  /** Whether that was asked for. With the other button held, a button does only what the pair does. */
  did(c: Cue) {
    const { pad, hold } = CUES[c];
    if (!this.hit(pad)) return false;
    return hold ? this.held(hold) : !CHORDS.some((o) => o.pad === pad && this.held(o.hold!));
  }
  freed(k: PadKey) {
    return !this.now[PAD[k]] && !!this.old[PAD[k]];
  }
}
/** A place that is played with the gamepad, and not only walked through its buttons. */
export interface Playable {
  /** False while a window has the attention. */
  playing(): boolean;
  pad(p: PadState, dt: number): void;
  /** The hands are elsewhere: nothing stays pressed. */
  loose(): void;
  /** The key that closes things, when there is nothing to close. */
  pause(): void;
}

const SCOPES = '.up, .over, .talk, .fishing, .menu, .sheet-bg, .paper, [role=dialog]';
const PARTS = 'a[href], button, input:not([type=file]), select, textarea, [tabindex="0"]';
const shown = (e: Element) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
};

/** Keyboard, mouse and gamepad: which one is in use, and how it goes through the menus. */
@Injectable({ providedIn: 'root' })
export class Controls {
  readonly device = signal<Device>(matchMedia('(pointer: fine)').matches ? 'keys' : 'touch');
  /** Name of the gamepad that is plugged in. */
  readonly plugged = signal('');
  private readonly names = signal(SONY);
  host: Playable | null = null;
  /** A map on the table: the right stick moves it, and the triggers bring it near or far. */
  sheet: ((x: number, y: number, near: number, dt: number) => void) | null = null;
  private old: boolean[] = [];
  private raf = 0;
  private last = 0;
  private wasPlaying = false;
  /** Direction held in a menu, and seconds until it repeats. */
  private push = { x: 0, y: 0, wait: 0 };
  private ring?: HTMLElement;

  constructor() {
    this.use(this.device());
    addEventListener('gamepadconnected', () => this.wake());
    addEventListener('gamepaddisconnected', () => this.wake());
    addEventListener(
      'pointerdown',
      (e) => this.use(e.pointerType === 'mouse' ? 'keys' : 'touch'),
      true,
    );
    addEventListener(
      'keydown',
      (e) => {
        // Phones send keys too, while writing a name.
        if (e.key === 'Unidentified' || (this.device() === 'touch' && this.writing())) return;
        this.use('keys');
        if (e.key === 'Escape' && !e.repeat) this.escape();
      },
      true,
    );
    this.wake();
  }
  /** As short as it fits on a button. */
  name(c: Cue): string {
    if (this.device() !== 'pad') return CUES[c].key;
    // The three lines printed next to it.
    return c === 'menu' ? '≡' : this.padName(c);
  }
  padName(c: Cue): string {
    const { hold, pad } = CUES[c];
    return (hold ? this.names()[hold] + '+' : '') + this.names()[pad];
  }
  private use(d: Device) {
    document.documentElement.dataset['by'] = d;
    if (this.device() !== d) this.device.set(d);
  }
  private writing() {
    return /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
  }
  private pads() {
    return [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected) as Gamepad[];
  }
  /** Reads the gamepad on every frame, but only while there is one. */
  private wake() {
    const [p] = this.pads();
    this.plugged.set(p?.id ?? '');
    if (p) this.names.set(isSony(p.id) ? SONY : XBOX);
    cancelAnimationFrame(this.raf);
    if (p) this.raf = requestAnimationFrame(this.read);
    else {
      this.host?.loose();
      this.aim(null);
      if (this.device() === 'pad') this.use('keys');
    }
  }
  private readonly read = (t: number) => {
    const all = this.pads();
    if (!all.length) return this.wake();
    this.raf = requestAnimationFrame(this.read);
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    // With several, the one being touched.
    const p =
      all.find(
        (q) =>
          q.buttons.some((b) => b.pressed) ||
          q.axes.some((a) => Math.abs(a) > 0.4 && Math.abs(a) < 0.95),
      ) ?? all[0];
    this.names.set(isSony(p.id) ? SONY : XBOX);
    const { now, axes } = readPad(p);
    const [lx = 0, ly = 0, rx = 0, ry = 0] = axes;
    const s = new PadState(stick(lx, ly), stick(rx, ry), now, this.old);
    this.old = now;
    if (now.some(Boolean) || s.move.x || s.move.y || s.view.x || s.view.y) this.use('pad');
    const playing = !!this.host?.playing();
    if (this.wasPlaying && !playing) this.host?.loose();
    this.wasPlaying = playing;
    if (this.device() !== 'pad') return this.aim(null);
    if (playing) {
      this.aim(null);
      this.host!.pad(s, dt);
    } else this.browse(s, dt);
  };
  /** Shakes the phone or the gamepad, whichever is in the hands. */
  buzz(ms: number | number[]) {
    if (this.device() === 'touch') return void navigator.vibrate?.(ms);
    if (this.device() !== 'pad') return;
    const long = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms;
    const k = Math.min(1, long / 80);
    this.pads().forEach((p) =>
      p.vibrationActuator
        ?.playEffect('dual-rumble', {
          duration: 60 + long * 2,
          strongMagnitude: k * 0.8,
          weakMagnitude: 0.25 + k * 0.5,
        })
        ?.catch(() => {}),
    );
  }

  /* ---------- menus ---------- */
  /** The window on top, or the whole screen. */
  private scope(): HTMLElement {
    const all = [...document.querySelectorAll<HTMLElement>(SCOPES)].filter(shown);
    return all[all.length - 1] ?? document.querySelector('app-root')!;
  }
  private parts(s: HTMLElement) {
    return [...s.querySelectorAll<HTMLElement>(PARTS)].filter(
      (e) => !(e as HTMLButtonElement).disabled && shown(e),
    );
  }
  private browse(p: PadState, dt: number) {
    const scope = this.scope();
    const parts = this.parts(scope);
    let at = parts.find((e) => e === document.activeElement);
    if (!at) {
      // One starts on what matters, not on the button that closes.
      const own = parts.filter((e) => !e.closest('nav'));
      at =
        own.find((e) => e.matches('.btn.gold')) ??
        own.find((e) => e.matches('.btn:not(.ghost)')) ??
        own.find((e) => !e.matches('.closer, .shut, .back, .leave')) ??
        parts[0];
      at?.focus({ preventScroll: true });
    }
    const on = (k: PadKey) => (p.held(k) ? 1 : 0);
    let x = on('right') - on('left') || (Math.abs(p.move.x) > 0.5 ? Math.sign(p.move.x) : 0);
    const y = on('down') - on('up') || (Math.abs(p.move.y) > 0.5 ? Math.sign(p.move.y) : 0);
    if (y && Math.abs(p.move.y) >= Math.abs(p.move.x)) x = 0;
    const h = this.push;
    if (x !== h.x || y !== h.y) (Object.assign(h, { x, y, wait: 0.38 }), this.go(at, parts, x, y));
    else if ((x || y) && (h.wait -= dt) < 0) {
      h.wait = 0.11;
      this.go(at, parts, x, y);
    }
    if (this.sheet) this.sheet(p.view.x, p.view.y, on('rt') - on('lt'), dt);
    else if (p.view.y) this.scroll(at ?? scope, p.view.y * dt * 900);
    if (p.hit('a')) this.press(at, scope);
    else if (p.hit('b')) this.back();
    else if (p.hit('lb')) this.flip(-1);
    else if (p.hit('rb')) this.flip(1);
    const now = document.activeElement as HTMLElement | null;
    this.aim(now && now !== document.body && scope.contains(now) ? now : null);
  }
  private go(at: HTMLElement | undefined, parts: HTMLElement[], x: number, y: number) {
    if (!at || (!x && !y)) return;
    if (at instanceof HTMLInputElement && at.type === 'range' && x) {
      if (x > 0) at.stepUp();
      else at.stepDown();
      at.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const rest = parts.filter((e) => e !== at && !e.contains(at) && !at.contains(e));
    const i = beyond(
      at.getBoundingClientRect(),
      rest.map((e) => e.getBoundingClientRect()),
      x,
      x ? 0 : y,
    );
    if (i < 0) return;
    rest[i].focus({ preventScroll: true });
    rest[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  private scroll(from: HTMLElement, by: number) {
    const can = (e: Element) =>
      e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    let e: Element | null = from;
    while (e && !can(e)) e = e.parentElement;
    e ??= [...this.scope().querySelectorAll('*')].find(can) ?? null;
    e?.scrollBy(0, by);
  }
  private press(at: HTMLElement | undefined, scope: HTMLElement) {
    if (scope.matches('.fishing')) scope.dispatchEvent(new PointerEvent('pointerdown'));
    else if (at) at.click();
    else scope.click();
  }
  /** Says yes to the window on top. */
  confirm() {
    const s = this.scope();
    if (s.matches('.menu, app-root')) return;
    const parts = this.parts(s);
    this.press(parts.find((e) => e.matches('.btn:not(.ghost)')) ?? parts[0], s);
  }
  private escape() {
    if (this.host?.playing()) this.host.pause();
    else this.back();
  }
  /** Closes the window on top, or goes to the screen before. */
  back() {
    const s = this.scope();
    const parts = this.parts(s);
    const out =
      parts.find((e) => e.matches('.closer, .shut')) ??
      parts.find((e) => e.matches('.back, .leave'));
    if (out) return out.click();
    if (s.matches('app-root')) return s.querySelector<HTMLElement>('nav a')?.click();
    const no = parts.filter((e) => e.matches('.btn.ghost'));
    if (no.length) return no[no.length - 1].click();
    const bg = s.closest<HTMLElement>('.sheet-bg');
    if (bg) return bg.click();
    if (parts.length < 2) this.press(parts[0], s);
  }
  /** The next tab, or the one before. */
  private flip(by: number) {
    const s = this.scope();
    const nav = s.matches('.menu, app-root') ? s.querySelector('nav') : null;
    if (!nav) return;
    const tabs = this.parts(nav as HTMLElement).filter((e) => !e.matches('.shut'));
    const i = tabs.findIndex((e) => e.matches('.on'));
    const to = tabs[(i + by + tabs.length) % tabs.length];
    to?.click();
    (document.activeElement as HTMLElement | null)?.blur();
  }
  /** Four corners around what is chosen. Slanted buttons would cut any outline of their own. */
  private aim(e: HTMLElement | null) {
    if (!e) {
      if (this.ring) this.ring.hidden = true;
      return;
    }
    this.ring ??= document.body.appendChild(
      Object.assign(document.createElement('div'), { className: 'chosen' }),
    );
    const r = e.getBoundingClientRect();
    this.ring.hidden = false;
    Object.assign(this.ring.style, {
      transform: `translate(${r.left - 5}px, ${r.top - 5}px)`,
      width: `${r.width + 10}px`,
      height: `${r.height + 10}px`,
    });
  }
}
