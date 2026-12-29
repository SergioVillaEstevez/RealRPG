import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { THEMES } from '../art/dungeon-world';
import { DUNGEONS } from '../core/dungeon';
import { GameService } from '../core/game.service';
import { canTry, EXAM_FLOOR, EXAM_LEVEL } from '../core/monarch';
import { BLOCK, daysLeft, floorLevel, LAWS, starts, themeOf, TOWER_LEVEL } from '../core/tower';
import { Icon } from '../ui/icon';
import { Climb } from './climb';

/** The foot of the Tower of the First: rules of the week, records and where to start. */
@Component({
  selector: 'app-tower',
  imports: [Climb, Icon, RouterLink],
  template: `
    @if (exam()) {
      @for (n of [turn()]; track n) {
        <app-climb [from]="1" [trial]="true" (over)="over($event)" />
      }
    } @else if (climbing()) {
      @for (n of [turn()]; track n) {
        <app-climb [from]="game.tower().floor!" (over)="over($event)" />
      }
    } @else {
      <div class="screen foot">
        <i class="spire" aria-hidden="true"></i>
        <header class="row between">
          <h1>Torre del Primero</h1>
          <a class="closer" routerLink="/" aria-label="Volver"><app-icon name="back" /></a>
        </header>
        <div class="marks">
          <p>
            <b class="num impact">{{ game.tower().best }}</b><span>Tu récord</span>
          </p>
          <p>
            <b class="num impact">{{ game.tower().top }}</b><span>Esta semana</span>
          </p>
        </div>

        <section>
          <h2>
            Reglas de la semana
            <span class="small dim">{{
              left === 1 ? 'Último día' : 'Quedan ' + left + ' días'
            }}</span>
          </h2>
          @for (l of laws(); track l.name) {
            <p class="law" [style.--c]="l.color">
              <app-icon [name]="l.icon" [size]="26" />
              <span
                ><b class="impact">{{ l.name }}</b
                >{{ l.text }}</span
              >
            </p>
          }
        </section>

        <section class="go">
          @if (game.save()!.level < min) {
            <p class="note">
              La puerta no se abre hasta el nivel {{ min }}. Te faltan
              {{ min - game.save()!.level }}.
            </p>
          } @else {
            @if (game.tower().floor; as f) {
              <button class="btn gold block" (click)="resume()">Seguir en el piso {{ f }}</button>
            }
            @if (doors().length > 1) {
              <div class="doors" role="radiogroup" aria-label="Piso en el que empiezas">
                @for (d of doors(); track d.floor) {
                  <button
                    role="radio"
                    [attr.aria-checked]="d.floor === at()"
                    [class.on]="d.floor === at()"
                    [style.--c]="d.lamp"
                    [style.--w]="d.wall"
                    (click)="pick.set(d.floor)"
                  >
                    <b class="num impact">{{ d.floor }}</b>
                    <span class="small">Nivel {{ d.level }}</span>
                  </button>
                }
              </div>
            }
            <p class="dim">
              {{ name() }}. Cada {{ block }} pisos espera un señor, y su cofre se llena una vez por
              semana.
            </p>
            <button class="btn block" [class.ghost]="!!game.tower().floor" (click)="begin()">
              Subir desde el piso {{ at() }}
            </button>
          }
          <a class="throne" routerLink="/monarca" [style.--c]="game.monarch()?.color ?? '#ffd257'">
            <app-icon name="crown" [size]="30" />
            <span class="grow">
              <b class="impact">{{ game.monarch()?.name ?? 'El trono vacío' }}</b>
              <span>{{ throne() }}</span>
            </span>
            <app-icon name="next" [size]="18" />
          </a>
        </section>
      </div>
    }
  `,
  styles: `
    .foot {
      overflow: auto;
      overscroll-behavior: contain;
      display: grid;
      align-content: start;
      grid-auto-rows: max-content;
      gap: 18px;
      padding: calc(18px + env(safe-area-inset-top)) 18px calc(26px + env(safe-area-inset-bottom));
      isolation: isolate;
      background: linear-gradient(180deg, #0b1330, #2a2160 46%, #7a3f7a 78%, #e08a5e);
      background-attachment: local;
    }
    /* The tower itself, against the dusk. */
    .spire {
      position: absolute;
      z-index: -1;
      right: -10px;
      top: 0;
      width: 190px;
      height: 520px;
      background:
        repeating-linear-gradient(180deg, transparent 0 40px, rgba(255, 214, 130, 0.8) 40px 50px)
          center / 5px 100% no-repeat,
        linear-gradient(90deg, #0a0d22, #1a1c44 60%, #30306c);
      clip-path: polygon(
        50% 0,
        54% 12%,
        64% 14%,
        62% 34%,
        74% 36%,
        72% 62%,
        86% 64%,
        84% 100%,
        16% 100%,
        14% 64%,
        28% 62%,
        26% 36%,
        38% 34%,
        36% 14%,
        46% 12%
      );
      opacity: 0.75;
      mask: linear-gradient(#000 60%, transparent);
    }
    h1 {
      text-shadow: 3px 3px 0 #05060f;
    }
    .closer {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      color: var(--ink);
    }
    .marks {
      display: flex;
      gap: 34px;
    }
    .marks p {
      display: grid;
    }
    .marks b {
      font-size: 3.5rem;
      line-height: 1;
      transform: skewX(-8deg);
      text-shadow: 4px 4px 0 #05060f;
    }
    section {
      display: grid;
      gap: 10px;
    }
    h2 {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      font-size: 1.25rem;
    }
    .law {
      display: flex;
      gap: 14px;
      align-items: center;
      padding: 12px 16px;
      background: rgba(6, 7, 22, 0.82);
      box-shadow: inset 5px 0 0 var(--c);
      clip-path: polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%);
    }
    .law app-icon {
      color: var(--c);
    }
    .law b {
      display: block;
      font-size: 1.125rem;
      line-height: 1.2;
      color: color-mix(in srgb, var(--c) 60%, #fff);
    }
    .doors {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
      gap: 8px;
    }
    .doors button {
      display: grid;
      justify-items: center;
      padding: 8px 4px 9px;
      background: linear-gradient(180deg, var(--w), #0c0d20);
      box-shadow: inset 0 3px 0 var(--c);
      clip-path: polygon(
        10px 0,
        100% 0,
        100% calc(100% - 10px),
        calc(100% - 10px) 100%,
        0 100%,
        0 10px
      );
      filter: brightness(0.7);
    }
    .doors button.on {
      filter: none;
      box-shadow: inset 0 0 0 3px var(--c);
    }
    .doors b {
      font-size: 1.5rem;
      line-height: 1.15;
      text-shadow: 2px 2px 0 #05060f;
    }
    .note {
      padding: 14px 16px;
      background: rgba(6, 7, 22, 0.82);
    }
    .throne {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-top: 4px;
      padding: 13px 16px;
      color: #fff;
      text-decoration: none;
      background: linear-gradient(110deg, color-mix(in srgb, var(--c) 42%, #090a1c), #090a1c 75%);
      clip-path: polygon(
        14px 0,
        100% 0,
        100% calc(100% - 14px),
        calc(100% - 14px) 100%,
        0 100%,
        0 14px
      );
    }
    .throne > span {
      display: grid;
    }
    .throne b {
      font-size: 1.125rem;
      line-height: 1.2;
    }
    .throne > app-icon:first-child {
      color: var(--c);
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .foot {
        grid-template-columns: 1fr 1fr;
        gap: 14px 24px;
        padding: 14px var(--right) calc(16px + env(safe-area-inset-bottom)) var(--left);
      }
      .foot > header {
        grid-column: 1 / -1;
      }
      .marks b {
        font-size: 2.5rem;
      }
      .go {
        grid-column: 2;
        grid-row: 2 / 5;
        align-content: start;
      }
      .spire {
        right: 36%;
      }
    }
  `,
})
export class TowerScreen {
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  protected readonly min = TOWER_LEVEL;
  protected readonly block = BLOCK;
  protected readonly left = daysLeft();
  protected readonly laws = computed(() => this.game.laws().map((l) => LAWS[l]));
  protected readonly climbing = signal(false);
  protected readonly exam = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.has('examen') && canTry(this.game.save()!),
  );
  /** A new one is a new place. */
  protected readonly turn = signal(0);
  protected readonly pick = signal(0);
  protected readonly doors = computed(() =>
    starts(this.game.tower().best, this.game.save()!.level).map((floor) => ({
      floor,
      level: floorLevel(floor),
      lamp: THEMES[themeOf(floor)].lamp,
      wall: THEMES[themeOf(floor)].wall,
    })),
  );
  protected readonly at = computed(() => this.pick() || this.doors().at(-1)!.floor);
  protected readonly name = computed(() => DUNGEONS[themeOf(this.at())].name);
  protected readonly throne = computed(() => {
    const s = this.game.save()!;
    if (s.monarch) return s.monarch.id ? 'Nivel ' + s.monarch.level : 'Elige quién vas a ser';
    if (canTry(s)) return 'Ya puedes hacer el examen de ascenso';
    return `Examen: nivel ${EXAM_LEVEL} y piso ${EXAM_FLOOR}`;
  });

  protected begin() {
    this.game.climb(this.at(), true);
    this.resume();
  }
  protected resume() {
    this.turn.update((n) => n + 1);
    this.climbing.set(true);
  }
  protected over(how: 'repetir' | 'salir' | 'guardar' | 'tema' | 'trono') {
    if (how === 'trono') return void this.router.navigateByUrl('/monarca');
    if (this.exam()) {
      if (how === 'repetir') return this.turn.update((n) => n + 1);
      return void this.router.navigateByUrl('/monarca');
    }
    if (how === 'tema') return this.turn.update((n) => n + 1);
    if (how === 'repetir') return this.begin();
    this.climbing.set(false);
    if (how === 'salir') this.game.descend();
  }
}
