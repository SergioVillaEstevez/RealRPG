import { Component, computed, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { ARMS, RANK_COLORS, WORN } from '../core/data';
import { ELEMENT_IDS, ELEMENTS, ElementId, elementOf } from '../core/elements';
import { GameService } from '../core/game.service';
import { Item, Slot } from '../core/models';
import {
  forgeCost,
  infuseCost,
  itemStats,
  MAX_PLUS,
  potionCost,
  upgradeChance,
  upgradeCost,
} from '../core/rules';
import { Icon } from '../ui/icon';
import { ItemTile } from '../ui/item-tile';
import { Recipes } from '../ui/recipes';

const TITLE = { herrero: 'Herrero', alquimista: 'Alquimista', taberna: 'Taberna' } as Record<
  string,
  string
>;
const REST = 10 * 60_000;

@Component({
  selector: 'app-shop',
  imports: [Icon, ItemTile, Recipes],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        <header class="row">
          <span class="kanji" aria-hidden="true">{{ sign }}</span>
          <button class="closer" (click)="back()" aria-label="Volver al mapa">
            <app-icon name="back" />
          </button>
          <div class="grow">
            <h1>{{ title }}</h1>
            <p class="dim clip">{{ spot.name }}</p>
          </div>
        </header>
        <div class="row purse num">
          <span style="color: var(--gold)"><app-icon name="coin" [size]="18" />{{ s.gold }}</span>
          <span style="color: #b79dff"><app-icon name="gem" [size]="18" />{{ s.essence }}</span>
          <span style="color: var(--life)"
            ><app-icon name="potion" [size]="18" />{{ s.potions }}</span
          >
        </div>

        <main>
          @switch (spot.kind) {
            @case ('herrero') {
              <div class="tabs">
                <button class="cut" [class.on]="tab() === 'mejorar'" (click)="tab.set('mejorar')">
                  Mejorar
                </button>
                <button class="cut" [class.on]="tab() === 'forjar'" (click)="tab.set('forjar')">
                  Forjar
                </button>
                @if (armed) {
                  <button
                    class="cut"
                    [class.on]="tab() === 'encantar'"
                    (click)="tab.set('encantar')"
                  >
                    Encantar
                  </button>
                }
              </div>
              @if (tab() === 'mejorar') {
                <div class="grid">
                  @for (i of items(); track i.id) {
                    <button
                      [class.sel]="chosen().id === i.id"
                      (click)="id.set(i.id)"
                      [attr.aria-label]="i.name"
                    >
                      <app-item-tile [item]="i" />
                    </button>
                  }
                </div>
                @if (chosen(); as i) {
                  <div
                    class="win stack work"
                    [class.ok]="flash() === 'ok'"
                    [class.bad]="flash() === 'fail'"
                  >
                    <h2 [style.color]="colors[i.rank]">{{ i.name }} +{{ i.plus }}</h2>
                    @if (i.plus < max) {
                      <p class="num">
                        {{ mainStat(i).label }} {{ mainStat(i).now }}
                        <span style="color: var(--life)">→ {{ mainStat(i).next }}</span>
                      </p>
                      <p class="dim">
                        {{
                          chance(i) === 1
                            ? 'Éxito asegurado.'
                            : 'Éxito: ' +
                              (chance(i) * 100).toFixed(0) +
                              '%. Si falla, pierdes los materiales pero la pieza no se rompe.'
                        }}
                      </p>
                      <button
                        class="btn gold block"
                        [disabled]="s.gold < cost(i).gold || s.essence < cost(i).essence"
                        (click)="improve(i)"
                      >
                        Mejorar <app-icon name="coin" [size]="18" />{{ cost(i).gold }}
                        <app-icon name="gem" [size]="18" />{{ cost(i).essence }}
                      </button>
                    } @else {
                      <p class="dim">Esta pieza ya no se puede mejorar más.</p>
                    }
                  </div>
                }
              } @else if (tab() === 'encantar') {
                @if (weapon(); as w) {
                  <p class="dim">Cambia el poder elemental de un arma.</p>
                  <div class="grid">
                    @for (i of weapons(); track i.id) {
                      <button
                        [class.sel]="w.id === i.id"
                        (click)="id.set(i.id)"
                        [attr.aria-label]="i.name"
                      >
                        <app-item-tile [item]="i" />
                      </button>
                    }
                  </div>
                  <div class="elements">
                    @for (e of elements; track e) {
                      <button
                        [class.on]="element() === e"
                        [style.--c]="info[e].color"
                        (click)="element.set(e)"
                        [attr.aria-pressed]="element() === e"
                      >
                        <app-icon [name]="info[e].icon" [size]="28" />{{ info[e].name }}
                      </button>
                    }
                  </div>
                  <div class="win stack work" [class.ok]="flash() === 'ok'">
                    <h2 [style.color]="colors[w.rank]">{{ w.name }}</h2>
                    <p>{{ info[element()].text }}</p>
                    <button
                      class="btn gold block"
                      [disabled]="
                        current(w) === element() ||
                        s.gold < infuse(w).gold ||
                        s.essence < infuse(w).essence
                      "
                      (click)="enchant(w)"
                    >
                      @if (current(w) === element()) {
                        Ya tiene {{ info[element()].name }}
                      } @else {
                        Encantar <app-icon name="coin" [size]="18" />{{ infuse(w).gold }}
                        <app-icon name="gem" [size]="18" />{{ infuse(w).essence }}
                      }
                    </button>
                  </div>
                } @else {
                  <p class="dim">No llevas ningún arma.</p>
                }
              } @else {
                <p class="dim">Forja una pieza de tu nivel, de rango D o mejor.</p>
                <div class="slots">
                  @for (sl of slots; track sl.id) {
                    <button class="cut" [class.on]="slot() === sl.id" (click)="slot.set(sl.id)">
                      {{ sl.label }}
                    </button>
                  }
                </div>
                @if (made(); as m) {
                  <div class="win row made">
                    <app-item-tile [item]="m" />
                    <div class="grow">
                      <h2 [style.color]="colors[m.rank]">{{ m.name }}</h2>
                      <p class="dim">Guardado en la mochila</p>
                    </div>
                  </div>
                }
                <button
                  class="btn gold block"
                  [disabled]="s.gold < fc().gold || s.essence < fc().essence"
                  (click)="forge()"
                >
                  Forjar <app-icon name="coin" [size]="18" />{{ fc().gold }}
                  <app-icon name="gem" [size]="18" />{{ fc().essence }}
                </button>
              }
            }
            @case ('alquimista') {
              <div class="win stack">
                <h2>Poción de vida</h2>
                <p>Recupera el 35% de tu vida en mitad de un combate.</p>
                <button
                  class="btn gold block"
                  [disabled]="s.gold < pc()"
                  (click)="game.buyPotion()"
                >
                  Comprar <app-icon name="coin" [size]="18" />{{ pc() }}
                </button>
              </div>
              <div class="win stack">
                <h2>Beber ahora</h2>
                <p class="num">Vida {{ hp() }} / {{ game.derived()!.hp }}</p>
                <div class="bar hp"><i [style.transform]="'scaleX(' + s.hp + ')'"></i></div>
                <button
                  class="btn block"
                  [disabled]="!s.potions || s.hp >= 1"
                  (click)="game.drinkPotion()"
                >
                  Usar una poción
                </button>
              </div>
            }
            @case ('taberna') {
              <div class="win stack">
                <h2>Comida caliente</h2>
                <p>Te cura por completo y ganas un 10% más de experiencia durante 20 minutos.</p>
                <div class="bar hp"><i [style.transform]="'scaleX(' + s.hp + ')'"></i></div>
                <button class="btn block" [disabled]="wait() > 0" (click)="eat()">
                  {{ wait() > 0 ? 'Vuelve en ' + wait() + ' min' : 'Comer gratis' }}
                </button>
              </div>
            }
          }
          <app-recipes [shop]="spot.kind" />
        </main>
      </div>
    }
  `,
  styles: `
    header {
      position: relative;
      isolation: isolate;
    }
    header .kanji {
      right: 0;
      top: -12px;
      font-size: 6rem;
      white-space: nowrap;
      opacity: 0.3;
    }
    .page {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: calc(16px + env(safe-area-inset-top)) 16px 0;
      background: radial-gradient(120% 50% at 50% 0, #2a2050, transparent), var(--void);
    }
    h1 {
      font-size: 1.625rem;
    }
    .closer {
      margin: 0 0 0 -10px;
      color: var(--ink);
    }
    .purse {
      gap: 20px;
      font-weight: 700;
      font-size: 1.125rem;
    }
    .purse span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    main {
      flex: 1;
      min-height: 0;
      overflow: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-bottom: calc(20px + env(safe-area-inset-bottom));
    }
    main > * {
      flex: none;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
      gap: 8px;
      max-height: 42vh;
      overflow: auto;
      padding: 3px;
    }
    .grid .sel {
      outline: 2px solid var(--ink);
      outline-offset: 1px;
    }
    .slots {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .made app-item-tile {
      width: 88px;
    }
    .elements {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .elements button {
      display: grid;
      justify-items: center;
      gap: 5px;
      padding: 11px 4px;
      background: linear-gradient(
        100deg,
        color-mix(in srgb, var(--c) 38%, #0b0d1c),
        color-mix(in srgb, var(--c) 10%, #0b0d1c)
      );
      clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
      font: 700 0.9375rem/1 var(--head);
    }
    .elements app-icon {
      color: var(--c);
    }
    .elements .on {
      color: #07070f;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 60%, #fff), var(--c));
    }
    .elements .on app-icon {
      color: #07070f;
    }
    .work.ok {
      animation: ok 0.6s;
    }
    .work.bad {
      animation: bad 0.4s;
    }
    @keyframes ok {
      20% {
        filter: brightness(2.6);
      }
    }
    @keyframes bad {
      20%,
      60% {
        transform: translateX(-6px);
      }
      40%,
      80% {
        transform: translateX(6px);
      }
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        display: grid;
        grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) auto;
        align-items: center;
        padding: 10px var(--right) 0 var(--left);
      }
      main {
        grid-column: 1 / -1;
        height: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-auto-rows: max-content;
        align-items: start;
      }
      main > .tabs,
      main > p,
      .slots,
      main > .btn,
      app-recipes {
        grid-column: 1 / -1;
      }
      .grid {
        grid-column: 1;
        grid-row: span 2;
        max-height: 58vh;
      }
      .elements,
      .work {
        grid-column: 2;
      }
      app-recipes {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class Shop {
  protected readonly game = inject(GameService);
  private readonly location = inject(Location);
  protected readonly spot = this.game.shop()!;
  protected readonly title = TITLE[this.spot.kind];
  protected readonly sign = { herrero: '鍛冶', alquimista: '薬', taberna: '酒場' }[
    this.spot.kind as 'herrero' | 'alquimista' | 'taberna'
  ];
  protected readonly slots = WORN;
  protected readonly armed = ARMS;
  protected readonly colors = RANK_COLORS;
  protected readonly max = MAX_PLUS;
  protected readonly cost = upgradeCost;
  protected readonly chance = upgradeChance;
  protected readonly tab = signal<'mejorar' | 'forjar' | 'encantar'>('mejorar');
  protected readonly id = signal(this.game.save()?.equip.arma?.id ?? '');
  protected readonly slot = signal<Slot>(WORN[0].id);
  protected readonly made = signal<Item | null>(null);
  protected readonly flash = signal<'ok' | 'fail' | null>(null);
  protected readonly items = computed(() => {
    const s = this.game.save();
    return s ? [...Object.values(s.equip).filter((i) => !!i), ...s.bag] : [];
  });
  protected readonly chosen = computed(
    () => this.items().find((i) => i.id === this.id()) ?? this.items()[0],
  );
  protected readonly elements = ELEMENT_IDS;
  protected readonly info = ELEMENTS;
  protected readonly infuse = infuseCost;
  protected readonly current = elementOf;
  protected readonly element = signal<ElementId>('fuego');
  protected readonly weapons = computed(() => this.items().filter((i) => i.slot === 'arma'));
  protected readonly weapon = computed(
    () => this.weapons().find((i) => i.id === this.id()) ?? this.weapons()[0],
  );
  protected readonly fc = computed(() => forgeCost(this.game.save()!.level));
  protected readonly pc = computed(() => potionCost(this.game.save()!.level));
  protected readonly hp = computed(() =>
    Math.round(this.game.save()!.hp * this.game.derived()!.hp),
  );
  protected readonly wait = computed(() => {
    const until = this.game.save()!.used['rest:' + this.spot.key] ?? 0;
    return Math.max(0, Math.ceil((until - Date.now()) / 60_000));
  });

  protected mainStat(i: Item) {
    const now = itemStats(i),
      next = itemStats({ ...i, plus: i.plus + 1 });
    const k = i.slot === 'arma' || i.slot === 'reliquia' ? 'atk' : 'def';
    return { label: k === 'atk' ? 'Ataque' : 'Defensa', now: now[k], next: next[k] };
  }
  protected improve(i: Item) {
    const r = this.game.upgrade(i);
    if (r === 'no') return;
    this.flash.set(null);
    requestAnimationFrame(() => this.flash.set(r));
    this.game.notify(
      r === 'ok' ? `Mejora conseguida: +${i.plus + 1}` : 'La mejora ha fallado',
      r === 'ok' ? 'var(--gold)' : 'var(--blood)',
    );
  }
  protected enchant(i: Item) {
    const e = this.element();
    if (!this.game.infuse(i, e)) return;
    this.flash.set(null);
    requestAnimationFrame(() => this.flash.set('ok'));
    this.game.notify(`Tu arma ahora es de ${ELEMENTS[e].name}`, ELEMENTS[e].color);
  }
  protected forge() {
    const item = this.game.forge(this.slot());
    if (item) this.made.set(item);
    else this.game.notify('Haz sitio en la mochila antes de forjar');
  }
  protected eat() {
    this.game.eat();
    this.game.use('rest:' + this.spot.key, Date.now() + REST);
    this.game.notify('Vida al máximo y +10% de experiencia', 'var(--life)');
  }
  protected back() {
    this.location.back();
  }
}
