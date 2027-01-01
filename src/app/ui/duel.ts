import { Component, input } from '@angular/core';
import type { Arena } from '../screens/arena';
import { spellOf } from '../art/spells';
import { ChainView } from './chain';
import { CueKey } from './cue';
import { Icon } from './icon';
import { SkillGlyph } from './skill-glyph';

/** At the top, below the life: breath and, while fighting, mana and the foe. */
@Component({
  selector: 'app-duel-bars',
  imports: [Icon],
  template: `
    @let a = of();
    <div
      class="breath"
      [class.full]="a.breath() >= 1 && !a.duel()"
      [class.spent]="a.winded()"
      [class.low]="a.breath() < 0.15"
    >
      <i [style.transform]="'scaleX(' + a.breath() + ')'"></i>
    </div>
    @if (a.shape(); as s) {
      @let f = a.forms[s.id];
      <p class="row small shape" [style.color]="'color-mix(in srgb, ' + f.color + ' 45%, #fff)'">
        <app-icon name="spirit" [size]="16" /><b>{{ f.name }}</b>
        <span class="bar grow"
          ><i
            [style.background]="f.color"
            [style.transform]="'scaleX(' + a.span().left / a.span().total + ')'"
          ></i
        ></span>
      </p>
    }
    @if (a.reign(); as m) {
      <p class="row small shape" [style.color]="'color-mix(in srgb, ' + m.color + ' 45%, #fff)'">
        <app-icon [name]="m.icon" [size]="16" /><b>{{ m.name }}</b>
        <span class="bar grow"
          ><i
            [style.background]="m.color"
            [style.transform]="'scaleX(' + a.span().left / a.span().total + ')'"
          ></i
        ></span>
      </p>
    }
    @if (a.duel(); as d) {
      <div class="bar mana"><i [style.transform]="'scaleX(' + d.mana / 100 + ')'"></i></div>
      @if (d.trait; as t) {
        <p class="row small trait" [class.hot]="t.hot" [class.over]="t.over" [style.--c]="t.color">
          <b>{{ t.name }}</b>
          @if (t.k !== undefined) {
            <span class="gauge">
              <i [style.transform]="'scaleX(' + t.k + ')'"></i>
              @if (t.cap && t.cap < 1) {
                <u [style.left.%]="t.cap * 100"></u>
              }
            </span>
          }
          <span class="num">{{ t.say }}</span>
        </p>
      }
      @if (d.foe; as f) {
        <div class="foe">
          <p class="row between">
            <b class="impact">{{ f.name }}</b><span class="num small">Nv. {{ f.level }}</span>
          </p>
          <div class="bar foe big" [class.lord]="f.lord">
            <i [style.transform]="'scaleX(' + f.hp + ')'"></i>
          </div>
          <div class="poise" [class.open]="f.open">
            <i [style.transform]="'scaleX(' + (f.open ? 1 : f.poise) + ')'"></i>
          </div>
          <p class="row small">
            @if (f.weak; as w) {
              <span class="hint" [style.color]="'color-mix(in srgb, ' + w.color + ' 50%, #fff)'"
                ><app-icon [name]="w.icon" [size]="16" />Débil a {{ w.name }}</span
              >
            }
            @for (t of f.status; track t.icon) {
              <span class="hint" [style.color]="t.color"
                ><app-icon [name]="t.icon" [size]="16" />{{ t.n > 1 ? 'x' + t.n : '' }}</span
              >
            }
          </p>
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    .bar {
      box-shadow:
        0 0 0 1.5px #05060f,
        0 0 0 2.5px rgba(200, 220, 255, 0.5);
    }
    .hint,
    .num {
      text-shadow:
        0 0 4px #000,
        0 1px 2px #000;
    }
    .hint {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }
    /* Breath: there in a fight, or while it is being used. */
    .breath {
      height: 7px;
      width: 82%;
      margin-top: -3px;
      background: #05060f;
      outline: 1.5px solid rgba(190, 255, 200, 0.5);
      transform: skewX(-24deg);
      transition: opacity 0.4s;
    }
    .breath i {
      display: block;
      height: 100%;
      background: linear-gradient(90deg, #3fae5c, #a6f08a);
      transform-origin: left;
      transition: transform 0.1s linear;
    }
    .breath.full {
      opacity: 0;
    }
    .breath.spent i,
    .breath.low i {
      background: #ff4f6d;
    }
    .breath.low {
      outline-color: #ff9aa8;
    }
    /* How firm the foe stands: empty, it falls open. */
    .poise {
      height: 5px;
      width: 70%;
      background: #05060f;
      outline: 1px solid rgba(255, 224, 122, 0.4);
      transform: skewX(-24deg);
    }
    .poise i {
      display: block;
      height: 100%;
      background: #ffe07a;
      transform-origin: left;
      transition: transform 0.12s linear;
    }
    .poise.open i {
      background: #fff;
      animation: open 0.3s infinite alternate;
    }
    @keyframes open {
      to {
        background: #ffb02e;
      }
    }
    .mana {
      height: 6px;
      width: 78%;
      margin-top: -3px;
    }
    .mana > i {
      background: #6f8dff;
    }
    /* What the gift is doing by itself. */
    .trait {
      gap: 8px;
      color: color-mix(in srgb, var(--c) 45%, #fff);
      text-shadow:
        0 0 4px #000,
        0 1px 2px #000;
    }
    .gauge {
      position: relative;
      flex: 1;
      max-width: 130px;
      height: 8px;
      background: #05060f;
      outline: 1.5px solid color-mix(in srgb, var(--c) 60%, transparent);
      transform: skewX(-24deg);
    }
    .gauge i {
      display: block;
      height: 100%;
      background: var(--c);
      transform-origin: left;
      transition: transform 0.12s linear;
    }
    .gauge u {
      position: absolute;
      top: -3px;
      bottom: -3px;
      width: 2px;
      background: #fff;
    }
    .hot .gauge i {
      background: linear-gradient(90deg, var(--c), #fff);
    }
    .over .gauge i {
      background: #ff4f6d;
    }
    .over .num {
      color: #ff8a9c;
    }
    div.foe:not(.bar) {
      display: grid;
      gap: 5px;
      margin-top: 4px;
    }
    /* Marks where a lord changes its ways. */
    .bar.lord {
      position: relative;
      height: 14px;
    }
    .bar.lord::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        90deg,
        transparent calc(33.3% - 1.5px),
        #fff 0 calc(33.3% + 1.5px),
        transparent 0 calc(66.6% - 1.5px),
        #fff 0 calc(66.6% + 1.5px),
        transparent 0
      );
    }
    .shape {
      gap: 7px;
      color: #bff0ff;
      text-shadow:
        0 0 4px #000,
        0 1px 2px #000;
    }
    .shape .bar {
      height: 6px;
    }
    .shape .bar i {
      background: linear-gradient(90deg, #4fb8ff, #c9f6ff);
    }
    .foe .impact {
      font-size: 1rem;
      line-height: 1.15;
      text-shadow: 2px 2px 0 #8c1230;
    }
  `,
})
export class DuelBars {
  readonly of = input.required<Arena>();
}

