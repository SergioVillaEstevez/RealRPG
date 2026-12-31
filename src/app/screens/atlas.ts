import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Chart, View } from '../art/atlas';
import { MONSTERS, RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import { CAVES, DUNGEONS } from '../core/dungeon';
import {
  At,
  Camp,
  EDGE,
  landAt,
  landName,
  LANDSCAPES,
  rankOf,
  REGIONS,
  Rift,
  Site,
  siteKey,
  sites,
  Town,
  TOWNS,
  UNIQUES,
} from '../core/realm';
import { PEAKS } from '../core/peaks';
import { GameService } from '../core/game.service';
import { Rank } from '../core/models';
import { MASTERS, SCHOOLS } from '../core/fighters';
import { Controls } from '../ui/controls';
import { Icon } from '../ui/icon';

/** What the player has marked to go to. */
export interface Flag extends At {
  name: string;
}
type Kind = 'ciudad' | 'brecha' | 'campo' | 'unico' | 'lugar' | 'cueva';
interface Pin extends At {
  key: string;
  kind: Kind;
  icon: string;
  name: string;
  /** What it is, how hard, and some words about it. */
  sub: string;
  text: string;
  color: string;
  rank: Rank;
  done?: boolean;
  shut?: boolean;
  town?: number;
}
const KINDS: { id: Kind; icon: string; name: string }[] = [
  { id: 'ciudad', icon: 'gem', name: 'Ciudades' },
  { id: 'brecha', icon: 'portal', name: 'Brechas' },
  { id: 'unico', icon: 'skull', name: 'Únicos' },
  { id: 'campo', icon: 'tent', name: 'Campamentos' },
  { id: 'lugar', icon: 'star', name: 'Lugares' },
  { id: 'cueva', icon: 'rock', name: 'Cuevas' },
];
const MOST = 13;
const hidden = signal<ReadonlySet<Kind>>(new Set());

/** The map of the world on the whole screen: it can be dragged, brought near, and asked. */
@Component({
  selector: 'app-atlas',
  imports: [Icon],
  template: `
    <div
      #sheet
      class="sheet"
      role="dialog"
      aria-label="Mapa del mundo"
      [style.width.px]="size().w"
      [style.height.px]="size().h"
      [class.turned]="size().turned"
      [style.--turn.px]="size().h"
      [attr.data-near]="near()"
      (pointerdown)="down($event)"
      (pointermove)="drag($event)"
      (pointerup)="up($event)"
      (pointercancel)="up($event)"
      (wheel)="wheel($event)"
    >
      <canvas #base></canvas>
      <canvas #top></canvas>
      <div #pins class="pins">
        @for (r of regions; track r.name; let i = $index) {
          <div class="zone" [style.--x]="r.x" [style.--z]="r.z" [class.dark]="!seen()[i]">
            <b class="impact">{{ r.name }}</b>
            <span
              ><i class="rank" [style.--rc]="colors[i]">{{ ranks[i] }}</i>
              {{ seen()[i] ? 'Nivel ' + levels[i] : 'Sin explorar' }}</span
            >
          </div>
        }
        @for (l of lands(); track l.name) {
          <span class="land" [style.--x]="l.x" [style.--z]="l.z">{{ l.name }}</span>
        }
        @for (p of shown(); track p.key) {
          <button
            class="pin"
            [class]="p.kind"
            [class.done]="p.done"
            [class.unknown]="p.shut"
            [class.on]="picked()?.key === p.key"
            [style.--x]="p.x"
            [style.--z]="p.z"
            [style.--c]="p.color"
            [attr.aria-label]="p.name + '. ' + p.sub"
            (click)="pick(p)"
            (focus)="reach(p)"
          >
            <i><app-icon [name]="p.icon" [size]="p.kind === 'ciudad' ? 20 : 17" /></i>
            <span>{{ p.name }}</span>
          </button>
        }
        @if (goal(); as g) {
          <i class="goal" [style.--x]="g.x" [style.--z]="g.z"><app-icon name="scroll" /></i>
        }
        @if (flag(); as f) {
          <i class="flag" [style.--x]="f.x" [style.--z]="f.z"
            ><app-icon name="flag" [size]="26"
          /></i>
        }
        @if (spot(); as s) {
          <i class="spot" [style.--x]="s.x" [style.--z]="s.z"></i>
        }
        <i class="me" [style.--x]="at().x" [style.--z]="at().z"
          ><svg
            viewBox="-12 -12 24 24"
            width="34"
            height="34"
            [style.transform]="'rotate(' + (180 - (face() * 180) / 3.14159265) + 'deg)'"
          >
            <path d="M0-10L8 9 0 4.500-8 9z" /></svg
        ></i>
      </div>

      <div class="title">
        <h1 class="impact">Mapa del mundo</h1>
        <p>
          Estás en <b>{{ here() }}</b>. Torres subidas: {{ climbed() }} de 6
        </p>
      </div>
      <button class="round closer" (click)="closed.emit()" aria-label="Cerrar el mapa">
        <app-icon name="close" />
      </button>

      <nav class="kinds" aria-label="Qué se ve en el mapa">
        @for (k of kinds; track k.id) {
          <button
            [class.off]="off().has(k.id)"
            [attr.aria-pressed]="!off().has(k.id)"
            [attr.aria-label]="k.name"
            (click)="toggle(k.id)"
          >
            <app-icon [name]="k.icon" [size]="18" /><span>{{ k.name }}</span>
          </button>
        }
      </nav>

      <div class="near">
        <button class="round" (click)="step(1.6)" aria-label="Acercar"><b>+</b></button>
        <button class="round" (click)="step(1 / 1.6)" aria-label="Alejar"><b>−</b></button>
        <button class="round" (click)="toMe()" aria-label="Ir a donde estoy">
          <app-icon name="hunter" />
        </button>
      </div>
      <div class="scale" aria-hidden="true">
        <i [style.width.px]="rule().w"></i><span class="num">{{ rule().m }} m</span>
      </div>

      @if (card(); as c) {
        <aside
          class="card"
          [style.--c]="c.color"
          (pointerdown)="$event.stopPropagation()"
          (pointerup)="$event.stopPropagation()"
          (wheel)="$event.stopPropagation()"
        >
          <p class="row">
            <span class="rank" [style.--rc]="colors[c.rank]">{{ ranks[c.rank] }}</span>
            <span class="small grow">{{ c.sub }}</span>
          </p>
          <h2 class="impact">{{ c.name }}</h2>
          <p class="words">{{ c.text }}</p>
          <p class="small far">
            <app-icon name="walk" [size]="18" />A <b class="num">{{ far(c) }} m</b> de ti
          </p>
          @if (c.town !== undefined && !c.shut) {
            <button class="btn block" (click)="travel.emit(c.town)">Viajar</button>
          }
          @if (marked(c)) {
            <button class="btn ghost block" (click)="flagged.emit(null)">Quitar la marca</button>
          } @else {
            <button
              class="btn block"
              [class.ghost]="c.town !== undefined && !c.shut"
              (click)="flagged.emit({ x: c.x, z: c.z, name: c.name })"
            >
              Marcar el camino
            </button>
          }
          <button class="none" (click)="drop()">Cerrar ficha</button>
        </aside>
      } @else {
        <button class="leave" (click)="left.emit()">Salir del mundo virtual</button>
      }
    </div>
  `,
  styleUrl: './atlas.css',
})
export class Atlas implements AfterViewInit, OnDestroy {
  private readonly game = inject(GameService);
  private readonly controls = inject(Controls);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly sheet = viewChild.required<ElementRef<HTMLElement>>('sheet');
  private readonly base = viewChild.required<ElementRef<HTMLCanvasElement>>('base');
  private readonly top = viewChild.required<ElementRef<HTMLCanvasElement>>('top');
  private readonly pins = viewChild.required<ElementRef<HTMLElement>>('pins');

  readonly at = input.required<At>();
  readonly face = input(0);
  readonly seen = input.required<boolean[]>();
  readonly known = input.required<number[]>();
  readonly rifts = input.required<Rift[]>();
  readonly camps = input.required<(Camp & { done: boolean })[]>();
  readonly uniques = input.required<typeof UNIQUES>();
  readonly masters = input<{ x: number; z: number; i: number }[]>([]);
  readonly goal = input<At>();
  readonly flag = input<Flag | null>(null);
  readonly travel = output<number>();
  readonly flagged = output<Flag | null>();
  readonly closed = output<void>();
  readonly left = output<void>();

  protected readonly regions = REGIONS;
  protected readonly colors = RANK_COLORS;
  protected readonly ranks = RANKS;
  protected readonly levels = RAID_LEVEL;
  protected readonly kinds = KINDS;
  protected readonly off = hidden.asReadonly();
  protected readonly size = signal({ w: 1, h: 1, turned: false });
  protected readonly near = signal(0);
  protected readonly rule = signal({ w: 60, m: 100 });
  protected readonly picked = signal<Pin | null>(null);
  /** Somewhere without a name that has been touched. */
  protected readonly spot = signal<Pin | null>(null);
  protected readonly card = computed(() => this.picked() ?? this.spot());

  private readonly finds = computed(() => new Set(this.game.save()?.finds));
  protected readonly here = computed(() => landName(landAt(this.at().x, this.at().z)).name);
  protected readonly climbed = computed(
    () => REGIONS.filter((_, i) => this.finds().has('m' + i)).length,
  );
  protected readonly lands = computed(() =>
    LANDSCAPES.filter((_, i) => this.seen()[rankOf(6 + i)]),
  );
  private readonly all = computed<Pin[]>(() => [
    ...this.rifts().map((r) => ({
      ...{ x: r.x, z: r.z, rank: r.rank, key: r.key, kind: 'brecha' as const, icon: 'portal' },
      name: DUNGEONS[r.rank].name,
      sub: `Brecha de rango ${RANKS[r.rank]}`,
      text: `${DUNGEONS[r.rank].text}. Se cierra en ${Math.max(1, Math.ceil((r.until - Date.now()) / 60_000))} min.`,
      color: RANK_COLORS[r.rank],
    })),
    ...this.camps().map((c) => ({
      ...{ x: c.x, z: c.z, rank: c.rank, key: 'k' + c.id, kind: 'campo' as const, icon: 'tent' },
      ...{ name: c.name, done: c.done, color: '#ffb347' },
      sub: `Campamento, nivel ${RAID_LEVEL[c.rank]}`,
      text: c.done
        ? 'Ya lo has saqueado. Volverán a llenarlo dentro de un rato.'
        : 'Vence a los guardias y abre su cofre.',
    })),
    ...sites().flatMap((s) => this.place(s)),
    ...this.uniques().map((u) => ({
      ...{ x: u.x, z: u.z, rank: u.rank, key: 'u' + u.name, kind: 'unico' as const },
      ...{ icon: 'skull', name: u.name, color: '#ff6b84' },
      sub: `Monstruo único, nivel ${RAID_LEVEL[u.as ?? u.rank]}`,
      text: `${MONSTERS[u.monster].name} con nombre propio. Pega fuerte y guarda buen botín.`,
    })),
    ...this.masters().map(({ x, z, i }) => {
      const { name, school } = MASTERS[i];
      const s = SCHOOLS[school];
      return {
        ...{ x, z, rank: i as Rank, key: 'x' + i, kind: 'unico' as const, icon: 'kick', name },
        ...{ color: s.color, sub: `${s.name}, nivel ${RAID_LEVEL[i as Rank]}` },
        text: 'Pelea como tú, con puños y patadas, y no perdona un golpe repetido. Un combate al día.',
      };
    }),
    ...TOWNS.map((t, i) => this.city(t, i)),
  ]);
  protected readonly shown = computed(() => this.all().filter((p) => !this.off().has(p.kind)));

  private chart?: Chart;
  private readonly view: View = { x: 0, z: 0, k: 1 };
  /** Where the view is going by itself. */
  private aim: View | null = null;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** How far the fingers have gone since they touched, to tell a touch from a drag. */
  private gone = 0;
  private flick = { x: 0, y: 0 };
  private raf = 0;
  private old = 0;
  private readonly keys = new Set<string>();
  private readonly watch = new ResizeObserver(() => this.fit());

  constructor() {
    effect(() => {
      const [seen, finds] = [this.seen(), this.finds()];
      untracked(() => this.chart?.reveal(seen, finds));
    });
  }
  ngAfterViewInit() {
    this.chart = new Chart(this.base().nativeElement, this.top().nativeElement);
    this.chart.reveal(this.seen(), this.finds());
    this.fit();
    // First the whole world, and then down to where one is.
    Object.assign(this.view, { x: 0, z: 0, k: this.least() });
    // With the gamepad one starts on what is closest.
    if (this.controls.device() === 'pad') {
      const all = this.shown();
      const gap = (p: At) => Math.hypot(p.x - this.at().x, p.z - this.at().z);
      const i = all.reduce((best, p, n) => (gap(p) < gap(all[best]) ? n : best), 0);
      this.host.querySelectorAll<HTMLElement>('.pin')[i]?.focus({ preventScroll: true });
    }
    this.toMe();
    this.watch.observe(this.host);
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    this.controls.sheet = (x, y, k, dt) => {
      if (x || y) this.slide(-x * dt * 900, -y * dt * 900);
      if (k) this.closer(1 + k * dt * 1.8);
    };
    this.old = performance.now();
    this.raf = requestAnimationFrame(this.turn);
  }
  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    this.watch.disconnect();
    removeEventListener('keydown', this.key);
    removeEventListener('keyup', this.key);
    this.controls.sheet = null;
    this.chart?.dispose();
  }

  /* ---------- what there is ---------- */
  private city(t: Town, i: number): Pin {
    const known = this.known().includes(i);
    const has = (k: string) => t.houses.some((h) => h.kind === k);
    const more = [has('gremio') && 'gremio', has('templo') && 'templo', has('torre') && 'torre'];
    return {
      ...{ x: t.x, z: t.z, rank: t.rank, key: 't' + i, kind: 'ciudad', town: i, shut: !known },
      ...{ icon: known ? 'gem' : 'lock', name: t.name, color: '#8fdcff' },
      sub: `${t.rings.length > 1 ? 'Ciudad' : 'Pueblo'} de ${REGIONS[t.rank].name}`,
      text: known
        ? `Hay ${['herrero', 'alquimista', 'taberna', ...more.filter(Boolean)].join(', ')}.`
        : 'Llega andando y toca su cristal. Después podrás viajar aquí desde el mapa.',
    };
  }
  private place(s: Site): Pin[] {
    const key = siteKey(s);
    const found = this.finds().has(key);
    const at = { x: s.x, z: s.z, rank: s.rank, key };
    if (s.kind === 'cueva')
      return found
        ? [
            {
              ...{ ...at, kind: 'cueva', icon: 'rock', color: '#9ff0d8' },
              name: s.peak === undefined ? CAVES[s.rank].name : `Cueva: ${PEAKS[s.peak].name}`,
              sub: `Cueva, nivel ${RAID_LEVEL[s.rank]}`,
              text: CAVES[s.rank].text,
            },
          ]
        : [];
    if (s.kind === 'cumbre') {
      const { name, text, high } = PEAKS[s.peak!];
      return [
        {
          ...{ ...at, kind: 'lugar', icon: 'crown', color: '#ffd257', done: found },
          name,
          sub: `Montaña de ${high} metros`,
          text: found
            ? `${text}. Ya la has conquistado.`
            : `${text}. Hay un sendero que da la vuelta hasta la cumbre. También se puede volar.`,
        },
      ];
    }
    if (s.kind === 'mirador')
      return [
        {
          ...{ ...at, kind: 'lugar', icon: 'tower', color: '#ffd9a0', done: found },
          name: 'Torre de vigía',
          sub: REGIONS[s.rank].name,
          text: found
            ? 'Ya has subido. Desde arriba se veía toda la región.'
            : 'Sube a lo alto y se despejarán las nubes de esta región.',
        },
      ];
    if (!this.seen()[s.rank]) return [];
    return [
      {
        ...{ ...at, kind: 'lugar', icon: 'star', color: '#ffd9a0', done: found },
        name: 'Ruina antigua',
        sub: REGIONS[s.rank].name,
        text: found
          ? 'Ya resolviste su acertijo.'
          : 'Cuatro piedras y una tablilla. Toca las piedras en el orden que dice.',
      },
    ];
  }
  protected far(p: At) {
    return Math.round(Math.hypot(p.x - this.at().x, p.z - this.at().z)).toLocaleString('es');
  }
  protected marked(p: At) {
    const f = this.flag();
    return !!f && f.x === p.x && f.z === p.z;
  }
  protected toggle(k: Kind) {
    hidden.update((s) => {
      const n = new Set(s);
      if (!n.delete(k)) n.add(k);
      return n;
    });
    if (this.picked()?.kind === k) this.picked.set(null);
  }
  protected pick(p: Pin) {
    if (this.gone > 8) return;
    this.spot.set(null);
    this.picked.set(p);
    this.goTo(p, Math.max(this.view.k, 1.5));
  }
  /** Going through them with the gamepad, the map follows. */
  protected reach(p: Pin) {
    if (this.controls.device() === 'pad') this.goTo(p, (this.aim ?? this.view).k);
  }
  protected drop() {
    this.picked.set(null);
    this.spot.set(null);
  }

  /* ---------- the view ---------- */
  private fit() {
    const [w, h] = [this.host.clientWidth, this.host.clientHeight];
    if (!w || !h) return;
    // A map is wider than tall: on a phone held upright it lies down.
    const turned = h > w * 1.15 && this.controls.device() === 'touch';
    const s = turned ? { w: h, h: w, turned } : { w, h, turned };
    this.size.set(s);
    this.chart?.size(s.w, s.h);
    this.view.k = Math.max(this.view.k, this.least());
  }
  /** From so far the world still fills the screen from side to side. */
  private least() {
    const { w, h } = this.size();
    return Math.max(Math.min(w, h) / (EDGE * 2), Math.max(w, h) / (EDGE * 2 + 480));
  }
  private keep(v: View) {
    const { w, h } = this.size();
    v.k = Math.max(this.least(), Math.min(MOST, v.k));
    const wall = (c: number, half: number) => {
      const most = Math.max(0, EDGE + 70 - half) + (this.card() ? 170 / v.k : 0);
      return Math.max(-most, Math.min(most, c));
    };
    v.x = wall(v.x, w / 2 / v.k);
    v.z = wall(v.z, h / 2 / v.k);
    return v;
  }
  private goTo(p: At, k: number) {
    // The card covers the right side.
    const off = this.card() ? Math.min(150, this.size().w * 0.16) / k : 0;
    this.aim = this.keep({ x: p.x + off, z: p.z, k });
    this.flick = { x: 0, y: 0 };
  }
  protected toMe() {
    this.goTo(this.at(), Math.max(1.4, this.least() * 2));
  }
  protected step(k: number) {
    const from = this.aim ?? this.view;
    this.aim = this.keep({ ...from, k: from.k * k });
  }
  private slide(dx: number, dy: number) {
    this.aim = null;
    this.view.x -= dx / this.view.k;
    this.view.z -= dy / this.view.k;
    this.keep(this.view);
  }
  /** Nearer or farther, with one point of the screen still in its place. */
  private closer(k: number, x = this.size().w / 2, y = this.size().h / 2) {
    const [v, { w, h }] = [this.view, this.size()];
    this.aim = null;
    const [px, pz] = [v.x + (x - w / 2) / v.k, v.z + (y - h / 2) / v.k];
    v.k = Math.max(this.least(), Math.min(MOST, v.k * k));
    v.x = px - (x - w / 2) / v.k;
    v.z = pz - (y - h / 2) / v.k;
    this.keep(v);
  }
  private readonly turn = (now: number) => {
    this.raf = requestAnimationFrame(this.turn);
    const dt = Math.min(0.05, (now - this.old) / 1000);
    this.old = now;
    const v = this.view;
    const on = (...k: string[]) => (k.some((c) => this.keys.has(c)) ? 1 : 0);
    const x = on('d', 'arrowright') - on('a', 'arrowleft');
    const y = on('s', 'arrowdown') - on('w', 'arrowup');
    if (x || y) this.slide(-x * dt * 700, -y * dt * 700);
    if (this.aim) {
      const q = 1 - Math.exp(-dt * 5);
      v.x += (this.aim.x - v.x) * q;
      v.z += (this.aim.z - v.z) * q;
      v.k *= (this.aim.k / v.k) ** q;
      if (
        Math.abs(this.aim.k / v.k - 1) < 0.002 &&
        Math.hypot(this.aim.x - v.x, this.aim.z - v.z) * v.k < 0.4
      ) {
        Object.assign(v, this.aim);
        this.aim = null;
      }
    } else if (!this.fingers.size && Math.hypot(this.flick.x, this.flick.y) > 8) {
      // It goes on sliding a little when let go.
      this.slide(this.flick.x * dt, this.flick.y * dt);
      const q = Math.exp(-dt * 4.5);
      this.flick = { x: this.flick.x * q, y: this.flick.y * q };
    }
    const s = this.pins().nativeElement.style;
    s.setProperty('--k', v.k.toFixed(4));
    s.setProperty('--px', (v.x * -v.k + this.size().w / 2).toFixed(1));
    s.setProperty('--pz', (v.z * -v.k + this.size().h / 2).toFixed(1));
    const near = v.k < Math.max(0.85, this.least() * 1.35) ? 0 : v.k < 2.2 ? 1 : 2;
    if (near !== this.near()) this.near.set(near);
    const m = [10, 20, 50, 100, 200, 500].find((n) => n * v.k > 52) ?? 500;
    if (m !== this.rule().m || Math.abs(m * v.k - this.rule().w) > 1)
      this.rule.set({ m, w: m * v.k });
    this.chart!.draw(v, now / 1000);
  };

  /* ---------- hands ---------- */
  /** A point of the glass, as the sheet sees it when it lies on its side or is drawn larger. */
  private local(e: { clientX: number; clientY: number }) {
    const r = this.sheet().nativeElement.getBoundingClientRect();
    const { w, turned } = this.size();
    const q = (turned ? r.height : r.width) / w;
    return turned
      ? { x: (e.clientY - r.top) / q, y: (r.right - e.clientX) / q }
      : { x: (e.clientX - r.left) / q, y: (e.clientY - r.top) / q };
  }
  protected down(e: PointerEvent) {
    if (!this.fingers.size) this.gone = 0;
    else this.gone = 99;
    this.flick = { x: 0, y: 0 };
    this.fingers.set(e.pointerId, this.local(e));
  }
  protected drag(e: PointerEvent) {
    const was = this.fingers.get(e.pointerId);
    if (!was) return;
    // The button was let go outside the window.
    if (e.pointerType === 'mouse' && !e.buttons) return void this.fingers.delete(e.pointerId);
    const is = this.local(e);
    const [dx, dy] = [is.x - was.x, is.y - was.y];
    this.gone += Math.hypot(dx, dy);
    if (this.fingers.size > 1) {
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)![1];
      const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y) + 1;
      this.slide(dx / 2, dy / 2);
      this.closer(gap(is) / gap(was), (is.x + other.x) / 2, (is.y + other.y) / 2);
    } else if (this.gone > 6) {
      this.slide(dx, dy);
      const q = 0.35;
      this.flick = {
        x: this.flick.x * (1 - q) + dx * 60 * q,
        y: this.flick.y * (1 - q) + dy * 60 * q,
      };
    }
    this.fingers.set(e.pointerId, is);
  }
  protected up(e: PointerEvent) {
    const p = this.fingers.get(e.pointerId);
    this.fingers.delete(e.pointerId);
    if (!p || this.fingers.size || this.gone > 8 || e.type === 'pointercancel') return;
    if ((e.target as Element).closest('button')) return;
    const [v, { w, h }] = [this.view, this.size()];
    const at = { x: v.x + (p.x - w / 2) / v.k, z: v.z + (p.y - h / 2) / v.k };
    this.picked.set(null);
    if (this.spot() || Math.hypot(at.x, at.z) > EDGE) return this.spot.set(null);
    const land = landAt(at.x, at.z);
    const rank = rankOf(land);
    const seen = this.seen()[rank];
    const { name, text } = landName(seen ? land : rank);
    this.spot.set({
      ...{ ...at, rank, name, key: 'spot', kind: 'lugar', icon: 'flag', color: RANK_COLORS[rank] },
      sub: seen ? `${REGIONS[rank].name}, nivel ${RAID_LEVEL[rank]}` : 'Sin explorar',
      text: seen ? text + '.' : 'Sube a la torre de vigía de esta región para ver qué hay.',
    });
  }
  protected wheel(e: WheelEvent) {
    e.preventDefault();
    const p = this.local(e);
    this.closer(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), p.x, p.y);
  }
  private readonly key = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.type === 'keyup') return void this.keys.delete(k);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm' && !e.repeat) return this.closed.emit();
    if (k === '+') this.step(1.4);
    else if (k === '-') this.step(1 / 1.4);
    else if (k.startsWith('arrow')) e.preventDefault();
    this.keys.add(k);
  };
}
