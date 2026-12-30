import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { paletteOf } from '../art/gear';
import { itemArt } from '../art/portrait';
import { itemImage, monsterImage } from '../art/thumbs';
import { ARMS, CLASSES, itemName, MONSTERS, RANK_COLORS, RANKS } from '../core/data';
import { AFFINITY, ELEMENTS } from '../core/elements';
import { GameService } from '../core/game.service';
import {
  ARMOR_PAGES,
  formText,
  GIVES,
  itemKey,
  killKey,
  nounOf,
  Page,
  PAGES,
  SAGAS,
  SECRET_AT,
  TALES,
  TOTAL_ITEMS,
  TOTAL_MONSTERS,
  WEAPON_PAGES,
} from '../core/lore';
import { ClassId, Item, MonsterId, Rank, Slot } from '../core/models';
import { Icon } from '../ui/icon';

type GearPage = Extract<Page, { kind: 'equipo' }>;
type MonsterPage = Extract<Page, { kind: 'monstruo' }>;

const TURN = 520;
/** The book opens where it was left. */
let bookmark = 0;

const find = (f: (p: Page) => boolean) => PAGES.findIndex(f);
const START = {
  indice: 1,
  monstruos: find((p) => p.kind === 'monstruo'),
  armas: find((p) => p.kind === 'equipo' && p.slot === 'arma'),
  armaduras: find((p) => p.kind === 'equipo' && p.slot !== 'arma'),
};
const sample = (slot: Slot, cls: ClassId | undefined, rank: number, variant: number): Item => ({
  id: 'inicio-libro',
  slot,
  rank: rank as Rank,
  level: 1,
  plus: 0,
  name: '',
  variant,
  ...(slot === 'arma' ? { cls } : {}),
});

