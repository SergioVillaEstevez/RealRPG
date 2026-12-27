import { Component, computed, inject, input } from '@angular/core';
import { itemImage } from '../art/thumbs';
import { RANK_COLORS, RANKS } from '../core/data';
import { GameService } from '../core/game.service';
import { Item } from '../core/models';

@Component({
  selector: 'app-item-tile',
  template: `
    <span class="item" [style.--rc]="color()">
      <img [src]="img()" alt="" />
      <span class="rk">{{ rank() }}</span>
      @if (item().plus) {
        <span class="plus">+{{ item().plus }}</span>
      }
      @if (better()) {
        <span class="better"></span>
      }
    </span>
  `,
  styles: ':host{display:block}',
})
export class ItemTile {
  private readonly game = inject(GameService);
  readonly item = input.required<Item>();
  readonly better = input(false);
  protected readonly img = computed(() =>
    itemImage(this.item(), this.game.save()?.hero.cls ?? 'guerrero'),
  );
  protected readonly color = computed(() => RANK_COLORS[this.item().rank]);
  protected readonly rank = computed(() => RANKS[this.item().rank]);
}
