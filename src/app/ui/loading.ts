import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { sound } from '../audio/sound';
import { GameService } from '../core/game.service';

interface Poster {
  art: string;
  name: string;
  line: string;
  color: string;
}
const POSTERS: Poster[] = [
  {
    ...{ art: 'dragon', name: 'Dragón de la grieta', color: '#ff9a4a' },
    line: 'Lleva años soñando con puertas.',
  },
  {
    ...{ art: 'rey', name: 'El Rey sin Corona', color: '#b9a0ff' },
    line: 'Seis inviernos de pie, de espaldas a su ejército.',
  },
  {
    ...{ art: 'demonio', name: 'Archidemonio', color: '#ff6a94' },
    line: 'No miente jamás. Por eso da tanto miedo.',
  },
  {
    ...{ art: 'fenix', name: 'Aurelion', color: '#ffd27a' },
    line: 'El Sol Enjaulado.',
  },
];
const TIPS = [
  'Puño, puño, patada. Patada, puño, patada. Cada mezcla acaba de una manera distinta.',
  'Levanta a un monstruo con un gancho y sigue pegándole antes de que caiga.',
  'Esquivar siempre gana: puedes rodar en mitad de un golpe y elegir hacia dónde.',
  'Los cofres de los campamentos no se abren hasta que cae el último guardián.',
  'De noche salen otros monstruos. Pegan más y dan más.',
  'Lo que recoges por el camino sirve para hacer pociones.',
  'Las gemas solo se ganan jugando: cumbres, cuevas, jefes, misiones y un poco cada día.',
  'Las puertas de casi todas las casas se abren. Llama y entra.',
  'Tu casa espera en la ciudad. Se compra una vez y guarda tus trofeos.',
];
/** What is being done, by how much is done. */
const STEPS: [number, string][] = [
  [0.2, 'Abriendo la grieta'],
  [0.62, 'Levantando montañas'],
  [0.85, 'Encendiendo los hogares'],
  [1, 'Despertando a los monstruos'],
];
let last = Math.floor(Math.random() * POSTERS.length);

/** The curtain while the world is built: one of the lords, and how much is left. */
@Component({
  selector: 'app-loading',
  host: { role: 'status', 'aria-label': 'Cargando el mundo', '[style.--c]': 'poster.color' },
  template: `
    <picture>
      <source media="(orientation: portrait)" [srcset]="'carga/' + poster.art + '-alto.webp'" />
      <img #art [src]="'carga/' + poster.art + '-ancho.webp'" alt="" [class.seen]="seen()" />
    </picture>
    <i class="embers"></i><i class="embers late"></i>
    <div class="foot">
      <p class="impact name">{{ poster.name }}</p>
      <p class="line">{{ poster.line }}</p>
      <div class="gauge" role="progressbar" [attr.aria-valuenow]="percent()">
        <i [style.transform]="'scaleX(' + part() + ')'" [class.long]="part() === 0.62"></i>
      </div>
      <p class="step">
        <span>{{ step() }}</span>
        <b class="num">{{ percent() }}%</b>
      </p>
      <p class="tip">{{ tip }}</p>
    </div>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      z-index: 80;
      overflow: hidden;
      background: #04040a;
    }
    :host(.bye) {
      animation: away 0.6s both;
      pointer-events: none;
    }
    @keyframes away {
      to {
        opacity: 0;
        transform: scale(1.06);
      }
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 42% 30%;
      opacity: 0;
      transition: opacity 0.45s;
      animation: near 14s ease-out both;
    }
    .seen {
      opacity: 1;
    }
    @keyframes near {
      from {
        transform: scale(1.1);
      }
      to {
        transform: none;
      }
    }
    :host::after {
      content: '';
      position: absolute;
      inset: 40% 0 0;
      background: linear-gradient(180deg, transparent, rgba(4, 4, 10, 0.82) 62%, #04040a);
    }
    /* Only transforms: they go on even while the world is being built. */
    .embers {
      position: absolute;
      inset: 0 0 -100%;
      background:
        radial-gradient(circle, var(--c) 1.4px, transparent 2.4px) 0 0 / 190px 230px,
        radial-gradient(circle, #fff 0.9px, transparent 1.8px) 70px 90px / 270px 310px;
      opacity: 0.55;
      animation: rise-up 9s linear infinite;
    }
    .late {
      transform: none;
      background-position:
        110px 40px,
        10px 170px;
      opacity: 0.35;
      animation-duration: 15s;
    }
    @keyframes rise-up {
      to {
        transform: translate(-60px, -50%);
      }
    }
    .foot {
      position: absolute;
      z-index: 1;
      left: calc(22px + env(safe-area-inset-left));
      right: calc(22px + env(safe-area-inset-right));
      bottom: calc(26px + env(safe-area-inset-bottom));
      max-width: 760px;
      margin: 0 auto;
    }
    .name {
      font-size: clamp(1.75rem, 7vw, 3rem);
      line-height: 1.05;
      color: #fff;
      transform: skewX(-8deg);
      transform-origin: left bottom;
      text-shadow:
        3px 3px 0 color-mix(in srgb, var(--c) 45%, #000),
        0 0 28px var(--c);
    }
    .line {
      margin-top: 8px;
      color: color-mix(in srgb, var(--c) 60%, #fff);
    }
    .gauge {
      margin: 18px 0 8px;
      height: 14px;
      padding: 3px;
      background: rgba(255, 255, 255, 0.2);
      clip-path: polygon(9px 0, 100% 0, calc(100% - 9px) 100%, 0 100%);
    }
    .gauge i {
      display: block;
      height: 100%;
      background: linear-gradient(
        90deg,
        color-mix(in srgb, var(--c) 55%, #5a3cf0),
        var(--c) 70%,
        #fff
      );
      clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
      transform-origin: left;
      transition: transform 0.45s ease-out;
    }
    .gauge .long {
      transition: transform 3.2s cubic-bezier(0.2, 0.6, 0.5, 1);
    }
    .step {
      display: flex;
      justify-content: space-between;
      font: 700 1rem/1.3 var(--head);
    }
    .tip {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.16);
      color: #c9d0ee;
      min-height: 4.2em;
    }
    @media (orientation: landscape) and (max-height: 520px) {
      .foot {
        bottom: calc(14px + env(safe-area-inset-bottom));
      }
      .gauge {
        margin-top: 10px;
      }
      .tip {
        margin-top: 8px;
        padding-top: 8px;
        min-height: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      img,
      .embers {
        animation: none;
      }
    }
  `,
})
export class Loading {
  private readonly game = inject(GameService);
  protected readonly poster = POSTERS[(last = (last + 1) % POSTERS.length)];
  protected readonly tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  private readonly art = viewChild.required<ElementRef<HTMLImageElement>>('art');
  protected readonly seen = signal(false);
  /** It never goes back, and is full when it leaves. */
  protected readonly part = signal(0);
  protected readonly percent = computed(() => Math.round(this.part() * 100));
  protected readonly step = computed(
    () => STEPS.find(([k]) => this.part() <= k)?.[1] ?? STEPS[STEPS.length - 1][1],
  );
  constructor() {
    effect(() => {
      const p = this.game.loading() ?? 1;
      untracked(() => this.part.update((x) => Math.max(x, p)));
    });
    effect(() => {
      const img = this.art().nativeElement;
      const show = () => this.seen.set(true);
      img.decode().then(show, show);
    });
    sound.need('titulo');
    sound.fx('titulo', { k: 0.7 });
  }
}
