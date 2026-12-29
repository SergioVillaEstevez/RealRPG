import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { Location } from '@angular/common';
import { Actor } from '../art/actor';
import { shadow } from '../art/dungeon-world';
import { buildHunter } from '../art/hunter';
import { Room } from '../art/room';
import { Stage } from '../art/stage';
import { BAG_SIZE, GameService, HOME_COST, STORE_SIZE } from '../core/game.service';
import { Item } from '../core/models';
import { UNIQUES } from '../core/realm';
import { SELF } from '../core/specs';
import { Icon } from '../ui/icon';
import { ItemTile } from '../ui/item-tile';

/** The player's house: weapons on the wall, trophies of the uniques, a bed and a trunk. */
@Component({
  selector: 'app-house',
  imports: [Icon, ItemTile],
  template: `
    @if (game.save(); as s) {
      <div class="screen">
        <div
          class="scene"
          (pointerdown)="drag($event, true)"
          (pointermove)="drag($event)"
          (pointerup)="from = null"
          (pointercancel)="from = null"
        >
          <canvas #c></canvas>
        </div>
        <header class="row">
          <button class="back" (click)="location.back()" aria-label="Volver al mundo">
            <app-icon name="back" />
          </button>
          <h1>Tu casa</h1>
        </header>

        @if (!s.home) {
          <div class="win stack sale">
            <h2>Se vende</h2>
            <p>
              Una habitación en Ciudad de Albor. Cuelga tus armas en la pared, guarda
              {{ room }} piezas en el baúl y duerme gratis. Cada único que venzas tendrá aquí su
              estatua.
            </p>
            <button class="btn gold block" [disabled]="s.gold < cost" (click)="buy()">
              Comprar <app-icon name="coin" [size]="18" />{{ cost }}
            </button>
            @if (s.gold < cost) {
              <p class="small">Tienes {{ s.gold }}. Los encargos de la ciudad pagan bien.</p>
            }
          </div>
        } @else {
          <p class="won">
            {{
              won().length
                ? 'Trofeos: ' + won().length + ' de ' + total
                : 'La estantería espera a tu primer único'
            }}
          </p>
          <div class="bar3">
            <button class="btn" [disabled]="s.hp >= 1" (click)="sleep()">
              <app-icon name="moon" /> Dormir
            </button>
            <button class="btn" (click)="open.set('pared')">
              <app-icon name="swords" /> Pared
            </button>
            <button class="btn" (click)="open.set('baul')"><app-icon name="chest" /> Baúl</button>
          </div>
        }

        @if (open() && s.home) {
          <div class="sheet-bg" (click)="open.set(null)">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              @if (open() === 'pared') {
                <h2>Qué cuelga en la pared</h2>
                <div class="grid four">
                  @for (i of s.home.stands; track $index) {
                    <button
                      [class.sel]="slot() === $index"
                      (click)="slot.set($index)"
                      [attr.aria-label]="i ? i.name : 'Marco vacío'"
                    >
                      @if (i) {
                        <app-item-tile [item]="i" />
                      } @else {
                        <span class="item empty small">Vacío</span>
                      }
                    </button>
                  }
                </div>
                @if (s.home.stands[slot()]) {
                  <button
                    class="btn ghost block"
                    [disabled]="s.bag.length >= max"
                    (click)="game.exhibit(slot(), null)"
                  >
                    Quitar y guardar en la mochila
                  </button>
                }
                <p>Toca una pieza de la mochila para colgarla.</p>
                <div class="grid">
                  @for (i of pieces(); track i.id) {
                    <button (click)="game.exhibit(slot(), i)" [attr.aria-label]="i.name">
                      <app-item-tile [item]="i" />
                    </button>
                  } @empty {
                    <p class="wide">No llevas nada en la mochila.</p>
                  }
                </div>
              } @else {
                <h2>
                  Baúl <span class="num small">{{ s.home.store.length }}/{{ room }}</span>
                </h2>
                <div class="grid">
                  @for (i of s.home.store; track i.id) {
                    <button (click)="game.unstash(i)" [attr.aria-label]="'Sacar ' + i.name">
                      <app-item-tile [item]="i" />
                    </button>
                  } @empty {
                    <p class="wide">Vacío. Toca algo de la mochila para guardarlo aquí.</p>
                  }
                </div>
                <h2>
                  Mochila <span class="num small">{{ s.bag.length }}/{{ max }}</span>
                </h2>
                <div class="grid">
                  @for (i of s.bag; track i.id) {
                    <button (click)="game.stash(i)" [attr.aria-label]="'Guardar ' + i.name">
                      <app-item-tile [item]="i" />
                    </button>
                  }
                </div>
              }
            </div>
          </div>
        }
        <div class="veil" [class.on]="night()"></div>
      </div>
    }
  `,
  styles: `
    .scene {
      touch-action: none;
    }
    header {
      position: absolute;
      inset: 0 0 auto;
      gap: 6px;
      padding: calc(12px + env(safe-area-inset-top)) 14px 26px;
      background: linear-gradient(180deg, rgba(20, 8, 6, 0.8), transparent);
    }
    .back {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
    }
    .won {
      position: absolute;
      inset: auto 0 calc(92px + env(safe-area-inset-bottom));
      text-align: center;
      font-weight: 600;
      text-shadow:
        0 0 5px #000,
        0 1px 2px #000;
    }
    .bar3 {
      position: absolute;
      inset: auto 14px calc(20px + env(safe-area-inset-bottom));
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .bar3 .btn {
      padding-inline: 6px;
    }
    .sale {
      position: absolute;
      inset: auto 14px calc(20px + env(safe-area-inset-bottom));
      padding: 20px;
    }
    .sheet {
      max-height: 82%;
      overflow: auto;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
      gap: 8px;
    }
    .grid.four {
      grid-template-columns: repeat(4, 1fr);
    }
    .sel {
      outline: 2px solid var(--ink);
      outline-offset: 2px;
    }
    .wide {
      grid-column: 1 / -1;
    }
    .veil {
      position: absolute;
      inset: 0;
      background: #05040c;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.5s;
    }
    .veil.on {
      opacity: 1;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      header {
        padding: 10px var(--left) 20px;
      }
      .sale,
      .bar3 {
        inset: auto var(--right) calc(14px + env(safe-area-inset-bottom)) auto;
        width: min(56%, 420px);
      }
      .won {
        inset: auto var(--right) calc(78px + env(safe-area-inset-bottom)) auto;
        width: min(56%, 420px);
      }
    }
  `,
})
export class HouseScreen implements AfterViewInit, OnDestroy {
  protected readonly game = inject(GameService);
  protected readonly location = inject(Location);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  protected readonly cost = HOME_COST;
  protected readonly room = STORE_SIZE;
  protected readonly max = BAG_SIZE;
  protected readonly total = UNIQUES.length - 1;
  protected readonly open = signal<'pared' | 'baul' | null>(null);
  protected readonly slot = signal(0);
  protected readonly night = signal(false);
  protected readonly won = computed(() =>
    UNIQUES.map((_, i) => i).filter(
      (i) => i !== SELF && this.game.save()?.finds?.includes('u' + i),
    ),
  );
  /** Weapons first: they look best. */
  protected readonly pieces = computed(() =>
    [...this.game.save()!.bag].sort(
      (a: Item, b: Item) => +(b.slot === 'arma') - +(a.slot === 'arma') || b.rank - a.rank,
    ),
  );
  private stage?: Stage;
  private inside?: Room;
  private hero?: Actor;
  protected from: number | null = null;
  private yaw = 0;
  private goal = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const s = this.game.save();
      if (s?.home) this.inside?.hang(s.home.stands, s.hero.cls);
    });
  }
  ngAfterViewInit() {
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true, bloom: 0.25 }));
    const save = this.game.save()!;
    // Upright screens need a wider look to fit the whole wall.
    s.camera.fov = s.camera.aspect < 0.8 ? 55 : 42;
    s.camera.updateProjectionMatrix();
    this.inside = new Room(s, save.home ? this.won() : []);
    if (save.home) this.inside.hang(save.home.stands, save.hero.cls);
    this.hero = buildHunter(save.hero, save.equip);
    this.hero.root.position.set(1.22, 0, -1.3);
    this.hero.root.rotation.y = -0.35;
    this.hero.root.add(shadow(1.5));
    s.scene.add(this.hero.root);
    s.onFrame = (dt) => {
      this.yaw += (this.goal - this.yaw) * Math.min(1, dt * 7);
      s.camera.position.set(Math.sin(this.yaw) * 6.6, 2.3, Math.cos(this.yaw) * 6.6 - 1);
      s.look.set(Math.sin(this.yaw) * -1.6, 1.75, -1.6);
      this.hero!.update(dt);
    };
  }
  protected drag(e: PointerEvent, start = false) {
    if (start) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    else if (this.from === null) return;
    else this.goal = Math.max(-0.42, Math.min(0.42, this.goal - (e.clientX - this.from) * 0.004));
    this.from = e.clientX;
  }
  protected buy() {
    if (!this.game.buyHome()) return;
    this.game.notify('La casa es tuya', '#ffd257');
    this.won().forEach((i) => this.inside?.trophy(i));
  }
  protected sleep() {
    this.night.set(true);
    this.timer = setTimeout(() => {
      this.game.rest();
      this.night.set(false);
      this.game.notify('Has dormido bien. Vida al máximo', 'var(--life)');
    }, 1100);
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
    this.hero?.dispose();
    this.inside?.dispose();
    this.stage?.dispose();
  }
}
