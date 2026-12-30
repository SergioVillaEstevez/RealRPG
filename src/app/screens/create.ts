import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FACES, HAIRS, SUITS } from '../art/vroid';
import { className } from '../core/data';
import { FIRST_LOOK, piecesFor } from '../core/figure';
import { GameService } from '../core/game.service';
import { ClassId, Hero, Kit, Look } from '../core/models';
import { AURAS, EYES, HAIR_COLORS, SKINS, starterGear } from '../core/rules';
import { EVASIONS, ROLES, STYLES } from '../core/styles';
import { HunterView } from '../ui/hunter-view';
import { Icon } from '../ui/icon';
import { flat, HAS_FLAT, Splash, toggleFlat } from '../ui/portrait-view';

/** What is only a colour. */
type RowKey = 'eyes' | 'skin' | 'hairColor' | 'hairTip' | 'cloth' | 'aura';
interface Row {
  key?: RowKey;
  /** Which piece it changes. */
  part?: keyof Kit;
  label: string;
  names?: readonly string[];
  colors?: readonly string[];
}
type Tab = 'cara' | 'gesto' | 'pelo';
const CLOTHS = [
  '#f4f4f8',
  '#2a2c36',
  '#a3202e',
  '#27488f',
  '#2c6e55',
  '#5e3a8c',
  '#d8a63a',
  '#8a5a3c',
];
/** What can be chosen. */
const rowsOf = (body: Look['body']): Record<Tab, Row[]> => {
  const part = (part: keyof Kit, label: string, list: { name: string }[]): Row => ({
    part,
    label,
    names: list.map((p) => p.name),
  });
  return {
    pelo: [
      part('hair', 'Peinado', HAIRS),
      { key: 'hairColor', label: 'Pelo', colors: HAIR_COLORS },
      { key: 'hairTip', label: 'Puntas', colors: HAIR_COLORS },
    ],
    cara: [
      part('face', 'Cara', FACES[body]),
      { key: 'eyes', label: 'Ojos', colors: EYES },
      { key: 'skin', label: 'Piel', colors: SKINS },
    ],
    gesto: [
      part('suit', 'Ropa', SUITS[body]),
      { key: 'cloth', label: 'Tono', colors: CLOTHS },
      { key: 'aura', label: 'Aura', colors: AURAS },
    ],
  };
};
const kitFor = (body: Look['body']): Kit => ({ face: 0, suit: 0, hair: body === 'a' ? 0 : 1 });
import { wide } from '../ui/wide';

