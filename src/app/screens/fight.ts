import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { battle, landing, POWER, spellSound, SWING } from '../audio/match';
import { sound } from '../audio/sound';
import { Router } from '@angular/router';
import { Vector3 } from 'three';
import { Actor } from '../art/actor';
import { bound } from '../art/bound';
import { buildHunter } from '../art/hunter';
import { buildMonster } from '../art/monsters';
import { bringMonsters } from '../art/sculpt';
import { snapshot } from '../art/snapshot';
import { arrow, double, echo, vanish } from '../art/doubles';
import { castSpell, hurl, POSE, spellOf, warmUp } from '../art/spells';
import { Stage } from '../art/stage';
import { elemental } from '../art/strike';
import { edgeTrail } from '../art/tools';
import { Combat, CombatEvent } from '../core/combat';
import { CLASSES, RANK_COLORS, RANKS } from '../core/data';
import { AFFINITY, blowColor, ELEMENTS } from '../core/elements';
import { monarchOf } from '../core/monarch';
import { kitOf } from '../core/skills';
import { comboAt, Limb } from '../core/strings';
import { Evasion, EVASIONS, holdOf, STYLES } from '../core/styles';
import { GameService } from '../core/game.service';
import { GeoService } from '../core/geo.service';
import { bindChance, prey, TRIES } from '../core/specs';
import { Encounter, Loot, Shadow, Save } from '../core/models';
import { derive, rewards } from '../core/rules';
import { randomSeed } from '../core/rng';
import { zoneAt } from '../core/world';
import { Icon } from '../ui/icon';
import { SkillGlyph } from '../ui/skill-glyph';
import { LootList } from '../ui/loot-list';

const FOE = new Vector3(0.4, 0, -2.3);
/** Length of the ultimate's close-up, in seconds. */
const CUT = 0.85;
const SEATS = [
  new Vector3(-0.5, 0, 1.2),
  new Vector3(1.6, 0, -0.5),
  new Vector3(-1.3, 0, -0.4),
  new Vector3(1.3, 0, 0.75),
];

/** Where the creatures of the player stand. */
const DENS = [new Vector3(0.75, 0, 0.75), new Vector3(1.6, 0, -0.75), new Vector3(-1.5, 0, -0.5)];

