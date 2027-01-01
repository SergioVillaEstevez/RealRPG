import { sound } from '../audio/sound';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { className, RANK_COLORS, RANKS, STATS } from '../core/data';
import { choose, level, LEVELS, wanted } from '../art/quality';
import { GameService } from '../core/game.service';
import { HunterView } from '../ui/hunter-view';
import { flat, HAS_FLAT, Splash, toggleFlat } from '../ui/portrait-view';
import { ComboList } from '../ui/chain';
import { Controls, Cue, CUES } from '../ui/controls';
import { Icon } from '../ui/icon';

type Panel =
  'atributos' | 'opciones' | 'sonido' | 'controles' | 'combos' | 'codigo' | 'borrar' | null;
const PANELS = {
  atributos: 'Atributos',
  opciones: 'Opciones',
  sonido: 'Sonido',
  controles: 'Teclado y mando',
  combos: 'Combos',
  codigo: 'Código',
  borrar: 'Eliminar personaje',
};
import { wide } from '../ui/wide';

@Component({
  selector: 'app-home',
  imports: [ComboList, HunterView, Splash, Icon, RouterLink],
  template: `
    @if (game.save(); as s) {
      <div class="screen">
        @if (flat()) {
          <app-splash [hero]="game.costume()!.hero" [equip]="game.costume()!.equip" />
        } @else {
          <app-hunter-view
            [hero]="game.costume()!.hero"
            [equip]="game.costume()!.equip"
            [distance]="wide() ? 5.6 : 7.1"
            [aim]="wide() ? 0.99 : 0.76"
          />
        }
        @if (hasFlat) {
          <button
            class="swap"
            (click)="toggle()"
            [attr.aria-label]="flat() ? 'Ver en 3D' : 'Ver ilustración'"
          >
            {{ flat() ? '3D' : '2D' }}
          </button>
        }

        <span class="kanji side" aria-hidden="true">狩人</span>
        <header>
          <div class="row between">
            <div class="grow">
              <h1 class="clip">{{ s.hero.name }}</h1>
              <p class="row who">
                <span class="rank" [style.--rc]="rankColor()">{{ rankName() }}</span>{{
                  className()
                }}, nivel {{ s.level }}
                @if (game.title(); as t) {
                  <b class="title clip">{{ t }}</b>
                }
              </p>
            </div>
            <button class="options" (click)="panel.set('opciones')">
              <app-icon name="gear" [size]="20" />Opciones
            </button>
          </div>
          <div class="bar xp">
            <i [style.transform]="'scaleX(' + s.xp / game.xpNeed() + ')'"></i>
          </div>
          <div class="row purse num">
            <span class="dim small grow">{{ s.xp }} / {{ game.xpNeed() }} XP</span>
            <span style="color: var(--gold)"><app-icon name="coin" [size]="18" />{{ s.gold }}</span>
            <span style="color: #b79dff"><app-icon name="gem" [size]="18" />{{ s.essence }}</span>
            <span style="color: #ff9ad5"
              ><app-icon name="wish" [size]="18" />{{ s.gems ?? 0 }}</span
            >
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
            <a class="btn ghost grow" routerLink="/codice">
              <app-icon name="book" [size]="20" />
              Códice
            </a>
          </div>
          <a class="btn block spirits" routerLink="/espiritus">
            <app-icon name="wish" [size]="22" />
            Espíritus y deseos
            @if (game.gift()) {
              <b class="badge">Gemas de hoy</b>
            }
          </a>
          <a class="btn gold block go" routerLink="/jugar"
            ><app-icon name="portal" [size]="30" /><span class="impact">Jugar</span
            ><i class="shine"></i
          ></a>
        </section>

        @if (panel(); as p) {
          <div class="sheet-bg" style="z-index: 40" (click)="close()">
            <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
              <div class="row between">
                <h2>{{ titles[p] }}</h2>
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
                @case ('controles') {
                  <p class="dim small">
                    Conecta un mando por cable o Bluetooth y pulsa un botón. También sirve en el
                    móvil y para moverte por los menús.
                  </p>
                  <table>
                    <tr>
                      <th></th>
                      <th>Teclado</th>
                      <th>Mando</th>
                    </tr>
                    <tr>
                      <td>Andar</td>
                      <td>WASD</td>
                      <td>Palanca izq.</td>
                    </tr>
                    <tr>
                      <td>Mover la vista</td>
                      <td>Ratón</td>
                      <td>Palanca der.</td>
                    </tr>
                    @for (c of cues; track c.id) {
                      <tr>
                        <td>{{ c.text }}</td>
                        <td>{{ c.key }}</td>
                        <td>{{ controls.padName(c.id) }}</td>
                      </tr>
                    }
                    <tr>
                      <td>Soltar el ratón, volver</td>
                      <td>Esc</td>
                      <td>{{ controls.padName('kick') }}</td>
                    </tr>
                  </table>
                }
                @case ('combos') {
                  <app-combos />
                }
                @case ('sonido') {
                  @for (l of mixer; track l.id) {
                    <div class="knob">
                      <b>{{ l.name }}</b>
                      <button
                        class="btn slim"
                        [disabled]="!levels()[l.id]"
                        (click)="louder(l.id, -1)"
                        [attr.aria-label]="'Bajar ' + l.name.toLowerCase()"
                      >
                        −
                      </button>
                      <span class="scale" aria-hidden="true">
                        @for (n of notches; track n) {
                          <i [class.on]="levels()[l.id] * 10 >= n - 0.5"></i>
                        }
                      </span>
                      <button
                        class="btn slim"
                        [disabled]="levels()[l.id] >= 1"
                        (click)="louder(l.id, 1)"
                        [attr.aria-label]="'Subir ' + l.name.toLowerCase()"
                      >
                        +
                      </button>
                      <span class="num" role="status">{{ part(l.id) }}</span>
                    </div>
                  }
                  <p class="dim small">
                    La música cambia sola según dónde estés y contra quién luches. Se guarda en este
                    dispositivo.
                  </p>
                }
                @case ('opciones') {
                  <a class="opt" routerLink="/aspecto">
                    <app-icon name="hunter" [size]="28" />
                    <span class="grow">
                      <b>Cambiar aspecto</b>
                      <span>Cara, gesto, pelo y colores</span>
                    </span>
                    <app-icon name="next" />
                  </a>
                  <button class="opt" (click)="panel.set('combos')">
                    <app-icon name="fist" [size]="28" />
                    <span class="grow">
                      <b>Combos</b>
                      <span>Puños y patadas, y en qué acaba cada mezcla</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt" (click)="panel.set('controles')">
                    <app-icon name="pad" [size]="28" />
                    <span class="grow">
                      <b>Teclado y mando</b>
                      <span>{{
                        controls.plugged() ? 'Mando conectado' : 'Qué hace cada botón'
                      }}</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt" (click)="panel.set('sonido')">
                    <app-icon name="sound" [size]="28" />
                    <span class="grow">
                      <b>Sonido</b>
                      <span>Música {{ part('music') }}, efectos {{ part('noises') }}</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt" (click)="cycle()">
                    <app-icon name="eye" [size]="28" />
                    <span class="grow">
                      <b>Gráficos: {{ quality() }}</b>
                      <span>En automática se adapta a tu dispositivo. Toca para cambiar</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt" (click)="exportSave()">
                    <app-icon name="scroll" [size]="28" />
                    <span class="grow">
                      <b>Guardar personaje</b>
                      <span>Descarga una copia para no perderlo o cambiar de móvil</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt" (click)="file.click()">
                    <app-icon name="up" [size]="28" />
                    <span class="grow">
                      <b>Cargar personaje</b>
                      <span>Sustituye al actual por el de una copia</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <input
                    #file
                    type="file"
                    accept="application/json,.json"
                    hidden
                    (change)="importSave(file)"
                  />
                  <button class="opt" (click)="panel.set('codigo')">
                    <app-icon name="lock" [size]="28" />
                    <span class="grow">
                      <b>Código</b>
                      <span>{{
                        s.dev ? 'Modo desarrollador activo' : 'Escribe un código para desbloquear'
                      }}</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <button class="opt bad" (click)="panel.set('borrar')">
                    <app-icon name="skull" [size]="28" />
                    <span class="grow">
                      <b>Eliminar personaje</b>
                      <span>Empieza de cero</span>
                    </span>
                    <app-icon name="next" />
                  </button>
                  <p class="dim small">
                    La partida se guarda sola en este teléfono mientras juegas.
                  </p>
                  <p class="dim small">
                    Golpes cuerpo a cuerpo: Open Motion Project, ACCAD, The Ohio State University
                    (<a
                      href="https://creativecommons.org/licenses/by/3.0/"
                      target="_blank"
                      rel="noopener"
                      >CC BY 3.0</a
                    >), adaptados. Armas y poderes: NVIDIA Kimodo.
                    <a href="modelos/LICENCIAS.txt" target="_blank" rel="noopener">Más créditos</a>
                  </p>
                }
                @case ('codigo') {
                  <form class="stack" (submit)="$event.preventDefault(); redeem(code.value)">
                    <input
                      #code
                      class="code"
                      (input)="wrong.set(false)"
                      aria-label="Código"
                      placeholder="Escribe el código"
                      autocomplete="off"
                      autocapitalize="off"
                      spellcheck="false"
                    />
                    @if (wrong()) {
                      <p role="alert" class="bad">
                        Ese código no existe. Revisa cómo está escrito.
                      </p>
                    }
                    <div class="row">
                      <button type="button" class="btn ghost" (click)="panel.set('opciones')">
                        Atrás
                      </button>
                      <button class="btn grow">Usar código</button>
                    </div>
                  </form>
                }
                @case ('borrar') {
                  <p>
                    Se borra a {{ s.hero.name }} y todo lo que tiene: armaduras, mochila, oro,
                    esencia, nivel, habilidades, misiones, logros y códice. No se puede deshacer.
                  </p>
                  <div class="row">
                    <button class="btn ghost grow" (click)="panel.set('opciones')">
                      Conservar
                    </button>
                    <button class="btn danger grow" (click)="erase()">Eliminar todo</button>
                  </div>
                }
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    th {
      text-align: left;
      font: 700 0.875rem/1 var(--head);
      color: var(--system);
    }
    th,
    td {
      padding: 7px 8px 7px 0;
      border-bottom: 1px solid var(--line);
    }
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
    .options {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: none;
      align-self: flex-start;
      height: 44px;
      padding: 0 16px;
      font: 700 1rem var(--head);
      background: linear-gradient(180deg, #2b3570, #161b3d);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .opt {
      display: flex;
      align-items: center;
      gap: 14px;
      width: 100%;
      min-height: 60px;
      padding: 8px 14px;
      text-align: left;
      text-decoration: none;
      color: var(--ink);
      background: rgba(120, 150, 255, 0.1);
    }
    .opt b {
      display: block;
      font: 700 1.125rem/1.25 var(--head);
    }
    .opt .grow span {
      color: var(--dim);
      font-size: 0.9375rem;
      line-height: 1.2;
    }
    .opt app-icon {
      color: var(--system);
    }
    .bad,
    .opt.bad b,
    .opt.bad app-icon {
      color: #ff8598;
    }
    .knob {
      display: grid;
      grid-template-columns: 1fr auto minmax(90px, 1.4fr) auto 3.2em;
      align-items: center;
      gap: 10px;
      min-height: 60px;
      padding: 8px 14px;
      background: rgba(120, 150, 255, 0.1);
    }
    .knob b {
      font: 700 1.125rem/1.25 var(--head);
    }
    .knob .btn {
      min-width: 48px;
      font-size: 1.375rem;
    }
    .knob .num {
      text-align: right;
    }
    .scale {
      display: flex;
      align-items: end;
      gap: 3px;
      height: 26px;
    }
    .scale i {
      flex: 1;
      height: 100%;
      background: rgba(140, 165, 255, 0.2);
      transform: skewX(-14deg);
    }
    .scale .on {
      background: linear-gradient(0deg, var(--system), #fff);
    }
    @media (max-width: 420px) {
      .knob {
        grid-template-columns: auto 1fr auto 3.2em;
      }
      .knob b {
        grid-column: 1 / -1;
      }
    }
    .code {
      width: 100%;
      min-height: 52px;
      padding: 0 14px;
      border: 1px solid var(--line);
      background: rgba(5, 6, 18, 0.7);
      font: 700 1.25rem var(--head);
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
    .title {
      color: var(--gold);
      min-width: 0;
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
    .row > .ghost.grow {
      padding-inline: 12px;
    }
    .badge {
      flex: none;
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
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* The hunter on the left, everything to touch on the right. */
      app-hunter-view {
        left: -44%;
      }
      .side {
        right: auto;
        left: 10px;
        top: 12%;
        font-size: 5rem;
      }
      header {
        inset: 0 0 0 46%;
        padding: 14px var(--right) 0 34px;
        background: linear-gradient(90deg, transparent, rgba(7, 7, 15, 0.88) 26%);
      }
      .xp {
        margin-top: 10px;
      }
      section {
        inset: auto 0 0 46%;
        padding: 0 var(--right) calc(14px + env(safe-area-inset-bottom)) 34px;
        background: none;
      }
      .go {
        min-height: 60px;
      }
    }
  `,
})
export class Home {
  protected readonly controls = inject(Controls);
  protected readonly cues = (Object.keys(CUES) as Cue[]).map((id) => ({ id, ...CUES[id] }));
  protected readonly wide = wide;
  protected readonly flat = flat;
  protected readonly hasFlat = HAS_FLAT;
  protected readonly toggle = toggleFlat;
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly quality = computed(() =>
    wanted() === 'auto' ? `automática (${level()})` : (wanted() as string),
  );
  protected cycle() {
    const all = ['auto', ...LEVELS] as const;
    choose(all[(all.indexOf(wanted()) + 1) % all.length]);
  }
  protected readonly levels = sound.levels;
  protected readonly mixer = [
    { id: 'music', name: 'Música' },
    { id: 'noises', name: 'Efectos' },
  ] as const;
  protected readonly notches = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  protected part(id: 'music' | 'noises') {
    return `${Math.round(sound.levels()[id] * 100)} %`;
  }
  protected louder(id: 'music' | 'noises', way: 1 | -1) {
    const v = Math.round(sound.levels()[id] * 10 + way) / 10;
    sound.set({ [id]: Math.max(0, Math.min(1, v)) });
  }
  protected readonly stats = STATS;
  protected readonly panel = linkedSignal<Panel>(() =>
    this.query()?.get('ver') === 'atributos' ? 'atributos' : null,
  );
  protected readonly titles = PANELS;
  protected readonly wrong = signal(false);
  protected readonly d = computed(() => this.game.derived()!);
  protected readonly hp = computed(() => Math.round((this.game.save()?.hp ?? 0) * this.d().hp));
  protected readonly className = computed(() => {
    const { hero, equip } = this.game.save()!;
    const gift = !equip.arma && this.game.quirk();
    return gift ? gift.name : className(hero.cls, hero.look.body);
  });
  protected readonly rankName = computed(() => RANKS[this.game.rank()]);
  protected readonly rankColor = computed(() => RANK_COLORS[this.game.rank()]);
  protected close() {
    this.panel.set(null);
    this.wrong.set(false);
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
    this.game.notify('Personaje guardado en tus descargas');
  }
  protected async importSave(input: HTMLInputElement) {
    if (await this.game.restoreFile(input)) this.close();
  }
  protected redeem(text: string) {
    if (this.game.redeem(text)) this.close();
    else this.wrong.set(true);
  }
  protected erase() {
    this.game.erase();
    this.router.navigateByUrl('/crear');
  }
}
