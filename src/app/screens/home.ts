import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { className, RANK_COLORS, RANKS, STATS } from '../core/data';
import { GameService } from '../core/game.service';
import { HunterView } from '../ui/hunter-view';
import { flat, Splash, toggleFlat } from '../ui/portrait-view';
import { Icon } from '../ui/icon';

type Panel = 'atributos' | 'misiones' | 'ajustes' | null;

@Component({
  selector: 'app-home',
  imports: [HunterView, Splash, Icon, RouterLink],
  template: `
    @if (game.save(); as s) {
      <div class="screen">
        @if (flat()) {
          <app-splash [hero]="s.hero" [equip]="s.equip" />
        } @else {
          <app-hunter-view [hero]="s.hero" [equip]="s.equip" [distance]="6.7" [aim]="0.72" />
        }
        <button
          class="swap"
          (click)="toggle()"
          [attr.aria-label]="flat() ? 'Ver en 3D' : 'Ver ilustración'"
        >
          {{ flat() ? '3D' : '2D' }}
        </button>

        <span class="kanji side" aria-hidden="true">狩人</span>
        <header>
          <div class="row between">
            <div class="grow">
              <h1 class="clip">{{ s.hero.name }}</h1>
              <p class="row who">
                <span class="rank" [style.--rc]="rankColor()">{{ rankName() }}</span>{{
                  className()
                }}, nivel {{ s.level }}
              </p>
            </div>
            <button class="closer" (click)="panel.set('ajustes')" aria-label="Ajustes">
              <app-icon name="gear" />
            </button>
          </div>
          <div class="bar xp">
            <i [style.transform]="'scaleX(' + s.xp / game.xpNeed() + ')'"></i>
          </div>
          <div class="row purse num">
            <span class="dim small grow">{{ s.xp }} / {{ game.xpNeed() }} XP</span>
            <span style="color: var(--gold)"><app-icon name="coin" [size]="18" />{{ s.gold }}</span>
            <span style="color: #b79dff"><app-icon name="gem" [size]="18" />{{ s.essence }}</span>
            <span style="color: var(--life)"
              ><app-icon name="potion" [size]="18" />{{ s.potions }}</span
            >
          </div>
        </header>

        <section>
          <div class="row life">
            <div class="grow">
              <p class="row between small">
                <span>Vida</span><span class="num">{{ hp() }} / {{ d().hp }}</span>
              </p>
              <div class="bar hp"><i [style.transform]="'scaleX(' + s.hp + ')'"></i></div>
            </div>
            <div class="power">
              <span class="small dim">Poder</span><span class="num">{{ d().power }}</span>
            </div>
          </div>
          <div class="row">
            <button class="btn ghost grow" (click)="panel.set('atributos')">
              <app-icon name="up" [size]="20" />
              Atributos
              @if (s.points) {
                <b class="badge num">{{ s.points }}</b>
              }
            </button>
            <button class="btn ghost grow" (click)="panel.set('misiones')">
              <app-icon name="scroll" [size]="20" />
              Misiones
              @if (ready()) {
                <b class="badge num">{{ ready() }}</b>
              }
            </button>
          </div>
          <a class="btn block go" routerLink="/mapa"
            ><app-icon name="portal" [size]="30" /><span class="impact">Salir de caza</span
            ><i class="shine"></i
          ></a>
        </section>

        @if (panel(); as p) {
          <div class="sheet-bg" style="z-index: 40" (click)="close()">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <div class="row between">
                <h2>
                  {{
                    p === 'atributos'
                      ? 'Atributos'
                      : p === 'misiones'
                        ? 'Misiones diarias'
                        : 'Ajustes'
                  }}
                </h2>
                <button class="closer" (click)="close()" aria-label="Cerrar">
                  <app-icon name="close" />
                </button>
              </div>
              @switch (p) {
                @case ('atributos') {
                  <p class="dim">
                    {{
                      s.points
                        ? 'Puntos por repartir: ' + s.points
                        : 'Ganas 3 puntos cada vez que subes de nivel.'
                    }}
                  </p>
                  @for (st of stats; track st.id) {
                    <div class="row">
                      <div class="grow">
                        <p class="head">{{ st.label }}</p>
                        <p class="dim small">{{ st.hint }}</p>
                      </div>
                      <span class="num val">{{ s.stats[st.id] }}</span>
                      <button
                        class="add"
                        [disabled]="!s.points"
                        (click)="game.addStat(st.id)"
                        [attr.aria-label]="'Subir ' + st.label"
                      >
                        +
                      </button>
                    </div>
                  }
                  <div class="derived num">
                    <span
                      >Ataque <b>{{ d().atk }}</b></span
                    ><span
                      >Defensa <b>{{ d().def }}</b></span
                    >
                    <span
                      >Crítico <b>{{ (d().crit * 100).toFixed(0) }}%</b></span
                    ><span
                      >Velocidad <b>{{ (d().haste * 100).toFixed(0) }}%</b></span
                    >
                  </div>
                }
                @case ('misiones') {
                  @for (q of game.dailies(); track q.id) {
                    <div class="row">
                      <div class="grow">
                        <p class="row between">
                          <span>{{ q.label }}</span><span class="num dim small"
                            >{{ q.value }} / {{ q.goal }} {{ q.unit }}</span
                          >
                        </p>
                        <div class="bar">
                          <i [style.transform]="'scaleX(' + q.value / q.goal + ')'"></i>
                        </div>
                      </div>
                      <button
                        class="btn slim gold"
                        [disabled]="!q.done || q.claimed"
                        (click)="game.claimDaily(q.id)"
                      >
                        {{ q.claimed ? 'Hecha' : 'Cobrar' }}
                      </button>
                    </div>
                  }
                  <div class="derived">
                    <span
                      >Distancia <b class="num">{{ (s.totals.walk / 1000).toFixed(1) }} km</b></span
                    ><span
                      >Victorias <b class="num">{{ s.totals.wins }}</b></span
                    >
                    <span
                      >Incursiones <b class="num">{{ s.totals.raids }}</b></span
                    ><span
                      >Cofres <b class="num">{{ s.totals.chests }}</b></span
                    >
                  </div>
                }
                @case ('ajustes') {
                  <p>
                    Tu partida se guarda solo en este teléfono. Haz una copia si vas a cambiar de
                    móvil o a borrar los datos del navegador.
                  </p>
                  <a class="btn block" routerLink="/aspecto" style="text-decoration: none"
                    >Cambiar aspecto</a
                  >
                  <button class="btn ghost block" (click)="exportSave()">Guardar copia</button>
                  <button class="btn ghost block" (click)="file.click()">Restaurar copia</button>
                  <input
                    #file
                    type="file"
                    accept="application/json,.json"
                    hidden
                    (change)="importSave(file)"
                  />
                  @if (confirming()) {
                    <p>Se borrará a {{ s.hero.name }} con todo su equipo. No se puede deshacer.</p>
                    <div class="row">
                      <button class="btn ghost grow" (click)="confirming.set(false)">
                        Conservar
                      </button>
                      <button class="btn danger grow" (click)="erase()">Borrar personaje</button>
                    </div>
                  } @else {
                    <button class="link" (click)="confirming.set(true)">
                      Borrar personaje y empezar de nuevo
                    </button>
                  }
                }
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    /* Between the header and the life bar, from the crown to the boots. */
    app-splash {
      --top: calc(136px + env(safe-area-inset-top));
      --tall: calc(100% - 408px - env(safe-area-inset-top));
    }
    .swap {
      position: absolute;
      right: 14px;
      top: calc(168px + env(safe-area-inset-top));
      z-index: 5;
      width: 52px;
      height: 44px;
      font: 400 1.125rem/1 var(--impact);
      color: #fff;
      background: linear-gradient(180deg, #3b4fb8, #1b2350);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .side {
      z-index: 0;
      right: 6px;
      top: 21%;
      font-size: 6.5rem;
      writing-mode: vertical-rl;
      opacity: 0.2;
    }
    .power .small {
      font:
        600 0.875rem/1.2 Barlow,
        sans-serif;
      text-shadow: none;
    }
    .go .impact {
      transform: skewX(-8deg);
    }
    /* A glint runs along the blade every few seconds. */
    .shine {
      position: absolute;
      inset: 0;
      overflow: hidden;
      clip-path: polygon(20px 0, 100% 0, calc(100% - 20px) 100%, 0 100%);
    }
    .shine::before {
      content: '';
      position: absolute;
      inset: 0 auto 0 -30%;
      width: 22%;
      background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.75), transparent);
      animation: glint 3.6s infinite;
    }
    @keyframes glint {
      0%,
      60% {
        transform: translateX(0);
      }
      100% {
        transform: translateX(700%);
      }
    }
    header {
      position: absolute;
      inset: 0 0 auto;
      padding: calc(16px + env(safe-area-inset-top)) 18px 26px;
      background: linear-gradient(180deg, rgba(7, 7, 15, 0.9), transparent);
      pointer-events: none;
    }
    header button {
      pointer-events: auto;
    }
    h1 {
      font-size: 1.875rem;
    }
    .who {
      margin-top: 4px;
    }
    .xp {
      margin: 12px 0 6px;
    }
    .purse span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-weight: 700;
    }
    .purse {
      gap: 16px;
    }
    section {
      position: absolute;
      inset: auto 0 var(--nav);
      padding: 40px 18px 14px;
      display: grid;
      gap: 10px;
      background: linear-gradient(0deg, rgba(7, 7, 15, 0.95) 40%, transparent);
      pointer-events: none;
    }
    section > * {
      pointer-events: auto;
    }
    .life {
      gap: 20px;
    }
    .life .bar {
      margin-top: 7px;
    }
    .power {
      display: grid;
      text-align: right;
      font: 400 1.75rem/1.05 var(--impact);
      text-shadow: 2px 2px 0 #4a2fb0;
    }
    .badge {
      min-width: 24px;
      padding: 4px 7px;
      background: var(--gold);
      color: #211603;
      font-size: 0.875rem;
      line-height: 1;
      clip-path: polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%);
    }
    .go {
      --slant: 20px;
      min-height: 64px;
      font-size: 1.375rem;
    }
    .val {
      font-size: 1.375rem;
      font-weight: 700;
    }
    .add {
      width: 48px;
      height: 44px;
      font: 700 1.5rem/1 var(--head);
      background: linear-gradient(180deg, #9be0ff, #3f9dff);
      color: #06101c;
      clip-path: polygon(9px 0, 100% 0, calc(100% - 9px) 100%, 0 100%);
    }
    .add:disabled {
      background: #232a48;
      color: #6d789c;
    }
    .derived {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 22px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
      color: var(--dim);
    }
    .derived span {
      display: flex;
      justify-content: space-between;
    }
    .derived b {
      color: var(--ink);
    }
  `,
})
export class Home {
  protected readonly flat = flat;
  protected readonly toggle = toggleFlat;
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly stats = STATS;
  protected readonly panel = linkedSignal<Panel>(() =>
    this.query()?.get('ver') === 'atributos' ? 'atributos' : null,
  );
  protected readonly confirming = signal(false);
  protected readonly d = computed(() => this.game.derived()!);
  protected readonly hp = computed(() => Math.round((this.game.save()?.hp ?? 0) * this.d().hp));
  protected readonly className = computed(() =>
    className(this.game.save()!.hero.cls, this.game.save()!.hero.look.body),
  );
  protected readonly rankName = computed(() => RANKS[this.game.rank()]);
  protected readonly rankColor = computed(() => RANK_COLORS[this.game.rank()]);
  protected readonly ready = computed(
    () => this.game.dailies().filter((q) => q.done && !q.claimed).length,
  );

  protected close() {
    this.panel.set(null);
    this.confirming.set(false);
    if (this.query()?.has('ver')) this.router.navigate([], { replaceUrl: true });
  }
  protected exportSave() {
    const s = this.game.save()!;
    const url = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `realrpg-${s.hero.name}-nivel-${s.level}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  protected async importSave(input: HTMLInputElement) {
    const text = await input.files?.[0]?.text();
    input.value = '';
    if (!text) return;
    const ok = this.game.restore(text);
    this.game.notify(
      ok ? 'Partida restaurada' : 'Ese archivo no es una copia de RealRPG',
      ok ? undefined : 'var(--blood)',
    );
    if (ok) this.close();
  }
  protected erase() {
    this.game.erase();
    this.router.navigateByUrl('/crear');
  }
}
