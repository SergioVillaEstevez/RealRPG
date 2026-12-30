import { Component, computed, inject, input, output, signal } from '@angular/core';
import { BAG_SIZE, GameService, HOME_COST, STORE_SIZE } from '../core/game.service';
import type { OwnSpot } from '../core/inside';
import { Item } from '../core/models';
import { Icon } from './icon';
import { ItemTile } from './item-tile';

/** What one does at home: hang weapons, keep things in the trunk and, before that, buy it. */
@Component({
  selector: 'app-homestead',
  imports: [Icon, ItemTile],
  template: `
    @if (game.save(); as s) {
      <div class="sheet-bg" (click)="closed.emit()">
        <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
          <button class="shut" (click)="closed.emit()" aria-label="Cerrar">
            <app-icon name="close" />
          </button>
          @switch (what()) {
            @case ('comprar') {
              <h2>Se vende</h2>
              <p>
                Una casa en Ciudad de Albor. Pon tus mejores piezas en la pared, guarda
                {{ room }} piezas en el baúl y duerme gratis. Cada único que venzas tendrá aquí su
                estatua.
              </p>
              <button class="btn gold block" [disabled]="s.gold < cost" (click)="bought.emit()">
                Comprar <app-icon name="coin" [size]="18" />{{ cost }}
              </button>
              @if (s.gold < cost) {
                <p class="small">Tienes {{ s.gold }}. Los encargos de la ciudad pagan bien.</p>
              }
            }
            @case ('pared') {
              <h2>Qué cuelga en la pared</h2>
              <div class="grid four">
                @for (i of s.home?.stands; track $index) {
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
              @if (s.home?.stands?.[slot()]) {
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
            }
            @case ('baul') {
              <h2>
                Baúl <span class="num small">{{ s.home?.store?.length }}/{{ room }}</span>
              </h2>
              <div class="grid">
                @for (i of s.home?.store; track i.id) {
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
          }
        </div>
      </div>
    }
  `,
  styles: `
    .sheet {
      position: relative;
    }
    .shut {
      position: absolute;
      top: 8px;
      right: 8px;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
    }
    h2 {
      padding-right: 44px;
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
  `,
})
export class Homestead {
  readonly what = input.required<OwnSpot>();
  readonly closed = output<void>();
  readonly bought = output<void>();
  protected readonly game = inject(GameService);
  protected readonly cost = HOME_COST;
  protected readonly room = STORE_SIZE;
  protected readonly max = BAG_SIZE;
  protected readonly slot = signal(0);
  /** Weapons first: they look best. */
  protected readonly pieces = computed(() =>
    [...this.game.save()!.bag].sort(
      (a: Item, b: Item) => +(b.slot === 'arma') - +(a.slot === 'arma') || b.rank - a.rank,
    ),
  );
}
