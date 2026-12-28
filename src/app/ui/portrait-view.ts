import { Component, effect, ElementRef, input, OnDestroy, signal, viewChild } from '@angular/core';
import { ART_H, ART_W, drawPortrait, FULL } from '../art/portrait';
import { Hero, Item, Slot } from '../core/models';

const KEY = 'realrpg.view';
const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
/** The illustrated view is hidden: every screen shows the 3D hunter, without the button to change. */
export const HAS_FLAT = false;
/** Illustration or 3D model on the screens that offer both. Remembered on this phone. */
export const flat = signal(HAS_FLAT && stored() !== '3d');
export function toggleFlat() {
  flat.update((v) => !v);
  try {
    localStorage.setItem(KEY, flat() ? '2d' : '3d');
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
}

/** Part of the drawing each frame shows: x, y, width, height, and pixels across. */
const FRAMES = {
  body: [FULL.x, FULL.y, FULL.w, FULL.h, 1200],
  full: [0, 0, ART_W, ART_H, 1000],
  bust: [130, 40, 740, 740, 560],
  face: [270, 125, 460, 460, 180],
  eyes: [90, 222, 820, 330, 1000],
} as const;

/** The hunter as an anime illustration, wearing the real gear. */
@Component({
  selector: 'app-portrait',
  template: `<canvas #open></canvas><canvas #shut class="shut" [class.on]="blink()"></canvas>`,
  styles: `
    :host {
      display: block;
      position: relative;
      pointer-events: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
    }
    .shut {
      position: absolute;
      inset: 0;
      visibility: hidden;
    }
    .shut.on {
      visibility: visible;
    }
  `,
})
export class PortraitView implements OnDestroy {
  readonly hero = input.required<Hero>();
  readonly equip = input.required<Partial<Record<Slot, Item>>>();
  readonly frame = input<keyof typeof FRAMES>('full');
  readonly alive = input(false);
  protected readonly blink = signal(false);
  private readonly open = viewChild.required<ElementRef<HTMLCanvasElement>>('open');
  private readonly shut = viewChild.required<ElementRef<HTMLCanvasElement>>('shut');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      this.paint(this.open().nativeElement, false);
      clearTimeout(this.timer);
      this.blink.set(false);
      // The closed eyes are drawn later, so changing the look stays quick.
      if (this.alive()) {
        const shut = this.shut().nativeElement;
        this.timer = setTimeout(() => {
          this.paint(shut, true);
          this.wait();
        }, 900);
      }
    });
  }
  private wait() {
    this.timer = setTimeout(
      () => {
        this.blink.set(true);
        this.timer = setTimeout(() => {
          this.blink.set(false);
          this.wait();
        }, 130);
      },
      2200 + Math.random() * 3200,
    );
  }
  private paint(c: HTMLCanvasElement, closed: boolean) {
    const [x, y, w, h, px] = FRAMES[this.frame()];
    const k = px / w;
    c.width = px;
    c.height = Math.round(h * k);
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.translate(-x, -y);
    drawPortrait(g, this.hero(), this.equip(), {
      closed,
      fierce: this.frame() === 'eyes',
      full: this.frame() === 'body',
    });
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}

/** The illustration on its own stage: aura, manga rays and breathing. */
@Component({
  selector: 'app-splash',
  imports: [PortraitView],
  template: `
    <i class="rays"></i>
    <i class="dots"></i>
    <app-portrait
      [hero]="hero()"
      [equip]="equip()"
      [alive]="true"
      [frame]="near() ? 'full' : 'body'"
      [class.near]="near()"
    />
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background:
        radial-gradient(75% 48% at 50% 38%, color-mix(in srgb, var(--a) 62%, #14122c), transparent),
        #090914;
    }
    .rays,
    .dots {
      position: absolute;
      inset: -20%;
    }
    .rays {
      background: repeating-conic-gradient(
        from 0deg at 50% 42%,
        rgba(255, 255, 255, 0.1) 0 1.6deg,
        transparent 2.2deg 7deg,
        rgba(255, 255, 255, 0.05) 7.4deg 10deg,
        transparent 10.6deg 17deg
      );
      mask: radial-gradient(circle at 50% 42%, transparent 18%, #000 60%);
      animation: turn 90s linear infinite;
      transform-origin: 50% 42%;
    }
    .dots {
      background: radial-gradient(circle, rgba(255, 255, 255, 0.16) 1.6px, transparent 2.1px) 0 0 /
        11px 11px;
      mask: linear-gradient(200deg, #000, transparent 45%);
    }
    app-portrait {
      position: absolute;
      left: 50%;
      top: var(--top, 11%);
      height: var(--tall, 64%);
      aspect-ratio: 1960 / 3010;
      translate: -50% 0;
      transform-origin: 50% 100%;
      animation: breathe 4.2s ease-in-out infinite alternate;
      filter: drop-shadow(0 0 22px color-mix(in srgb, var(--a) 75%, transparent));
    }
    app-portrait.near {
      top: 3%;
      height: auto;
      aspect-ratio: auto;
      width: min(150%, 61dvh);
    }
    @keyframes breathe {
      to {
        transform: scale(1.012, 1.018);
      }
    }
    @keyframes turn {
      to {
        rotate: 360deg;
      }
    }
  `,
  host: { '[style.--a]': 'hero().look.aura' },
})
export class Splash {
  readonly hero = input.required<Hero>();
  readonly equip = input.required<Partial<Record<Slot, Item>>>();
  readonly near = input(false);
}
