import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameService } from '../core/game.service';
import {
  canTry,
  CROWN,
  crownNeed,
  EXAM_FLOOR,
  EXAM_LEVEL,
  Enthroned,
  Monarch,
  MONARCHS,
  PATHS,
  pointsLeft,
  reignTime,
  swapCost,
} from '../core/monarch';
import { describe } from '../core/skills';
import { Icon } from '../ui/icon';
import { HunterView } from '../ui/hunter-view';

/** The exam to become a monarch, the choice of which, and what grows without end after it. */
@Component({
  selector: 'app-throne',
  imports: [HunterView, Icon, RouterLink],
  template: `
    @let s = game.save()!;
    <div class="screen page" [style.--c]="shown().color" [style.--d]="shown().dark">
      <header class="row">
        <button class="back" (click)="location.back()" aria-label="Volver">
          <app-icon name="back" />
        </button>
        <h1>{{ s.monarch ? 'Trono' : 'El trono vacío' }}</h1>
      </header>

      <div class="stage">
        <app-hunter-view
          [hero]="s.hero"
          [equip]="s.equip"
          [distance]="5.6"
          [aim]="1.07"
          [monarch]="shown().id"
        />
        <div class="picks" role="radiogroup" aria-label="Monarcas">
          @for (m of all; track m.id) {
            <button
              role="radio"
              [attr.aria-checked]="m.id === shown().id"
              [attr.aria-label]="m.name"
              [class.on]="m.id === shown().id"
              [class.mine]="m.id === mine()?.id"
              [style.--c]="m.color"
              (click)="seen.set(m.id)"
            >
              <app-icon [name]="m.icon" [size]="26" />
            </button>
          }
        </div>
      </div>

      <div class="about">
        <span class="kan" aria-hidden="true">{{ shown().kanji }}</span>
        <h2 class="impact">{{ shown().name }}</h2>
        <p>{{ shown().text }}</p>
        <ul>
          <li>Siempre: {{ lines(shown()) }}</li>
          <li>Transformado: {{ shown().power }}</li>
          <li>
            Definitiva: <b>{{ shown().ultimate.name }}</b>. {{ shown().ultimate.text }}
          </li>
        </ul>

        @if (!s.monarch) {
          <div class="gate">
            <p [class.ok]="s.level >= needLevel">
              <app-icon [name]="s.level >= needLevel ? 'check' : 'lock'" [size]="20" />Nivel
              {{ needLevel }}<span class="num">{{ s.level }}</span>
            </p>
            <p [class.ok]="best() >= needFloor">
              <app-icon [name]="best() >= needFloor ? 'check' : 'lock'" [size]="20" />Piso
              {{ needFloor }} de la Torre<span class="num">{{ best() }}</span>
            </p>
          </div>
          @if (ready()) {
            <p>Tres rondas seguidas, sin ayuda. Si caes, puedes repetirlo gratis.</p>
            <a class="btn gold block" routerLink="/torre" [queryParams]="{ examen: 1 }"
              >Hacer el examen</a
            >
          } @else {
            <a class="btn ghost block" routerLink="/torre">Ir a la Torre</a>
          }
        } @else if (shown().id !== mine()?.id) {
          <button
            class="btn block"
            [disabled]="!!mine() && s.essence < cost()"
            (click)="choose(shown())"
          >
            Ser este monarca
            @if (mine()) {
              <app-icon name="gem" [size]="18" />{{ cost() }}
            }
          </button>
          <p class="small dim">
            {{
              mine()
                ? 'Cambiar cuesta esencia. Tu nivel de monarca se conserva.'
                : 'La primera elección es gratis. Podrás cambiar más adelante.'
            }}
          </p>
        } @else {
          <div class="level">
            <p class="row between">
              <b class="impact">Monarca de nivel {{ s.monarch.level }}</b>
              <span class="num small"
                >{{ s.monarch.xp.toLocaleString('es') }} / {{ need().toLocaleString('es') }}</span
              >
            </p>
            <div class="bar">
              <i [style.transform]="'scaleX(' + s.monarch.xp / need() + ')'"></i>
            </div>
          </div>
          <p>
            @if (left()) {
              Tienes <b>{{ left() }}</b> {{ left() === 1 ? 'mejora' : 'mejoras' }} por repartir.
            } @else {
              Cada nivel da una mejora. No hay límite.
            }
          </p>
          @for (p of paths; track p.id) {
            <button class="path" [disabled]="!left()" (click)="game.strengthen(p.id)">
              <app-icon [name]="p.icon" [size]="24" />
              <span class="grow"
                ><b>{{ p.name }}</b
                ><span class="small">{{ p.text }}</span></span
              >
              <b class="num impact">{{ s.monarch.paths[p.id] || 0 }}</b>
              @if (left()) {
                <app-icon name="up" [size]="20" />
              }
            </button>
          }
          <p class="dim small">
            {{
              s.form === crown
                ? 'En combate, el botón de la corona te transforma ' + time() + ' segundos.'
                : 'Ahora el botón de transformarte usa un espíritu.'
            }}
          </p>
          @if (s.form !== crown) {
            <button class="btn ghost block" (click)="game.become(crown)">
              Transformarme en monarca
            </button>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .page {
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      gap: 14px;
      padding: calc(12px + env(safe-area-inset-top)) 16px calc(28px + env(safe-area-inset-bottom));
      background:
        radial-gradient(
          90% 46% at 50% 26%,
          color-mix(in srgb, var(--c) 48%, transparent),
          transparent
        ),
        linear-gradient(180deg, var(--d), #07081a 62%);
      transition: background 0.2s;
    }
    .back {
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
    }
    .stage {
      position: relative;
      isolation: isolate;
      height: min(46vh, 400px);
    }
    app-hunter-view {
      position: absolute;
      inset: 0 -16px 34px;
      mask: linear-gradient(90deg, transparent, #000 16% 84%, transparent);
    }
    .kan {
      position: absolute;
      right: -14px;
      top: -8px;
      z-index: -1;
      pointer-events: none;
      font: 900 11rem/1 var(--impact);
      color: var(--c);
      opacity: 0.22;
    }
    .picks {
      position: absolute;
      inset: auto 0 0;
      display: flex;
      justify-content: center;
      gap: 12px;
    }
    .picks button {
      display: grid;
      place-items: center;
      width: 50px;
      height: 50px;
      border-radius: 50%;
      color: color-mix(in srgb, var(--c) 72%, #fff);
      background: color-mix(in srgb, var(--c) 24%, #0a0b1c);
      box-shadow:
        0 0 0 3px #05060f,
        inset 0 0 0 2px color-mix(in srgb, var(--c) 60%, #0a0b1c);
    }
    .picks .mine {
      box-shadow:
        0 0 0 3px #05060f,
        0 0 0 5px #ffd257;
    }
    .picks .on {
      color: #0a0b1c;
      background: var(--c);
    }
    .about {
      position: relative;
      isolation: isolate;
      display: grid;
      gap: 12px;
    }
    h2 {
      font-size: 1.625rem;
      line-height: 1.1;
      transform: skewX(-6deg);
      transform-origin: left;
      text-shadow: 3px 3px 0 #05060f;
    }
    ul {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 5px;
    }
    li::marker {
      color: var(--c);
    }
    .gate {
      display: grid;
      gap: 6px;
    }
    .gate p {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: rgba(5, 6, 20, 0.72);
    }
    .gate .num {
      margin-left: auto;
    }
    .gate .ok {
      color: var(--life);
    }
    .level {
      display: grid;
      gap: 8px;
    }
    .level .bar {
      height: 10px;
    }
    .level .bar i {
      background: var(--c);
    }
    .path {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 8px 16px;
      text-align: left;
      background: linear-gradient(100deg, color-mix(in srgb, var(--c) 34%, #0a0b1c), #0a0b1c 80%);
      clip-path: polygon(
        12px 0,
        100% 0,
        100% calc(100% - 12px),
        calc(100% - 12px) 100%,
        0 100%,
        0 12px
      );
    }
    .path:active:not(:disabled) {
      transform: translate(2px, 2px);
    }
    .path span {
      display: grid;
    }
    .path .num {
      font-size: 1.5rem;
    }
    a.btn {
      text-align: center;
      text-decoration: none;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template: auto minmax(0, 1fr) / 0.9fr 1.1fr;
        gap: 8px 22px;
        padding: 12px var(--right) 14px var(--left);
        overflow: hidden;
      }
      header {
        grid-column: 1 / -1;
      }
      .stage {
        height: auto;
        min-height: 0;
      }
      .about {
        align-content: start;
        overflow: hidden auto;
        min-height: 0;
        padding-bottom: 12px;
      }
    }
  `,
})
export class Throne {
  protected readonly game = inject(GameService);
  protected readonly location = inject(Location);
  protected readonly all = MONARCHS;
  protected readonly paths = PATHS;
  protected readonly crown = CROWN;
  protected readonly needLevel = EXAM_LEVEL;
  protected readonly needFloor = EXAM_FLOOR;
  protected readonly mine = this.game.monarch;
  protected readonly seen = signal<string>(this.mine()?.id ?? 'sombras');
  protected readonly shown = computed(() => MONARCHS.find((m) => m.id === this.seen())!);
  protected readonly best = computed(() => this.game.tower().best);
  protected readonly ready = computed(() => canTry(this.game.save()!));
  protected readonly need = computed(() => crownNeed(this.game.save()!.monarch!.level));
  protected readonly left = computed(() => pointsLeft(this.game.save()!.monarch!));
  protected readonly time = computed(() => reignTime(this.game.save()!.monarch!));
  protected readonly cost = computed(() => swapCost(this.game.save()!.monarch!.level));
  protected lines(m: Monarch) {
    return describe(m.fx).join(', ').toLowerCase();
  }
  protected choose(m: Enthroned) {
    if (this.game.reign(m.id)) this.game.notify(m.name, m.color);
  }
}