/** Splash of ink behind the creature: a spiky ring, always the same. */
const SPLASH = (() => {
  const n = 46;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = i % 2 ? 62 + ((i * 7) % 9) : 78 + ((i * 29) % 23);
    d += `${i ? 'L' : 'M'}${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + 'Z';
})();
/** Points of the star on the cover. */
const STAR = [0, 1, 2].map((k) => {
  const p = [0, 1, 2].map((i) => {
    const a = ((i * 120 + k * 40 - 90) * Math.PI) / 180;
    return `${(100 + Math.cos(a) * 70).toFixed(1)} ${(100 + Math.sin(a) * 70).toFixed(1)}`;
  });
  return `M${p.join('L')}Z`;
});

@Component({
  selector: 'app-codex',
  imports: [Icon, NgTemplateOutlet, RouterLink],
  template: `
    <div class="screen room" (keydown.arrowright)="turn(1)" (keydown.arrowleft)="turn(-1)">
      <i class="dust"></i>
      <a class="leave" routerLink="/" aria-label="Cerrar el códice"
        ><app-icon name="close" [size]="24"
      /></a>

      <div
        class="book"
        [class.closed]="now().kind === 'portada' && !flip()"
        (pointerdown)="grab($event)"
        (pointerup)="release($event)"
        (pointercancel)="from = null"
      >
        <i class="block"></i>
        <div class="leaf">
          <ng-container *ngTemplateOutlet="sheet; context: { $implicit: under() }" />
        </div>
        @if (flip(); as f) {
          <div class="leaf turning" [class.back]="f.dir < 0" (animationend)="landed($event)">
            <ng-container *ngTemplateOutlet="sheet; context: { $implicit: f.over }" />
            <i class="bend"></i>
          </div>
        }
      </div>

      <nav aria-label="Capítulos">
        @for (c of chapters; track c.id) {
          <button [class.on]="chapter() === c.id" [style.--c]="c.color" (click)="go(start[c.id])">
            <app-icon [name]="c.icon" [size]="22" />{{ c.label }}
          </button>
        }
      </nav>

      @if (open(); as o) {
        <div class="veil" (click)="open.set(null)">
          <article
            class="paper card"
            role="dialog"
            [attr.aria-label]="o.name"
            (click)="$event.stopPropagation()"
          >
            <button class="shut" (click)="open.set(null)" aria-label="Cerrar">
              <app-icon name="close" />
            </button>
            <div class="plate" [style.--rc]="rankColors[o.item.rank]">
              <svg viewBox="0 0 200 200" aria-hidden="true"><path [attr.d]="splash" /></svg>
              <img [src]="art(o.item, 440)" alt="" />
              @if (has(o.item)) {
                <span class="seal" aria-hidden="true">獲得</span>
              }
            </div>
            <h2>{{ o.name }}</h2>
            <p class="facts">
              <span class="rank" [style.--rc]="rankColors[o.item.rank]">{{
                ranks[o.item.rank]
              }}</span>
              {{ gives[o.item.slot]
              }}{{ o.item.cls ? ', de ' + classes[o.item.cls].name.toLowerCase() : '' }}
            </p>
            <p class="tale">{{ o.form }}</p>
            <p class="tale">{{ o.saga }}</p>
            <p class="found">
              {{
                has(o.item)
                  ? 'Ya la has tenido delante. Queda registrada.'
                  : 'Todavía no la tienes registrada. Encuéntrala, fórjala o vence a un rival que la lleve.'
              }}
            </p>
            @if (game.save()?.dev) {
              <button class="btn try" (click)="wear(o.item)">Equipar para probar</button>
            }
          </article>
        </div>
      }
    </div>

    <ng-template #sheet let-i>
      @let p = page(i);
      @switch (p.kind) {
        @case ('portada') {
          <button class="cover" (click)="turn(1)" aria-label="Abrir el códice">
            <i class="tool"></i>
            <i class="corner"></i><i class="corner b"></i><i class="corner c"></i
            ><i class="corner d"></i>
            <span class="crest">
              <svg viewBox="0 0 200 200" aria-hidden="true">
                <circle cx="100" cy="100" r="92" />
                <circle cx="100" cy="100" r="86" />
                <circle class="dots" cx="100" cy="100" r="78" />
                <circle cx="100" cy="100" r="70" />
                @for (s of star; track $index) {
                  <path [attr.d]="s" />
                }
                <path class="eye" d="M58 100 Q100 62 142 100 Q100 138 58 100Z" />
                <circle class="iris" cx="100" cy="100" r="17" />
                <path class="slit" d="M100 84 L104 100 L100 116 L96 100Z" />
              </svg>
            </span>
            <span class="name">Códice<br />del cazador</span>
            <span class="runes" aria-hidden="true">狩人之書</span>
            <span class="hint">Toca para abrir</span>
          </button>
        }
        @case ('indice') {
          <div class="paper page">
            <div class="body index">
              <p class="over">Índice</p>
              <h1>Lo que las grietas dejan atrás</h1>
              <p class="tale">
                Este libro lo empezó alguien del gremio y lo terminas tú. Aquí sale todo lo que
                existe; pon tu sello en cada cosa el día que la encuentres.
              </p>
              @for (c of contents(); track c.id) {
                <button class="entry" (click)="go(start[c.id])" [style.--c]="c.color">
                  <span class="big" aria-hidden="true">{{ c.kanji }}</span>
                  <span class="grow">
                    <b>{{ c.label }}</b>
                    <span class="line"><i [style.width.%]="(c.have / c.total) * 100"></i></span>
                    {{ c.have }} de {{ c.total }}
                  </span>
                  <app-icon name="next" />
                </button>
              }
              <p class="tale small">
                El equipo de las demás clases se registra al vencer a cazadores rivales y al ganar
                incursiones con compañeros que lo lleven.
              </p>
            </div>
            <ng-container *ngTemplateOutlet="foot; context: { $implicit: i }" />
          </div>
        }
        @case ('monstruo') {
          @let m = monster(p);
          <div class="paper page">
            <div class="body beast">
              <span class="glyph" aria-hidden="true">{{ m.tale.kanji }}</span>
              <p class="over">{{ m.boss ? 'Jefe de incursión' : 'Bestiario' }}</p>
              <h1>{{ m.name }}</h1>
              <p class="epithet">{{ m.tale.epithet }}</p>
              <div class="plate" [style.--rc]="m.weak.color">
                <svg viewBox="0 0 200 200" aria-hidden="true"><path [attr.d]="splash" /></svg>
                <img [src]="m.img" alt="" />
                @if (m.kills) {
                  <span class="seal" aria-hidden="true">討伐</span>
                }
              </div>
              <div class="traits">
                <span [style.--c]="m.weak.color">
                  <app-icon [name]="m.weak.icon" [size]="20" />Débil a {{ m.weak.name }}
                </span>
                <span [style.--c]="m.resist.color">
                  <app-icon [name]="m.resist.icon" [size]="20" />Resiste {{ m.resist.name }}
                </span>
                <span><app-icon name="bolt" [size]="20" />{{ m.pace }}</span>
              </div>
              <p class="tale first">{{ m.tale.text }}</p>
              <p class="tale"><b>Dónde lo han visto.</b> {{ m.tale.haunt }}</p>
              @if (m.kills >= m.need) {
                <p class="note">{{ m.tale.secret }}</p>
              } @else {
                <p class="note locked">
                  <app-icon name="lock" [size]="20" />
                  Nota al margen: véncelo {{ m.need }} veces para leerla ({{ m.kills }} de
                  {{ m.need }}).
                </p>
              }
              <p class="found">
                {{
                  m.kills === 0
                    ? 'Todavía no lo has vencido'
                    : m.kills === 1
                      ? 'Vencido una vez'
                      : 'Vencido ' + m.kills + ' veces'
                }}
              </p>
            </div>
            <ng-container *ngTemplateOutlet="foot; context: { $implicit: i }" />
          </div>
        }
        @case ('equipo') {
          <div class="paper page">
            <div class="body kit">
              <div class="kinds">
                @for (k of kindsOf(p); track k.at) {
                  <button
                    [class.on]="k.on"
                    (click)="go(k.at + p.rank)"
                    [attr.aria-label]="k.title"
                    [attr.aria-pressed]="k.on"
                  >
                    <img [src]="art(k.item)" alt="" />
                  </button>
                }
              </div>
              <h1>{{ titleOf(p) }}</h1>
              <div class="ranks">
                @for (r of ranks; track r; let k = $index) {
                  <button
                    [class.on]="k === p.rank"
                    [style.--rc]="rankColors[k]"
                    (click)="go(i - p.rank + k)"
                    [attr.aria-label]="'Rango ' + r"
                  >
                    {{ r }}
                  </button>
                }
              </div>
              @for (f of formsOf(p); track f.noun) {
                <section>
                  <h2>{{ f.noun }}</h2>
                  @for (v of f.versions; track v.name) {
                    <button
                      class="version"
                      [class.got]="has(v.item)"
                      [attr.aria-label]="v.name + (has(v.item) ? ', registrada' : '')"
                      (click)="open.set(v)"
                    >
                      <span class="plate" [style.--rc]="v.color">
                        <svg viewBox="0 0 200 200" aria-hidden="true">
                          <path [attr.d]="splash" />
                        </svg>
                        <img [src]="art(v.item)" alt="" />
                        @if (has(v.item)) {
                          <i class="tick"><app-icon name="check" [size]="16" /></i>
                        }
                      </span>
                      {{ v.name.slice(f.noun.length + 1) }}
                    </button>
                  }
                </section>
              }
            </div>
            <ng-container *ngTemplateOutlet="foot; context: { $implicit: i }" />
          </div>
        }
      }
    </ng-template>

    <ng-template #foot let-i>
      <footer>
        <button (click)="turn(-1)" aria-label="Página anterior"><app-icon name="back" /></button>
        <span>{{ i }}</span>
        <button (click)="turn(1)" [disabled]="i === last" aria-label="Página siguiente">
          <app-icon name="next" />
        </button>
      </footer>
    </ng-template>
  `,
  styles: `
    .room {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
      gap: 10px;
      padding: calc(14px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom));
      background: radial-gradient(circle at 50% 38%, #4a2c5c, #1a1130 55%, #07070f 90%);
      --ink: #2b1a10;
      --red: #a3202f;
    }
    .dust {
      position: absolute;
      inset: 0;
      color: rgba(255, 214, 140, 0.16);
      background: var(--tone);
      mask-image: radial-gradient(circle at 50% 30%, #000, transparent 70%);
    }
    .leave {
      position: absolute;
      z-index: 6;
      right: 14px;
      top: calc(14px + env(safe-area-inset-top));
      width: 48px;
      height: 48px;
      display: grid;
      place-items: center;
      color: #f6e3b4;
      background: #2a1838;
      clip-path: polygon(0 0, 100% 0, 100% 100%, 12px 100%, 0 calc(100% - 12px));
    }

    /* ---------- the object ---------- */
    .book {
      position: relative;
      perspective: 1500px;
      touch-action: pan-y;
    }
    .leaf {
      position: absolute;
      inset: 0 7px 7px 0;
    }
    /* Cover and the edges of all the pages below. */
    .block {
      position: absolute;
      inset: -5px -3px -3px -8px;
      border-radius: 4px 10px 10px 4px;
      background: linear-gradient(90deg, #1c0f26, #4b2a5e 5%, #331d45);
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.6);
    }
    .block::after {
      content: '';
      position: absolute;
      inset: 5px 4px 4px 8px;
      border-radius: 0 6px 6px 0;
      background:
        repeating-linear-gradient(90deg, transparent 0 1px, rgba(90, 60, 30, 0.45) 1px 2px) right /
          7px 100% no-repeat,
        repeating-linear-gradient(0deg, transparent 0 1px, rgba(90, 60, 30, 0.45) 1px 2px) bottom /
          100% 7px no-repeat,
        #cdb98a;
    }
    .closed .block::after {
      opacity: 0;
    }
    .turning {
      z-index: 3;
      transform-origin: left center;
      animation: leafover 0.52s cubic-bezier(0.45, 0.05, 0.6, 1) forwards;
    }
    .turning.back {
      animation: leafback 0.52s cubic-bezier(0.3, 0.3, 0.4, 1) forwards;
    }
    .bend {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(
        90deg,
        rgba(20, 8, 0, 0.55),
        transparent 30% 60%,
        rgba(255, 250, 220, 0.35) 78%,
        rgba(20, 8, 0, 0.4)
      );
    }
    @keyframes leafover {
      to {
        transform: rotateY(-100deg) skewY(-3deg);
      }
    }
    @keyframes leafback {
      from {
        transform: rotateY(-100deg) skewY(-3deg);
      }
    }

    /* ---------- cover ---------- */
    .cover {
      position: absolute;
      inset: 0;
      width: 100%;
      overflow: hidden;
      border-radius: 3px 9px 9px 3px;
      color: #f0c766;
      text-align: center;
      display: grid;
      grid-template-rows: 1fr auto auto 1fr;
      justify-items: center;
      align-items: center;
      padding: 34px 20px 24px;
      background:
        linear-gradient(
          90deg,
          rgba(0, 0, 0, 0.65) 0 10px,
          rgba(255, 255, 255, 0.12) 12px,
          transparent 26px
        ),
        radial-gradient(circle at 60% 32%, rgba(190, 110, 220, 0.4), transparent 60%),
        repeating-conic-gradient(from 20deg at 30% 30%, #3a2050 0 7deg, #351c4a 9deg 13deg), #3a2050;
    }
    .tool {
      position: absolute;
      inset: 20px 16px 20px 26px;
      border: 2px solid #c9973a;
      outline: 1px solid rgba(240, 199, 102, 0.55);
      outline-offset: -9px;
    }
    .corner {
      position: absolute;
      width: 74px;
      height: 74px;
      right: 6px;
      top: 10px;
      background: linear-gradient(225deg, #fff0b8, #d79d36 40%, #7a4a14);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 82% 70%, 74% 42%, 58% 26%, 30% 18%);
    }
    .corner.b {
      top: auto;
      bottom: 10px;
      transform: scaleY(-1);
    }
    .corner.c {
      right: auto;
      left: 16px;
      transform: scaleX(-1);
    }
    .corner.d {
      inset: auto auto 10px 16px;
      transform: scale(-1);
    }
    .crest {
      width: min(66vw, 280px);
      align-self: end;
      filter: drop-shadow(0 0 16px rgba(255, 180, 70, 0.5));
    }
    .crest svg {
      display: block;
      fill: none;
      stroke: #f0c766;
      stroke-width: 1.4;
    }
    .crest .dots {
      stroke-width: 7;
      stroke-dasharray: 1.5 6.6;
    }
    .crest .eye {
      fill: #21102f;
      stroke-width: 3;
    }
    .crest .iris {
      fill: #ff4f6d;
      stroke: #ffc3a0;
      animation: ember 2.6s infinite alternate;
    }
    .crest .slit {
      fill: #1a0610;
      stroke: none;
    }
    @keyframes ember {
      to {
        fill: #ffb14a;
      }
    }
    .cover .name {
      margin-top: 22px;
      font: 400 clamp(1.75rem, 9.5vw, 2.6rem) / 1.12 var(--impact);
      transform: skewX(-6deg);
      background: linear-gradient(180deg, #fff3c4, #eab54c 55%, #a86d1e);
      background-clip: text;
      color: transparent;
    }
    .runes {
      margin-top: 12px;
      font: 400 1.5rem/1 var(--impact);
      letter-spacing: 0.3em;
      margin-right: -0.3em;
      opacity: 0.75;
    }
    .hint {
      align-self: end;
      padding-bottom: 14px;
      font: 700 1rem/1 var(--head);
      animation: ember2 1.4s infinite alternate;
    }
    @keyframes ember2 {
      to {
        opacity: 0.5;
      }
    }

    /* ---------- paper ---------- */
    .paper {
      color: var(--ink);
      background:
        radial-gradient(circle at 82% 12%, rgba(150, 95, 35, 0.22), transparent 22%),
        radial-gradient(circle at 14% 84%, rgba(150, 95, 35, 0.26), transparent 26%),
        radial-gradient(ellipse at center, transparent 55%, rgba(120, 70, 20, 0.36)), #eedfb9;
      font:
        500 1.0625rem/1.38 Alegreya,
        serif;
    }
    .page {
      position: absolute;
      inset: 0;
      border-radius: 2px 7px 7px 2px;
      display: flex;
      flex-direction: column;
    }
    /* The fold next to the spine. */
    .page::after {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(90deg, rgba(60, 30, 5, 0.5), transparent 9%);
    }
    .body {
      position: relative;
      isolation: isolate;
      flex: 1;
      min-height: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
      padding: 18px 18px 6px 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .paper h1 {
      font-size: clamp(1.375rem, 6.4vw, 1.75rem);
      line-height: 1.1;
      padding-right: 44px;
      color: var(--ink);
      text-shadow: 2px 2px 0 rgba(163, 32, 47, 0.32);
      /* Slanted letter by letter, so two lines keep the same margin. */
      transform: none;
      font-style: oblique;
    }
    .over {
      font: 700 0.9375rem/1.1 var(--head);
      color: var(--red);
    }
    .tale {
      text-wrap: pretty;
    }
    .tale.small {
      font-size: 0.9375rem;
      opacity: 0.85;
    }
    footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8px 4px 16px;
      font-weight: 700;
    }
    footer button {
      width: 56px;
      height: 44px;
      display: grid;
      place-items: center;
    }
    footer button:disabled {
      opacity: 0.25;
    }

    /* ---------- index ---------- */
    .entry {
      display: flex;
      align-items: center;
      gap: 14px;
      text-align: left;
      padding: 10px 6px;
      border-bottom: 2px solid rgba(60, 30, 5, 0.35);
      font-size: 1rem;
    }
    .entry b {
      display: block;
      font: 700 1.1875rem/1.2 var(--head);
    }
    .entry .big {
      font: 400 2.75rem/1 var(--impact);
      width: 58px;
      color: var(--c);
    }
    .line {
      display: block;
      height: 6px;
      margin: 5px 0 3px;
      background: rgba(60, 30, 5, 0.2);
    }
    .line i {
      display: block;
      height: 100%;
      background: var(--c);
    }

    /* ---------- pictures ---------- */
    .plate {
      position: relative;
      isolation: isolate;
      display: grid;
      place-items: center;
      flex: none;
    }
    .plate svg {
      position: absolute;
      z-index: -1;
      width: 100%;
      height: 100%;
      fill: color-mix(in srgb, var(--rc, #7b4a2a) 45%, #cbb27c);
      opacity: 0.75;
    }
    .plate img {
      display: block;
      object-fit: contain;
      filter: drop-shadow(0 4px 3px rgba(40, 20, 0, 0.45));
    }
    .try {
      width: 100%;
      color: #06101c;
    }
    .seal {
      position: absolute;
      right: 5%;
      bottom: 6%;
      padding: 8px 6px;
      writing-mode: vertical-rl;
      font: 400 1.375rem/1 var(--impact);
      color: #fbeccb;
      background: var(--red);
      border-radius: 5px;
      rotate: 8deg;
      box-shadow:
        0 0 0 2px #eedfb9,
        0 0 0 4px var(--red);
      opacity: 0.92;
    }

    /* ---------- beasts ---------- */
    .glyph {
      position: absolute;
      z-index: -1;
      right: 2px;
      top: 44px;
      font: 400 11rem/1 var(--impact);
      color: rgba(120, 50, 20, 0.14);
    }
    .epithet {
      font-style: italic;
      font-size: 1.125rem;
      margin-top: -4px;
    }
    .beast .plate {
      height: clamp(190px, 33vh, 330px);
    }
    .beast .plate {
      grid-template-rows: 100%;
    }
    .beast .plate svg {
      height: 118%;
      width: 118%;
      top: -9%;
    }
    .beast .plate img {
      height: 100%;
      max-width: 100%;
      aspect-ratio: 1;
    }
    .traits {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .traits span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      font: 700 0.875rem/1.1 var(--head);
      color: #fff6df;
      background: #3a2416;
      clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
    }
    .traits app-icon {
      display: inline-flex;
      color: var(--c, #f0c766);
    }
    .first::first-letter {
      float: left;
      font: 400 2.75rem/0.95 var(--impact);
      padding: 3px 8px 0 0;
      color: var(--red);
    }
    .note {
      padding: 10px 12px;
      font-style: italic;
      border: 2px dashed rgba(163, 32, 47, 0.6);
      color: #7c1522;
    }
    .note.locked {
      display: flex;
      gap: 8px;
      align-items: center;
      font-style: normal;
      font-size: 0.9375rem;
      color: #5d452e;
      border-color: rgba(60, 30, 5, 0.35);
    }
    .found {
      font: 700 0.9375rem/1.3 var(--head);
    }

    /* ---------- gear ---------- */
    .kinds {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 4px;
      margin-right: 46px;
    }
    .kinds button {
      height: 46px;
      padding: 4px;
      background: rgba(80, 45, 10, 0.16);
    }
    .kinds img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .kinds .on {
      background: #3a2050;
      box-shadow: 0 0 0 2px #c9973a;
    }
    .ranks {
      display: flex;
      gap: 3px;
    }
    .ranks button {
      flex: 1;
      height: 44px;
      font: 400 1.0625rem/1 var(--impact);
      background: rgba(80, 45, 10, 0.18);
      clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
    }
    .ranks .on {
      color: #140c1c;
      background: linear-gradient(180deg, color-mix(in srgb, var(--rc) 55%, #fff), var(--rc));
    }
    section {
      flex: 1 0 auto;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      align-content: center;
      gap: 0 8px;
      border-top: 1px solid rgba(60, 30, 5, 0.3);
      padding-top: 6px;
    }
    section h2 {
      grid-column: 1 / -1;
      margin: 0;
      font: 700 1.0625rem/1.2 var(--head);
    }
    .version {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-size: 0.9375rem;
      line-height: 1.1;
      text-align: center;
      color: #5d452e;
    }
    .version .plate {
      width: 100%;
      height: clamp(70px, 12.5vh, 116px);
    }
    .version img {
      width: 92%;
      height: 94%;
      min-height: 0;
    }
    .version.got {
      color: var(--ink);
      font-weight: 700;
    }
    .tick {
      position: absolute;
      right: 0;
      bottom: 2px;
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      color: #fbeccb;
      background: var(--red);
      border: 2px solid #eedfb9;
      border-radius: 50%;
    }

    /* ---------- ribbons ---------- */
    nav {
      position: relative;
      z-index: 4;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
    }
    nav button {
      display: grid;
      justify-items: center;
      gap: 4px;
      padding: 8px 0 14px;
      font: 700 0.8125rem/1.1 var(--head);
      color: #f8ecd0;
      background: color-mix(in srgb, var(--c) 48%, #150c20);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 9px), 0 100%);
      transition: transform 0.2s cubic-bezier(0.3, 1.7, 0.5, 1);
    }
    nav .on {
      color: #fff;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 82%, #fff), var(--c) 30%);
      transform: translateY(-7px);
    }

    /* ---------- detail ---------- */
    .veil {
      position: absolute;
      inset: 0;
      z-index: 20;
      display: grid;
      place-items: center;
      padding: 16px;
      background: rgba(8, 4, 14, 0.72);
      animation: fade 0.15s;
    }
    .card {
      position: relative;
      width: min(100%, 400px);
      max-height: 100%;
      overflow: auto;
      padding: 18px 20px 22px;
      display: grid;
      gap: 10px;
      animation: rise 0.25s cubic-bezier(0.2, 1, 0.3, 1);
    }
    .card .plate {
      height: min(46vh, 300px);
    }
    .card .plate img {
      height: min(42vh, 272px);
      max-width: 100%;
    }
    .card h2 {
      font: 400 1.5rem/1.15 var(--impact);
    }
    .facts {
      display: flex;
      align-items: center;
      gap: 10px;
      font: 700 1rem/1.2 var(--head);
    }
    .shut {
      position: absolute;
      z-index: 2;
      right: 6px;
      top: 6px;
      width: 48px;
      height: 48px;
      display: grid;
      place-items: center;
    }
    @media (max-height: 520px) and (orientation: landscape),
      (min-width: 900px) and (orientation: landscape) {
      /* The book lies open: ribbons on its right side and pages with two columns. */
      .room {
        grid-template: minmax(0, 1fr) / minmax(0, 1fr) 96px;
        gap: 12px;
        padding: 14px var(--right) calc(12px + env(safe-area-inset-bottom)) calc(var(--left) + 6px);
      }
      .leave {
        top: 12px;
        right: calc(var(--right) + 24px);
        height: 44px;
      }
      nav {
        grid-template: repeat(4, minmax(0, 1fr)) / 1fr;
        padding-top: 52px;
      }
      nav button {
        align-content: center;
        padding: 0 12px 0 4px;
        clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 50%, 100% 100%, 0 100%);
      }
      nav .on {
        transform: translateX(-7px);
      }
      .cover {
        grid-template: 1fr auto auto auto 1fr / 1fr 1.1fr;
        padding: 20px 26px 20px 36px;
      }
      .crest {
        grid-area: 1 / 1 / -1;
        align-self: center;
        width: min(36vw, 62vh);
      }
      .cover .name {
        grid-area: 2 / 2;
        margin: 0;
        font-size: 2.25rem;
      }
      .runes {
        grid-area: 3 / 2;
      }
      .hint {
        grid-area: 4 / 2;
        align-self: center;
        padding: 22px 0 0;
      }
      .body {
        padding: 14px 20px 6px 28px;
        gap: 8px;
      }
      .paper h1 {
        padding-right: 0;
        font-size: 1.5rem;
      }
      footer {
        margin-top: -6px;
      }
      footer button {
        height: 38px;
      }
      .beast {
        display: grid;
        grid-template-columns: 38% minmax(0, 1fr);
        grid-auto-rows: max-content;
        column-gap: 26px;
      }
      .beast > * {
        grid-column: 2;
      }
      .beast .plate {
        grid-area: 1 / 1 / span 9;
        position: sticky;
        top: 8px;
        height: 58vh;
      }
      .index {
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-auto-rows: max-content;
        column-gap: 28px;
      }
      .index > :not(.entry) {
        grid-column: 1;
      }
      .index .entry {
        grid-column: 2;
      }
      .index .over {
        grid-row: 1;
      }
      .index h1 {
        grid-row: 2;
      }
      .index .tale {
        grid-row: 3;
      }
      .index .tale.small {
        grid-row: 4;
      }
      .index .entry:nth-of-type(1) {
        grid-row: 1 / span 2;
      }
      .index .entry:nth-of-type(2) {
        grid-row: 3;
      }
      .index .entry:nth-of-type(3) {
        grid-row: 4;
      }
      .kit {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
        grid-auto-rows: max-content;
        gap: 8px 18px;
      }
      .kit section {
        grid-column: 1 / -1;
        grid-template-columns: 88px repeat(3, minmax(0, 1fr));
        align-items: center;
      }
      .kit h2 {
        grid-column: 1;
      }
      .kinds {
        grid-area: 1 / 2;
        margin: 0;
      }
      .kit h1 {
        grid-area: 1 / 1;
        align-self: center;
      }
      .ranks {
        grid-area: 2 / 1 / auto / -1;
      }
      .ranks button {
        height: 40px;
      }
      .version .plate {
        height: min(27vh, 104px);
      }
      .version {
        font-size: 0.875rem;
      }
      .card {
        width: min(100%, 640px);
        grid-template-columns: 42% minmax(0, 1fr);
        column-gap: 22px;
      }
      .card > * {
        grid-column: 2;
      }
      .card > .shut {
        grid-area: 1 / 1;
      }
      .card .plate {
        grid-area: 1 / 1 / span 8;
        align-self: center;
        height: 56vh;
      }
      .card .plate img {
        height: 52vh;
      }
      .card h2 {
        padding-right: 40px;
      }
    }
  `,
})
export class Codex {
  protected readonly game = inject(GameService);
  protected wear(i: Item) {
    this.game.summon(i);
    this.open.set(null);
    this.game.notify('Equipado');
  }
  protected readonly splash = SPLASH;
  protected readonly star = STAR;
  protected readonly ranks = RANKS;
  protected readonly rankColors = RANK_COLORS;
  protected readonly gives = GIVES;
  protected readonly classes = CLASSES;
  protected readonly start = START;
  protected readonly last = PAGES.length - 1;
  protected readonly chapters = [
    { id: 'indice', label: 'Índice', icon: 'book', color: '#8b5fc7' },
    { id: 'monstruos', label: 'Monstruos', icon: 'skull', color: '#c22b3f' },
    ...(ARMS ? ([{ id: 'armas', label: 'Armas', icon: 'swords', color: '#2c6fb8' }] as const) : []),
    { id: 'armaduras', label: 'Armaduras', icon: 'shield', color: '#b9791c' },
  ] as const;

  protected readonly at = signal(bookmark);
  /** The leaf in the air: going on it is the old page, going back it is the new one. */
  protected readonly flip = signal<{ over: number; under: number; dir: number } | null>(null);
  protected readonly under = computed(() => this.flip()?.under ?? this.at());
  protected readonly now = computed(() => PAGES[this.at()]);
  protected readonly open = signal<ReturnType<Codex['version']> | null>(null);
  protected readonly chapter = computed(() => {
    const i = this.at();
    return i >= START.armaduras
      ? 'armaduras'
      : ARMS && i >= START.armas
        ? 'armas'
        : i >= START.monstruos
          ? 'monstruos'
          : 'indice';
  });
  protected from: { x: number; y: number } | null = null;

  private readonly own = this.game.save()!.hero.cls;
  private readonly seen = computed(() => new Set(this.game.save()?.codex?.items));
  private readonly kills = computed(() => this.game.save()?.codex?.kills ?? {});
  protected readonly contents = computed(() => {
    const arms = new Set<string>(WEAPON_PAGES.map((w) => w.cls));
    const all = [...this.seen()];
    const weapons = all.filter((k) => arms.has(k.split('-')[0])).length;
    return [
      {
        id: 'monstruos' as const,
        label: 'Monstruos',
        kanji: '魔',
        color: '#a3202f',
        have: Object.values(this.kills()).filter((n) => n > 0).length,
        total: TOTAL_MONSTERS,
      },
      ...(ARMS
        ? [
            {
              id: 'armas' as const,
              label: 'Armas',
              kanji: '剣',
              color: '#245c9c',
              have: weapons,
              total: TOTAL_ITEMS / 2,
            },
          ]
        : []),
      {
        id: 'armaduras' as const,
        label: 'Armaduras y reliquias',
        kanji: '鎧',
        color: '#96600f',
        have: all.length - weapons,
        total: ARMS ? TOTAL_ITEMS / 2 : TOTAL_ITEMS,
      },
    ];
  });

  protected page = (i: number) => PAGES[i];
  protected has = (i: Item) => this.seen().has(itemKey(i, this.own));
  /** Helmets are photographed in 3D: their volume is what makes them. */
  protected art = (i: Item, size?: number) =>
    (i.slot === 'casco' ? itemImage : itemArt)(i, this.own, size);

  protected turn(dir: 1 | -1) {
    this.go(this.at() + dir);
  }
  protected go(to: number) {
    const now = this.at();
    if (this.flip() || to === now || to < 0 || to > this.last) return;
    const dir = to > now ? 1 : -1;
    this.flip.set({ dir, over: dir > 0 ? now : to, under: dir > 0 ? to : now });
    this.at.set((bookmark = to));
    // In case the browser never reports the end of the animation.
    setTimeout(() => this.flip.set(null), TURN + 80);
  }
  protected landed(e: AnimationEvent) {
    if (e.animationName.includes('leaf')) this.flip.set(null);
  }
  protected grab(e: PointerEvent) {
    this.from = { x: e.clientX, y: e.clientY };
  }
  protected release(e: PointerEvent) {
    if (!this.from) return;
    const [x, y] = [e.clientX - this.from.x, e.clientY - this.from.y];
    this.from = null;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) this.turn(x < 0 ? 1 : -1);
  }

  protected monster(p: MonsterPage) {
    const def = MONSTERS[p.id as MonsterId];
    const a = AFFINITY[p.id];
    return {
      boss: p.boss,
      name: p.boss ? def.boss : def.name,
      tale: TALES[p.id][+p.boss],
      img: monsterImage(p.id, p.boss, true),
      weak: ELEMENTS[a.weak],
      resist: ELEMENTS[a.resist],
      pace: def.tempo < 0.93 ? 'Ataca rápido' : def.tempo > 1.05 ? 'Ataca lento' : 'Ritmo medio',
      kills: this.kills()[killKey(p.id, p.boss)] ?? 0,
      need: SECRET_AT[+p.boss],
    };
  }
  protected titleOf(p: GearPage) {
    return p.slot === 'arma'
      ? WEAPON_PAGES.find((w) => w.cls === p.cls)!.title
      : ARMOR_PAGES.find((a) => a.slot === p.slot)!.title;
  }
  protected kindsOf(p: GearPage) {
    const weapons = p.slot === 'arma';
    const list: { slot: Slot; cls?: ClassId; title: string }[] = weapons
      ? WEAPON_PAGES.map((w) => ({ ...w, slot: 'arma' as const }))
      : ARMOR_PAGES;
    return list.map((k, i) => ({
      title: k.title,
      at: START[weapons ? 'armas' : 'armaduras'] + i * RANKS.length,
      on: k.slot === p.slot && k.cls === p.cls,
      item: sample(k.slot, k.cls, p.rank, 0),
    }));
  }
  protected formsOf(p: GearPage) {
    return [0, 1, 2].map((form) => {
      const versions = [0, 1, 2].map((m) => this.version(p, form, m));
      return {
        noun: nounOf(p.slot, p.cls ?? this.own, form),
        versions,
      };
    });
  }
  private version(p: GearPage, form: number, material: number) {
    const cls = p.cls ?? this.own;
    const variant = material * 3 + form;
    const item = sample(p.slot, p.cls, p.rank, variant);
    return {
      item,
      color: paletteOf(item).glow,
      name: itemName(p.slot, p.rank, variant, cls),
      form: formText(p.slot, cls, form),
      saga: SAGAS[p.rank][material],
    };
  }
}
