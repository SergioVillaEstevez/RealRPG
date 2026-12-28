import { Component, computed, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { monsterImage } from '../art/thumbs';
import { RANK_COLORS, RANKS } from '../core/data';
import { GameService } from '../core/game.service';
import { describe } from '../core/skills';
import { follows, Spec, SPEC_LEVEL, specCost, specsOf, worth } from '../core/specs';
import { Icon } from '../ui/icon';

/** Choosing a speciality, and the shadows or beasts that come with some of them. */
@Component({
  selector: 'app-spec',
  imports: [Icon],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        <header class="row">
          <button class="back" (click)="location.back()" aria-label="Volver">
            <app-icon name="back" />
          </button>
          <h1>Especialidad</h1>
        </header>

        @if (s.level < min) {
          <p class="note">
            Se elige al llegar a nivel {{ min }}. Te faltan {{ min - s.level }}. Mira ya las dos que
            te esperan.
          </p>
        } @else if (!game.spec()) {
          <p class="note">Elige tu camino. La primera vez es gratis; cambiar después cuesta oro.</p>
        }
        @for (p of specs(); track p.id) {
          <article [style.--c]="p.color" [class.on]="p.id === game.spec()?.id">
            <span class="kan" aria-hidden="true">{{ p.kanji }}</span>
            <h2 class="impact"><app-icon [name]="p.icon" [size]="30" />{{ p.name }}</h2>
            <p>{{ p.text }}</p>
            <ul>
              @for (t of lines(p); track t) {
                <li>{{ t }}</li>
              }
              <li>
                Definitiva: <b>{{ p.ultimate.name }}</b>. {{ p.ultimate.text }}
              </li>
            </ul>
            @if (p.id === game.spec()?.id) {
              <p class="mine"><app-icon name="check" [size]="20" /> Es la tuya</p>
            } @else if (s.level >= min) {
              <button
                class="btn block"
                [disabled]="!!game.spec() && s.gold < cost()"
                (click)="asking.set(p)"
              >
                Elegir
                @if (game.spec()) {
                  <app-icon name="coin" [size]="18" />{{ cost() }}
                }
              </button>
            }
          </article>
        }

        @if (game.spec()?.pets; as pets) {
          <section>
            <h2 class="impact">{{ pets.kind === 'sombra' ? 'Tu ejército' : 'Tus bestias' }}</h2>
            @if (army().length) {
              <p class="dim">
                Toca una para llamarla. Van contigo {{ pets.count }} como máximo, y las de más rango
                pegan más.
              </p>
              <div class="army">
                @for (a of army(); track a.key) {
                  <button
                    [class.on]="going().includes(a.key)"
                    [class.dark]="pets.kind === 'sombra'"
                    [style.--c]="game.spec()!.color"
                    (click)="game.rally(a.key)"
                  >
                    <img [src]="a.img" alt="" />
                    <span class="rank" [style.--rc]="colors[a.rank]">{{ ranks[a.rank] }}</span>
                    <b>{{ a.name }}</b>
                    <span class="small">{{
                      going().includes(a.key) ? 'Va contigo' : 'Fuerza ' + a.force
                    }}</span>
                  </button>
                }
              </div>
            } @else {
              <p>
                {{
                  pets.kind === 'sombra'
                    ? 'Aún no tienes ninguna. Vence a un monstruo y, cuando caiga, ordénale que se levante.'
                    : 'Aún no tienes ninguna. Vence a un lobo, una araña, un gólem o un dragón y dómalo al caer.'
                }}
              </p>
            }
          </section>
        }

        @if (asking(); as p) {
          <div class="sheet-bg" (click)="asking.set(null)">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <h2 [style.color]="p.color">{{ p.name }}</h2>
              <p>
                {{
                  game.spec()
                    ? 'Dejas de ser ' +
                      game.spec()!.name +
                      '. Lo que ya has levantado o domado se guarda.'
                    : 'Será tu especialidad. Podrás cambiarla más adelante pagando oro.'
                }}
              </p>
              <button class="btn block" (click)="choose(p)">Ser {{ p.name }}</button>
              <button class="btn ghost block" (click)="asking.set(null)">Pensarlo más</button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .page {
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      gap: 14px;
      padding: calc(12px + env(safe-area-inset-top)) 16px 28px;
      background: radial-gradient(120% 40% at 50% 0, #2b1f5c, transparent), var(--void);
    }
    .back {
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
    }
    article {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      display: grid;
      gap: 10px;
      padding: 18px 18px 20px;
      background: linear-gradient(150deg, color-mix(in srgb, var(--c) 46%, #0b0d1c), #10132a 62%);
      clip-path: polygon(
        18px 0,
        100% 0,
        100% calc(100% - 18px),
        calc(100% - 18px) 100%,
        0 100%,
        0 18px
      );
    }
    article.on {
      background: linear-gradient(150deg, color-mix(in srgb, var(--c) 72%, #0b0d1c), #1a1f42 72%);
    }
    article h2 {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 1.5rem;
      line-height: 1.1;
    }
    .kan {
      position: absolute;
      right: -6px;
      top: -26px;
      z-index: -1;
      font: 900 9rem/1 var(--impact);
      color: var(--c);
      opacity: 0.2;
    }
    ul {
      margin: 0;
      padding-left: 18px;
      display: grid;
      gap: 4px;
    }
    li::marker {
      color: var(--c);
    }
    .mine {
      display: flex;
      gap: 6px;
      font-weight: 700;
      color: #fff;
    }
    section {
      display: grid;
      gap: 10px;
      padding-top: 6px;
    }
    section h2 {
      font-size: 1.375rem;
    }
    .army {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
      gap: 8px;
    }
    .army button {
      position: relative;
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 2px;
      padding: 8px 6px 10px;
      background: #161b38;
      font-size: 0.875rem;
      line-height: 1.15;
      clip-path: polygon(
        10px 0,
        100% 0,
        100% calc(100% - 10px),
        calc(100% - 10px) 100%,
        0 100%,
        0 10px
      );
    }
    .army button.on {
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 55%, #11142b), #11142b);
    }
    .army img {
      width: 100%;
      max-width: 96px;
      aspect-ratio: 1;
      object-fit: contain;
    }
    /* Ink with a coloured edge, as they look in a fight. */
    .dark img {
      filter: brightness(0.28) saturate(0.4) drop-shadow(0 0 2px var(--c))
        drop-shadow(0 0 7px var(--c));
    }
    .army .rank {
      position: absolute;
      left: 8px;
      top: 8px;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      .page {
        grid-template-columns: 1fr 1fr;
        padding: 12px var(--right) 20px var(--left);
      }
      .page > :not(article, .sheet-bg) {
        grid-column: 1 / -1;
      }
      .page > header {
        grid-column: 1;
      }
      .page > .note {
        grid-column: 2;
        align-self: center;
      }
      ul {
        align-content: start;
      }
      article {
        grid-template-rows: auto auto 1fr auto;
        padding: 16px 16px 18px;
      }
    }
  `,
})
export class SpecScreen {
  protected readonly game = inject(GameService);
  protected readonly location = inject(Location);
  protected readonly min = SPEC_LEVEL;
  protected readonly ranks = RANKS;
  protected readonly colors = RANK_COLORS;
  protected readonly asking = signal<Spec | null>(null);
  protected readonly specs = computed(() => specsOf(this.game.save()!.hero.cls));
  protected readonly cost = computed(() => specCost(this.game.save()!.level));
  protected readonly going = computed(() => this.game.squad().map((s) => s.key));
  protected readonly army = computed(() =>
    (this.game.save()!.shadows ?? [])
      .filter((s) => follows(this.game.spec(), s))
      .sort((a, b) => worth(b) - worth(a))
      .map((s) => ({
        ...s,
        img: monsterImage(s.monster, s.boss),
        force: Math.round(worth(s) * 100),
      })),
  );
  protected lines(p: Spec) {
    const pets =
      p.pets &&
      {
        sombra: `${p.pets.count} sombras pelean a tu lado`,
        bestia: 'Una bestia domada pelea a tu lado',
      }[p.pets.kind];
    return [...(pets ? [pets] : []), ...describe(p.fx)];
  }
  protected choose(p: Spec) {
    if (this.game.specialize(p.id)) this.game.notify(`Ahora eres ${p.name}`, p.color);
    this.asking.set(null);
  }
}
