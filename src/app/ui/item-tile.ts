import { Component, computed, inject, input } from '@angular/core';
import { itemArt } from '../art/portrait';
import { itemImage } from '../art/thumbs';
import { flat } from './portrait-view';
import { ELEMENTS, elementOf } from '../core/elements';
import { RANK_COLORS, RANKS } from '../core/data';
import { GameService } from '../core/game.service';
import { Item } from '../core/models';
import { Icon } from './icon';

@Component({
  selector: 'app-item-tile',
  imports: [Icon],
  template: `
    <span class="item" [style.--rc]="color()">
      <img [src]="img()" alt="" />
      <span class="rk">{{ rank() }}</span>
      @if (element(); as e) {
        <span class="el" [style.color]="e.color"><app-icon [name]="e.icon" [size]="18" /></span>
      }
      @if (item().plus) {
        <span class="plus">+{{ item().plus }}</span>
      }
      @if (better()) {
        <span class="better"></span>
      }
    </span>
  `,
  styles:
    ':host{display:block}.el{position:absolute;left:4px;bottom:3px;filter:drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000)}',
})
export class ItemTile {
  private readonly game = inject(GameService);
  readonly item = input.required<Item>();
  readonly better = input(false);
  protected readonly img = computed(() =>
    (flat() ? itemArt : itemImage)(this.item(), this.game.save()?.hero.cls ?? 'guerrero'),
  );
  protected readonly color = computed(() => RANK_COLORS[this.item().rank]);
  protected readonly element = computed(() => {
    const e = elementOf(this.item());
    return e && ELEMENTS[e];
  });
  protected readonly rank = computed(() => RANKS[this.item().rank]);
}
