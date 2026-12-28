import { Component, computed, inject, input } from '@angular/core';
import { canMake, madeAt, MAT_IDS, MATS, Recipe } from '../core/craft';
import { BAG_SIZE, GameService } from '../core/game.service';
import { Icon } from './icon';

/** What each shop makes out of the things gathered in the virtual world. */
@Component({
  selector: 'app-recipes',
  imports: [Icon],
  template: `
    <h2 class="impact">{{ shop() === 'campo' ? 'Hacer aquí mismo' : 'Con tus materiales' }}</h2>
    @for (r of list(); track r.id) {
      <div class="recipe" [class.can]="r.can">
        <app-icon [name]="r.icon" [size]="28" />
        <div class="grow">
          <b>{{ r.name }}</b>
          <p class="small">{{ r.text }}</p>
          <p class="needs num">
            @for (n of r.bill; track n.id) {
              <span [class.short]="n.have < n.need" [attr.aria-label]="n.name"
                ><app-icon [name]="n.icon" [size]="18" [style.color]="n.color" />{{ n.have }}/{{
                  n.need
                }}</span
              >
            }
          </p>
        </div>
        <button class="btn slim" [disabled]="!r.can" (click)="make(r)">Hacer</button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 10px;
    }
    h2 {
      font-size: 1.125rem;
      margin-top: 6px;
    }
    .recipe {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: #141833;
      clip-path: polygon(
        12px 0,
        100% 0,
        100% calc(100% - 12px),
        calc(100% - 12px) 100%,
        0 100%,
        0 12px
      );
    }
    .recipe.can {
      background: linear-gradient(100deg, #2a4a6e, #171c40 75%);
    }
    .recipe > app-icon {
      color: var(--gold);
    }
    .needs {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 4px;
    }
    .needs span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-weight: 700;
    }
    .needs .short {
      color: #ff9aaa;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .recipe {
        break-inside: avoid;
      }
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      h2 {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class Recipes {
  readonly shop = input.required<string>();
  private readonly game = inject(GameService);
  protected readonly list = computed(() => {
    const s = this.game.save()!;
    return madeAt(this.shop()).map((r) => ({
      ...r,
      can: canMake(s, r.needs),
      bill: MAT_IDS.filter((m) => r.needs[m]).map((id) => ({
        id,
        ...MATS[id],
        need: r.needs[id]!,
        have: s.mats?.[id] ?? 0,
      })),
    }));
  });
  protected make(r: Recipe) {
    const out = this.game.craft(r.id);
    if (!out)
      this.game.notify(
        this.game.save()!.bag.length >= BAG_SIZE
          ? 'Haz sitio en la mochila'
          : 'Te faltan materiales',
        'var(--blood)',
      );
    else
      this.game.notify(out === true ? `${r.name}: hecho` : `${out.name}, a la mochila`, '#ffd257');
  }
}
