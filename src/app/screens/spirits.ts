import { Component, computed, inject } from '@angular/core';
import { monsterImage } from '../art/thumbs';
import { MONSTERS, RANK_COLORS, RANKS } from '../core/data';
import { ELEMENTS } from '../core/elements';
import { bondOf, formName, formOf, FORMS, formTime, MAX_BOND, MONSTER_IDS } from '../core/forms';
import { GameService } from '../core/game.service';
import { CROWN } from '../core/monarch';
import { Icon } from '../ui/icon';

/** Captured spirits: which one to turn into, and those still to be found. */
@Component({
  selector: 'app-spirits',
  imports: [Icon],
  template: `
    <div class="page">
      <h1>Espíritus</h1>
      <p class="dim">
        @if (list().length) {
          Elige en quién te transformas. Captura otra vez el mismo para reforzar el vínculo: dura
          más y pega más.
        } @else {
          Vence a un monstruo y acércate a lo que queda de él para capturar su espíritu. Después
          podrás transformarte.
        }
      </p>
      @if (game.monarch(); as m) {
        <button
          [class.on]="game.save()!.form === crown"
          (click)="game.become(crown)"
          [attr.aria-pressed]="game.save()!.form === crown"
        >
          <app-icon name="crown" [size]="64" [style.color]="m.color" />
          <span>
            <b class="impact">{{ m.name }}</b>
            <span>{{ m.power }}</span>
          </span>
        </button>
      }
      @for (s of list(); track s.key) {
        <button [class.on]="s.on" (click)="game.become(s.key)" [attr.aria-pressed]="s.on">
          <img [src]="s.img" alt="" />
          <span>
            <b class="impact">{{ s.title }}</b>
            <span>{{ s.text }}</span>
            <span class="small facts">
              <i class="rank" [style.--rc]="s.color">{{ s.rank }}</i>
              @if (s.el; as e) {
                <app-icon [name]="e.icon" [size]="16" [style.color]="e.color" />
              }
              {{ s.time }} s
              <span class="bond" [attr.aria-label]="'Vínculo ' + s.bond + ' de ' + max">
                @for (p of pips; track p) {
                  <i [class.full]="p <= s.bond"></i>
                }
              </span>
            </span>
            <span class="small">{{ s.skills }}</span>
          </span>
        </button>
      }
      @if (missing().length) {
        <h2>Por capturar: {{ missing().length }}</h2>
        <div class="rest">
          @for (m of missing(); track m.id) {
            <figure>
              <img [src]="m.img" alt="" />
              <figcaption class="small">{{ m.name }}</figcaption>
            </figure>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      height: 100%;
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      gap: 12px;
      padding: calc(18px + env(safe-area-inset-top)) 16px calc(var(--nav) + 20px);
    }
    button {
      display: grid;
      grid-template-columns: 112px 1fr;
      align-items: center;
      gap: 12px;
      padding: 8px 16px 8px 8px;
      text-align: left;
      color: #fff;
      background: linear-gradient(100deg, #1f3a6a, #131a36 70%);
      clip-path: polygon(
        14px 0,
        100% 0,
        100% calc(100% - 14px),
        calc(100% - 14px) 100%,
        0 100%,
        0 14px
      );
    }
    button.on {
      background: linear-gradient(100deg, #2ba0c8, #1a2a5c 75%);
    }
    img {
      width: 112px;
      height: 112px;
      object-fit: contain;
    }
    button > span {
      display: grid;
      gap: 5px;
      line-height: 1.3;
    }
    b {
      font-size: 1.1875rem;
      line-height: 1.1;
    }
    .facts {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .rank {
      font-style: normal;
    }
    .bond {
      display: flex;
      gap: 4px;
    }
    .bond i {
      width: 9px;
      height: 9px;
      transform: rotate(45deg);
      background: #0b1024;
      outline: 1px solid #7fe0ff;
    }
    .bond .full {
      background: #7fe0ff;
    }
    .rest {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 10px;
    }
    figure {
      margin: 0;
      text-align: center;
    }
    figure img {
      width: 100%;
      height: 84px;
      filter: brightness(0) opacity(0.55) drop-shadow(0 0 1px #7fe0ff);
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template-columns: 1fr 1fr;
        padding: 14px var(--right) 20px var(--left);
      }
      h1,
      h2,
      .dim,
      .rest {
        grid-column: 1 / -1;
      }
      button {
        grid-template-columns: 84px 1fr;
      }
      button img {
        width: 84px;
        height: 84px;
      }
    }
  `,
})
export class Spirits {
  protected readonly game = inject(GameService);
  protected readonly crown = CROWN;
  protected readonly max = MAX_BOND;
  protected readonly pips = Array.from({ length: MAX_BOND }, (_, i) => i + 1);
  protected readonly list = computed(() => {
    const save = this.game.save()!;
    const on = formOf(save);
    return [...(save.spirits ?? [])].reverse().map((s) => {
      const f = FORMS[s.monster];
      return {
        key: s.key,
        title: formName(s),
        text: f.text,
        rank: RANKS[s.rank],
        color: RANK_COLORS[s.rank],
        el: f.element && ELEMENTS[f.element],
        time: formTime(save, s),
        bond: bondOf(s),
        skills: [...f.skills, f.ultimate].map((k) => k.name).join(', '),
        on: s === on && save.form !== CROWN,
        img: monsterImage(s.monster, s.boss),
      };
    });
  });
  protected readonly missing = computed(() => {
    const own = new Set(this.game.save()!.spirits?.map((s) => s.monster));
    return MONSTER_IDS.filter((id) => !own.has(id)).map((id) => ({
      id,
      name: MONSTERS[id].name,
      img: monsterImage(id),
    }));
  });
}