/** Around the attack button: jumping, rolling, skills and fixing a foe; and what was won. */
@Component({
  selector: 'app-duel-pad',
  host: { 'data-mute': '' },
  imports: [ChainView, CueKey, Icon, SkillGlyph],
  template: `
    @let a = of();
    @let e = a.evasion();
    <button
      class="move jump"
      (pointerdown)="a.jump()"
      (pointerup)="a.jump(false)"
      (pointercancel)="a.jump(false)"
      (pointerleave)="a.jump(false)"
      [class.on]="sky() && a.aloft()"
    >
      <app-icon name="jump" [size]="26" />
      <span>{{ a.flying() ? 'Subir' : sky() && a.aloft() ? 'Volar' : 'Saltar' }}</span><app-cue
        k="jump"
      />
    </button>
    @if (!a.flying()) {
      <button
        class="move guard"
        [class.on]="a.guarding()"
        [class.urge]="a.brawl()?.stoppable()"
        [disabled]="a.winded()"
        (pointerdown)="a.guard(true)"
        (pointerup)="a.guard(false)"
        (pointercancel)="a.guard(false)"
        (pointerleave)="a.guard(false)"
        aria-label="Cubrirse. Justo antes del golpe, parry"
      >
        <app-icon name="shield" [size]="28" /><span>Cubrir</span><app-cue k="guard" />
      </button>
    }
    @if (a.flying()) {
      <button
        class="move sink"
        (pointerdown)="a.sink(true)"
        (pointerup)="a.sink(false)"
        (pointercancel)="a.sink(false)"
        (pointerleave)="a.sink(false)"
      >
        <app-icon name="jump" [size]="26" /><span>Bajar</span><app-cue k="sink" />
      </button>
    }
    <button
      class="move dash"
      [class.on]="a.running()"
      [class.urge]="a.brawl()?.danger() && !a.brawl()?.stoppable()"
      [disabled]="a.winded()"
      (pointerdown)="a.dodge(true)"
      (pointerup)="a.dodge(false)"
      (pointercancel)="a.dodge(false)"
      (pointerleave)="a.dodge(false)"
      [attr.aria-label]="a.mounted() ? 'Galopar' : e.label + ': ' + e.text"
    >
      <app-icon [name]="a.mounted() ? 'paw' : a.flying() ? 'bolt' : e.icon" [size]="26" />
      <span>{{ a.mounted() ? 'Galope' : a.flying() ? 'Acelerar' : e.label }}</span><app-cue
        k="dodge"
      />
      @if ((a.duel()?.dodgeCd ?? 0) > 0.2 && e.rest > 1) {
        <b class="wait num">{{ secs(a.duel()!.dodgeCd) }}</b>
      }
    </button>
    @if (!a.flying()) {
      <button
        class="move kick"
        [class.ripe]="a.brawl()?.ripe()"
        (pointerdown)="a.hold($event, 'k')"
        (pointerup)="a.unhold()"
        (pointercancel)="a.unhold()"
        (lostpointercapture)="a.unhold()"
        (keydown.enter)="a.strike('k')"
      >
        <app-icon name="kick" [size]="34" /><span>Patada</span><app-cue k="kick" />
      </button>
    }
    <app-chain [of]="a.duel()" />
    @if (!a.shape() && a.rack().length > 1) {
      <div class="rack" [class.open]="a.choosing()">
        @if (a.choosing()) {
          @for (w of a.rack(); track w.c) {
            <button
              class="arm"
              [class.on]="w.on"
              [style.--c]="w.color"
              (click)="a.swap(w.c)"
              [attr.aria-label]="w.arm"
            >
              <app-icon [name]="w.icon" [size]="24" />
            </button>
          }
        }
        @for (w of a.rack(); track w.c) {
          @if (w.on && !a.choosing()) {
            <button
              class="arm"
              [style.--c]="w.color"
              (click)="a.choosing.set(true)"
              [attr.aria-label]="'Cambiar de arma. Llevas ' + w.arm"
            >
              <app-icon [name]="w.icon" [size]="24" />
            </button>
          }
        }
      </div>
    }

    @if (a.flying() ? null : a.duel(); as d) {
      @for (k of a.kit().skills; track k.name; let i = $index) {
        <button
          class="orb"
          [class.one]="!i"
          [class.two]="i"
          [class.ready]="a.brawl()!.ready(k, i, d)"
          [style.--c]="k.color"
          [disabled]="!a.brawl()!.ready(k, i, d)"
          (pointerdown)="a.cast($any(i))"
          [attr.aria-label]="k.name"
        >
          <span class="gem" [style.--k]="a.level() < k.level ? 0 : 1 - d.cd[i] / k.cd">
            <app-glyph [kind]="a.level() < k.level ? 'lock' : spell(k)" />
            @if (d.cd[i] > 0) {
              <b class="wait num">{{ secs(d.cd[i]) }}</b>
            }
            <b class="cost num" [class.short]="d.mana < k.mana">{{
              a.level() < k.level ? 'Nv ' + k.level : k.mana
            }}</b>
          </span>
          <app-cue [k]="i ? 'two' : 'one'" />
        </button>
      }
      @if (!a.shape() && a.kit().art; as k) {
        <button
          class="orb art"
          [class.ready]="a.brawl()!.ready(k, 2, d)"
          [style.--c]="k.color"
          [disabled]="!a.brawl()!.ready(k, 2, d)"
          (pointerdown)="a.cast(2)"
          [attr.aria-label]="'Sellos: ' + k.name"
        >
          <span class="gem" [style.--k]="1 - d.cd[2] / k.cd">
            <app-glyph [kind]="spell(k)" />
            @if (d.cd[2] > 0) {
              <b class="wait num">{{ secs(d.cd[2]) }}</b>
            }
            <b class="cost num" [class.short]="d.mana < k.mana">{{ k.mana }}</b>
          </span>
          <app-cue k="art" />
        </button>
      }
      <button
        class="orb ult"
        [class.ready]="d.ult >= 100"
        [style.--c]="a.ultimate().color"
        [disabled]="d.ult < 100"
        (pointerdown)="a.cast('ult')"
        [attr.aria-label]="a.ultimate().name"
      >
        <span class="gem" [style.--k]="d.ult / 100">
          <app-glyph [kind]="spell(a.ultimate())" />
          @if (d.ult < 100) {
            <b class="cost num">{{ d.ult }}%</b>
          }
        </span>
        <app-cue k="ult" />
      </button>
      <button class="fix" [class.on]="a.brawl()!.locked()" (click)="a.brawl()!.toggle()">
        <i></i><span>{{ a.brawl()!.locked() ? 'Soltar' : 'Fijar' }}</span
        ><app-cue k="lock" />
      </button>
    }
    @if (a.flying() ? null : a.boon(); as g) {
      @let rest = a.duel()?.boonCd ?? 0;
      <button
        class="orb boon"
        [class.ready]="!rest"
        [style.--c]="g.color"
        [disabled]="rest > 0"
        (pointerdown)="a.grace()"
        [attr.aria-label]="g.name"
      >
        <span class="gem" [style.--k]="1 - rest / g.rest">
          <app-icon [name]="g.icon" [size]="26" />
          @if (rest > 0) {
            <b class="cost num">{{ secs(rest) }}</b>
          }
        </span>
        <app-cue k="boon" />
      </button>
    }
    @if (a.gift(); as s) {
      @let t = a.span();
      @let on = !!a.shape() || !!a.reign();
      <button
        class="orb form"
        [class.ready]="!t.rest"
        [style.--c]="s.color"
        [disabled]="t.rest > 0"
        (pointerdown)="a.shift()"
        [attr.aria-label]="on ? 'Volver a ser tú' : 'Transformarte en ' + s.name"
      >
        <span class="gem" [style.--k]="on ? t.left / t.total : 1 - t.rest / t.full">
          @if (!on && s.face) {
            <img [src]="s.face" alt="" />
          } @else {
            <app-icon [name]="on ? 'hunter' : s.icon" [size]="28" />
          }
          @if (on || t.rest) {
            <b class="cost num">{{ secs(on ? t.left : t.rest) }}</b>
          }
        </span>
        <app-cue k="form" />
      </button>
    }
    @if (a.haul(); as l) {
      <div class="haul" role="status">
        <p class="num">
          <span style="color: var(--system)">+{{ l.loot.xp }} XP</span>
          <span style="color: var(--gold)">+{{ l.loot.gold }} oro</span>
          @if (l.loot.essence) {
            <span style="color: #cdb8ff">+{{ l.loot.essence }} esencia</span>
          }
          @if (l.loot.potions) {
            <span style="color: var(--life)">+{{ l.loot.potions }} poción</span>
          }
        </p>
        @for (i of l.loot.items; track i.id) {
          <p>
            <b [style.color]="a.colors[i.rank]">{{ i.name }}</b>
          </p>
        }
        @if (l.overflow) {
          <p class="small">Mochila llena: se convierte en esencia</p>
        }
      </div>
    }
  `,
  styleUrls: ['../screens/combat.css', './duel.css'],
})
export class DuelPad {
  readonly of = input.required<Arena>();
  /** There is a sky to fly in. */
  readonly sky = input(false);
  protected readonly spell = spellOf;
  protected readonly secs = (t: number) => (t < 1 ? t.toFixed(1).replace('.', ',') : Math.ceil(t));
}
