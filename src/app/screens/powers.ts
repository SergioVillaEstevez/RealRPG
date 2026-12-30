import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { spellOf } from '../art/spells';
import { ARMS, Skill } from '../core/data';
import { GameService } from '../core/game.service';
import {
  artOf,
  artsOf,
  fusionOf,
  NatureId,
  natureOf,
  NATURES,
  scrolls,
  SECOND,
} from '../core/arts';
import { looseTime } from '../core/monarch';
import {
  BODY,
  canStudy,
  handOf,
  learnt,
  LOOSE_LEVEL,
  movesOf,
  pointsFor,
  QuirkId,
  STEP,
  STEPS,
} from '../core/quirks';
import { EVASIONS } from '../core/styles';
import { ComboList } from '../ui/chain';
import { Icon } from '../ui/icon';
import { QuirkPicker } from '../ui/quirk-picker';
import { SkillGlyph } from '../ui/skill-glyph';

/** What one was born with, and what practice makes of it. */
@Component({
  selector: 'app-powers',
  imports: [ComboList, Icon, SkillGlyph, QuirkPicker],
  template: `
    @if (game.save(); as s) {
      <div class="screen page">
        @if (choosing() || !quirk()) {
          <header>
            <h1>{{ quirk() ? 'Otro poder' : 'Despertar' }}</h1>
            <p class="dim">
              {{
                quirk()
                  ? 'Vuelves a empezar de cero: recuperas los puntos de dominio.'
                  : 'Llevas un poder dormido. Al despertarlo empieza tu doble vida.'
              }}
            </p>
          </header>
          <main class="pick win">
            <app-quirk-picker [value]="draft()" (picked)="draft.set($event)" />
            <div class="row">
              <button class="btn ghost" (click)="back()">Volver</button>
              <button class="btn gold grow" (click)="awaken()">Despertar</button>
            </div>
          </main>
        } @else {
          @let q = quirk()!;
          <header [style.--c]="q.color">
            <div class="sigil"><app-icon [name]="q.icon" [size]="44" /></div>
            <div class="grow">
              <h1>{{ q.name }}</h1>
              <p class="kind">{{ q.kind }}</p>
            </div>
            <p class="pts num" [class.some]="points()">
              {{ points() }}
              <span class="small">{{ points() === 1 ? 'punto' : 'puntos' }}</span>
            </p>
          </header>
          <main [style.--c]="q.color">
            <section>
              <h2>Técnicas</h2>
              @for (t of moves(); track t.id) {
                <article [class.asleep]="t.asleep">
                  <span class="gem"><app-glyph [kind]="t.asleep ? 'lock' : t.kind" /></span>
                  <div class="grow">
                    <p class="head">{{ t.skill.name }}</p>
                    <p class="small">{{ t.skill.text }}</p>
                    <p class="small dim">{{ facts(t.skill) }}</p>
                    <div class="foot">
                      <span class="pips" [attr.aria-label]="t.n + ' de ' + steps">
                        @for (p of five; track p) {
                          <i [class.on]="p < t.n"></i>
                        }
                      </span>
                      @if (t.asleep) {
                        <span class="small dim">En el nivel {{ t.skill.level }}</span>
                      } @else if (t.slot !== null) {
                        @for (b of [0, 1]; track b) {
                          <button
                            class="cut key"
                            [class.on]="hand()[b] === t.slot"
                            (click)="game.arrange($any(b), t.slot, hand())"
                            [attr.aria-label]="'Poner en el botón ' + (b + 1)"
                          >
                            {{ b + 1 }}
                          </button>
                        }
                      }
                    </div>
                  </div>
                  @if (!t.asleep) {
                    <button
                      class="more"
                      [disabled]="!t.can"
                      (click)="game.study(t.id)"
                      [attr.aria-label]="'Practicar ' + t.skill.name"
                    >
                      +
                    </button>
                  }
                </article>
              }
            </section>
            <section>
              <h2>Lo que hace solo</h2>
              <article>
                <span class="gem small"><app-icon name="spirit" [size]="26" /></span>
                <div class="grow">
                  <p class="head">{{ q.trait.name }}</p>
                  <p class="small">{{ q.trait.text }}</p>
                </div>
              </article>
              <article [class.asleep]="game.save()!.level < loose">
                <span class="gem small"><app-icon name="flame" [size]="26" /></span>
                <div class="grow">
                  <p class="head">Desatado: {{ q.mode.name }}</p>
                  <p class="small">{{ q.mode.text }}</p>
                  <p class="small dim">
                    @if (s.level < loose) {
                      En el nivel {{ loose }}
                    } @else {
                      Más rápido, un 35% más fuerte y golpeas a los de cerca sin tocarlos durante
                      {{ time() }} s. Al acabar te quedas sin energía.
                    }
                  </p>
                </div>
              </article>
              @if (s.level >= loose && !game.loose()) {
                <button class="btn ghost" (click)="game.unleash()">
                  Usar en vez de tu transformación
                </button>
              }
              <h2 class="gap">Naturaleza y sellos</h2>
              @let own = arts()!;
              <div class="breath">
                @for (n of natures; track n.id) {
                  <button
                    class="nature"
                    [class.a]="own.a === n.id"
                    [class.b]="own.b === n.id"
                    [style.--c]="n.color"
                    (click)="breathe(n.id)"
                    [attr.aria-pressed]="own.a === n.id || own.b === n.id"
                  >
                    <app-icon [name]="n.icon" [size]="26" /><span>{{ n.name }}</span>
                  </button>
                }
              </div>
              <p class="small">
                {{ leaf() }}
                <span class="dim">
                  @if (s.level < second) {
                    A partir del nivel {{ second }} podrás mezclarla con otra.
                  } @else if (!own.b) {
                    Toca otra para aprender una segunda.
                  } @else {
                    Toca una de las tuyas para dejarla, o cualquier otra para cambiar la segunda.
                  }
                </span>
              </p>
              @for (k of scrolls(); track k.id) {
                <article [class.asleep]="k.asleep" [style.--c]="k.art.color">
                  <span class="gem"><app-glyph [kind]="k.asleep ? 'lock' : k.kind" /></span>
                  <div class="grow">
                    <p class="head">
                      {{ k.art.name }} <span class="small from">{{ k.from }}</span>
                    </p>
                    <p class="small">{{ k.art.text }}</p>
                    <p class="small dim">
                      {{ k.asleep ? 'En el nivel ' + k.art.level : facts(k.art) }}
                    </p>
                  </div>
                  @if (!k.asleep) {
                    <button
                      class="cut key"
                      [class.on]="k.on"
                      (click)="game.attune({ hand: k.id })"
                      [attr.aria-label]="'Llevar ' + k.art.name"
                    >
                      {{ k.on ? 'Llevas' : 'Llevar' }}
                    </button>
                  }
                </article>
              }
              @let sg = signs();
              <article>
                <span class="gem small"><app-icon name="scroll" [size]="26" /></span>
                <div class="grow">
                  <p class="head">
                    Práctica de sellos <span class="num dim small">{{ sg.n }} / {{ steps }}</span>
                  </p>
                  <p class="small dim">+10% a tus artes por punto</p>
                </div>
                <button
                  class="more"
                  [disabled]="!sg.can"
                  (click)="game.study('sellos')"
                  aria-label="Practicar los sellos"
                >
                  +
                </button>
              </article>
            </section>
            <section>
              <h2>Combos</h2>
              <app-combos />
            </section>
            <section>
              <h2>Cuerpo</h2>
              @for (b of body(); track b.id) {
                <article>
                  <span class="gem small"><app-icon [name]="b.icon" [size]="26" /></span>
                  <div class="grow">
                    <p class="head">
                      {{ b.name }} <span class="num dim small">{{ b.n }} / {{ b.max }}</span>
                    </p>
                    <p class="small dim">{{ b.text }} por punto</p>
                  </div>
                  <button
                    class="more"
                    [disabled]="!b.can"
                    (click)="game.study(b.id)"
                    [attr.aria-label]="'Entrenar ' + b.name"
                  >
                    +
                  </button>
                </article>
              }
              <article class="text">
                <div class="grow stack">
                  <p>
                    <b>{{ evasion().label }}.</b> {{ evasion().text }}
                  </p>
                  <p><b>En casa.</b> {{ q.home }}</p>
                  <p><b>Su precio.</b> {{ q.price }}</p>
                </div>
              </article>
              <div class="row">
                <button class="btn ghost grow" (click)="another()">Cambiar de poder</button>
                @if (armed) {
                  <button class="btn ghost grow" (click)="arms()">Luchar con armas</button>
                }
              </div>
            </section>
          </main>
        }
      </div>
    }
  `,
  styles: `
    .page {
      overflow: hidden auto;
      overscroll-behavior: contain;
      padding: calc(14px + env(safe-area-inset-top)) max(16px, var(--right, 0px))
        calc(var(--nav) + 16px) max(16px, var(--left, 0px));
      background: radial-gradient(80% 50% at 50% 0, #2b2160, transparent 75%), var(--void);
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 14px;
      margin-bottom: 14px;
    }
    h1 {
      font-size: min(1.75rem, 7vw);
    }
    h2 {
      margin-bottom: 8px;
    }
    .kind {
      color: color-mix(in srgb, var(--c) 60%, #fff);
      font: 600 1rem/1.2 var(--head);
    }
    .sigil {
      display: grid;
      place-items: center;
      width: 74px;
      height: 74px;
      color: #fff;
      background: radial-gradient(
        circle at 50% 40%,
        var(--c),
        color-mix(in srgb, var(--c) 30%, #05060f) 75%
      );
      clip-path: polygon(50% 0, 94% 25%, 94% 75%, 50% 100%, 6% 75%, 6% 25%);
    }
    .pts {
      font: 400 1.5rem/1.1 var(--impact);
      color: var(--dim);
    }
    .pts.some {
      color: var(--gold);
    }
    main:not(.pick) {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 18px;
    }
    .pick {
      display: grid;
      gap: 14px;
      max-width: 620px;
      padding: 16px;
    }
    section {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
      align-content: start;
    }
    article {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: linear-gradient(100deg, color-mix(in srgb, var(--c) 20%, #0d1026), #10132c 60%);
      clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%);
    }
    article.text {
      background: #10132c;
      padding-inline: 20px;
    }
    h2.gap {
      margin-top: 8px;
    }
    .breath {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
    }
    .nature {
      position: relative;
      display: grid;
      place-items: center;
      gap: 2px;
      min-height: 62px;
      font: 600 0.8125rem/1 var(--head);
      color: color-mix(in srgb, var(--c) 55%, #fff);
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 24%, #0d1026), #0d1026);
      clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
    }
    .nature.a,
    .nature.b {
      color: #0b0d1c;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 50%, #fff), var(--c));
    }
    .from {
      color: color-mix(in srgb, var(--c) 60%, #fff);
    }
    .asleep {
      filter: grayscale(0.8) brightness(0.75);
    }
    .gem {
      flex: 0 0 46px;
      display: grid;
      place-items: center;
      color: color-mix(in srgb, var(--c) 60%, #fff);
    }
    .gem app-glyph {
      width: 44px;
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      margin-top: 6px;
    }
    .pips {
      display: flex;
      gap: 4px;
      margin-right: 6px;
    }
    .pips i {
      width: 13px;
      height: 7px;
      background: #2a3158;
      transform: skewX(-24deg);
    }
    .pips i.on {
      background: var(--c);
      box-shadow: 0 0 6px var(--c);
    }
    .key {
      min-width: 44px;
      min-height: 36px;
      padding: 0 10px;
    }
    .more {
      flex: 0 0 46px;
      height: 46px;
      font: 400 1.75rem/1 var(--impact);
      color: #0b0d1c;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 50%, #fff), var(--c));
      clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
    }
    .more:disabled {
      color: #6d77a5;
      background: #1c2244;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      main:not(.pick) {
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      }
    }
  `,
})
export class Powers {
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  protected readonly quirk = this.game.quirk;
  protected readonly choosing = signal(false);
  protected readonly draft = signal<QuirkId>(this.quirk()?.id ?? 'titan');
  protected readonly steps = STEPS;
  protected readonly armed = ARMS;
  protected readonly five = Array.from({ length: STEPS }, (_, i) => i);
  protected readonly points = computed(() => {
    const s = this.game.save()!;
    return pointsFor(s.level, s.mastery);
  });
  protected readonly hand = computed(() => handOf(this.game.save()!));
  protected readonly evasion = computed(() => EVASIONS[this.quirk()!.dodge]);
  protected readonly moves = computed(() => {
    const [s, q] = [this.game.save()!, this.quirk()!];
    const all = [0, 1, 2, 3].map((i) => {
      const [skill] = movesOf({ ...s, moves: [i, i ? 0 : 1] }).skills;
      return { id: 't' + i, slot: i as number | null, skill };
    });
    all.push({ id: 'ult', slot: null, skill: movesOf(s).ultimate });
    return all.map((t) => ({
      ...t,
      kind: spellOf(t.skill),
      n: learnt(s.mastery, t.id),
      asleep: s.level < t.skill.level,
      can: canStudy(q, s.level, s.mastery, t.id),
    }));
  });
  protected readonly loose = LOOSE_LEVEL;
  protected readonly second = SECOND;
  protected readonly natures = NATURES;
  protected readonly time = computed(() => looseTime(this.game.save()!.level));
  protected readonly arts = computed(() => artsOf(this.game.save()!));
  protected readonly leaf = computed(() => {
    const { a, b } = this.arts()!;
    const both = fusionOf(a, b);
    return both ? `Las dos juntas dan ${both.name.toLowerCase()}.` : natureOf(a)!.leaf;
  });
  protected readonly scrolls = computed(() => {
    const s = this.game.save()!;
    const now = artOf(s)?.name;
    return scrolls(s).map((k) => ({
      ...k,
      kind: spellOf(k.art),
      asleep: s.level < k.art.level,
      on: k.art.name === now,
    }));
  });
  protected readonly signs = computed(() => {
    const s = this.game.save()!;
    return {
      n: learnt(s.mastery, 'sellos'),
      can: canStudy(this.quirk()!, s.level, s.mastery, 'sellos'),
    };
  });
  /** One's own is let go, and another one takes the free place. */
  protected breathe(id: NatureId) {
    const { a, b } = this.arts()!;
    if (this.game.save()!.level < SECOND) return this.game.attune({ a: id, b: undefined });
    if (id === b) return this.game.attune({ b: undefined });
    if (id === a) return b ? this.game.attune({ a: b, b: undefined }) : undefined;
    return this.game.attune({ b: id });
  }
  protected readonly body = computed(() => {
    const [s, q] = [this.game.save()!, this.quirk()!];
    return BODY.map((b) => ({
      ...b,
      n: learnt(s.mastery, b.id),
      can: canStudy(q, s.level, s.mastery, b.id),
    }));
  });
  protected facts(k: Skill) {
    return [
      k.mult && `${Math.round(k.mult * 100)}% de daño${k.hits > 1 ? ` en ${k.hits} golpes` : ''}`,
      k.shield && `escudo del ${Math.round(k.shield * 100)}%`,
      k.heal && `cura el ${Math.round(k.heal * 100)}%`,
      k.stun && `aturde ${k.stun.toLocaleString('es')} s`,
      k.ember && `arde ${k.ember} s`,
      k.clones && `${k.clones} clones`,
      k.cd ? `espera ${k.cd} s, energía ${k.mana}` : 'con la barra llena',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  protected readonly step = STEP;
  protected another() {
    this.draft.set(this.quirk()!.id);
    this.choosing.set(true);
  }
  protected back() {
    if (this.quirk()) this.choosing.set(false);
    else history.back();
  }
  protected awaken() {
    this.game.awaken(this.draft());
    this.choosing.set(false);
    // From the tree of the weapons one comes to the page of the gift.
    if (this.router.url.startsWith('/poderes')) void this.router.navigateByUrl('/habilidades');
  }
  protected arms() {
    this.game.rearm();
    this.game.notify('Vuelves a luchar con armas. Tu poder te espera en Habilidades');
    if (/^\/(habilidades|poderes)/.test(this.router.url)) void this.router.navigateByUrl('/equipo');
  }
}
