import {
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { sound } from '../audio/sound';
import { MATS } from '../core/craft';
import { RANK_COLORS } from '../core/data';
import { FORMS, levelOf, MAX_LEVEL, WARRIOR_IDS } from '../core/forms';
import { GameService } from '../core/game.service';
import type { WarriorId } from '../core/models';
import { DAILY, Prize, prizeName, spare, SURE, TEN, WISH } from '../core/wishes';
import { Icon } from '../ui/icon';
import { ItemTile } from '../ui/item-tile';
import { SpiritView } from '../ui/spirit-view';
import { HUES, Stars, wishSky } from '../ui/wish-sky';

/** The sign of each element, as it is painted behind whoever comes. */
export const SIGNS = {
  ...{ fuego: '炎', hielo: '氷', rayo: '雷', veneno: '毒', luz: '光', sombra: '影' },
} as const;
type Phase = 'altar' | 'cielo' | 'uno' | 'todo';

/** Where gems are given to the sky, and what comes back. */
@Component({
  selector: 'app-wishes',
  imports: [Icon, ItemTile, SpiritView],
  template: `
    @let s = game.save()!;
    <div class="altar" role="dialog" aria-label="Deseos" [style.--c]="shown().color">
      @if (phase() === 'altar') {
        <i class="rays"></i>
        <span class="kanji sign" aria-hidden="true">{{ signs[shown().element] }}</span>
        <div class="art">
          @for (f of all; track f.id) {
            <img
              [src]="'espiritus/' + f.id + '-figura.webp'"
              alt=""
              [class.on]="f.id === shown().id"
              [attr.loading]="f.id === shown().id ? 'eager' : 'lazy'"
            />
          }
        </div>
        <header class="row">
          <h1 class="grow">Deseos</h1>
          <span class="gems num" aria-label="Gemas"
            ><app-icon name="wish" [size]="20" />{{ (s.gems ?? 0).toLocaleString('es') }}</span
          >
          <button class="closer" (click)="closed.emit()" aria-label="Cerrar">
            <app-icon name="close" />
          </button>
        </header>
        <div class="who">
          <p class="stars" [class.myth]="shown().stars === 6">
            {{ '★'.repeat(shown().stars) }}
            <b>{{ shown().stars === 6 ? 'Mítico' : 'Legendario' }}</b>
          </p>
          <p class="impact name">{{ shown().name }}</p>
          <p class="title">{{ shown().title }}</p>
          <p class="way">{{ shown().way }}</p>
        </div>
        <div class="foot">
          <div class="faces">
            @for (f of all; track f.id) {
              <button
                [class.on]="f.id === shown().id"
                [style.--c]="f.color"
                (click)="look(f.id)"
                [attr.aria-label]="f.name"
              >
                <img [src]="'espiritus/' + f.id + '-cara.webp'" alt="" />
                @if (level(f.id); as n) {
                  <b class="num">{{ n }}</b>
                }
              </button>
            }
          </div>
          <p class="sure num">
            Legendario seguro en <b>{{ left().legend }}</b>, mítico en <b>{{ left().myth }}</b>
          </p>
          @if (game.gift()) {
            <button class="btn block daily" (click)="game.unwrap()">
              <app-icon name="wish" [size]="20" />Recoger {{ daily }} gemas de hoy
            </button>
          }
          <div class="row ask">
            <button class="btn grow" [disabled]="(s.gems ?? 0) < one" (click)="ask(1)">
              1 deseo <span class="num"><app-icon name="wish" [size]="16" />{{ one }}</span>
            </button>
            <button class="btn gold grow" [disabled]="(s.gems ?? 0) < ten" (click)="ask(10)">
              10 deseos <span class="num"><app-icon name="wish" [size]="16" />{{ ten }}</span>
            </button>
          </div>
          <button class="more" (click)="told.set(true)">
            {{
              (s.gems ?? 0) < one
                ? 'Te faltan ' + (one - (s.gems ?? 0)) + ' gemas. Cómo conseguirlas'
                : 'Probabilidades y cómo ganar gemas'
            }}
          </button>
        </div>
      }
      @if (phase() === 'cielo') {
        <canvas #sky (click)="land()"></canvas>
        <button class="skip" (click)="land()">Saltar</button>
      }
      @if (phase() === 'uno' && prize(); as p) {
        <div
          class="reveal"
          [class.dark]="dark()"
          [style.--c]="hue(p)"
          (click)="next()"
          tabindex="0"
          (keydown.enter)="next()"
        >
          <i class="rays"></i>
          @if (p.kind === 'espiritu') {
            @let f = forms[p.id];
            <span class="kanji big" aria-hidden="true">{{ signs[f.element] }}</span>
            <i class="rush"></i>
            @if (dark()) {
              <span class="shade"
                ><img [src]="'espiritus/' + p.id + '-figura.webp'" alt="" [style.--c]="f.color"
              /></span>
            } @else {
              @for (id of [p.id]; track step()) {
                <app-spirit-view [id]="id" [enter]="true" (click)="$event.stopPropagation()" />
              }
              <div class="card">
                <p class="stars" [class.myth]="f.stars === 6">
                  @for (i of ofStars(f.stars); track i) {
                    <i [style.animation-delay.ms]="250 + i * 90">★</i>
                  }
                </p>
                <p class="impact name">{{ f.name }}</p>
                <p class="title">{{ f.title }}</p>
                <p class="news">
                  @if (p.gems) {
                    Ya no puede crecer más: +{{ p.gems }} gemas
                  } @else if (p.n === 1) {
                    ¡Nuevo! Elígelo en Espíritus para transformarte
                  } @else {
                    Sube a nivel {{ p.n }}: dura más y pega más
                  }
                </p>
                <button class="btn" (click)="$event.stopPropagation(); next()">Seguir</button>
              </div>
            }
          } @else {
            @for (o of [p]; track step()) {
              <div class="prize">
                <span class="gem">
                  @if (o.kind === 'pieza') {
                    <app-item-tile [item]="o.item" />
                  } @else {
                    <app-icon [name]="icon(o)" [size]="84" />
                  }
                </span>
                <p class="stars">{{ '★'.repeat(o.stars) }}</p>
                <p class="impact name">{{ name(o) }}</p>
              </div>
            }
          }
          @if (prizes().length > 1) {
            <button class="skip" (click)="$event.stopPropagation(); leap()">Saltar</button>
          }
        </div>
      }
      @if (phase() === 'todo') {
        <div class="all">
          <i class="rays"></i>
          <div class="grid" [class.few]="prizes().length === 1" [class.solo]="tops() === 1">
            @for (p of sorted(); track $index) {
              <div
                class="tile"
                [class.top]="p.stars >= 5"
                [style.--c]="hue(p)"
                [style.animation-delay.ms]="$index * 55"
              >
                @switch (p.kind) {
                  @case ('espiritu') {
                    <img [src]="'espiritus/' + $any(p).id + '-figura.webp'" alt="" />
                  }
                  @case ('pieza') {
                    <app-item-tile [item]="$any(p).item" />
                  }
                  @default {
                    <app-icon [name]="icon(p)" [size]="46" />
                  }
                }
                <p class="stars">{{ '★'.repeat(p.stars) }}</p>
                <p class="small">{{ name(p) }}</p>
              </div>
            }
          </div>
          @if (lost()) {
            <p class="small lost">
              La mochila está llena: {{ lost() }} piezas se han convertido en esencia.
            </p>
          }
          <div class="row ask">
            <button class="btn ghost grow" (click)="phase.set('altar')">Listo</button>
            <button
              class="btn gold grow"
              [disabled]="(s.gems ?? 0) < price()"
              (click)="ask(prizes().length === 1 ? 1 : 10)"
            >
              Otra vez <span class="num"><app-icon name="wish" [size]="16" />{{ price() }}</span>
            </button>
          </div>
        </div>
      }
      @if (told()) {
        <div class="sheet-bg" (click)="told.set(false)">
          <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
            <div class="row between">
              <h2>Cómo funcionan los deseos</h2>
              <button class="closer" (click)="told.set(false)" aria-label="Cerrar">
                <app-icon name="close" />
              </button>
            </div>
            <table>
              <tr>
                <td class="stars myth">★★★★★★</td>
                <td>Espíritu mítico</td>
                <td class="num">0,6 %</td>
              </tr>
              <tr>
                <td class="stars">★★★★★</td>
                <td>Espíritu legendario</td>
                <td class="num">3 %</td>
              </tr>
              <tr>
                <td class="stars four">★★★★</td>
                <td>Pieza de equipo</td>
                <td class="num">14 %</td>
              </tr>
              <tr>
                <td class="stars three">★★★</td>
                <td>Esencia, oro, materiales o pociones</td>
                <td class="num">82,4 %</td>
              </tr>
            </table>
            <p>
              Con mala suerte, el legendario llega como mucho en {{ sure.legend }} deseos y el
              mítico en {{ sure.myth }}. Un espíritu repetido sube de nivel, hasta {{ max }}.
              Después se cambia por gemas: {{ spare('rhaz') }} un legendario y
              {{ spare('korvus') }} un mítico.
            </p>
            <h2>Las gemas solo se ganan jugando</h2>
            <ul>
              <li><b>Cada día:</b> {{ daily }} de regalo y las misiones diarias y semanales</li>
              <li><b>Villanos:</b> 200 por cada uno de los siete</li>
              <li><b>Cumbres:</b> de 100 a 150 la primera vez que llegas arriba</li>
              <li><b>Cuevas:</b> 25 al descubrirlas, 60 las grandes, y más por su jefe</li>
              <li><b>Pisos de la torre:</b> 40 al conquistarlos</li>
              <li><b>Jefes, maestros, cofres, historia y logros</b></li>
            </ul>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './wishes.css',
})
export class Wishes implements OnDestroy {
  protected readonly game = inject(GameService);
  readonly closed = output<void>();
  protected readonly one = WISH;
  protected readonly ten = TEN;
  protected readonly daily = DAILY;
  protected readonly sure = SURE;
  protected readonly max = MAX_LEVEL;
  protected readonly spare = spare;
  protected readonly forms = FORMS;
  protected readonly signs = SIGNS;
  protected readonly name = prizeName;
  protected readonly all = WARRIOR_IDS.map((id) => FORMS[id]);

  protected readonly phase = signal<Phase>('altar');
  protected readonly told = signal(false);
  protected readonly prizes = signal<Prize[]>([]);
  /** Pieces that did not fit in the bag. */
  protected readonly lost = signal(0);
  protected readonly step = signal(0);
  /** Only its shape is seen, for a moment. */
  protected readonly dark = signal(false);
  protected readonly prize = computed(() => this.prizes()[this.step()]);
  protected readonly sorted = computed(() => [...this.prizes()].sort((a, b) => b.stars - a.stars));
  protected readonly tops = computed(() => this.prizes().filter((p) => p.stars >= 5).length);
  protected readonly price = computed(() => (this.prizes().length === 1 ? WISH : TEN));
  /** Wishes until one comes for sure. */
  protected readonly left = computed(() => {
    const h = this.game.save()?.hopes;
    return { legend: SURE.legend - (h?.legend ?? 0), myth: SURE.myth - (h?.myth ?? 0) };
  });

  /** The one in the picture: another every few seconds, until somebody chooses. */
  private readonly seen = signal<WarriorId>('korvus');
  protected readonly shown = computed(() => FORMS[this.seen()]);
  private readonly tour = setInterval(() => {
    if (this.phase() !== 'altar') return;
    const i = WARRIOR_IDS.indexOf(this.seen());
    this.seen.set(WARRIOR_IDS[(i + 1) % WARRIOR_IDS.length]);
  }, 5200);
  protected look(id: WarriorId) {
    clearInterval(this.tour);
    this.seen.set(id);
  }
  protected level(id: WarriorId) {
    const own = this.game.save()!.spirits?.find((o) => o.id === id);
    return own ? levelOf(own) : 0;
  }

  /* ---------- asking ---------- */
  private readonly sky = viewChild<ElementRef<HTMLCanvasElement>>('sky');
  private halt?: () => void;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  private still() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
  }
  protected ask(times: 1 | 10) {
    // What comes is already saved before anything is seen: closing the game loses nothing.
    const got = this.game.wish(times);
    if (!got) return;
    this.still();
    // Its shape has to be there when the sky opens.
    for (const p of got.prizes)
      if (p.kind === 'espiritu') new Image().src = `espiritus/${p.id}-figura.webp`;
    this.prizes.set(got.prizes);
    this.lost.set(got.overflow);
    this.step.set(0);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.reveal();
    this.phase.set('cielo');
    const best = Math.max(...got.prizes.map((p) => p.stars)) as Stars;
    sound.fx('carga');
    this.later(700, () => sound.fx('silba'));
    if (best >= 5) this.later(1320, () => sound.fx(best === 6 ? 'rompe' : 'raro'));
    // The canvas has to be there first.
    this.later(0, () => {
      const c = this.sky()?.nativeElement;
      if (c) this.halt = wishSky(c, best, times, () => this.land());
    });
  }
  /** Whatever was falling is here. */
  protected land() {
    if (this.phase() !== 'cielo') return;
    this.halt?.();
    this.still();
    this.reveal();
  }
  private reveal() {
    this.phase.set('uno');
    this.still();
    const p = this.prize()!;
    if (p.kind !== 'espiritu') {
      sound.fx(p.stars === 4 ? 'raro' : 'recoge', { rate: 1 + this.step() * 0.03 });
      return this.later(p.stars === 4 ? 1400 : 850, () => this.next());
    }
    this.dark.set(true);
    sound.fx('latido');
    this.later(1150, () => this.light());
  }
  private light() {
    this.dark.set(false);
    sound.fx('legendario');
  }
  protected next() {
    // A touch in the dark lights it up.
    if (this.dark()) return (this.still(), this.light());
    if (this.step() + 1 >= this.prizes().length) return this.finish();
    this.step.update((n) => n + 1);
    this.reveal();
  }
  /** To the next spirit, or to the end. */
  protected leap() {
    const i = this.prizes().findIndex((p, k) => k > this.step() && p.kind === 'espiritu');
    if (i < 0) return this.finish();
    this.step.set(i);
    this.reveal();
  }
  private finish() {
    this.still();
    this.dark.set(false);
    if (this.prizes().length === 1) return this.phase.set('altar');
    this.phase.set('todo');
    sound.fx('cofre');
  }
  protected hue(p: Prize) {
    if (p.kind === 'espiritu') return FORMS[p.id].color;
    return p.kind === 'pieza' ? RANK_COLORS[p.item.rank] : p.kind === 'material' ? MATS[p.id].color : HUES[p.stars]; // prettier-ignore
  }
  protected icon(p: Prize) {
    if (p.kind === 'material') return MATS[p.id].icon;
    return p.kind === 'oro' ? 'coin' : p.kind === 'esencia' ? 'gem' : 'potion';
  }
  protected ofStars(n: number) {
    return Array.from({ length: n }, (_, i) => i);
  }
  ngOnDestroy() {
    clearInterval(this.tour);
    this.halt?.();
    this.still();
  }
}
