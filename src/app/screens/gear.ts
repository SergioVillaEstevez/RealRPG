import { Component, computed, inject, signal } from '@angular/core';
import { EVASIONS, STYLES } from '../core/styles';
import { className, RANK_COLORS, RANKS, SLOTS } from '../core/data';
import { ELEMENTS, elementOf } from '../core/elements';
import { BAG_SIZE, GameService } from '../core/game.service';
import { SAGAS } from '../core/lore';
import { Item, Slot } from '../core/models';
import { dismantleValue, itemPower, itemStats } from '../core/rules';
import { HunterView } from '../ui/hunter-view';
import { Icon } from '../ui/icon';
import { ItemTile } from '../ui/item-tile';
import { flat, HAS_FLAT, Splash, toggleFlat } from '../ui/portrait-view';
import { wide } from '../ui/wide';

@Component({
  selector: 'app-gear',
  imports: [HunterView, Icon, ItemTile, Splash],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        <div class="top">
          <span class="kanji" aria-hidden="true">装備</span>
          @if (flat()) {
            <app-splash [hero]="game.costume()!.hero" [equip]="game.costume()!.equip" />
          } @else {
            <app-hunter-view
              [hero]="game.costume()!.hero"
              [equip]="game.costume()!.equip"
              [distance]="wide() ? 5.4 : 6"
              [aim]="0.92"
            />
          }
          @if (hasFlat) {
            <button
              class="swap"
              (click)="toggle()"
              [attr.aria-label]="flat() ? 'Ver en 3D' : 'Ver ilustración'"
            >
              {{ flat() ? '3D' : '2D' }}
            </button>
          }
          <div class="slots">
            @for (sl of slots; track sl.id) {
              <button (click)="pick(sl.id)" [attr.aria-label]="sl.label">
                @if (s.equip[sl.id]; as i) {
                  <app-item-tile [item]="i" />
                } @else {
                  <span class="item empty dim small">{{ sl.label }}</span>
                }
              </button>
            }
          </div>
          <p class="power">
            <span class="dim small">Poder</span> <b class="num">{{ game.derived()!.power }}</b>
          </p>
        </div>

        <div class="bag">
          <div class="row between">
            <h2 class="impact">
              Mochila <span class="dim num small">{{ s.bag.length }}/{{ size }}</span>
            </h2>
            <button class="btn slim" [disabled]="!upgrades()" (click)="best()">
              Equipar lo mejor
            </button>
          </div>
          <div class="filters">
            <button class="cut" [class.on]="!filter()" (click)="filter.set(null)">Todo</button>
            @for (sl of slots; track sl.id) {
              <button class="cut" [class.on]="filter() === sl.id" (click)="filter.set(sl.id)">
                {{ sl.label }}
              </button>
            }
          </div>
          @if (list().length) {
            <div class="grid">
              @for (i of list(); track i.id) {
                <button (click)="open.set(i)" [attr.aria-label]="i.name">
                  <app-item-tile [item]="i" [better]="isBetter(i)" />
                </button>
              }
            </div>
          } @else {
            <p class="dim none">
              {{
                s.bag.length
                  ? 'No tienes piezas de este tipo.'
                  : 'Aún no llevas nada. Abre cofres y gana combates en el mapa para conseguir equipo.'
              }}
            </p>
          }
        </div>

        @if (open(); as i) {
          <div class="sheet-bg" (click)="open.set(null)">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <div class="row">
                <app-item-tile class="pic" [item]="i" />
                <div class="grow">
                  <h2 [style.color]="colors[i.rank]">
                    {{ i.name }}{{ i.plus ? ' +' + i.plus : '' }}
                  </h2>
                  <p class="dim">Rango {{ ranks[i.rank] }}, nivel {{ i.level }}</p>
                  @if (i.cls; as c) {
                    <p [style.color]="styles[c].color">
                      Con ella eres {{ role(c, s.hero.look.body) }}
                    </p>
                  }
                </div>
              </div>
              @if (element(i); as e) {
                <p class="row">
                  <app-icon [name]="e.icon" [size]="26" [style.color]="e.color" />
                  <span
                    ><b [style.color]="e.color">{{ e.name }}.</b> {{ e.text }}</span
                  >
                </p>
              }
              @if (i.cls; as c) {
                <p>
                  {{ styles[c].text }}
                  <b>{{ evasions[styles[c].dodge].label }}:</b> {{ evasions[styles[c].dodge].text }}
                </p>
              }
              <p class="lore">{{ lore(i) }}</p>
              <div class="cmp num">
                @for (r of compare(i); track r.label) {
                  <span class="dim">{{ r.label }}</span><b>{{ r.value }}</b>
                  <span
                    [style.color]="
                      r.diff > 0 ? 'var(--life)' : r.diff < 0 ? 'var(--blood)' : 'var(--dim)'
                    "
                    >{{ r.diff ? (r.diff > 0 ? '+' : '−') + r.abs : '=' }}</span
                  >
                }
              </div>
              @if (worn(i)) {
                <button
                  class="btn ghost block"
                  [disabled]="s.bag.length >= size"
                  (click)="game.unequip(i.slot); open.set(null)"
                >
                  Quitar
                </button>
              } @else {
                <div class="row">
                  <button class="btn ghost" (click)="game.dismantle(i); open.set(null)">
                    <app-icon name="gem" [size]="18" /> Desmontar +{{ worth(i) }}
                  </button>
                  <button class="btn grow" (click)="game.equip(i); open.set(null)">Equipar</button>
                </div>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .top .kanji {
      z-index: 1;
      left: 50%;
      bottom: 2px;
      margin-left: -5rem;
      font-size: 5rem;
      white-space: nowrap;
      opacity: 0.16;
    }
    .page {
      display: grid;
      grid-template-rows: 47% 1fr;
      padding-bottom: var(--nav);
    }
    .top {
      position: relative;
      overflow: hidden;
    }
    app-splash {
      --top: 2%;
      --tall: 97%;
    }
    .swap {
      position: absolute;
      right: 12px;
      bottom: 60px;
      z-index: 2;
      width: 52px;
      height: 36px;
      font: 400 1.125rem/1 var(--impact);
      color: #fff;
      background: linear-gradient(180deg, #3b4fb8, #1b2350);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .slots {
      position: absolute;
      inset: calc(12px + env(safe-area-inset-top)) 12px 8px;
      display: grid;
      grid-template: repeat(4, 1fr) / auto auto;
      grid-auto-flow: column;
      justify-content: space-between;
      gap: 6px;
      pointer-events: none;
    }
    .slots button {
      pointer-events: auto;
      height: 100%;
      aspect-ratio: 1;
      max-width: 76px;
      max-height: 76px;
    }
    .slots .empty {
      font-size: 0.8125rem;
    }
    .power {
      position: absolute;
      right: 12px;
      bottom: 12px;
      text-align: right;
      font: 400 1.625rem/1.1 var(--impact);
      text-shadow: 2px 2px 0 #4a2fb0;
    }
    .power span {
      display: block;
    }
    .bag {
      display: grid;
      grid-template-rows: auto auto 1fr;
      gap: 8px;
      min-height: 0;
      padding: 12px 14px 0;
      position: relative;
      border-top: 3px solid var(--violet);
      background:
        linear-gradient(180deg, transparent, #0a0b18 90px),
        radial-gradient(circle, rgba(130, 160, 255, 0.22) 1.1px, transparent 1.5px) 0 0 / 7px 7px,
        #141a38;
    }
    .filters {
      display: flex;
      gap: 4px;
      overflow-x: auto;
      scrollbar-width: none;
      margin: 0 -14px;
      padding: 0 14px;
    }
    .filters .cut {
      flex: none;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
      gap: 8px;
      overflow: auto;
      align-content: start;
      padding: 2px 0 14px;
    }
    .none {
      padding: 18px 0;
      max-width: 34ch;
    }
    .pic {
      width: 96px;
    }
    .lore {
      font:
        italic 500 1.0625rem/1.35 Alegreya,
        serif;
      color: #d9c9a0;
    }
    .cmp {
      display: grid;
      grid-template-columns: 1fr auto 74px;
      gap: 4px 12px;
      font-size: 1.0625rem;
    }
    .cmp > :nth-child(3n) {
      text-align: right;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template: minmax(0, 1fr) / minmax(300px, 42%) minmax(0, 1fr);
      }
      .slots {
        inset: 10px 12px calc(10px + env(safe-area-inset-bottom)) var(--left);
      }
      .slots button {
        max-width: 80px;
        max-height: 80px;
      }
      .bag {
        padding: 12px var(--right) 0 16px;
        border-top: 0;
        border-left: 3px solid var(--violet);
      }
      .filters {
        margin: 0 calc(-1 * var(--right)) 0 -16px;
        padding: 0 var(--right) 0 16px;
      }
    }
  `,
})
export class Gear {
  protected readonly wide = wide;
  protected readonly flat = flat;
  protected readonly hasFlat = HAS_FLAT;
  protected readonly toggle = toggleFlat;
  protected element(i: Item) {
    const e = elementOf(i);
    return e && ELEMENTS[e];
  }
  protected lore = (i: Item) => SAGAS[i.rank][Math.floor(i.variant / 3) % 3];
  protected readonly game = inject(GameService);
  protected readonly slots = SLOTS;
  protected readonly ranks = RANKS;
  protected readonly colors = RANK_COLORS;
  protected readonly styles = STYLES;
  protected readonly evasions = EVASIONS;
  protected readonly role = className;
  protected readonly size = BAG_SIZE;
  protected readonly worth = dismantleValue;
  protected readonly filter = signal<Slot | null>(null);
  protected readonly open = signal<Item | null>(null);
  protected readonly list = computed(() => {
    const f = this.filter();
    return (this.game.save()?.bag ?? [])
      .filter((i) => !f || i.slot === f)
      .sort((a, b) => itemPower(b) - itemPower(a));
  });
  protected readonly upgrades = computed(() =>
    (this.game.save()?.bag ?? []).some((i) => this.isBetter(i)),
  );

  protected isBetter(i: Item): boolean {
    const w = this.game.save()?.equip[i.slot];
    return this.game.suits(i) && (!w || itemPower(i) > itemPower(w));
  }
  protected worn(i: Item) {
    return this.game.save()?.equip[i.slot]?.id === i.id;
  }
  protected pick(slot: Slot) {
    const i = this.game.save()?.equip[slot];
    if (i) this.open.set(i);
    else this.filter.set(slot);
  }
  protected best() {
    this.game.equipBest();
    this.game.notify('Llevas tu mejor equipo');
  }
  protected compare(i: Item) {
    const w = this.game.save()?.equip[i.slot];
    const a = itemStats(i);
    const b = w && w.id !== i.id ? itemStats(w) : w ? a : { atk: 0, def: 0, hp: 0, crit: 0 };
    const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
    return (
      [
        ['Ataque', 'atk', String],
        ['Defensa', 'def', String],
        ['Vida', 'hp', String],
        ['Crítico', 'crit', pct],
      ] as const
    )
      .filter(([, k]) => a[k] || b[k])
      .map(([label, k, f]) => ({
        label,
        value: f(a[k]),
        diff: a[k] - b[k],
        abs: f(Math.abs(a[k] - b[k])),
      }));
  }
}
