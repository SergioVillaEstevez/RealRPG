import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EYE_SHAPES,
  faceOf,
  JAW_SHAPES,
  MARKS,
  MOODS,
  MOUTH_SHAPES,
  NOSE_SHAPES,
} from '../art/face-shapes';
import { CUTS, FRINGE_CUTS } from '../art/hair';
import { CLASS_LIST, CLASSES, className, STATS } from '../core/data';
import { GameService } from '../core/game.service';
import { ClassId, Hero, Look } from '../core/models';
import { AURAS, EYES, HAIR_COLORS, HAIR_FOR, SKINS, starterGear } from '../core/rules';
import { TREES } from '../core/skills';
import { HunterView } from '../ui/hunter-view';
import { flat, HAS_FLAT, Splash, toggleFlat } from '../ui/portrait-view';

type RowKey =
  | 'eyeShape'
  | 'eyes'
  | 'jaw'
  | 'nose'
  | 'mouth'
  | 'mood'
  | 'mark'
  | 'skin'
  | 'hair'
  | 'fringe'
  | 'hairColor'
  | 'hairTip'
  | 'aura';
interface Row {
  key: RowKey;
  label: string;
  names?: readonly string[];
  /** Place of each name in the whole list, when the row shows only some. */
  ids?: number[];
  colors?: readonly string[];
}
const isLong = (i: number) => CUTS[i].flow === 'tie' || CUTS[i].hem[2] < -0.1;
const cuts = (label: string, ok: (i: number) => boolean): Row => {
  const ids = CUTS.map((_, i) => i)
    .filter(ok)
    // Quiffs and mullets first.
    .sort((a, b) => +(b > 9) - +(a > 9) || a - b);
  return { key: 'hair', label, ids, names: ids.map((i) => CUTS[i].name) };
};
type Tab = 'cara' | 'gesto' | 'pelo';
const ROWS: Record<Tab, Row[]> = {
  cara: [
    { key: 'jaw', label: 'Mandíbula', names: JAW_SHAPES.map((j) => j.name) },
    { key: 'eyeShape', label: 'Ojos', names: EYE_SHAPES.map((e) => e.name) },
    { key: 'eyes', label: 'Iris', colors: EYES },
    { key: 'nose', label: 'Nariz', names: NOSE_SHAPES.map((n) => n.name) },
    { key: 'skin', label: 'Piel', colors: SKINS },
  ],
  gesto: [
    { key: 'mood', label: 'Mirada', names: MOODS.map((m) => m.name) },
    { key: 'mouth', label: 'Boca', names: MOUTH_SHAPES },
    { key: 'mark', label: 'Rasgo', names: MARKS },
    { key: 'aura', label: 'Aura', colors: AURAS },
  ],
  pelo: [
    cuts('Corto', (i) => !isLong(i)),
    cuts('Largo', isLong),
    { key: 'fringe', label: 'Flequillo', names: FRINGE_CUTS.map((f) => f.name) },
    { key: 'hairColor', label: 'Pelo', colors: HAIR_COLORS },
    { key: 'hairTip', label: 'Puntas', colors: HAIR_COLORS },
  ],
};
import { wide } from '../ui/wide';

