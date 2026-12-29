import { Component, computed, inject } from '@angular/core';
import { GameService } from '../core/game.service';
import { away, LEGENDS, markOf, sevenOf } from '../core/legends';
import { REGIONS, rumour, steles } from '../core/realm';
import {
  CHAPTERS,
  DIARY,
  doneOf,
  errandDay,
  errandsOn,
  needOf,
  stepOf,
  TALE,
  taleOf,
} from '../core/tales';
import { Album } from '../ui/album';
import { Icon } from '../ui/icon';

/** Tale, errands, materials and the pages found. */
@Component({
  selector: 'app-journal',
  imports: [Album, Icon],
  template: `
    @if (game.save(); as s) {
      <div class="page">
        <h1>Diario</h1>
        <section class="tale">
          <p class="small">
            {{
              step()
                ? 'Capítulo ' + (step()!.chapter + 1) + ' de ' + chapters.length
                : 'Historia terminada'
            }}
          </p>
          <h2 class="impact">{{ step() ? chapters[step()!.chapter] : 'La puerta es tuya' }}</h2>
          @if (step(); as t) {
            <p>
              {{ t.text }}
              @if (need() > 1) {
                <b class="num">{{ now() }}/{{ need() }}</b>
              }
            </p>
          } @else {
            <p>Los vecinos siguen teniendo encargos, y los únicos vuelven cada día.</p>
          }
          <div class="bar"><i [style.transform]="'scaleX(' + ratio() + ')'"></i></div>
        </section>

        <app-album />

        <section>
          <h2 class="impact">Los Siete</h2>
          <p>
            @if (wait(); as m) {
              {{ mark() ? 'Llevas la marca de ' + mark() + '.' : 'Ahora guardan silencio.' }}
              Ninguno vendrá en {{ m }} min.
            } @else {
              Aparecen cuando menos lo esperas. Cada uno tiene una estela escondida que cuenta cómo
              vencerle y permite desafiarle.
            }
          </p>
          @for (l of seven(); track l.i) {
            <div class="seven" [class.won]="l.won" [style.--c]="l.color">
              <app-icon [name]="l.won ? l.boon.icon : l.read ? 'crown' : 'lock'" [size]="26" />
              <p class="grow">
                <b>{{ l.known ? l.name + ', ' + l.title : '¿…?' }}</b>
                <span class="small">{{
                  l.won
                    ? l.boon.name + ': ' + l.boon.text
                    : l.read
                      ? l.tell
                      : 'Dicen que hay una estela ' + l.rumour + '.'
                }}</span>
              </p>
              @if (l.won) {
                <button
                  class="btn slim"
                  [disabled]="l.i === game.boon()"
                  (click)="game.choose(l.i)"
                  [attr.aria-label]="'Llevar ' + l.boon.name"
                >
                  {{ l.i === game.boon() ? 'Puesto' : 'Llevar' }}
                </button>
              } @else if (l.read) {
                <b class="impact letter">{{ l.letter }}</b>
              }
            </div>
          }
        </section>

        <section>
          <h2 class="impact">Encargos de hoy</h2>
          @for (e of errands(); track e.id) {
            <div class="line" [class.done]="e.ready">
              <app-icon [name]="e.ready ? 'check' : 'scroll'" />
              <p class="grow">
                <b>{{ e.ready ? 'Vuelve con ' + e.who : e.text }}</b>
                <span class="small">{{ e.ready ? e.text : 'Lo pidió ' + e.who }}</span>
              </p>
              @if (e.need > 1) {
                <b class="num">{{ e.n }}/{{ e.need }}</b>
              }
            </div>
          } @empty {
            <p>
              No llevas ninguno. Quien tenga algo que pedir lleva una exclamación azul encima.
              {{ paid() ? 'Hoy ya has cumplido ' + paid() + '.' : '' }}
            </p>
          }
        </section>

        <section>
          <h2 class="impact">Páginas sueltas</h2>
          <p>
            Tienes {{ found().length }} de {{ diary.length }}. Hay dos en cada región, brillando
            entre la hierba.
          </p>
          @for (i of found(); track i) {
            <details name="page">
              <summary>
                <b>{{ diary[i].title }}</b><span class="small">{{ regions[half(i)].name }}</span>
              </summary>
              <p>{{ diary[i].text }}</p>
            </details>
          }
        </section>
      </div>
    }
  `,
  styles: `
    .page {
      height: 100%;
      overflow: auto;
      display: grid;
      grid-auto-rows: max-content;
      gap: 22px;
      padding: calc(18px + env(safe-area-inset-top)) 18px calc(var(--nav) + 20px);
    }
    section {
      display: grid;
      gap: 9px;
    }
    h2 {
      font-size: 1.1875rem;
      line-height: 1.15;
    }
    .tale {
      padding: 16px 18px 18px;
      background: linear-gradient(135deg, #8a5a12, #2a1c3c 75%);
      clip-path: polygon(
        16px 0,
        100% 0,
        100% calc(100% - 16px),
        calc(100% - 16px) 100%,
        0 100%,
        0 16px
      );
    }
    .tale h2 {
      font-size: 1.5rem;
      color: #ffe2a0;
    }
    .tale .bar i {
      background: var(--gold);
    }
    .line {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: #161b38;
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .line p {
      display: grid;
      line-height: 1.25;
    }
    .line.done {
      background: linear-gradient(90deg, #6a4c10, #161b38);
    }
    .seven {
      break-inside: avoid;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      color: #aeb6d6;
      background: #12142b;
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .seven p {
      display: grid;
      line-height: 1.25;
    }
    .seven app-icon,
    .letter {
      color: var(--c);
      font-size: 1.5rem;
    }
    .seven.won {
      color: #fff;
      background: linear-gradient(90deg, color-mix(in srgb, var(--c) 38%, #12142b), #12142b);
    }
    .seven.won app-icon {
      color: #fff;
    }
    details {
      background: #f3e6c4;
      color: #38260f;
      padding: 0 16px;
    }
    summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 46px;
      cursor: pointer;
    }
    details p {
      padding-bottom: 14px;
      line-height: 1.45;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* Two columns, as in a real diary. */
      .page {
        display: block;
        columns: 2;
        column-gap: 22px;
        padding: 14px var(--right) 20px var(--left);
      }
      h1 {
        column-span: all;
        margin-bottom: 12px;
      }
      .page > :not(h1) {
        break-inside: avoid;
        margin-bottom: 20px;
      }
      .page > app-recipes {
        break-inside: auto;
      }
    }
  `,
})
export class Journal {
  protected readonly game = inject(GameService);
  protected readonly chapters = CHAPTERS;
  protected readonly diary = DIARY;
  protected readonly regions = REGIONS;
  protected readonly half = (i: number) => Math.floor(i / 2);
  private readonly day = errandDay();
  protected readonly step = computed(() => stepOf(this.game.save()!));
  protected readonly need = computed(() => (this.step() ? needOf(this.step()!.goal) : 1));
  protected readonly now = computed(() => taleOf(this.game.save()!).n);
  protected readonly ratio = computed(() =>
    Math.min(1, taleOf(this.game.save()!).step / TALE.length),
  );
  private readonly list = computed(() =>
    errandsOn(this.day).map((e) => ({ ...e, n: doneOf(this.game.save()!, e.id, this.day) })),
  );
  protected readonly errands = computed(() =>
    this.list()
      .filter((e) => e.n !== undefined && e.n >= 0)
      .map((e) => ({
        ...e,
        need: needOf(e.goal),
        ready: e.kind !== 'llevar' && e.n! >= needOf(e.goal),
      })),
  );
  protected readonly paid = computed(() => this.list().filter((e) => e.n === -1).length);
  protected readonly mark = computed(() => {
    const by = markOf(this.game.save()!, Date.now());
    return by === null ? null : LEGENDS[by].name;
  });
  protected readonly wait = computed(() => Math.ceil(away(this.game.save()!, Date.now()) / 60_000));
  protected readonly seven = computed(() => {
    const s = this.game.save()!;
    const { won, mark } = sevenOf(s);
    return LEGENDS.map((l, i) => {
      const read = !!s.finds?.includes('e' + i);
      const beaten = won.includes(i);
      return {
        ...l,
        i,
        read,
        won: beaten,
        known: beaten || read || mark?.by === i,
        rumour: rumour(steles()[i]),
      };
    });
  });
  protected readonly found = computed(() =>
    DIARY.map((_, i) => i).filter((i) => this.game.save()?.finds?.includes('n' + i)),
  );
}
