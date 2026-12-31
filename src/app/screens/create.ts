import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FACES, HAIRS, SUITS } from '../art/vroid';
import { STRAPS } from '../art/straps';
import { FIRST_LOOK, piecesFor } from '../core/figure';
import { GameService } from '../core/game.service';
import { Costume, Hero, Kit, Look, Save } from '../core/models';
import { AURAS, EYES, HAIR_COLORS, SKINS } from '../core/rules';
import { attire, COSTUME } from '../core/life';
import { QuirkId } from '../core/quirks';
import { HunterView } from '../ui/hunter-view';
import { QuirkPicker } from '../ui/quirk-picker';
import { flat, HAS_FLAT, Splash, toggleFlat } from '../ui/portrait-view';

/** What is only a colour. */
type RowKey = 'eyes' | 'skin' | 'hairColor' | 'hairTip' | 'cloth' | 'aura';
interface Row {
  key?: RowKey;
  /** Which piece it changes. */
  part?: keyof Kit;
  /** Which colour of the other suit. */
  dye?: keyof Costume;
  label: string;
  names?: readonly string[];
  colors?: readonly string[];
}
type Tab = 'cara' | 'gesto' | 'pelo' | 'heroe';
const DYES = [
  '#27488f',
  '#14141c',
  '#f4f4f8',
  '#a3202e',
  '#2c6e55',
  '#5e3a8c',
  '#d8a63a',
  '#1f7f94',
  '#ff6a2e',
  '#ff7ad1',
];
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
      part('gear', 'Correaje', STRAPS),
      { key: 'cloth', label: 'Tono', colors: CLOTHS },
      { key: 'aura', label: 'Aura', colors: AURAS },
    ],
    heroe: [
      { dye: 'suit', label: 'Traje', colors: DYES },
      { dye: 'cape', label: 'Capa', colors: DYES },
      { dye: 'mask', label: 'Antifaz', colors: DYES },
    ],
  };
};
const kitFor = (body: Look['body']): Kit => ({
  face: 0,
  suit: body === 'a' ? 2 : 5,
  hair: body === 'a' ? 0 : 1,
});
import { wide } from '../ui/wide';

@Component({
  selector: 'app-create',
  imports: [HunterView, QuirkPicker, Splash],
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
          [distance]="near() ? (tab() !== 'pelo' ? 2.9 : 3.3) : wide() ? 5.6 : step() ? 7.6 : 15"
          [aim]="
            near()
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
                  : -1.02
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
          <p>En Albor nace un poder de cada mil. Este es el tuyo.</p>
        } @else if (step() === 1) {
          <h1>Tu aspecto</h1>
          <p>
            {{
              tab() === 'heroe' ? 'Con esto nadie sabrá quién eres.' : 'Así te conocen los vecinos.'
            }}
          </p>
        } @else {
          <h1>Tu nombre</h1>
          <p>El de todos los días. El otro ya te lo pondrán en la calle.</p>
        }
      </header>

      <section class="win stack">
        @switch (step()) {
          @case (0) {
            <app-quirk-picker [value]="quirk()" (picked)="attempt($event)" />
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
                            [value]="tone(row) ?? '#ffffff'"
                            (change)="put(row, $any($event.target).value)"
                            [attr.aria-label]="row.label + ', otro color'"
                          />
                        </label>
                      }
                      @for (c of row.colors; track c; let i = $index) {
                        <button
                          class="dot"
                          [class.on]="tone(row) === c"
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
              placeholder="Tu nombre"
              aria-label="Tu nombre"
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
      section > app-quirk-picker {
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
  protected readonly bodies = ['a', 'b'] as const;
  /** Editing the current character instead of making a new one. */
  protected readonly edit = !!inject(ActivatedRoute).snapshot.data['edit'];
  protected readonly tabs = [
    { id: 'cara', label: 'Cara' },
    { id: 'gesto', label: 'Ropa' },
    { id: 'pelo', label: 'Pelo' },
    { id: 'heroe', label: 'Héroe' },
  ] as const;
  protected readonly tab = signal<Tab>('cara');
  protected readonly rows = computed(() => rowsOf(this.look().body)[this.tab()]);

  protected readonly step = signal(this.edit ? 1 : 0);
  protected readonly quirk = signal<QuirkId>('titan');
  /** The face fills the picture, unless it is the clothes that are being chosen. */
  protected readonly near = computed(() => this.step() === 1 && this.tab() !== 'heroe');
  protected readonly name = signal('');
  protected readonly look = signal<Look>(this.game.save()?.hero.look ?? FIRST_LOOK);
  private readonly view = viewChild(HunterView);
  /** Lets it out and shows how it strikes. */
  protected attempt(q: QuirkId) {
    this.quirk.set(q);
    setTimeout(() => this.view()?.show(), 60);
  }
  /** Everybody has two suits, and each step looks at one of them. */
  private readonly worn = computed(() => {
    const masked = this.step() === 0 || (this.step() === 1 && this.tab() === 'heroe');
    // The name is left out so typing does not rebuild the model.
    const hero: Hero = {
      name: '',
      cls: this.game.save()?.hero.cls ?? 'guerrero',
      look: this.look(),
    };
    const save = { hero, equip: {}, quirk: 'titan' } as Partial<Save> as Save;
    return attire(save, masked ? 'heroe' : 'civil');
  });
  protected readonly gear = computed(() => this.worn().equip);
  protected readonly hero = computed(() => this.worn().hero);

  protected body(b: 'a' | 'b') {
    if (this.look().body === b) return;
    this.set({ body: b, kit: kitFor(b) });
  }
  protected set(l: Partial<Look>) {
    this.look.update((v) => ({ ...v, ...l }));
  }
  protected value({ key, part }: Row) {
    return part ? (piecesFor(this.look())[part] ?? 0) : this.look()[key!];
  }
  protected tone({ key, dye }: Row): string | undefined {
    return dye ? (this.look().hero ?? COSTUME)[dye] : (this.look()[key!] as string | undefined);
  }
  /** The chosen colour when it is not one of the swatches. */
  protected custom(row: Row): string {
    const v = this.tone(row);
    return typeof v === 'string' && !row.colors!.includes(v) ? v : '';
  }
  protected put({ key, part, dye }: Row, value: string | number | undefined) {
    if (dye) return this.set({ hero: { ...(this.look().hero ?? COSTUME), [dye]: value } });
    this.set(part ? { kit: { ...piecesFor(this.look()), [part]: +value! } } : { [key!]: value });
  }
  protected random() {
    const next: Partial<Record<RowKey, string | undefined>> = {};
    const kit = { ...piecesFor(this.look()) };
    const dress = { ...(this.look().hero ?? COSTUME) };
    for (const r of this.rows()) {
      if (r.dye) dress[r.dye] = r.colors![Math.floor(Math.random() * r.colors!.length)];
      else if (r.part) kit[r.part] = Math.floor(Math.random() * r.names!.length);
      else next[r.key!] = r.colors![Math.floor(Math.random() * r.colors!.length)];
    }
    if ('cloth' in next && Math.random() < 0.4) next.cloth = undefined;
    // Two colours at once would be too common otherwise.
    if ('hairTip' in next && Math.random() < 0.6) next.hairTip = undefined;
    this.set({ ...next, kit, hero: dress });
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
    this.game.create({ name, cls: 'guerrero', look: this.look() }, this.quirk());
    // Something light under the first scenes; after them comes the world.
    return this.router.navigateByUrl('/jugar');
  }
}
