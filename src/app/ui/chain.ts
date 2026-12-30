import { Component, computed, inject, input } from '@angular/core';
import type { Hud } from '../screens/brawl';
import { Combo, COMBOS, FEATS_OF, Limb } from '../core/strings';
import { Controls } from './controls';
import { Icon } from './icon';

/** One press of a string: the button of the gamepad, or the fist and the foot. */
@Component({
  selector: 'app-limb',
  imports: [Icon],
  template: `
    @if (controls.device() === 'pad') {
      <b aria-hidden="true">{{ controls.name(of() === 'p' ? 'hit' : 'kick') }}</b>
    } @else {
      <app-icon [name]="of() === 'p' ? 'fist' : 'kick'" [size]="20" />
    }
  `,
  host: { '[class.k]': "of() === 'k'", role: 'img', '[attr.aria-label]': 'name()' },
  styles: `
    :host {
      flex: none;
      width: 32px;
      height: 32px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      color: #251602;
      background: #ffb84d;
      box-shadow: 0 0 0 2px #05060f;
    }
    :host(.k) {
      color: #04202c;
      background: #5ad1ff;
    }
    b {
      font: 800 1.625rem/1 var(--head);
    }
  `,
})
export class LimbKey {
  protected readonly controls = inject(Controls);
  readonly of = input.required<Limb>();
  protected readonly name = computed(() => (this.of() === 'p' ? 'Puño' : 'Patada'));
}

/** The string as it is being given, what one more press would bring, and the blows in a row. */
@Component({
  selector: 'app-chain',
  imports: [LimbKey],
  template: `
    @let h = of();
    @if (h?.chain; as c) {
      <div class="chain" aria-hidden="true">
        <p class="row">
          @for (l of c.path.split(''); track $index) {
            <app-limb class="pop" [of]="$any(l)" />
          }
        </p>
        @if (c.done; as d) {
          @for (n of [c.nth]; track n) {
            <p class="impact name">{{ d.name }}</p>
          }
        } @else {
          @for (n of c.next; track n.limb) {
            <p class="row next">
              <app-limb [of]="n.limb" /><span>{{ n.combo.name }}</span>
            </p>
          }
        }
      </div>
    }
    @if ((h?.hits ?? 0) > 2) {
      <p class="hits impact" aria-hidden="true">
        @for (n of [h!.hits]; track n) {
          <b class="num">{{ n }}</b>
        }
        golpes
      </p>
    }
  `,
  styles: `
    .chain {
      position: absolute;
      left: calc(16px + env(safe-area-inset-left));
      top: 34%;
      display: grid;
      gap: 7px;
      pointer-events: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .pop:last-child {
      animation: pop 0.16s ease-out;
    }
    .next {
      opacity: 0.85;
      font: 600 0.875rem/1 var(--head);
      text-shadow:
        0 0 4px #000,
        0 1px 2px #000;
    }
    .next app-limb {
      scale: 0.75;
      transform-origin: left;
    }
    .name {
      font-size: 1.75rem;
      line-height: 1;
      color: #fff;
      text-shadow:
        2px 2px 0 #c4521a,
        0 0 10px rgba(0, 0, 0, 0.7);
      animation: slam 0.2s ease-out;
    }
    .hits {
      position: absolute;
      right: calc(18px + env(safe-area-inset-right));
      top: 30%;
      font-size: 1.125rem;
      line-height: 1;
      text-align: right;
      text-shadow:
        2px 2px 0 #14203c,
        0 0 8px rgba(0, 0, 0, 0.7);
      pointer-events: none;
    }
    .hits b {
      display: block;
      font-size: 2.75rem;
      color: #ffd257;
      animation: slam 0.14s ease-out;
    }
    @keyframes pop {
      from {
        scale: 1.6;
      }
    }
    @keyframes slam {
      from {
        transform: scale(1.7);
        opacity: 0;
      }
    }
    @media (max-height: 520px) and (orientation: landscape) {
      .hits {
        top: 84px;
        right: calc(112px + env(safe-area-inset-right));
      }
      .chain {
        top: 40%;
        left: calc(26px + env(safe-area-inset-left));
      }
      .hits {
        top: 24%;
      }
    }
  `,
})
export class ChainView {
  readonly of = input.required<Hud | null>();
}

/** All the strings, to learn them. */
@Component({
  selector: 'app-combos',
  imports: [LimbKey],
  template: `
    @for (c of all; track c.path) {
      <article>
        <p class="keys">
          @for (l of c.path.split(''); track $index) {
            <app-limb [of]="$any(l)" />
          }
        </p>
        <div>
          <b>{{ c.name }}</b>
          <p class="dim small">{{ c.text }}</p>
          <p class="small feat">{{ does(c) }}</p>
        </div>
      </article>
    }
    <ul class="small">
      <li><b>Mantén</b> puño o patada: golpe cargado que rompe la postura.</li>
      <li><b>Corriendo</b>: puñetazo en salto o patada voladora.</li>
      <li><b>En el aire</b>: caes con los dos puños o con el talón.</li>
      <li>
        <b>Cubrirse</b> para casi todo, pero cansa. Si subes los brazos justo antes del golpe, haces
        un parry y el rival queda abierto.
      </li>
      <li>
        <b>Contragolpe</b>: tras parar un golpe, contesta enseguida; pega más y corta el suyo.
      </li>
      <li><b>Rompe guardia</b>: ese no lo pares, esquívalo.</li>
      <li><b>Contra una guardia</b>, patadas. Tres puños seguidos y te frenan.</li>
      <li><b>Sin aliento</b> los golpes salen lentos y flojos: respira entre combos.</li>
      <li><b>Esquivar</b> corta cualquier golpe, y el combo sigue por donde iba.</li>
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    article {
      display: grid;
      grid-template-columns: 154px 1fr;
      gap: 12px;
      align-items: center;
      padding-bottom: 12px;
      border-bottom: 1px solid rgba(200, 220, 255, 0.16);
    }
    .keys {
      display: flex;
      gap: 6px;
    }
    .feat {
      color: #ffd98a;
    }
    ul {
      display: grid;
      gap: 6px;
      padding-left: 18px;
    }
  `,
})
export class ComboList {
  protected readonly all = COMBOS;
  protected readonly does = (c: Combo) => FEATS_OF[c.feat] + '.';
}
