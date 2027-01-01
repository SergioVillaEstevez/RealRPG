import { Component, input } from '@angular/core';
import { RANK_COLORS } from '../core/data';
import { ELEMENTS, elementOf } from '../core/elements';
import { Item, Loot } from '../core/models';
import { Icon } from './icon';
import { ItemTile } from './item-tile';

@Component({
  selector: 'app-loot',
  imports: [Icon, ItemTile],
  template: `
    <div class="sum num">
      <span style="color: var(--system)">+{{ loot().xp }} XP</span>
      <span style="color: var(--gold)"><app-icon name="coin" [size]="18" /> {{ loot().gold }}</span>
      @if (loot().essence) {
        <span style="color: #b79dff"><app-icon name="gem" [size]="18" /> {{ loot().essence }}</span>
      }
      @if (loot().gems) {
        <span style="color: #ff9ad5"><app-icon name="wish" [size]="18" /> {{ loot().gems }}</span>
      }
      @if (loot().potions) {
        <span style="color: var(--life)"
          ><app-icon name="potion" [size]="18" /> {{ loot().potions }}</span
        >
      }
    </div>
    @for (i of loot().items; track i.id) {
      <div class="row got">
        <app-item-tile [item]="i" />
        <div class="grow">
          <h3 [style.color]="colors[i.rank]">{{ i.name }}</h3>
          <p class="dim small">
            Nivel {{ i.level }}
            @if (element(i); as e) {
              · <span [style.color]="e.color">{{ e.name }}</span>
            }
          </p>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    .sum {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 18px;
      font-size: 1.125rem;
      font-weight: 700;
    }
    .sum span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    app-item-tile {
      width: 72px;
    }
    .got {
      animation: rise 0.35s backwards;
    }
  `,
})
export class LootList {
  readonly loot = input.required<Loot>();
  protected readonly colors = RANK_COLORS;
  protected element(i: Item) {
    const e = elementOf(i);
    return e && ELEMENTS[e];
  }
}
