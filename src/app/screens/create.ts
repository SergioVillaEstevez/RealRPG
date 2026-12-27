import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CLASS_LIST, CLASSES, STATS } from '../core/data';
import { GameService } from '../core/game.service';
import { ClassId, Hero, Look } from '../core/models';
import { AURAS, HAIR_COLORS, SKINS, starterGear } from '../core/rules';
import { HunterView } from '../ui/hunter-view';

@Component({
  selector: 'app-create',
  imports: [HunterView],
  template: `
    <div class="screen">
      <app-hunter-view
        [hero]="hero()"
        [equip]="gear()"
        [distance]="step() === 1 ? 4.2 : 7.6"
        [aim]="step() === 1 ? 1.05 : 0.45"
      />
      <header>
        @if (step() === 0) {
          <h1>Has despertado</h1>
          <p>Elige tu rol. Define cómo luchas y tu arma.</p>
        } @else if (step() === 1) {
          <h1>Tu aspecto</h1>
          <p>Gira al personaje con el dedo.</p>
        } @else {
          <h1>Tu nombre</h1>
          <p>Así te conocerán los demás cazadores.</p>
        }
      </header>

      <section class="win stack">
        @switch (step()) {
          @case (0) {
            <div class="classes">
              @for (c of classes; track c.id) {
                <button
                  [class.on]="cls() === c.id"
                  (click)="cls.set(c.id)"
                  [attr.aria-pressed]="cls() === c.id"
                >
                  {{ c.name }}
                </button>
              }
            </div>
            <div class="info">
              <p>{{ def().text }}</p>
              <p class="dim small">
                Arma: {{ def().weapon }}. Habilidad: {{ def().skills[0].name }}
              </p>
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
            <div class="pick">
              <span>Cuerpo</span>
              @for (b of bodies; track b) {
                <button class="chip" [class.on]="look().body === b" (click)="set({ body: b })">
                  {{ b === 'a' ? 'Ancho' : 'Esbelto' }}
                </button>
              }
            </div>
            <div class="pick">
              <span>Peinado</span>
              @for (h of hairs; track h; let i = $index) {
                <button class="chip" [class.on]="look().hair === i" (click)="set({ hair: i })">
                  {{ h }}
                </button>
              }
            </div>
            @for (row of swatches; track row.key) {
              <div class="pick">
                <span>{{ row.label }}</span>
                @for (c of row.colors; track c; let i = $index) {
                  <button
                    class="dot"
                    [class.on]="look()[row.key] === c"
                    [style.background]="c"
                    (click)="paint(row.key, c)"
                    [attr.aria-label]="row.label + ' ' + (i + 1)"
                  ></button>
                }
              </div>
            }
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
          @if (step()) {
            <button class="btn ghost" (click)="step.set(step() - 1)">Atrás</button>
          }
          <button class="btn grow" [disabled]="step() === 2 && !name().trim()" (click)="next()">
            {{ step() === 2 ? 'Empezar' : 'Continuar' }}
          </button>
        </div>
      </section>
    </div>
  `,
  styles: `
    header {
      position: absolute;
      inset: calc(22px + env(safe-area-inset-top)) 20px auto;
      pointer-events: none;
      text-shadow: 0 2px 10px #000;
    }
    h1 {
      font-size: 2.125rem;
    }
    section {
      position: absolute;
      inset: auto 12px calc(14px + env(safe-area-inset-bottom));
    }
    .classes {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .classes button,
    .chip {
      min-height: 44px;
      border: 1px solid var(--line);
      background: rgba(80, 110, 200, 0.14);
      font: 500 1rem/1 var(--head);
    }
    .classes .on,
    .chip.on {
      background: var(--system);
      color: #06101c;
      border-color: var(--system);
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
    .pick {
      display: flex;
      align-items: center;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
      margin-right: -16px;
      padding: 3px 16px 3px 0;
    }
    .pick > span {
      flex: 0 0 62px;
      color: var(--dim);
      font-size: 0.875rem;
    }
    .chip {
      padding: 0 13px;
      flex: none;
      font-size: 0.9375rem;
    }
    .dot {
      flex: 0 0 36px;
      height: 36px;
      border: 2px solid rgba(255, 255, 255, 0.22);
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
  `,
})
export class Create {
  private readonly game = inject(GameService);
  private readonly router = inject(Router);
  protected readonly classes = CLASS_LIST;
  protected readonly stats = STATS;
  protected readonly bodies = ['a', 'b'] as const;
  protected readonly hairs = ['De punta', 'Largo', 'Corto', 'Coleta', 'Salvaje'];
  protected readonly swatches = [
    { key: 'hairColor', label: 'Pelo', colors: HAIR_COLORS },
    { key: 'skin', label: 'Piel', colors: SKINS },
    { key: 'aura', label: 'Aura', colors: AURAS },
  ] as const;

  protected readonly step = signal(0);
  protected readonly cls = signal<ClassId>('asesino');
  protected readonly name = signal('');
  protected readonly look = signal<Look>({
    body: 'a',
    hair: 0,
    hairColor: HAIR_COLORS[0],
    skin: SKINS[0],
    aura: AURAS[0],
  });
  protected readonly def = computed(() => CLASSES[this.cls()]);
  protected readonly gear = computed(() => starterGear(this.cls()));
  // The name is left out so typing does not rebuild the model.
  protected readonly hero = computed<Hero>(() => ({
    name: '',
    cls: this.cls(),
    look: this.look(),
  }));

  protected set(l: Partial<Look>) {
    this.look.update((v) => ({ ...v, ...l }));
  }
  protected paint(key: 'hairColor' | 'skin' | 'aura', color: string) {
    this.set({ [key]: color });
  }
  protected next() {
    if (this.step() < 2) return this.step.update((s) => s + 1);
    const name = this.name().trim();
    if (!name) return;
    this.game.create({ ...this.hero(), name });
    this.router.navigateByUrl('/');
  }
}