@Component({
  selector: 'app-fight',
  imports: [Icon, LootList, SkillGlyph],
  template: `
    <div class="screen">
      <div class="scene"><canvas #c></canvas></div>
      <div class="hurt" [class.on]="pain()"></div>
      <div #numbers class="numbers" aria-hidden="true"></div>

      <header>
        <div class="row between">
          <h2 class="clip grow">{{ h().foe }}</h2>
          <span class="num dim">Nv. {{ h().foeLevel }}</span>
          <span class="rank" [style.--rc]="color">{{ rank }}</span>
        </div>
        <div class="bar foe big"><i [style.transform]="'scaleX(' + h().foeHp + ')'"></i></div>
        <div class="row between small">
          <span class="dim">{{
            total > 1 ? 'Enemigo ' + (h().index + 1) + ' de ' + total : label
          }}</span>
          @if (!result() && !over()) {
            <button class="flee" (click)="flee()">Retirarse</button>
          }
        </div>
        <div class="row tags small">
          @if (h().weak; as w) {
            <span [style.color]="w.color"
              ><app-icon [name]="w.icon" [size]="16" />Débil a {{ w.name }}</span
            >
          }
          @for (t of h().status; track t.icon) {
            <span class="on" [style.--c]="t.color"
              ><app-icon [name]="t.icon" [size]="16" />{{ t.status
              }}{{ t.n > 1 ? ' x' + t.n : '' }}</span
            >
          }
        </div>
      </header>

      @if (h().windup > 0) {
        <div class="warn" [class.heavy]="h().heavy" [class.now]="h().windupLeft < 0.34">
          <p class="impact">{{ h().heavy ? 'Golpe brutal' : 'Va a atacar' }}</p>
          <div class="bar"><i [style.transform]="'scaleX(' + (1 - h().windup) + ')'"></i></div>
        </div>
      }
      @if (banner(); as b) {
        <p class="banner impact" [style.--c]="b.color">{{ b.text }}</p>
      }

      <div class="cutin" [class.on]="cut()" [style.--c]="cut()?.color" aria-hidden="true">
        <div class="band">
          <i class="speed"></i>
          @if (faces().eyes; as face) {
            <img class="face" [src]="face" alt="" />
          }
        </div>
        <p class="impact">{{ cut()?.text }}</p>
      </div>
      @if (versus(); as r) {
        <div class="vs" (click)="versus.set(undefined)">
          <div class="half foe" [style.--c]="r.hero.look.aura">
            <i class="speed"></i>
            <img class="face" [src]="faces().foe" alt="" />
            <p class="impact">{{ r.hero.name }}</p>
          </div>
          <div class="half mine" [style.--c]="me.hero.look.aura">
            <i class="speed"></i>
            <img class="face" [src]="faces().me" alt="" />
            <p class="impact">{{ me.hero.name }}</p>
          </div>
          <b class="impact">VS</b>
        </div>
      }

      @if (allies.length) {
        <ul class="party">
          @for (a of allies; track $index) {
            <li [class.down]="!h().party[$index + 1]">
              <span class="small">{{ a.name }}</span>
              <div class="bar hp">
                <i [style.transform]="'scaleX(' + h().party[$index + 1] + ')'"></i>
              </div>
            </li>
          }
        </ul>
      }

      @if (soul(); as t) {
        <div class="soul" [style.--c]="ultimate.color">
          <p class="impact">{{ t.s.name }}</p>
          <p>
            {{ shadowy ? 'Su sombra sigue aquí.' : 'Aún respira.' }}
            {{ t.left === 1 ? 'Queda 1 intento.' : 'Quedan ' + t.left + ' intentos.' }}
          </p>
          <button class="btn block rise" [disabled]="t.busy" (click)="arise()">
            {{ shadowy ? '¡Levántate!' : 'Domar' }}
          </button>
          <button class="btn ghost block" [disabled]="t.busy" (click)="forget()">Dejarlo ir</button>
        </div>
      } @else if (!result() && !over()) {
        <footer>
          <div class="me">
            <p class="row between num">
              <span
                >{{ h().hp }}
                @if (h().shield) {
                  <span style="color: var(--system)"> +{{ h().shield }}</span>
                }</span
              ><span style="color: #9db4ff">{{ h().mana }}</span>
            </p>
            <div class="bar hp"><i [style.transform]="'scaleX(' + h().party[0] + ')'"></i></div>
            <div class="bar mana"><i [style.transform]="'scaleX(' + h().mana / 100 + ')'"></i></div>
          </div>
          <div class="pad" data-mute>
            <button
              class="orb potion"
              [disabled]="!h().potions || h().potionCd > 0"
              (pointerdown)="fight.drink()"
              aria-label="Beber poción"
            >
              <span class="gem" [style.--k]="1 - h().potionCd / 6">
                <app-glyph kind="potion" />
                @if (h().potionCd > 0) {
                  <b class="wait num">{{ secs(h().potionCd) }}</b>
                }
                <b class="cost num">{{ h().potions }}</b>
              </span>
              <span class="tag">Poción</span>
            </button>
            @for (s of kit.skills; track s.name; let i = $index) {
              <button
                class="orb"
                [class.ready]="level >= s.level && h().cd[i] <= 0 && h().mana >= s.mana"
                [style.--c]="s.color"
                [disabled]="level < s.level || h().cd[i] > 0 || h().mana < s.mana"
                (pointerdown)="fight.cast($any(i))"
              >
                <span class="gem" [style.--k]="level < s.level ? 0 : 1 - h().cd[i] / s.cd">
                  <app-glyph [kind]="level < s.level ? 'lock' : spell(s)" />
                  @if (h().cd[i] > 0) {
                    <b class="wait num">{{ secs(h().cd[i]) }}</b>
                  }
                  @if (level >= s.level) {
                    <b class="cost num" [class.short]="h().mana < s.mana">{{ s.mana }}</b>
                  }
                </span>
                <span class="tag">{{ level < s.level ? 'Nivel ' + s.level : s.name }}</span>
              </button>
            }
            <button
              class="orb ult"
              [class.ready]="h().ult >= 100"
              [style.--c]="ultimate.color"
              [disabled]="h().ult < 100"
              (pointerdown)="fight.cast('ult')"
            >
              <span class="gem" [style.--k]="h().ult / 100">
                <app-glyph [kind]="spell(ultimate)" />
                @if (h().ult < 100) {
                  <b class="cost num">{{ percent(h().ult) }}%</b>
                }
              </span>
              <span class="tag">{{ ultimate.name }}</span>
            </button>
            <button
              class="act dodge"
              [class.urge]="h().windup > 0 && h().windupLeft < 0.34"
              [disabled]="h().dodgeCd > 0"
              (pointerdown)="fight.dodge()"
            >
              <app-icon [name]="evasion.icon" [size]="26" /><span>{{ evasion.label }}</span>
            </button>
            @for (l of limbs; track l.of) {
              <button
                class="act hit"
                [class.leg]="l.of === 'k'"
                (pointerdown)="hold($event, l.of)"
                (pointerup)="holding = null"
                (pointercancel)="holding = null"
                (lostpointercapture)="holding = null"
                (keydown.enter)="fight.attack(l.of)"
                (keydown.space)="fight.attack(l.of)"
              >
                <app-icon [name]="l.icon" [size]="34" /><span>{{ l.name }}</span>
              </button>
            }
          </div>
        </footer>
      }

      @if (result(); as r) {
        <div class="end">
          <i
            class="rush"
            [style.color]="r.win ? 'rgba(120,200,255,.42)' : 'rgba(255,70,100,.42)'"
          ></i>
          <span class="kanji" aria-hidden="true">{{ r.win ? '勝利' : '敗北' }}</span>
          <div class="win stack" role="dialog">
            <h1 [style.--violet]="r.win ? '#2a7dff' : '#d81f45'">
              {{ r.win ? (enc.kind === 'incursion' ? 'Grieta cerrada' : 'Victoria') : 'Has caído' }}
            </h1>
            @if (r.loot; as l) {
              <app-loot [loot]="l" />
              @if (r.overflow) {
                <p class="dim small">Mochila llena: lo que no cabía se ha convertido en esencia.</p>
              }
            } @else {
              <p>
                Pierdes un 5% de tu oro. Cúrate en una taberna, mejora tu equipo en el herrero y
                vuelve.
              </p>
              <p class="dim">
                Pulsa Esquivar justo antes del golpe: evitas el daño y tu siguiente ataque es
                crítico.
              </p>
            }
            <button class="btn block" (click)="leave()">Volver al mapa</button>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './combat.css',
  styles: `
    .soul {
      position: absolute;
      inset: auto 0 0;
      display: grid;
      gap: 10px;
      padding: 70px 24px calc(26px + env(safe-area-inset-bottom));
      text-align: center;
      background: linear-gradient(0deg, rgba(5, 5, 14, 0.96) 60%, transparent);
    }
    .soul .impact {
      font-size: 1.5rem;
      color: var(--c);
    }
    .rise {
      --b: var(--c);
      --b2: color-mix(in srgb, var(--c) 55%, #0b0d1c);
      min-height: 64px;
      font: 400 1.5rem/1 var(--impact);
    }
    .end {
      isolation: isolate;
      overflow: hidden;
    }
    .end .kanji {
      top: 4%;
      font-size: 9rem;
      white-space: nowrap;
      opacity: 0.35;
    }
    header h2 {
      font: 400 1.1875rem/1.2 var(--impact);
      transform: skewX(-8deg);
      transform-origin: left bottom;
      text-shadow: 2px 2px 0 #8c1230;
    }
    .numbers,
    .hurt {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .hurt {
      box-shadow: inset 0 0 90px 24px var(--blood);
      opacity: 0;
      transition: opacity 0.35s;
    }
    .hurt.on {
      opacity: 0.75;
      transition: none;
    }
    header {
      position: absolute;
      inset: 0 0 auto;
      padding: calc(14px + env(safe-area-inset-top)) 16px 24px;
      background: linear-gradient(180deg, rgba(7, 7, 15, 0.9), transparent);
    }
    .tags {
      gap: 6px 12px;
      flex-wrap: wrap;
      min-height: 24px;
    }
    .tags span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .tags .on {
      padding: 2px 8px;
      color: #0a0b18;
      background: var(--c);
      font-weight: 600;
    }
    .big {
      height: 13px;
      margin: 8px 0 2px;
    }
    .flee {
      min-height: 44px;
      padding: 0 4px;
      color: var(--dim);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .warn {
      position: absolute;
      top: 24%;
      left: 50%;
      width: 190px;
      margin-left: -95px;
      text-align: center;
      color: var(--gold);
      pointer-events: none;
      text-shadow: 0 0 8px #000;
    }
    .warn .bar > i {
      background: currentColor;
      transition: none;
    }
    .warn.heavy {
      color: var(--blood);
      font-size: 1.25rem;
    }
    .warn.now {
      color: #fff;
    }
    .banner {
      position: absolute;
      top: 33%;
      left: 0;
      right: 0;
      text-align: center;
      font-size: 1.75rem;
      line-height: 1.1;
      padding: 14px 24px;
      color: #fff;
      -webkit-text-stroke: 6px #07070f;
      paint-order: stroke fill;
      background: linear-gradient(
        90deg,
        transparent,
        color-mix(in srgb, var(--c) 78%, transparent) 25% 75%,
        transparent
      );
      clip-path: polygon(0 22%, 100% 0, 100% 78%, 0 100%);
      pointer-events: none;
      animation: slam 0.25s;
    }
    @keyframes slam {
      from {
        transform: scale(1.8);
        opacity: 0;
      }
    }
    .speed {
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        2deg,
        transparent 0 9px,
        rgba(255, 255, 255, 0.28) 10px 11px,
        transparent 13px 22px,
        rgba(255, 255, 255, 0.14) 23px 27px
      );
      background-size: 100% 200%;
    }
    .cutin {
      position: absolute;
      inset: 0;
      z-index: 15;
      visibility: hidden;
      pointer-events: none;
      background: rgba(5, 5, 14, 0.62);
    }
    .cutin.on {
      visibility: visible;
    }
    .band {
      position: absolute;
      left: 0;
      right: 0;
      top: 27%;
      height: min(46vw, 240px);
      overflow: hidden;
      background: linear-gradient(90deg, #07070f, var(--c) 45%, #07070f);
      clip-path: polygon(0 16%, 100% 0, 100% 84%, 0 100%);
    }
    .band .face {
      position: absolute;
      left: 50%;
      top: 50%;
      width: max(116%, 580px);
      max-width: 640px;
      translate: -50% -50%;
    }
    .cutin.on .band {
      animation: cut-open 0.16s ease-out;
    }
    .cutin.on .face {
      animation: rush-in 0.9s cubic-bezier(0.1, 0.9, 0.3, 1);
    }
    .cutin p {
      position: absolute;
      left: 0;
      right: 0;
      top: calc(27% + min(46vw, 240px) - 26px);
      padding: 0 16px;
      text-align: center;
      font-size: 2rem;
      line-height: 1.1;
      color: #fff;
      -webkit-text-stroke: 7px #07070f;
      paint-order: stroke fill;
      transform: rotate(-4deg);
    }
    .cutin.on p {
      animation: slam 0.25s;
    }
    @keyframes cut-open {
      from {
        transform: scaleY(0);
      }
    }
    @keyframes rush-in {
      from {
        transform: translateX(60%);
      }
    }
    .vs {
      position: absolute;
      inset: 0;
      z-index: 30;
      background: #07070f;
      overflow: hidden;
    }
    .half {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: radial-gradient(circle at 50% 50%, var(--c), #0b0a1a 78%);
    }
    .half.foe {
      clip-path: polygon(0 0, 100% 0, 100% 43%, 0 56%);
      animation: from-right 0.3s ease-out;
    }
    .half.mine {
      clip-path: polygon(0 57%, 100% 44%, 100% 100%, 0 100%);
      animation: from-left 0.3s ease-out;
    }
    .half .face {
      position: absolute;
      width: min(112%, 58dvh);
    }
    .half.foe .face {
      right: -8%;
      top: 6%;
    }
    .half.mine .face {
      left: -8%;
      top: 48%;
    }
    .half p {
      position: absolute;
      font-size: 1.75rem;
      -webkit-text-stroke: 7px #07070f;
      paint-order: stroke fill;
    }
    .half.foe p {
      left: 18px;
      top: 40%;
    }
    .half.mine p {
      right: 18px;
      bottom: calc(26px + env(safe-area-inset-bottom));
    }
    .vs b {
      position: absolute;
      left: 50%;
      top: 50%;
      translate: -50% -50%;
      font-size: 5rem;
      line-height: 1;
      color: var(--gold);
      -webkit-text-stroke: 12px #07070f;
      paint-order: stroke fill;
      transform: rotate(-7deg);
      animation: slam 0.3s 0.15s backwards;
    }
    @keyframes from-right {
      from {
        transform: translateX(100%);
      }
    }
    @keyframes from-left {
      from {
        transform: translateX(-100%);
      }
    }
    .party {
      list-style: none;
      position: absolute;
      left: 14px;
      top: calc(150px + env(safe-area-inset-top));
      margin: 0;
      padding: 0;
      width: 92px;
      display: grid;
      gap: 6px;
      text-shadow: 0 1px 3px #000;
    }
    .party .bar {
      height: 5px;
    }
    .down {
      opacity: 0.4;
    }
    footer {
      position: absolute;
      inset: auto 0 0;
      padding: 46px 14px calc(14px + env(safe-area-inset-bottom));
      background: linear-gradient(0deg, rgba(7, 7, 15, 0.94) 55%, transparent);
    }
    .me .bar {
      margin-top: 4px;
    }
    .me .hp {
      height: 11px;
    }
    .me .mana {
      height: 6px;
    }
    .mana > i {
      background: #6f8dff;
    }
    .pad {
      margin-top: 12px;
      display: grid;
      gap: 10px 3px;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      grid-template-rows: auto 84px;
      grid-template-areas:
        '. . . . . . . . . . . .'
        'd d d k k k k h h h h h';
    }
    /* Potion, the two skills and the last one, in a row. */
    .pad > .orb {
      grid-column: span 3;
    }
    .act {
      --c: var(--system);
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      --k: 10px;
      padding: 4px 12px;
      background: var(--c);
      clip-path: polygon(var(--k) 0, 100% 0, calc(100% - var(--k)) 100%, 0 100%);
      isolation: isolate;
      color: var(--ink);
      font: 500 0.875rem/1.05 var(--head);
      touch-action: none;
    }
    .act > * {
      position: relative;
    }
    .act::before {
      content: '';
      position: absolute;
      inset: 2.5px;
      z-index: -1;
      background:
        linear-gradient(
          112deg,
          transparent 66%,
          rgba(255, 255, 255, 0.13) 66.5% 76%,
          transparent 76.5%
        ),
        linear-gradient(
          180deg,
          color-mix(in srgb, var(--c) 48%, #0b0d1c),
          color-mix(in srgb, var(--c) 14%, #0b0d1c)
        );
      clip-path: polygon(calc(var(--k) - 1px) 0, 100% 0, calc(100% - var(--k) + 1px) 100%, 0 100%);
    }
    .act:active:not(:disabled) {
      filter: brightness(1.5);
    }
    .act:disabled {
      color: #98a2c6;
      background: #333c66;
    }
    .act app-icon {
      color: var(--c);
    }
    .act:disabled app-icon {
      color: #69739a;
    }
    .potion {
      --c: var(--life);
    }
    .dodge {
      grid-area: d;
      --c: #9fe0ff;
      --k: 14px;
      font-size: 1.0625rem;
      font-weight: 700;
    }
    .dodge.urge {
      color: #06101c;
    }
    .dodge.urge::before {
      background: #fff;
    }
    .dodge.urge app-icon {
      color: #06101c;
    }
    .hit {
      grid-area: h;
      --c: var(--blood);
      --k: 14px;
      font: 400 1.1875rem/1.05 var(--impact);
    }
    .hit::before {
      background:
        linear-gradient(
          112deg,
          transparent 66%,
          rgba(255, 255, 255, 0.28) 66.5% 74%,
          transparent 74.5%
        ),
        linear-gradient(180deg, #ff5c78, #a8122f);
    }
    .hit.leg {
      grid-area: k;
      --c: #2c93cc;
    }
    .hit.leg::before {
      background: linear-gradient(180deg, #6fd3ff, #14679c);
    }
    .hit app-icon {
      color: #fff;
    }
    .end {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: grid;
      place-items: center;
      padding: 20px;
      background: rgba(4, 4, 12, 0.6);
      animation: fade 0.3s;
    }
    .end .win {
      width: min(100%, 380px);
      padding: 22px;
    }
    .end h1 {
      font-size: 2.125rem;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* On its side: the enemy up on the left, you below it and every button under the right thumb. */
      header,
      .me {
        width: 40%;
      }
      header {
        right: auto;
        padding: 12px 0 12px var(--left);
        background: none;
        text-shadow: 0 1px 4px #000;
      }
      footer {
        padding: 0;
        background: linear-gradient(0deg, rgba(7, 7, 15, 0.85), transparent 80%);
        height: 200px;
        pointer-events: none;
      }
      footer > * {
        position: absolute;
        bottom: calc(14px + env(safe-area-inset-bottom));
        pointer-events: auto;
      }
      .me {
        left: var(--left);
        width: 32%;
      }
      .pad {
        right: var(--right);
        width: min(46%, 350px);
        margin: 0;
        gap: 6px 3px;
        grid-template-rows: auto 70px;
      }
      .warn {
        top: 12%;
      }
      .banner {
        top: 22%;
        font-size: 1.375rem;
        padding: 9px 24px;
      }
      .party {
        top: 132px;
        left: var(--left);
      }
      .band {
        height: 170px;
      }
      .soul {
        left: auto;
        width: 46%;
        top: 0;
        align-content: center;
        padding: 16px var(--right) 16px 24px;
        background: linear-gradient(270deg, rgba(5, 5, 14, 0.96) 70%, transparent);
      }
      .end {
        padding: 10px;
      }
      .end .win {
        max-height: 100%;
        overflow: auto;
      }
    }
  `,
})
export class Fight implements AfterViewInit, OnDestroy {
  private readonly game = inject(GameService);
  private readonly geo = inject(GeoService);
  private readonly router = inject(Router);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly numbers = viewChild.required<ElementRef<HTMLElement>>('numbers');

  protected readonly enc = this.game.encounter()!;
  private readonly save = this.game.save()!;
  protected readonly shadowy = this.game.spec()?.pets?.kind === 'sombra';
  protected readonly def = CLASSES[this.save.hero.cls];
  protected readonly evasion = EVASIONS[kitOf(this.save).dodge ?? STYLES[holdOf(this.save)].dodge];
  protected readonly kit = (() => {
    const kit = kitOf(this.save);
    // Out in the street there is no transformation, but the power is the same.
    return { ...kit, ultimate: monarchOf(this.save)?.ultimate ?? kit.ultimate };
  })();
  protected readonly ultimate = this.kit.ultimate ?? this.def.ultimate;
  private readonly spec = this.game.spec();
  private readonly squad = this.game.squad();
  private readonly mine = blowColor(this.kit.element);
  protected readonly level = this.save.level;
  protected readonly total = this.enc.foes.length;
  protected readonly me = this.save;
  protected readonly allies = this.enc.allies.map((a) => ({ name: a.hero.name }));
  protected readonly label = {
    monstruo: 'Combate',
    emboscada: 'Emboscada',
    rival: 'Duelo',
    incursion: 'Incursión',
    mazmorra: 'Mazmorra',
  }[this.enc.kind];
  protected readonly rank = RANKS[this.enc.rank];
  protected readonly color = RANK_COLORS[this.enc.rank];
  protected readonly fight = new Combat(
    this.enc,
    this.save.hero.cls,
    this.game.derived()!,
    this.level,
    this.save.hp,
    this.enc.allies.map((a) => ({
      cls: a.hero.cls,
      ...derive(a.hero.cls, a.level, allyStats(a.hero.cls, a.level), a.equip),
    })),
    this.save.potions,
    this.kit,
    holdOf(this.save),
  );

  private readonly frame = signal(0);
  protected readonly h = computed(() => {
    this.frame();
    const f = this.fight;
    const m = f.foe.monster;
    const status = [
      { ...ELEMENTS.fuego, n: f.burn > 0 ? 1 : 0 },
      { ...ELEMENTS.hielo, n: f.frozen > 0 ? 1 : 0 },
      { ...ELEMENTS.veneno, n: f.poison },
    ].filter((t) => t.n);
    return {
      status,
      weak: m && ELEMENTS[AFFINITY[m].weak],
      foe: f.foe.name,
      foeLevel: f.foe.level,
      foeHp: f.foeHp / f.foe.hp,
      index: f.foeIndex,
      hp: Math.ceil(f.party[0].hp),
      party: f.party.map((p) => p.hp / p.max),
      shield: Math.round(f.shield),
      mana: Math.floor(f.mana),
      ult: f.ult,
      cd: f.skillCd,
      dodgeCd: f.dodgeCd,
      potions: f.potions,
      potionCd: f.potionCd,
      windup: f.windup > 0 ? f.windup / f.windupTotal : 0,
      windupLeft: f.windup,
      heavy: f.heavy,
    };
  });
  protected readonly result = signal<{ win: boolean; loot?: Loot; overflow?: number } | null>(null);
  protected readonly banner = signal<{ text: string; color: string } | null>(null);
  protected readonly pain = signal(false);
  /** Close-up of the player while the ultimate starts. */
  protected readonly cut = signal<{ text: string; color: string } | null>(null);
  /** Presentation of a rival before the fight. */
  protected readonly versus = signal<Encounter['foes'][number]['hunter']>(undefined);
  protected holding: Limb | null = null;
  protected readonly limbs = [
    { of: 'k', icon: 'kick', name: 'Patada' },
    { of: 'p', icon: 'fist', name: 'Puño' },
  ] as const;
  protected readonly spell = spellOf;
  protected readonly secs = (t: number) => (t < 1 ? t.toFixed(1).replace('.', ',') : Math.ceil(t));
  protected readonly percent = Math.floor;
  /** Seconds each one still stays by the foe, and how far it has got, from 0 to 1. */
  private readonly dash = SEATS.map(() => ({ hold: 0, k: 0 }));

  protected readonly over = computed(() => (this.frame(), this.fight.over === 'win'));

  private stage!: Stage;
  private foe!: Actor;
  private team: Actor[] = [];
  /** Shadows or beasts of the player. */
  private pets: Actor[] = [];
  /** A fallen monster that can be bound, and the tries left. */
  protected readonly soul = signal<{ s: Shadow; left: number; busy: boolean } | null>(null);
  private spoils?: { win: boolean; loot?: Loot; overflow?: number };
  private corpses: Actor[] = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private slow = 0;
  /** Seconds the fight stands still during the close-up. */
  private freeze = 0;
  private readonly pending: CombatEvent[] = [];
  private hudClock = 0;

  ngAfterViewInit() {
    const s = (this.stage = new Stage(this.canvas().nativeElement, {
      aura: this.enc.kind === 'incursion' ? this.color : '#5a6cff',
    }));
    this.team = [this.save, ...this.enc.allies].map((m, i) => {
      const a = buildHunter(m.hero, m.equip);
      a.root.position.copy(SEATS[i]);
      a.root.rotation.y = Math.atan2(FOE.x - SEATS[i].x, FOE.z - SEATS[i].z);
      s.scene.add(a.root);
      if (!i && this.kit.element) edgeTrail(s, a, m.hero.cls, this.mine);
      return a;
    });
    warmUp(s);
    sound.air({});
    void bringMonsters([
      ...this.squad.map((p) => [p.monster, p.boss] as const),
      ...this.enc.foes.flatMap((f) => (f.monster ? [[f.monster, f.boss] as const] : [])),
    ]).then(() => !this.gone && this.start());
  }
  private gone = false;
  /** Pictures of who fights, taken when it begins. */
  protected readonly faces = signal<{ eyes?: string; me?: string; foe?: string }>({});
  private pose() {
    const { renderer } = this.stage;
    // Without what would cover the face; in the closest one, nothing else is seen.
    const take = (h: Pick<Save, 'hero' | 'equip'>, frame: 'bust' | 'eyes') => {
      const worn = { ...h.equip, casco: undefined, arma: undefined };
      const a = buildHunter(h.hero, frame === 'eyes' ? {} : worn);
      for (let i = 0; i < 20; i++) a.update(1 / 30);
      const url = snapshot(renderer, a, frame);
      a.dispose();
      return url;
    };
    const foe = this.enc.kind === 'rival' && this.enc.foes[0].hunter;
    this.faces.set({
      eyes: take(this.save, 'eyes'),
      ...(foe && { me: take(this.save, 'bust'), foe: take(foe, 'bust') }),
    });
  }
  /** With everybody's figure at hand. */
  private start() {
    const s = this.stage;
    this.squad.forEach((p, i) => this.pets.push(this.call(p, DENS[i])));
    this.nextFoe();
    this.pose();
    s.onFrame = (dt) => this.update(dt);
    if (this.enc.kind === 'incursion') this.say('Empieza la incursión', this.color);
    if (this.enc.kind === 'rival') {
      this.versus.set(this.enc.foes[0].hunter);
      this.later(2200, () => this.versus.set(undefined));
    }
  }

  /** Puts a bound creature on the field. */
  private call(p: Shadow, at: Vector3): Actor {
    const a = bound(p, this.spec!);
    const size = Math.min(1, (p.boss ? 1.3 : 1.1) / a.height);
    a.root.scale.setScalar(size);
    a.root.position.copy(at);
    a.root.rotation.y = Math.atan2(FOE.x - at.x, FOE.z - at.z);
    this.stage.scene.add(a.root);
    return a;
  }

  private nextFoe() {
    const f = this.fight.foe;
    this.foe = f.monster
      ? buildMonster(f.monster, f.boss)
      : buildHunter(f.hunter!.hero, f.hunter!.equip);
    this.foe.root.position.copy(FOE);
    if (f.boss) this.foe.root.position.z -= 0.7;
    this.foe.root.rotation.y = -0.12;
    this.stage.scene.add(this.foe.root);
    this.foe.play('roar');
    if (f.monster) sound.fx(f.boss ? 'bramido' : 'rugido');
    sound.score(battle([{ foe: f }]), 0.5);
    if (f.boss) {
      this.say(f.name, this.color);
      this.stage.shake = 1;
      this.stage.shockwave(this.foe.root.position, this.color, 2.4);
    }
  }

  private update(dt: number) {
    const s = this.stage;
    this.slow = Math.max(0, this.slow - dt);
    const g = this.slow > 0 ? dt * 0.3 : dt;
    if (this.freeze > 0) this.freeze -= dt;
    else if (!this.versus()) {
      if (this.holding) this.fight.attack(this.holding);
      this.pending.push(...this.fight.tick(g));
      // The ultimate stops the queue, so its damage lands after the close-up.
      while (this.pending.length && this.freeze <= 0) this.show(this.pending.shift()!);
    }

    // Portrait phones need more distance; large bosses push the camera back.
    const tall = Math.max(this.foe.height, 1.9);
    const narrow = Math.max(0, 0.62 - s.camera.aspect) * 13;
    const z =
      6.6 +
      (tall - 1.9) * 1.5 +
      narrow +
      (this.team.length > 1 ? 0.8 : 0) +
      (this.pets.length ? 1.6 : 0);
    const k = 1 - Math.exp(-dt * 3);
    s.camera.position.lerp(
      new Vector3(0.55, 2.3 + (tall - 1.9) * 0.3, z),
      s.camera.position.lengthSq() ? k : 1,
    );
    s.look.lerp(new Vector3(0, 0.72 + (tall - 1.9) * 0.22, -0.9), k);

    this.team.forEach((a, i) => {
      this.run(a, i, g);
      a.update(g);
    });
    this.pets.forEach((a) => a.update(g));
    this.foe.update(g);
    if (this.twin) {
      this.twin.update(g);
      if (this.fight.double <= 0) {
        s.puff(this.chest(this.twin), '#8f7dff', 0.7, 0.4);
        this.twin.dispose();
        this.twin = null;
      }
    }
    this.corpses.forEach((c) => c.update(g));
    this.hudClock += dt;
    if (this.hudClock > 0.05) {
      this.hudClock = 0;
      this.frame.update((n) => n + 1);
    }
  }

  /** Those who fight up close go to the foe to strike, and come back when they stop. */
  private run(a: Actor, i: number, dt: number) {
    const d = this.dash[i];
    d.hold -= dt;
    const to = d.hold > 0 && !a.dead ? 1 : 0;
    d.k += (to - d.k) * (1 - Math.exp(-dt * (to ? 17 : 6)));
    const seat = SEATS[i];
    const foe = this.foe.root.position;
    // Each one from its own side, and further from the big ones.
    const side = [-0.42, 0.95, -1.15, 0.6][i];
    const gap = 1.15 + Math.max(0, this.foe.height - 1.9) * 0.45;
    a.root.position.set(
      seat.x + (foe.x + side * gap - seat.x) * d.k,
      0,
      seat.z + (foe.z + gap - seat.z) * d.k,
    );
    a.walking = to ? 0 : Math.min(1, d.k * 2.4);
    a.root.rotation.y = Math.atan2(foe.x - a.root.position.x, foe.z - a.root.position.z);
  }
  private charge(i: number, time: number) {
    this.dash[i].hold = Math.max(this.dash[i].hold, time);
  }

  private chest(a: Actor, k = 0.62): Vector3 {
    return a.root.position.clone().add(new Vector3(0, a.height * k, 0));
  }

  private show(e: CombatEvent) {
    const s = this.stage;
    const foeAt = this.chest(this.foe).add(new Vector3(0, 0, 0.4));
    switch (e.t) {
      case 'attack': {
        if (e.who < 0) {
          this.pets[-1 - e.who]?.play('strike');
          s.slash(foeAt, this.spec!.color, 0.8);
          break;
        }
        const a = this.team[e.who];
        const cls = e.who ? this.enc.allies[e.who - 1].hero : this.save.hero;
        const hold = holdOf(e.who ? this.enc.allies[e.who - 1] : this.save);
        const style = STYLES[hold];
        a.play('attack', e.step);
        sound.fx(SWING[hold], { k: e.who ? 0.4 : 1 });
        const named = e.who || hold !== 'punos' ? undefined : comboAt(this.fight.trail);
        if (named) this.say(named.name, '#ffd98a');
        const hue = e.who ? blowColor() : this.mine;
        if (hold === 'punos' || CLASSES[cls.cls].basic === 'slash') {
          this.charge(e.who, 0.85);
          break;
        }
        const step = style.steps[e.step ?? 0];
        const last = e.step === style.steps.length - 1;
        for (let i = 0; i < (step.hits ?? 1); i++)
          this.later((step.at ?? 0.15) * 1000 - 90 + i * 90, () => {
            const from = this.chest(a).add(
              new Vector3((i - ((step.hits ?? 1) - 1) / 2) * 0.5, 0, 0),
            );
            if (cls.cls === 'arquero') arrow(s, from, foeAt, hue, 1, 0.12);
            else if (last && cls.cls === 'sanador') s.pillar(this.foe.root.position, hue, 0.9);
            else hurl(s, from, foeAt, hue, 0.18, 0.14, () => s.puff(foeAt, hue, 0.45, 0.4, 1));
          });
        break;
      }
      case 'skill': {
        const me = this.team[0];
        const k = e.skill;
        const kind = spellOf(k);
        const near = k.anim === 'slash' && kind !== 'wave' && kind !== 'ward';
        const wait = e.ultimate ? CUT * 1000 : 0;
        me.play(e.ultimate || !k.mult ? 'guard' : POSE[kind](k.anim, k.hits));
        s.flash(this.chest(me), k.color, e.ultimate ? 4 : 2);
        if (e.ultimate) sound.fx('definitiva', { late: 0.4 });
        sound.fx(spellSound(kind), { late: wait / 1000 + 0.1 });
        if (e.ultimate) {
          const c = { text: k.name, color: k.color };
          this.cut.set(c);
          this.later(CUT * 1000, () => this.cut() === c && this.cut.set(null));
          this.freeze = CUT;
          this.slow = CUT + 0.45;
          s.shockwave(me.root.position, k.color, 2);
          this.later(wait - 100, () => me.play(POSE[kind](k.anim, k.hits)));
        }
        if (near) this.later(Math.max(0, wait - 200), () => this.charge(0, 0.5 + k.hits * 0.09));
        this.later(Math.max(0, wait - 170), () => {
          const land = castSpell(s, {
            skill: k,
            kind,
            big: e.ultimate,
            me: this.chest(me),
            foe: foeAt,
            base: this.foe.root.position.clone(),
            size: this.foe.height / 1.9,
            team: this.team.filter((a) => !a.dead).map((a) => a.root.position.clone()),
          });
          if (k.mult && (k.heal || k.shield))
            this.team.forEach((a) => !a.dead && s.pillar(a.root.position, k.color, 0.7));
          for (let i = 0; i < Math.max(1, k.hits); i++) this.later(170 + i * 90, () => land(i));
          // Long flurries keep the arms moving.
          if (near && kind !== 'quake')
            for (let t = 420; t < k.hits * 90; t += 380) this.later(t, () => me.play('attack'));
        });
        break;
      }
      case 'damage':
        if (!e.proc) this.foe.hit();
        if (!e.proc) sound.fx(landing(this.save.hero.cls, false, e.crit), { k: e.who ? 0.4 : 1 });
        // A plain blow needs no more than the number and whoever takes it.
        if (e.proc || e.color || e.who < 0)
          s.burst(
            foeAt,
            e.color ??
              (e.crit ? '#ffd257' : e.who < 0 ? this.spec!.color : e.who ? '#9fc4ff' : this.mine),
            e.crit ? 16 : 7,
            e.crit ? 1.5 : 1,
          );
        if (!e.proc && e.who >= 0 && e.color) s.impact(foeAt, e.color, e.crit ? 2.2 : 1.2);
        if (e.crit) {
          s.shake = Math.max(s.shake, 0.4);
          if (!e.who && e.color) s.punch(foeAt, '#ffd257', { smear: 0.5, lines: 0.45 });
        }
        this.number(
          foeAt,
          String(e.amount) + (e.match === 1 && !e.proc ? '!' : ''),
          e.who < 0
            ? this.spec!.color
            : e.who
              ? '#9fb0d6'
              : e.proc
                ? e.color!
                : e.crit
                  ? '#ffd257'
                  : '#ffffff',
          e.crit && !e.who,
        );
        break;
      case 'element': {
        sound.fx(POWER[e.element], { k: 0.5, rate: 1.15 });
        elemental(
          s,
          e.element,
          foeAt,
          this.foe.root.position,
          Math.min(1.6, this.foe.height / 1.9),
        );
        break;
      }
      case 'echo':
        this.say('Eco', '#d59bff');
        break;
      case 'revive':
        this.say('Te levantas', '#ffe27a');
        sound.fx('revive');
        this.slow = 0.6;
        s.pillar(this.team[0].root.position, '#ffe27a', 1.4);
        s.shockwave(this.team[0].root.position, '#ffe27a', 2);
        break;
      case 'windup':
        this.foe.wind(e.heavy ? 'brutal' : 'zarpazo', e.time);
        sound.fx('aviso', { rate: e.heavy ? 0.75 : 1 });
        s.flash(this.chest(this.foe, 0.85), e.heavy ? '#ff3b4f' : '#ffc94d', 1.6);
        break;
      case 'strike':
        this.foe.strike(e.heavy ? 'brutal' : 'zarpazo');
        sound.fx(e.heavy ? 'seismo' : 'zarpazo');
        s.shake = Math.max(s.shake, e.heavy ? 0.8 : 0.3);
        if (e.heavy) s.shockwave(this.team[0].root.position, '#ff4f6d', 1.4);
        break;
      case 'hurt': {
        const a = this.team[e.who];
        a.play('hurt');
        if (!e.absorbed) a.hit();
        if (!e.who) sound.fx(e.absorbed ? 'bloqueo' : 'dolor');
        s.slash(this.chest(a), e.absorbed ? '#7fd4ff' : '#ff4f6d', 0.8);
        this.number(
          this.chest(a, 0.9),
          e.absorbed ? 'Bloqueado' : `-${e.amount}`,
          e.absorbed ? '#7fd4ff' : '#ff7a8d',
          false,
        );
        if (e.who === 0 && !e.absorbed) {
          this.pain.set(true);
          this.later(90, () => this.pain.set(false));
          navigator.vibrate?.(40);
        }
        break;
      }
      case 'dodge':
        this.dash[0].hold = 0;
        this.evade(e.kind, e.trick);
        if (e.perfect && e.kind !== 'parada') {
          this.slow = 0.5;
          this.say('Esquiva perfecta', '#9fe0ff');
          sound.fx('perfecta');
          s.flash(this.chest(this.team[0]), '#9fe0ff', 3);
          navigator.vibrate?.(15);
        }
        break;
      case 'parry': {
        const me = this.team[0];
        const at = this.chest(me).add(new Vector3(0, 0, -0.6));
        me.play('deflect');
        sound.fx('parada');
        this.foe.play('hurt');
        this.slow = 0.5;
        this.say('¡Parry!', '#cfe4ff');
        s.impact(at, '#cfe4ff', 2.6, 0.45);
        s.burst(at, '#ffe7a0', 30, 1.8);
        s.loop(at, s.camera.position, '#ffffff', 1.3, 0.4);
        s.shake = Math.max(s.shake, 0.6);
        navigator.vibrate?.([20, 20, 45]);
        break;
      }
      case 'pop': {
        const at = this.chest(this.team[0]).add(new Vector3(-0.9, 0, -0.4));
        this.twin?.dispose();
        this.twin = null;
        s.puff(at, '#a99bff', 1.2, 0.6, 1);
        s.impact(at, '#a99bff', 2);
        this.say('El clon estalla', '#c9bfff');
        sound.fx('estallido', { k: 0.7, rate: 1.3 });
        break;
      }
      case 'heal':
        this.number(this.chest(this.team[0], 0.9), `+${e.amount}`, '#4fe08f', false);
        break;
      case 'down':
        this.team[e.who].die();
        break;
      case 'enrage':
        this.foe.play('roar');
        this.say('El jefe enfurece', '#ff4f6d');
        sound.fx('bramido');
        s.shake = 1.2;
        s.shockwave(this.foe.root.position, '#ff4f6d', 2.6);
        break;
      case 'foeDead':
        this.foe.die();
        sound.fx(this.fight.foe.boss ? 'bramido' : 'muere');
        this.corpses.push(this.foe);
        s.burst(foeAt, this.color, 40, 2);
        s.shockwave(this.foe.root.position, this.color, 1.6);
        this.slow = 0.6;
        break;
      case 'nextFoe':
        this.nextFoe();
        break;
      case 'end':
        this.finish(e.win);
    }
  }

  private twin: Actor | null = null;
  /** Gets out of the way as the weapon in hand does it. */
  private evade(kind: Evasion, trick: boolean) {
    const s = this.stage;
    const me = this.team[0];
    const at = this.chest(me);
    const HOW = {
      sombra: 'sombra',
      clon: 'parpadeo',
      parada: 'guardia',
      destello: 'nova',
      rueda: 'rueda',
    } as const;
    sound.fx(HOW[kind]);
    if (kind === 'sombra') {
      me.play('dodge');
      vanish(s, me, (ms, fn) => this.later(ms, fn), 0.34);
    } else if (kind === 'clon') {
      echo(s, me, '#a99bff', 0.3);
      me.play('dodge');
      s.puff(at, '#8f7dff', 0.6, 0.4);
      if (!trick) return;
      this.twin?.dispose();
      const t = (this.twin = double(me, '#a99bff'));
      t.root.position.copy(me.root.position).add(new Vector3(-0.9, 0, -0.4));
      s.scene.add(t.root);
      t.snap();
      t.play('swap');
    } else if (kind === 'parada') {
      me.play('parry');
      s.loop(at.add(new Vector3(0, 0, -0.5)), s.camera.position, '#cfe4ff', 0.9, 0.24, true);
    } else if (kind === 'destello') {
      me.play(trick ? 'nova' : 'dodge');
      if (!trick) return;
      s.flash(at, '#ffe07a', 3.5);
      s.shockwave(me.root.position, '#ffe07a', 2.6);
      s.impact(at, '#ffe07a', 2.2);
      s.pillar(me.root.position, '#ffe07a', 0.9);
      this.foe.play('hurt');
    } else me.play('roll');
  }

  private finish(win: boolean) {
    // Saved right away, so closing the app during the animation loses nothing.
    const f = this.fight;
    this.holding = null;
    sound.fx(win ? 'logro' : 'caes', { late: 0.6 });
    sound.score('historia');
    this.game.finishFight(this.enc, win, f.party[0].hp / f.party[0].max, f.potions);
    let loot: Loot | undefined;
    let overflow = 0;
    if (win) {
      const pos = this.geo.pos();
      loot = rewards(
        this.enc,
        this.save.hero.cls,
        this.level,
        pos ? zoneAt(pos) : 'calma',
        randomSeed(),
      );
      overflow = this.game.collect(loot, this.enc.kind === 'incursion' ? this.enc.rank : 5);
    }
    this.spoils = { win, loot, overflow };
    const soul = win ? prey(this.save, this.enc) : null;
    this.later(1500, () => (soul ? this.offer(soul) : this.result.set(this.spoils!)));
  }

  /* ---------- binding ---------- */
  private offer(s: Shadow) {
    this.soul.set({ s, left: TRIES, busy: false });
    this.stage.shockwave(this.foe.root.position, this.spec!.color, 1.4);
  }
  protected arise() {
    const t = this.soul();
    if (!t || t.busy) return;
    this.soul.set({ ...t, left: t.left - 1, busy: true });
    const at = this.foe.root.position;
    const { color } = this.spec!;
    this.team[0].play('cast');
    this.stage.shake = 0.8;
    this.stage.pillar(at, color, 1.5);
    navigator.vibrate?.(40);
    this.later(650, () => {
      if (Math.random() < bindChance(t.s, this.level, this.enc.rank)) {
        this.game.bind(t.s);
        sound.fx('raro');
        const a = this.call(t.s, at.clone());
        a.root.rotation.y = 0.25;
        a.play('roar');
        this.pets.push(a);
        this.stage.shockwave(at, color, 2.6);
        this.stage.burst(this.chest(a), color, 50, 2);
        this.say(this.shadowy ? 'Ahora te sirve' : 'Domado', color);
        this.soul.set(null);
        this.later(1900, () => this.result.set(this.spoils!));
      } else if (t.left > 1) {
        this.say('Se resiste', '#ff4f6d');
        this.soul.set({ ...t, left: t.left - 1, busy: false });
      } else {
        this.say('Se ha perdido', '#ff4f6d');
        this.soul.set(null);
        this.later(1000, () => this.result.set(this.spoils!));
      }
    });
  }
  protected forget() {
    this.soul.set(null);
    this.result.set(this.spoils!);
  }

  protected hold(e: PointerEvent, limb: Limb) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.holding = limb;
  }
  protected flee() {
    if (this.fight.over) return;
    const p = this.fight.party[0];
    this.game.retreat(p.hp / p.max, this.fight.potions);
    this.leave();
  }
  protected leave() {
    this.router.navigateByUrl('/mapa');
  }

  private say(text: string, color: string) {
    const b = { text, color };
    this.banner.set(b);
    this.later(1300, () => this.banner() === b && this.banner.set(null));
  }
  private number(at: Vector3, text: string, color: string, crit: boolean) {
    const p = this.stage.project(at);
    const el = document.createElement('span');
    el.className = crit ? 'n crit' : 'n';
    el.textContent = text;
    el.style.color = color;
    el.style.left = `${p.x + (Math.random() - 0.5) * 70}px`;
    el.style.top = `${p.y - 10 + (Math.random() - 0.5) * 40}px`;
    this.numbers().nativeElement.append(el);
    this.later(850, () => el.remove());
  }
  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  ngOnDestroy() {
    this.gone = true;
    this.timers.forEach(clearTimeout);
    this.game.encounter.set(null);
    [...this.team, ...this.pets, this.twin, this.foe, ...this.corpses].forEach((a) => a?.dispose());
    this.stage?.dispose();
  }
}

function allyStats(cls: keyof typeof CLASSES, level: number) {
  const d = CLASSES[cls];
  const s = { ...d.base };
  const pts = (level - 1) * 3;
  s[d.main] += Math.round(pts * 0.5);
  s.vitalidad += Math.round(pts * 0.35);
  s.agilidad += Math.round(pts * 0.15);
  return s;
}
