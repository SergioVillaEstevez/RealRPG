import { Component, computed, inject, input, output, signal } from '@angular/core';
import { BREW, MAT_IDS, MATS } from '../core/craft';
import { BAG_SIZE, GameService } from '../core/game.service';
import { MatId } from '../core/models';
import { Icon } from './icon';
import { Recipes } from './recipes';

/** The bag, at hand in the middle of anything: potions, what is taking effect and materials. */
@Component({
  selector: 'app-satchel',
  imports: [Icon, Recipes],
  template: `
    @if (game.save(); as s) {
      <div class="sheet" role="dialog" aria-label="Mochila">
        <header>
          <h1 class="impact">Mochila</h1>
          <span class="num small">Equipo {{ s.bag.length }}/{{ size }}</span>
          <button class="shut" (click)="closed.emit()" aria-label="Cerrar la mochila">
            <app-icon name="close" />
          </button>
        </header>
        <div class="body">
          <section>
            @if (!fasting()) {
              <div class="flask">
                <app-icon name="potion" [size]="38" />
                <p class="grow">
                  <b
                    >Poción de vida <span class="num">x{{ s.potions }}</span></b
                  >
                  <span class="small">{{
                    rest() > 0
                      ? 'Espera ' + wait() + ' s para beber otra'
                      : 'Recupera un 35% de la vida'
                  }}</span>
                </p>
                <button
                  class="btn slim"
                  [disabled]="!s.potions || s.hp >= 1 || rest() > 0"
                  (click)="drink.emit()"
                >
                  Beber
                </button>
              </div>
            }
            @for (b of active(); track b.name) {
              <p class="brew" [style.--c]="b.color">
                <app-icon [name]="b.icon" [size]="20" /><b class="grow">{{ b.name }}</b
                ><span class="num">{{ b.left }} min</span><i [style.width.%]="b.k * 100"></i>
              </p>
            }
            <h2 class="impact">Materiales</h2>
            <div class="mats">
              @for (m of mats; track m) {
                <button
                  [style.--c]="info[m].color"
                  [class.none]="!s.mats?.[m]"
                  [class.on]="m === seen()"
                  [attr.aria-pressed]="m === seen()"
                  (click)="seen.set(m)"
                >
                  <app-icon [name]="info[m].icon" [size]="28" />
                  <b class="num">{{ s.mats?.[m] ?? 0 }}</b>
                  <span>{{ info[m].name }}</span>
                </button>
              }
            </div>
            <p class="from small" aria-live="polite">
              <b>{{ info[seen()].name }}.</b> {{ info[seen()].from }}.
            </p>
            @if (yard()) {
              <button class="btn gold block" (click)="build.emit()">
                <app-icon name="hammer" />Construir
              </button>
            }
          </section>
          <app-recipes shop="campo" />
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: grid;
      align-items: end;
      background: rgba(4, 4, 12, 0.5);
    }
    .sheet {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      max-height: min(86%, 760px);
      background: linear-gradient(180deg, #1b2150, #0b0e22 40%);
      border-top: 3px solid var(--gold);
      animation: rise 0.22s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    @keyframes rise {
      from {
        transform: translateY(30%);
        opacity: 0;
      }
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 8px 6px 20px;
    }
    h1 {
      flex: 1;
      font-size: 1.625rem;
      transform: skewX(-8deg);
    }
    h2 {
      font-size: 1.125rem;
      margin-top: 4px;
    }
    .shut {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
    }
    .body {
      overflow: auto;
      overscroll-behavior: contain;
      display: grid;
      gap: 18px;
      padding: 6px 20px calc(24px + env(safe-area-inset-bottom));
    }
    section {
      display: grid;
      align-content: start;
      gap: 12px;
    }
    .flask {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: linear-gradient(100deg, #1d6a4a, #12243a 70%);
      clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
    }
    .flask > app-icon {
      color: #7dffb4;
    }
    .flask span.small {
      display: block;
    }
    .brew {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px 11px;
      background: #141833;
    }
    .brew app-icon {
      color: var(--c);
    }
    .brew i {
      position: absolute;
      left: 0;
      bottom: 0;
      height: 3px;
      background: var(--c);
    }
    .mats {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
    }
    .mats button {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 1px;
      padding: 10px 2px 8px;
      text-align: center;
      font-size: 0.75rem;
      line-height: 1.15;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 30%, #11142b), #11142b);
      border-bottom: 3px solid transparent;
    }
    .mats .on {
      border-color: var(--c);
    }
    .mats app-icon {
      color: var(--c);
    }
    .mats b {
      font-size: 1.25rem;
    }
    .mats .none app-icon,
    .mats .none b {
      opacity: 0.45;
    }
    .btn app-icon {
      margin-right: 8px;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      :host {
        justify-items: center;
        align-items: center;
      }
      .sheet {
        width: min(100% - 40px, 940px);
        max-height: calc(100% - 20px);
        border-top: 0;
        border-left: 3px solid var(--gold);
      }
      .body {
        grid-template-columns: 1fr 1fr;
        align-items: start;
        padding-bottom: 20px;
      }
    }
  `,
})
export class Satchel {
  /** Seconds until one can drink again. */
  readonly rest = input(0);
  /** Here nobody drinks. */
  readonly fasting = input(false);
  /** One can also build here. */
  readonly yard = input(false);
  readonly closed = output();
  readonly drink = output();
  readonly build = output();
  protected readonly game = inject(GameService);
  protected readonly size = BAG_SIZE;
  protected readonly mats = MAT_IDS;
  protected readonly info = MATS;
  protected readonly seen = signal<MatId>('madera');
  protected readonly wait = computed(() => Math.ceil(this.rest()));
  protected readonly active = computed(() => {
    const s = this.game.save()!;
    const b = s.brews ?? {};
    return [
      { name: 'Elixir de furia', icon: 'swords', color: '#ff8a6b', until: b.atk },
      { name: 'Elixir de piedra', icon: 'shield', color: '#c3cbe2', until: b.def },
      { name: 'Escudo de hojas', icon: 'ward', color: '#5fd0ff', until: b.ward },
      { name: 'Bien alimentado', icon: 'mug', color: '#ffd257', until: s.fedUntil },
    ].flatMap((x) => {
      const left = (x.until ?? 0) - Date.now();
      return left > 0
        ? [{ ...x, left: Math.ceil(left / 60_000), k: Math.min(1, left / BREW) }]
        : [];
    });
  });
}