@Component({
  selector: 'app-create',
  imports: [HunterView, Icon, Splash],
  template: `
    <div class="screen">
      @if (flat()) {
        <app-splash
          [hero]="hero()"
          [equip]="gear()"
          [near]="step() === 1"
          [class.pick]="step() === 0"
        />
      } @else {
        <app-hunter-view
          [hero]="hero()"
          [equip]="gear()"
          [distance]="
            step() === 1 ? (tab() !== 'pelo' ? 2.9 : 3.3) : wide() ? 5.6 : step() ? 7.6 : 10.8
          "
          [aim]="
            step() === 1
              ? wide()
                ? look().body === 'a'
                  ? 1.61
                  : 1.42
                : look().body === 'a'
                  ? 1.31
                  : 1.17
              : wide()
                ? 0.86
                : step()
                  ? 0.35
                  : -0.42
          "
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
      <header>
        @if (step() === 0) {
          <h1>Has despertado</h1>
          <p>Elige tu primera arma. Las otras cinco despiertan al subir de nivel.</p>
        } @else if (step() === 1) {
          <h1>Tu aspecto</h1>
          <p>Aquí vas sin armadura; en el juego la llevas puesta.</p>
        } @else {
          <h1>Tu nombre</h1>
          <p>Así te conocerán los demás cazadores.</p>
        }
      </header>

      <section class="win stack">
        @switch (step()) {
          @case (0) {
            <div class="sex">
              @for (b of bodies; track b) {
                <button
                  class="cut"
                  [class.on]="look().body === b"
                  (click)="body(b)"
                  [attr.aria-pressed]="look().body === b"
                >
                  {{ b === 'a' ? 'Chico' : 'Chica' }}
                </button>
              }
            </div>
            <div class="classes">
              @for (c of roles; track c) {
                <button
                  class="arm"
                  [class.on]="cls() === c"
                  [style.--c]="styles[c].color"
                  (click)="attempt(c)"
                  [attr.aria-pressed]="cls() === c"
                >
                  <app-icon [name]="styles[c].icon" [size]="26" />
                  <span>{{ styles[c].arm }}</span>
                </button>
              }
            </div>
            <div class="info">
              <p>
                <b [style.color]="styles[cls()].color"
                  >{{ styles[cls()].arm }} · {{ label(cls(), look().body) }}.</b
                >
                {{ styles[cls()].text }}
              </p>
              <p class="small">
                <b>{{ evasion().label }}.</b> {{ evasion().text }}
              </p>
              <p class="dim small">
                Las otras cinco duermen. Cada cinco niveles despiertas la que tú elijas.
              </p>
            </div>
          }
          @case (1) {
            <div class="sex">
              @for (b of bodies; track b) {
                <button
                  class="cut"
                  [class.on]="look().body === b"
                  (click)="body(b)"
                  [attr.aria-pressed]="look().body === b"
                >
                  {{ b === 'a' ? 'Chico' : 'Chica' }}
                </button>
              }
            </div>
            <div class="tabs">
              @for (t of tabs; track t.id) {
                <button class="cut" [class.on]="tab() === t.id" (click)="tab.set(t.id)">
                  {{ t.label }}
                </button>
              }
              <button class="cut" (click)="random()">Al azar</button>
            </div>
            <div class="rows">
              @for (row of rows(); track row.label) {
                <div class="pick">
                  <span>{{ row.label }}</span>
                  <div class="opts">
                    @if (row.names) {
                      @for (n of row.names; track n; let i = $index) {
                        <button
                          class="cut"
                          [class.on]="value(row) === i"
                          (click)="put(row, i)"
                          [attr.aria-pressed]="value(row) === i"
                        >
                          {{ n }}
                        </button>
                      }
                    } @else {
                      @if (row.key === 'hairTip' || row.key === 'cloth') {
                        <button
                          class="cut"
                          [class.on]="!look()[row.key!]"
                          (click)="put(row, undefined)"
                        >
                          {{ row.key === 'cloth' ? 'Original' : 'Igual' }}
                        </button>
                      }
                      @if (row.key !== 'skin') {
                        <label
                          class="dot any"
                          [class.on]="custom(row)"
                          [style.--v]="custom(row) || 'transparent'"
                        >
                          <input
                            type="color"
                            [value]="look()[row.key!] ?? '#ffffff'"
                            (change)="put(row, $any($event.target).value)"
                            [attr.aria-label]="row.label + ', otro color'"
                          />
                        </label>
                      }
                      @for (c of row.colors; track c; let i = $index) {
                        <button
                          class="dot"
                          [class.on]="look()[row.key!] === c"
                          [style.background]="c"
                          (click)="put(row, c)"
                          [attr.aria-label]="row.label + ' ' + (i + 1)"
                        ></button>
                      }
                    }
                  </div>
                </div>
              }
            </div>
          }
          @case (2) {
            <input
              [value]="name()"
              (input)="name.set($any($event.target).value)"
              (keyup.enter)="next()"
              maxlength="14"
              placeholder="Nombre de cazador"
              aria-label="Nombre de cazador"
              autocomplete="off"
            />
          }
        }
        <div class="row">
          @if (edit) {
            <button class="btn ghost" (click)="router.navigateByUrl('/')">Cancelar</button>
          } @else if (step()) {
            <button class="btn ghost" (click)="step.set(step() - 1)">Atrás</button>
          }
          <button class="btn grow" [disabled]="step() === 2 && !name().trim()" (click)="next()">
            {{ edit ? 'Guardar personaje' : step() === 2 ? 'Empezar' : 'Continuar' }}
          </button>
        </div>
        @if (!edit && step() === 0) {
          <button class="link load" (click)="file.click()">Cargar un personaje guardado</button>
          <input
            #file
            type="file"
            accept="application/json,.json"
            hidden
            (change)="restore(file)"
          />
        }
      </section>
    </div>
  `,
  styles: `
    app-splash.pick {
      --top: calc(82px + env(safe-area-inset-top));
      --tall: 36.5%;
    }
    .swap {
      position: absolute;
      right: 14px;
      top: calc(92px + env(safe-area-inset-top));
      z-index: 5;
      width: 52px;
      height: 44px;
      font: 400 1.125rem/1 var(--impact);
      color: #fff;
      background: linear-gradient(180deg, #3b4fb8, #1b2350);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    header {
      position: absolute;
      inset: calc(22px + env(safe-area-inset-top)) 20px auto;
      pointer-events: none;
      text-shadow: 0 2px 10px #000;
    }
    h1 {
      font-size: min(2.125rem, 8vw);
    }
    section {
      position: absolute;
      inset: auto 12px calc(14px + env(safe-area-inset-bottom));
    }
    .load {
      display: block;
      width: 100%;
      min-height: 44px;
      margin-bottom: -8px;
    }
    .classes {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .sex {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .rows {
      display: grid;
      gap: 8px;
      align-content: start;
      min-height: 150px;
    }
    .arm {
      display: grid;
      justify-items: center;
      align-content: center;
      gap: 5px;
      min-height: 62px;
      font: 600 0.875rem/1.05 var(--head);
      color: color-mix(in srgb, var(--c) 45%, #fff);
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 26%, #10132c), #0d1026);
      clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
    }
    .arm.on {
      color: #0b0d1c;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 60%, #fff), var(--c));
    }
    .info {
      display: grid;
      align-content: start;
      gap: 7px;
      min-height: 158px;
    }
    @media (max-width: 380px) {
      .row .btn,
      .tabs .cut {
        padding-inline: 8px;
        white-space: nowrap;
      }
    }
    /* On short phones the options scroll, so the face stays in view. */
    @media (max-height: 740px) {
      .rows {
        min-height: 0;
        height: 142px;
        overflow: hidden auto;
        overscroll-behavior: contain;
        margin-right: -16px;
        padding-right: 16px;
      }
      section.stack {
        gap: 8px;
      }
      .info {
        min-height: 0;
      }
    }
    .pick {
      display: grid;
      grid-template-columns: 74px minmax(0, 1fr);
      align-items: center;
      margin-right: -16px;
    }
    .pick > span {
      color: var(--dim);
      font-size: 0.875rem;
    }
    .opts {
      display: flex;
      align-items: center;
      gap: 6px;
      overflow-x: auto;
      scrollbar-width: none;
      padding: 4px 16px 4px 4px;
    }
    .pick .cut {
      flex: none;
    }
    .dot {
      flex: 0 0 36px;
      height: 36px;
      border: 2px solid rgba(255, 255, 255, 0.22);
    }
    .any {
      position: relative;
      background:
        linear-gradient(var(--v), var(--v)),
        conic-gradient(#ff4766, #ffb13d, #3dffa8, #3fb6ff, #7a5cff, #ff6bd6, #ff4766);
    }
    .any input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      min-height: 0;
      padding: 0;
      opacity: 0;
      cursor: pointer;
    }
    .dot.on {
      outline: 2px solid var(--system);
      outline-offset: 2px;
      border-color: #fff;
    }
    input {
      width: 100%;
      min-height: 52px;
      padding: 0 14px;
      border: 1px solid var(--line);
      background: rgba(5, 6, 18, 0.7);
      font: 700 1.25rem var(--head);
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      app-hunter-view {
        left: -52%;
      }
      header {
        inset: 14px auto auto var(--left);
        width: 42%;
      }
      h1 {
        font-size: 1.625rem;
      }
      section,
      section.stack {
        inset: 10px var(--right) calc(10px + env(safe-area-inset-bottom)) auto;
        width: 52%;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 14px 16px;
      }
      section > * {
        flex: none;
      }
      section > input {
        margin-block: auto;
      }
      section > .rows,
      section > .info {
        flex: 1 1 0;
        height: auto;
        min-height: 0;
        overflow: hidden auto;
        overscroll-behavior: contain;
      }
      .rows {
        margin-right: -16px;
        padding-right: 16px;
      }
      .classes {
        grid-template-columns: repeat(6, 1fr);
      }
      .arm {
        min-height: 48px;
      }
      .arm span {
        display: none;
      }
      .load {
        min-height: 36px;
      }
    }
  `,
})
export class Create {
  protected readonly wide = wide;
  protected readonly flat = flat;
  protected readonly hasFlat = HAS_FLAT;
  protected readonly toggle = toggleFlat;
  private readonly game = inject(GameService);
  protected readonly router = inject(Router);
  protected readonly roles = ROLES;
  protected readonly styles = STYLES;
  protected readonly bodies = ['a', 'b'] as const;
  protected readonly label = className;
  /** Editing the current character instead of making a new one. */
  protected readonly edit = !!inject(ActivatedRoute).snapshot.data['edit'];
  protected readonly tabs = [
    { id: 'cara', label: 'Cara' },
    { id: 'gesto', label: 'Ropa' },
    { id: 'pelo', label: 'Pelo' },
  ] as const;
  protected readonly tab = signal<Tab>('cara');
  protected readonly rows = computed(() => rowsOf(this.look().body)[this.tab()]);

