import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameService } from '../core/game.service';
import { ALL, Board, STORY, Task, TIERS } from '../core/quests';
import { CHAPTERS, needOf, SIGNS, stepOf, taleOf } from '../core/tales';
import { Album } from '../ui/album';
import { Icon } from '../ui/icon';

type Tab = 'historia' | 'dia' | 'semana' | 'logros';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

@Component({
  selector: 'app-quests',
  imports: [Album, Icon, RouterLink],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        <header>
          <span class="kanji" aria-hidden="true">任務</span>
          <h1>{{ tab() === 'logros' ? 'Logros' : 'Misiones' }}</h1>
          <div class="tabs">
            @for (t of tabs; track t.id) {
              <button
                class="cut"
                [class.on]="tab() === t.id"
                (click)="tab.set(t.id)"
                [attr.aria-pressed]="tab() === t.id"
              >
                {{ t.label }}
                @if (game.waiting()[t.id]; as n) {
                  <b class="dot num">{{ n }}</b>
                }
              </button>
            }
          </div>
        </header>

        <div class="scroll">
          @switch (tab()) {
            @case ('historia') {
              <h2 class="part">La corona partida <span class="small">Mundo virtual</span></h2>
              <a class="card saga" routerLink="/mundo">
                <span class="seal" aria-hidden="true">{{
                  step() ? signs[step()!.chapter] : '扉'
                }}</span>
                <p class="over">
                  {{
                    step()
                      ? 'Capítulo ' + (step()!.chapter + 1) + ' de ' + chapters.length
                      : 'Historia terminada'
                  }}
                </p>
                <h2 class="impact">
                  {{ step() ? chapters[step()!.chapter] : 'La puerta es tuya' }}
                </h2>
                <p>
                  {{ step()?.text ?? 'Los encargos, las brechas y los colosos siguen ahí.' }}
                  @if (need() > 1) {
                    <b class="num">{{ done() }}/{{ need() }}</b>
                  }
                </p>
              </a>
              <app-album />
              <h2 class="part">Las grietas de tu calle <span class="small">Vida real</span></h2>
              <div class="path">
                @for (c of story; track c.name; let i = $index) {
                  <button
                    [class.on]="i === chapter()"
                    [class.done]="i < game.chapter()"
                    [disabled]="i > game.chapter()"
                    (click)="chapter.set(i)"
                    [attr.aria-label]="'Capítulo ' + (i + 1)"
                  >
                    @if (i > game.chapter()) {
                      <app-icon name="lock" [size]="20" />
                    } @else {
                      {{ roman[i] }}
                    }
                  </button>
                }
              </div>
              @let c = story[chapter()];
              <div class="card">
                <span class="seal" aria-hidden="true">{{ c.kanji }}</span>
                <p class="over">Capítulo {{ chapter() + 1 }}</p>
                <h2 class="impact">{{ c.name }}</h2>
                <p>{{ c.text }}</p>
              </div>
              @for (t of game.story()[chapter()]; track t.id) {
                <div class="task" [class.ready]="t.done && !t.claimed" [class.past]="t.claimed">
                  <span class="gem"><app-icon [name]="t.icon" [size]="24" /></span>
                  <div class="grow">
                    <p class="head">{{ t.label }}</p>
                    <p class="dim small">{{ t.note }}</p>
                    <div class="row">
                      <div class="bar grow">
                        <i [style.transform]="'scaleX(' + t.value / t.goal + ')'"></i>
                      </div>
                      <span class="num small">{{ count(t) }}</span>
                    </div>
                  </div>
                  @if (t.claimed) {
                    <app-icon class="tick" name="check" [size]="26" />
                  } @else if (t.done) {
                    <button class="btn slim gold" (click)="game.claimStory(t.id)">Cobrar</button>
                  }
                </div>
              }
              @if (chapter() < game.chapter()) {
                <p class="card end">{{ c.end }}</p>
              } @else {
                <p class="prize">
                  <app-icon name="chest" [size]="26" />
                  Al completar el capítulo recibes una pieza de rango {{ rank[chapter()] }} o
                  superior.
                </p>
              }
            }
            @case ('logros') {
              <div class="tally">
                @for (t of tiers; track t.name; let i = $index) {
                  <span [style.--t]="t.color"
                    ><b class="impact">{{ medals()[i] }}</b> de {{ t.name }}</span
                  >
                }
              </div>
              <button class="btn ghost block" (click)="choosing.set(true)">
                <app-icon name="crown" [size]="20" />
                {{ game.title() || 'Elegir título' }}
              </button>
              <div class="feats">
                @for (f of feats(); track f.id) {
                  <article
                    [class.ready]="f.ready"
                    [style.--t]="tierColor(f.ready ? f.paid : f.paid - 1)"
                  >
                    <span class="medal" [class.none]="!f.tier">
                      <app-icon [name]="f.icon" [size]="28" />
                    </span>
                    <h3>{{ f.name }}</h3>
                    <p class="small">{{ f.goal }}</p>
                    <p class="pips" [attr.aria-label]="f.paid + ' de 3 medallas'">
                      @for (t of tiers; track t.name; let i = $index) {
                        <i [style.background]="i < f.paid ? t.color : ''"></i>
                      }
                    </p>
                    @if (f.ready) {
                      <button class="btn slim gold" (click)="game.claimFeat(f.id)">Cobrar</button>
                    } @else if (f.paid < 3) {
                      <div class="foot">
                        <div class="bar"><i [style.transform]="'scaleX(' + f.ratio + ')'"></i></div>
                        <p class="num small dim">Llevas {{ f.progress }}</p>
                      </div>
                    } @else {
                      <p class="foot won">{{ f.title }}</p>
                    }
                  </article>
                }
              </div>
            }
            @default {
              @let b = game.board()[board()];
              <p class="dim lead">
                {{
                  board() === 'day'
                    ? 'Cinco encargos nuevos cada día. Cambian a medianoche.'
                    : 'Cinco encargos grandes. Cambian cada lunes.'
                }}
              </p>
              @for (t of b.list; track t.id) {
                <div class="task" [class.ready]="t.done && !t.claimed" [class.past]="t.claimed">
                  <span class="gem"><app-icon [name]="t.icon" [size]="24" /></span>
                  <div class="grow">
                    <p class="head">{{ t.label }}</p>
                    <div class="row">
                      <div class="bar grow">
                        <i [style.transform]="'scaleX(' + t.value / t.goal + ')'"></i>
                      </div>
                      <span class="num small">{{ count(t) }}</span>
                    </div>
                  </div>
                  @if (t.claimed) {
                    <app-icon class="tick" name="check" [size]="26" />
                  } @else if (t.done) {
                    <button class="btn slim gold" (click)="game.claimTask(board(), t.id)">
                      Cobrar
                    </button>
                  }
                </div>
              }
              <div class="card bonus">
                <app-icon name="chest" [size]="44" />
                <div class="grow">
                  <h2>{{ board() === 'day' ? 'Cofre del día' : 'Cofre de la semana' }}</h2>
                  <p class="small">
                    {{
                      board() === 'day'
                        ? 'Cobra las cinco: pieza de rango D o superior y 10 de esencia.'
                        : 'Cobra las cinco: pieza de rango B o superior y 40 de esencia.'
                    }}
                  </p>
                </div>
                <button
                  class="btn slim gold"
                  [disabled]="!b.bonus"
                  (click)="game.claimTask(board(), all)"
                >
                  {{ b.paid ? 'Abierto' : 'Abrir' }}
                </button>
              </div>
            }
          }
          <div class="totals num">
            <span
              >Distancia <b>{{ (s.totals.walk / 1000).toFixed(1) }} km</b></span
            >
            <span
              >Victorias <b>{{ s.totals.wins }}</b></span
            >
            <span
              >Incursiones <b>{{ s.totals.raids }}</b></span
            >
            <span
              >Cofres <b>{{ s.totals.chests }}</b></span
            >
          </div>
        </div>

        @if (choosing()) {
          <div class="sheet-bg" style="z-index: 40" (click)="choosing.set(false)">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <div class="row between">
                <h2>Tu título</h2>
                <button class="closer" (click)="choosing.set(false)" aria-label="Cerrar">
                  <app-icon name="close" />
                </button>
              </div>
              @for (f of titles(); track f.id) {
                <button
                  class="cut"
                  [class.on]="s.title === f.id"
                  (click)="game.wear(f.id); choosing.set(false)"
                >
                  {{ f.title }}
                </button>
              } @empty {
                <p>Consigue la medalla de oro de un logro y aquí aparecerá su título.</p>
              }
              @if (game.title()) {
                <button class="btn ghost block" (click)="game.wear(); choosing.set(false)">
                  No llevar título
                </button>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .part {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      font-size: 1.1875rem;
    }
    .card.saga {
      display: block;
      color: inherit;
      text-decoration: none;
      background: linear-gradient(135deg, #6a1236, #15102c 78%);
    }
    .page {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      padding-bottom: var(--nav);
      background:
        radial-gradient(circle at 85% 0, rgba(139, 107, 255, 0.4), transparent 45%),
        radial-gradient(circle, rgba(130, 160, 255, 0.14) 1.1px, transparent 1.5px) 0 0 / 7px 7px,
        linear-gradient(180deg, #141a3c, #090a16 70%);
    }
    header {
      position: relative;
      isolation: isolate;
      padding: calc(16px + env(safe-area-inset-top)) 14px 10px;
      display: grid;
      gap: 14px;
    }
    header .kanji {
      right: 8px;
      top: calc(2px + env(safe-area-inset-top));
      font-size: 5rem;
    }
    h1 {
      font-size: 1.875rem;
    }
    .tabs .cut {
      padding: 0 6px;
    }
    .dot {
      position: absolute;
      top: -8px;
      right: 2px;
      min-width: 22px;
      padding: 4px 6px;
      background: var(--gold);
      color: #211603;
      font-size: 0.8125rem;
      line-height: 1;
      clip-path: polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%);
    }
    .scroll {
      overflow: hidden auto;
      overscroll-behavior: contain;
      padding: 6px 14px 26px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .scroll > * {
      flex: none;
    }

    /* ---------- story ---------- */
    .path {
      display: flex;
      justify-content: space-between;
      position: relative;
      isolation: isolate;
      padding: 4px 6px 8px;
    }
    .path::before {
      content: '';
      position: absolute;
      z-index: -1;
      left: 24px;
      right: 24px;
      top: 25px;
      height: 3px;
      background: repeating-linear-gradient(90deg, #4b5aa8 0 7px, transparent 7px 12px);
    }
    .path button {
      width: 46px;
      height: 46px;
      display: grid;
      place-items: center;
      font: 400 1.0625rem/1 var(--impact);
      color: #7f8bb8;
      background: #1a2146;
      clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
    }
    .path .done {
      background: #3a4690;
      color: #fff;
    }
    .path .on {
      background: linear-gradient(135deg, #fff, var(--system) 45%, #2a7dff);
      color: #06101c;
    }
    .card {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      padding: 16px 18px;
      display: grid;
      gap: 8px;
      background: linear-gradient(110deg, #3a2470, #1b2350 60%);
      clip-path: polygon(
        16px 0,
        100% 0,
        100% calc(100% - 16px),
        calc(100% - 16px) 100%,
        0 100%,
        0 16px
      );
    }
    .card h2.impact {
      font-size: 1.4375rem;
      line-height: 1.15;
    }
    .over {
      font: 700 0.9375rem/1 var(--head);
      color: var(--gold);
    }
    .seal {
      position: absolute;
      z-index: -1;
      right: -6px;
      top: -14px;
      font: 400 8.5rem/1 var(--impact);
      color: rgba(190, 150, 255, 0.22);
    }
    .end {
      background: linear-gradient(110deg, #5b4310, #2b2350 70%);
    }
    .prize {
      display: flex;
      gap: 10px;
      align-items: center;
      color: var(--gold);
      padding: 4px 6px;
    }

    /* ---------- tasks ---------- */
    .task {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 72px;
      padding: 10px 14px 10px 12px;
      background: linear-gradient(100deg, #222c62, #131834 70%);
      clip-path: polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%);
    }
    .task .bar {
      margin: 6px 2px 2px;
    }
    .task .row .small {
      white-space: nowrap;
    }
    .gem {
      flex: none;
      position: relative;
      isolation: isolate;
      width: 46px;
      height: 46px;
      display: grid;
      place-items: center;
      color: #cfe6ff;
    }
    .gem::before {
      content: '';
      position: absolute;
      inset: 6px;
      z-index: -1;
      rotate: 45deg;
      background: #33418c;
      box-shadow: 0 0 0 2px #5d74d6;
    }
    .ready .gem {
      color: #251602;
    }
    .ready .gem::before {
      background: linear-gradient(135deg, #fff3c4, var(--gold));
      box-shadow: 0 0 16px var(--gold);
    }
    .task.ready {
      background: linear-gradient(100deg, #5a451a, #1c1f3c 75%);
    }
    .past {
      opacity: 0.62;
    }
    .tick {
      color: var(--life);
    }
    .bonus {
      display: flex;
      align-items: center;
      gap: 12px;
      color: #ffe9b8;
      background: linear-gradient(110deg, #6b4a12, #2b2350 75%);
    }

    /* ---------- achievements ---------- */
    .tally {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      text-align: center;
    }
    .tally b {
      display: block;
      font-size: 2rem;
      line-height: 1.1;
      color: var(--t);
    }
    .feats {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    article {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
      padding: 14px 12px;
      background: linear-gradient(180deg, #222c62, #11152f 75%);
      clip-path: polygon(
        12px 0,
        100% 0,
        100% calc(100% - 12px),
        calc(100% - 12px) 100%,
        0 100%,
        0 12px
      );
    }
    article.ready {
      background: linear-gradient(180deg, #6b5120, #1a1b38 80%);
    }
    article h3 {
      font-size: 1.0625rem;
    }
    article .btn,
    .foot {
      margin-top: auto;
    }
    .foot {
      width: 100%;
    }
    .foot .bar {
      margin: 4px 4px 6px;
    }
    .won {
      font: 700 0.9375rem/1.2 var(--head);
      color: var(--gold);
    }
    .medal {
      position: relative;
      isolation: isolate;
      width: 66px;
      height: 72px;
      display: grid;
      place-items: center;
      color: #1b1206;
      filter: drop-shadow(0 0 9px color-mix(in srgb, var(--t) 55%, transparent));
    }
    .medal::before,
    .medal::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
      background: linear-gradient(
        140deg,
        #fff 5%,
        var(--t) 35%,
        color-mix(in srgb, var(--t) 45%, #20120a) 95%
      );
    }
    .medal::after {
      inset: 6px;
      background: linear-gradient(
        320deg,
        color-mix(in srgb, var(--t) 55%, #fff),
        var(--t) 45%,
        color-mix(in srgb, var(--t) 60%, #20120a)
      );
    }
    .medal.none {
      --t: #56618f;
      color: #141934;
    }
    .pips {
      display: flex;
      gap: 5px;
    }
    .pips i {
      width: 10px;
      height: 10px;
      rotate: 45deg;
      background: #333e72;
    }
    .totals {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 22px;
      margin-top: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
      color: var(--dim);
    }
    .totals span {
      display: flex;
      justify-content: space-between;
    }
    .totals b {
      color: var(--ink);
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      header {
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        gap: 26px;
        padding: 14px var(--right) 10px var(--left);
      }
      header .kanji {
        display: none;
      }
      .scroll {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
        grid-auto-flow: dense;
        grid-auto-rows: max-content;
        gap: 10px 14px;
        padding: 4px var(--right) 20px var(--left);
      }
      .path,
      .card,
      .prize,
      .lead,
      .tally {
        grid-column: 1;
      }
      .path,
      .lead {
        align-self: center;
      }
      .card {
        grid-row: span 3;
        align-self: start;
      }
      .card.bonus {
        grid-row: span 2;
      }
      .card.end {
        grid-row: auto;
      }
      .task {
        grid-column: 2;
      }
      .scroll > .btn {
        grid-column: 2;
        align-self: center;
      }
      .feats,
      .totals {
        grid-column: 1 / -1;
      }
      .feats {
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      }
      .totals {
        grid-template-columns: repeat(4, 1fr);
      }
    }
  `,
})
export class Quests {
  protected readonly chapters = CHAPTERS;
  protected readonly signs = SIGNS;
  protected readonly step = computed(() => stepOf(this.game.save()!));
  protected readonly need = computed(() => (this.step() ? needOf(this.step()!.goal) : 1));
  protected readonly done = computed(() => taleOf(this.game.save()!).n);
  protected readonly game = inject(GameService);
  protected readonly story = STORY;
  protected readonly roman = ROMAN;
  protected readonly rank = ['E', 'D', 'C', 'B', 'A', 'S'];
  protected readonly tiers = TIERS;
  protected readonly all = ALL;
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'historia', label: 'Historia' },
    { id: 'dia', label: 'Diarias' },
    { id: 'semana', label: 'Semana' },
    { id: 'logros', label: 'Logros' },
  ];
  protected readonly tab = signal<Tab>('historia');
  protected readonly board = computed<Board>(() => (this.tab() === 'semana' ? 'week' : 'day'));
  /** Follows the story, but earlier chapters can be read again. */
  protected readonly chapter = linkedSignal(() => Math.min(this.game.chapter(), STORY.length - 1));
  protected readonly choosing = signal(false);
  /** Order fixed on entry except for the ones to be paid, which come first. */
  protected readonly feats = computed(() =>
    [...this.game.feats()].sort((a, b) => +b.ready - +a.ready),
  );
  protected readonly titles = computed(() => this.game.feats().filter((f) => f.paid >= 3));
  protected readonly medals = computed(() =>
    TIERS.map((_, i) => this.game.feats().filter((f) => f.paid > i).length),
  );
  protected tierColor = (i: number) => TIERS[Math.max(0, i)].color;
  protected count(t: Task) {
    const km = (n: number) => (n / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
    if (t.metric === 'walk') return `${km(t.value)} / ${km(t.goal)} km`;
    if (t.metric === 'raidRank') return t.done ? 'Hecho' : 'Pendiente';
    return `${t.value.toLocaleString('es')} / ${t.goal.toLocaleString('es')}`;
  }
}