@Component({
  selector: 'app-create',
  imports: [HunterView, Splash],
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
                ? 1.5
                : tab() !== 'pelo'
                  ? 1.3
                  : 1.27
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
          <p>Elige tu rol. Define cómo luchas y tu arma.</p>
        } @else if (step() === 1) {
          <h1>Tu aspecto</h1>
          <p>
            {{ flat() ? 'Así te verán los demás cazadores.' : 'Gira al personaje con el dedo.' }}
          </p>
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
              @for (c of classes; track c.id) {
                <button
                  class="cut"
                  [class.on]="cls() === c.id"
                  (click)="cls.set(c.id)"
                  [attr.aria-pressed]="cls() === c.id"
                >
                  {{ label(c.id, look().body) }}
                </button>
              }
            </div>
            <div class="info">
              <p>{{ def().text }}</p>
              <p class="dim small">Arma: {{ def().weapon }}. Ramas: {{ branches() }}</p>
              <div class="stats">
                @for (s of stats; track s.id) {
                  <span class="small">{{ s.label }}</span>
                  <div class="bar">
                    <i [style.transform]="'scaleX(' + def().base[s.id] / 18 + ')'"></i>
                  </div>
                }
              </div>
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
                          [class.on]="value(row.key) === id(row, i)"
                          (click)="put(row.key, id(row, i))"
                          [attr.aria-pressed]="value(row.key) === id(row, i)"
                        >
                          {{ n }}
                        </button>
                      }
                    } @else {
                      @if (row.key === 'hairTip') {
                        <button
                          class="cut"
                          [class.on]="!look().hairTip"
                          (click)="set({ hairTip: undefined })"
                        >
                          Igual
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
                            [value]="look()[row.key] ?? '#ffffff'"
                            (change)="put(row.key, $any($event.target).value)"
                            [attr.aria-label]="row.label + ', otro color'"
                          />
                        </label>
                      }
                      @for (c of row.colors; track c; let i = $index) {
                        <button
                          class="dot"
                          [class.on]="look()[row.key] === c"
                          [style.background]="c"
                          (click)="put(row.key, c)"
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
      min-height: 252px;
    }
    .info {
      min-height: 158px;
    }
    .stats {
      display: grid;
      grid-template-columns: 92px 1fr;
      gap: 3px 10px;
      align-items: center;
      margin-top: 8px;
    }
    .stats .bar {
      height: 6px;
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
      .info .stats {
        display: none;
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
      .info .stats {
        display: grid;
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
  protected readonly classes = CLASS_LIST;
  protected readonly stats = STATS;
  protected readonly bodies = ['a', 'b'] as const;
  protected readonly label = className;
  /** Editing the current character instead of making a new one. */
  protected readonly edit = !!inject(ActivatedRoute).snapshot.data['edit'];
  protected readonly tabs = [
    { id: 'cara', label: 'Cara' },
    { id: 'gesto', label: 'Gesto' },
    { id: 'pelo', label: 'Pelo' },
  ] as const;
  protected readonly tab = signal<Tab>('cara');
  protected readonly rows = computed(() =>
    // Hair combed back or standing leaves nothing over the forehead.
    ROWS[this.tab()].filter(
      (r) => r.key !== 'fringe' || ['fall', 'tie'].includes(CUTS[this.look().hair].flow),
    ),
  );

  protected readonly step = signal(this.edit ? 1 : 0);
  protected readonly cls = signal<ClassId>(this.game.save()?.hero.cls ?? 'asesino');
  protected readonly name = signal('');
  protected readonly look = signal<Look>(
    this.game.save()?.hero.look ?? {
      body: 'a',
      hair: 0,
      hairColor: HAIR_COLORS[0],
      skin: SKINS[0],
      aura: AURAS[0],
      eyes: EYES[0],
      eyeShape: 0,
      nose: 0,
      mouth: 0,
    },
  );
  protected readonly def = computed(() => CLASSES[this.cls()]);
  protected readonly branches = computed(() => TREES[this.cls()].map((b) => b.name).join(', '));
  protected readonly gear = computed(() => {
    const worn = this.edit ? this.game.save()?.equip : undefined;
    // Whatever could cover the face while it is being edited.
    return worn
      ? { ...worn, casco: undefined, capa: undefined, arma: undefined, reliquia: undefined }
      : starterGear(this.cls());
  });
  // The name is left out so typing does not rebuild the model.
  protected readonly hero = computed<Hero>(() => ({
    name: '',
    cls: this.cls(),
    look: this.look(),
  }));

  protected body(b: 'a' | 'b') {
    if (this.look().body !== b) this.set({ body: b, hair: HAIR_FOR[b][0], fringe: undefined });
  }
  protected set(l: Partial<Look>) {
    this.look.update((v) => ({ ...v, ...l }));
  }
  protected id = (row: Row, i: number) => row.ids?.[i] ?? i;
  protected value(key: RowKey) {
    const l = faceOf(this.hero());
    return l[key] ?? (key === 'fringe' ? CUTS[l.hair].fringe : 0);
  }
  /** The chosen colour when it is not one of the swatches. */
  protected custom(row: Row): string {
    const v = this.look()[row.key];
    return typeof v === 'string' && !row.colors!.includes(v) ? v : '';
  }
  protected put(key: RowKey, value: string | number) {
    // Each cut brings the fringe it was designed with; another can be chosen afterwards.
    this.set(key === 'hair' ? { hair: +value, fringe: undefined } : { [key]: value });
  }
  protected random() {
    const next: Partial<Record<RowKey, string | number | undefined>> = {};
    for (const r of ROWS[this.tab()]) {
      if (r.key in next && Math.random() < 0.3) continue;
      const list = r.names ?? r.colors!;
      const i = Math.floor(Math.random() * list.length);
      next[r.key] = r.names ? this.id(r, i) : list[i];
    }
    // Two colours at once would be too common otherwise.
    if ('hairTip' in next && Math.random() < 0.6) next.hairTip = undefined;
    this.set(next as Partial<Look>);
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
    return this.router.navigateByUrl('/');
  }
}