  protected readonly step = signal(this.edit ? 1 : 0);
  protected readonly cls = signal<ClassId>(this.game.save()?.hero.cls ?? 'asesino');
  protected readonly name = signal('');
  protected readonly look = signal<Look>(this.game.save()?.hero.look ?? FIRST_LOOK);
  protected readonly evasion = computed(() => EVASIONS[STYLES[this.cls()].dodge]);
  private readonly view = viewChild(HunterView);
  /** Takes it in the hand and shows how it strikes. */
  protected attempt(c: ClassId) {
    this.cls.set(c);
    setTimeout(() => this.view()?.show(), 60);
  }
  /** Nothing over the clothes that are being chosen. */
  protected readonly gear = computed(() => ({
    arma: this.edit ? undefined : starterGear(this.cls()).arma,
  }));
  // The name is left out so typing does not rebuild the model.
  protected readonly hero = computed<Hero>(() => ({
    name: '',
    cls: this.cls(),
    look: this.look(),
  }));

  protected body(b: 'a' | 'b') {
    if (this.look().body === b) return;
    this.set({ body: b, kit: kitFor(b) });
  }
  protected set(l: Partial<Look>) {
    this.look.update((v) => ({ ...v, ...l }));
  }
  protected value({ key, part }: Row) {
    return part ? piecesFor(this.look())[part] : this.look()[key!];
  }
  /** The chosen colour when it is not one of the swatches. */
  protected custom(row: Row): string {
    const v = this.look()[row.key!];
    return typeof v === 'string' && !row.colors!.includes(v) ? v : '';
  }
  protected put({ key, part }: Row, value: string | number | undefined) {
    this.set(part ? { kit: { ...piecesFor(this.look()), [part]: +value! } } : { [key!]: value });
  }
  protected random() {
    const next: Partial<Record<RowKey, string | undefined>> = {};
    const kit = { ...piecesFor(this.look()) };
    for (const r of this.rows()) {
      if (r.part) kit[r.part] = Math.floor(Math.random() * r.names!.length);
      else next[r.key!] = r.colors![Math.floor(Math.random() * r.colors!.length)];
    }
    if ('cloth' in next && Math.random() < 0.4) next.cloth = undefined;
    // Two colours at once would be too common otherwise.
    if ('hairTip' in next && Math.random() < 0.6) next.hairTip = undefined;
    this.set({ ...next, kit });
  }
  protected async restore(input: HTMLInputElement) {
    if (await this.game.restoreFile(input)) this.router.navigateByUrl('/');
  }
  protected next() {
    if (this.edit) {
      this.game.setLook(this.look());
      return this.router.navigateByUrl('/');
    }
    if (this.step() < 2) return this.step.update((s) => s + 1);
    const name = this.name().trim();
    if (!name) return undefined;
    this.game.create({ ...this.hero(), name });
    // Something light under the first scenes; after them comes the world.
    return this.router.navigateByUrl('/jugar');
  }
}
