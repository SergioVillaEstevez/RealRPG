import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { spellOf } from '../art/spells';
import { sound } from '../audio/sound';
import { QUIRKS, QuirkId, quirkOf } from '../core/quirks';
import { Icon } from './icon';
import { SkillGlyph } from './skill-glyph';

/** The gifts one can be born with. One chooses, or lets fate do it. */
@Component({
  selector: 'app-quirk-picker',
  imports: [Icon, SkillGlyph],
  template: `
    <div class="gifts" [class.rolling]="rolling()">
      @for (q of all; track q.id) {
        <button
          class="gift"
          [class.on]="value() === q.id"
          [style.--c]="q.color"
          [disabled]="rolling()"
          (click)="picked.emit(q.id)"
          [attr.aria-pressed]="value() === q.id"
          [attr.aria-label]="q.name + ': ' + q.kind"
        >
          <app-icon [name]="q.icon" [size]="26" />
        </button>
      }
    </div>
    @if (now(); as q) {
      <div class="info" [style.--c]="q.color">
        <h2>{{ q.name }}</h2>
        <p class="kind">{{ q.kind }}</p>
        <p>{{ q.text }}</p>
        <p>
          <b>{{ q.trait.name }}.</b> {{ q.trait.text }}
        </p>
        <div class="moves">
          @for (k of q.skills; track k.name) {
            <span [style.--c]="q.color"
              ><app-glyph [kind]="spell(k)" /><b>{{ k.name }}</b></span
            >
          }
        </div>
      </div>
    }
    <button class="cut fate" [disabled]="rolling()" (click)="roll()">
      <app-icon name="star" [size]="20" />{{ rolling() ? 'Despertando…' : 'Que despierte solo' }}
    </button>
  `,
  styles: `
    :host {
      display: grid;
      gap: 10px;
    }
    .gifts {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 5px;
    }
    .gift {
      display: grid;
      place-items: center;
      min-height: 46px;
      color: color-mix(in srgb, var(--c) 60%, #fff);
      background:
        radial-gradient(
          circle at 50% 40%,
          color-mix(in srgb, var(--c) 42%, transparent),
          transparent 70%
        ),
        #0d1026;
      clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
      transition: scale 0.12s;
    }
    .gift.on {
      color: #0b0d1c;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 55%, #fff), var(--c));
    }
    .rolling .gift.on {
      scale: 1.12;
    }
    .info {
      display: grid;
      align-content: start;
      gap: 5px;
      min-height: 230px;
    }
    h2 {
      color: color-mix(in srgb, var(--c) 72%, #fff);
      font-size: 1.375rem;
    }
    .kind {
      margin-top: -4px;
      font: 600 0.9375rem/1.2 var(--head);
    }
    .moves {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 10px;
      margin: 4px 0;
      font-size: 0.875rem;
      line-height: 1.15;
    }
    .moves span {
      display: grid;
      grid-template-columns: 24px 1fr;
      align-items: center;
      gap: 8px;
    }
    .fate {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
    }
    @media (orientation: portrait) and (max-width: 700px) {
      .info {
        min-height: 0;
        height: min(178px, 21dvh);
        overflow: hidden auto;
        overscroll-behavior: contain;
      }
    }
  `,
})
export class QuirkPicker {
  readonly value = input.required<QuirkId>();
  readonly picked = output<QuirkId>();
  protected readonly all = QUIRKS;
  protected readonly spell = spellOf;
  protected readonly now = computed(() => quirkOf({ quirk: this.value() }));
  protected readonly rolling = signal(false);
  private timer?: ReturnType<typeof setTimeout>;
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }
  /** Goes round them, slower each time, until it stops at one. */
  protected roll() {
    this.rolling.set(true);
    const from = this.all.findIndex((q) => q.id === this.value());
    const turns = 13 + Math.floor(Math.random() * this.all.length);
    const next = (i: number) => {
      this.picked.emit(this.all[(from + i) % this.all.length].id);
      sound.fx(i < turns ? 'toque' : 'raro');
      if (i >= turns) return this.rolling.set(false);
      this.timer = setTimeout(() => next(i + 1), 55 + 260 * (i / turns) ** 3);
    };
    next(1);
  }
}
