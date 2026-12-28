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
import { Router } from '@angular/router';
import { Mesh, Sprite, Vector3 } from 'three';
import { Actor, turn } from '../art/actor';
import { alarm, buildChest, shadow } from '../art/dungeon-world';
import { buildHunter } from '../art/hunter';
import { Rig } from '../art/kit';
import { buildMonster } from '../art/monsters';
import { chartOf, label, RealmWorld } from '../art/realm-world';
import { Stage } from '../art/stage';
import { CLASSES, RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import { canEnter, DUNGEONS } from '../core/dungeon';
import { GameService } from '../core/game.service';
import { Loot, Rank } from '../core/models';
import {
  At,
  Cache,
  caches,
  doorOf,
  heightAt,
  House,
  plaza,
  regionAt,
  REGIONS,
  Rift,
  rifts,
  Roamer,
  roamerFight,
  roamers,
  TOWNS,
  townAt,
  UNIQUES,
  wander,
} from '../core/realm';
import { randomSeed, Rng } from '../core/rng';
import { chestLoot, randomHunter } from '../core/rules';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';

const SPEED = 6.2;
/** Metres at which monsters are built, and at which they are forgotten. */
const NEAR = 40;
const FAR = 62;

interface Beast {
  g: Roamer;
  actors: Actor[];
  tag?: Sprite;
  x: number;
  z: number;
  face: number;
  state: 'calma' | 'caza' | 'vuelta';
  goal: At;
  wait: number;
  daze: number;
}
interface Person extends At {
  name: string;
  lines: string[];
  town: number;
  actor?: Actor;
  tag?: Sprite;
}
type Act =
  | { kind: 'brecha'; rift: Rift }
  | { kind: 'cofre'; chest: Cache }
  | { kind: 'tienda'; house: House; town: number }
  | { kind: 'hablar'; who: Person }
  | { kind: 'cristal' };

let chart: HTMLCanvasElement | undefined;
const CHART = 512;

/** The virtual world: walking from town to town, hunting, and looking for rifts. */
@Component({
  selector: 'app-realm',
  imports: [Icon, LootList],
  template: `
    <div class="screen">
      <div
        class="scene"
        (pointerdown)="aim($event, true)"
        (pointermove)="aim($event)"
        (pointerup)="gaze = null"
        (pointercancel)="gaze = null"
      >
        <canvas #c></canvas>
      </div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="colors[region()]">{{ ranks[region()] }}</span>
            <b class="impact name">{{ place() }}</b>
          </p>
          <div class="row life">
            <div class="bar hp grow"><i [style.transform]="'scaleX(' + hp() + ')'"></i></div>
            <span class="num small">{{ life() }}</span>
          </div>
          @if (lead(); as l) {
            <p class="goal small">
              <app-icon name="up" [size]="18" [style.transform]="'rotate(' + l.turn + 'rad)'" />
              <span
                >Brecha <b [style.color]="colors[l.rank]">{{ ranks[l.rank] }}</b> a
                {{ l.far }} m</span
              >
            </p>
          }
        </div>
        <button class="map" (click)="atlas.set(true)" aria-label="Abrir el mapa del mundo">
          <canvas #m width="208" height="208"></canvas>
        </button>
      </header>
      <div class="tools">
        <button (click)="home()" aria-label="Salir del mundo virtual">
          <app-icon name="close" />
        </button>
        <button (click)="game.sip()" [disabled]="!potions() || hp() >= 1" aria-label="Beber poción">
          <app-icon name="potion" /><b class="num">{{ potions() }}</b>
        </button>
      </div>

      @if (banner(); as b) {
        <div class="banner" [style.--c]="b.color">
          <p class="impact">{{ b.text }}</p>
          @if (b.more) {
            <p class="more">{{ b.more }}</p>
          }
        </div>
      }

      <div
        class="stick"
        (pointerdown)="move($event, true)"
        (pointermove)="move($event)"
        (pointerup)="release()"
        (pointercancel)="release()"
        (lostpointercapture)="release()"
        role="application"
        aria-label="Mover al cazador"
      >
        <i [style.transform]="'translate(' + knob().x + 'px,' + knob().y + 'px)'"></i>
      </div>
      @if (act(); as a) {
        <button class="act use" (click)="use(a)">
          <app-icon [name]="look(a).icon" [size]="34" /><span>{{ look(a).label }}</span>
        </button>
      } @else {
        <button
          class="act"
          [class.near]="prey()"
          (pointerdown)="strike()"
          (keydown.enter)="strike()"
        >
          <app-icon name="sword" [size]="34" /><span>Atacar</span>
        </button>
      }

      @if (talk(); as t) {
        <div class="talk win" role="dialog" [attr.aria-label]="t.who.name" (click)="listen()">
          <p class="impact">{{ t.who.name }}</p>
          <p>{{ t.who.lines[t.line] }}</p>
          <button class="btn slim">
            {{ t.line < t.who.lines.length - 1 ? 'Sigue' : 'Hasta luego' }}
          </button>
        </div>
      }

      @if (gate(); as g) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Brecha">
            <h1>Brecha de rango {{ ranks[g.rank] }}</h1>
            <p class="impact" [style.color]="colors[g.rank]">{{ dungeons[g.rank].name }}</p>
            <p class="dim">{{ dungeons[g.rank].text }}</p>
            @if (!allowed(g)) {
              <p>Te rechaza. Vuelve cuando seas nivel {{ levels[g.rank] - 3 }}.</p>
            } @else {
              @if (halfway(g)) {
                <p style="color: var(--gold)">
                  Tienes otra mazmorra a medias. Si entras aquí, la pierdes.
                </p>
              }
              <p class="dim small">Se cierra en {{ minutes(g) }} min. Dentro no corre el tiempo.</p>
              <button class="btn block" (click)="enter(g)">
                {{ game.run()?.rift?.key === g.key ? 'Seguir dentro' : 'Entrar' }}
              </button>
            }
            <button class="btn ghost block" (click)="gate.set(null)">Ahora no</button>
          </div>
        </div>
      }

      @if (found(); as f) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Cofre">
            <h1>Cofre abierto</h1>
            <app-loot [loot]="f.loot" />
            @if (f.overflow) {
              <p class="dim small">Mochila llena: lo que no cabía se ha convertido en esencia.</p>
            }
            <button class="btn block" (click)="found.set(null)">Recoger</button>
          </div>
        </div>
      }

      @if (atlas()) {
        <div class="over">
          <div class="win stack atlas" role="dialog" aria-label="Mapa del mundo">
            <div class="row between">
              <h1>Mapa del mundo</h1>
              <button class="closer" (click)="atlas.set(false)" aria-label="Cerrar">
                <app-icon name="close" />
              </button>
            </div>
            <div class="sheet-map">
              <img [src]="picture()" alt="" />
              @for (r of open(); track r.key) {
                <i class="pin rift" [style]="pin(r)" [style.--c]="colors[r.rank]"></i>
              }
              @for (u of legends(); track u.name) {
                <span class="pin beast" [style]="pin(u)" [attr.aria-label]="u.name"
                  ><app-icon name="skull" [size]="16"
                /></span>
              }
              <i class="pin me" [style]="pin(at)"></i>
              @for (t of towns; track t.name; let i = $index) {
                <button
                  class="pin town"
                  [style]="pin(t)"
                  [disabled]="!known().includes(i)"
                  (click)="travel(i)"
                >
                  <app-icon [name]="known().includes(i) ? 'gem' : 'lock'" [size]="16" />
                  <span>{{ t.name }}</span>
                </button>
              }
            </div>
            <p class="small">
              Toca una ciudad que ya conozcas para viajar a ella. Los puntos de color son brechas y
              las calaveras, monstruos únicos.
            </p>
          </div>
        </div>
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrls: ['./delve.css', './realm.css'],
})
export class Realm implements AfterViewInit, OnDestroy {
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly mini = viewChild.required<ElementRef<HTMLCanvasElement>>('m');

  protected readonly ranks = RANKS;
  protected readonly colors = RANK_COLORS;
  protected readonly levels = RAID_LEVEL;
  protected readonly dungeons = DUNGEONS;
  protected readonly towns = TOWNS;
  protected readonly known = computed(() => this.game.realm().towns);
  protected readonly hp = computed(() => this.game.save()?.hp ?? 1);
  protected readonly life = computed(() =>
    Math.ceil(this.hp() * (this.game.derived()?.hp ?? 1)).toLocaleString('es'),
  );
  protected readonly potions = computed(() => this.game.save()?.potions ?? 0);
  protected readonly region = signal<Rank>(0);
  protected readonly place = signal('');
  protected readonly lead = signal<{ rank: Rank; far: number; turn: number } | null>(null);
  protected readonly banner = signal<{ text: string; color: string; more?: string } | null>(null);
  protected readonly knob = signal({ x: 0, y: 0 });
  protected readonly act = signal<Act | null>(null);
  protected readonly prey = signal(false);
  protected readonly found = signal<{ loot: Loot; overflow: number } | null>(null);
  protected readonly gate = signal<Rift | null>(null);
  protected readonly talk = signal<{ who: Person; line: number } | null>(null);
  protected readonly atlas = signal(false);
  protected readonly open = signal<Rift[]>([]);
  protected readonly legends = computed(() => {
    const used = this.game.save()?.used ?? {};
    return UNIQUES.filter((_, i) => !(used[`ru:${i}`] > Date.now()));
  });
  protected readonly veil = signal(true);

  private stage!: Stage;
  private world!: RealmWorld;
  private hero!: Actor;
  private readonly beasts = new Map<string, Beast>();
  /** Figures of monsters left behind, ready for the next ones. */
  private readonly spare = new Map<string, Actor[]>();
  private readonly people: Person[] = TOWNS.flatMap((t, town) =>
    t.folk.map((f) => ({ ...f, town })),
  );
  private readonly chests = new Map<string, { c: Cache; rig: Rig; halo: Mesh; open: number }>();
  private marks: { s: Sprite; t: number }[] = [];
  protected at: At = { x: this.game.realm().x, z: this.game.realm().z };
  private face = this.game.realm().face;
  /** Where the camera looks from. */
  private yaw = this.face + Math.PI;
  private pitch = 0.2;
  protected gaze: { x: number; y: number; id: number } | null = null;
  private stick: { x: number; y: number } | null = null;
  private readonly keys = new Set<string>();
  private spot = '';
  private clock = 0;
  private slow = 9;
  private saved = 0;
  private frames = 0;
  private caught = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  ngAfterViewInit() {
    this.game.setMode('virtual');
    const save = this.game.save()!;
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true, bloom: 0.22 }));
    s.camera.fov = 48;
    this.world = new RealmWorld(s, this.at);
    this.hero = buildHunter(save.hero, save.equip);
    this.hero.root.add(shadow(1.5));
    s.scene.add(this.hero.root);
    chart ??= chartOf(CHART);
    this.pose(1);
    s.onFrame = (dt) => this.frame(dt);
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    addEventListener('pagehide', this.keep);
  }

  /* ---------- every frame ---------- */
  private busy() {
    return this.caught || !!this.found() || !!this.gate() || !!this.talk() || this.atlas();
  }
  private frame(dt: number) {
    if (this.frames++ === 3) this.veil.set(false);
    const busy = this.busy();
    this.walk(dt, busy);
    this.slow += dt;
    if (this.slow > 0.8) {
      this.slow = 0;
      this.survey();
    }
    // One heavy thing per frame: a town, a monster or a person.
    const made = this.frames > 4 && this.raise();
    for (const b of this.beasts.values()) this.think(b, dt, busy);
    for (const p of this.people) {
      if (!p.actor) continue;
      const far = this.gap(p);
      p.actor.root.visible = far < 45;
      if (far > 45) continue;
      const to = far < 5 ? Math.atan2(this.at.x - p.x, this.at.z - p.z) : 0;
      if (far < 5) p.actor.root.rotation.y = turn(p.actor.root.rotation.y, to, dt * 5);
      p.actor.update(dt);
      // Names keep a similar size on screen, near or far.
      const eye = this.stage.camera.position.distanceTo(p.actor.root.position);
      p.tag!.scale.setScalar(2.1 * Math.max(0.2, Math.min(1, eye / 9)));
    }
    for (const c of this.chests.values()) {
      const shut = !this.used(c.c.key);
      c.open += ((shut ? 0 : 1) - c.open) * Math.min(1, dt * 7);
      c.rig.bones['lid'].rotation.x = -1.9 * c.open;
      c.halo.visible = shut;
    }
    this.hero.update(dt);
    this.world.update(dt, this.at, this.frames > 1 && !made);
    this.pose(1 - Math.exp(-dt * 9));
    this.marks = this.marks.filter((m) => {
      m.t += dt;
      m.s.position.y += dt * 0.5;
      if (m.t < 0.9) return true;
      m.s.removeFromParent();
      m.s.material.map?.dispose();
      m.s.material.dispose();
      return false;
    });
    this.clock += dt;
    if (this.clock > 0.1) {
      this.clock = 0;
      this.sense();
      this.draw();
    }
    this.saved += dt;
    if (this.saved > 15 && !busy) this.keep();
  }
  private pose(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    const y = heightAt(x, z);
    this.hero.root.position.set(x, y, z);
    this.hero.root.rotation.y = this.face;
    const most = 7.6 + Math.max(0, 0.62 - s.camera.aspect) * 6;
    const spotAt = (pitch: number, d: number) =>
      new Vector3(
        x + Math.sin(this.yaw) * Math.cos(pitch) * d,
        y + 1.6 + Math.sin(pitch) * d,
        z + Math.cos(this.yaw) * Math.cos(pitch) * d,
      );
    // How far back it can go before a house or a wall gets between.
    const room = (pitch: number) => {
      let d = 0.4;
      while (d < most && !this.solid(spotAt(pitch, d + 0.4))) d += 0.4;
      return Math.min(d, most);
    };
    let pitch = this.pitch;
    let far = room(pitch);
    // With little room it looks from higher up.
    for (let p = pitch + 0.1; far < 4.8 && p < 1.45; p += 0.1) {
      const d = room(p);
      if (d > far + 0.3) [far, pitch] = [d, p];
    }
    if (far < 1.5) [far, pitch] = [6, 1];
    const c = spotAt(pitch, far);
    c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.7);
    s.camera.position.lerp(c, k);
    s.look.lerp(new Vector3(x, y + 1.95, z), Math.min(1, k * 1.3));
  }
  /** Whether a point is inside a building of a town, with a little margin. */
  private solid(p: Vector3) {
    const t = TOWNS[townAt(p.x, p.z, 4)];
    if (!t) return false;
    const [dx, dz] = [p.x - t.x, p.z - t.z];
    const r = Math.hypot(dx, dz);
    if (r < 1.5 && p.y < (r < 1 ? 4 : 1)) return true;
    if (Math.abs(r - t.r) < 1.7 && p.y < 6.2) {
      const off = Math.min(
        ...t.gates.map((g) => {
          const a = Math.atan2(dx, dz) - g;
          return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * t.r;
        }),
      );
      if (off > 1.9 && off < 4.8) return true;
      if (off > 2 && p.y < 3.5 && Math.abs(r - t.r) < 0.75) return true;
    }
    return t.houses.some((h) => {
      const [ox, oz] = [p.x - h.x, p.z - h.z];
      if (h.kind === 'torre') return Math.hypot(ox, oz) < 3.6 && p.y < 26;
      const [c, s] = [Math.cos(h.face), Math.sin(h.face)];
      const [ax, az] = [Math.abs(ox * c - oz * s), ox * s + oz * c];
      const tall = h.kind === 'taberna' ? 3.5 : 2.5;
      // At the door of a shop the awning is overhead, and does not count.
      const under = Math.hypot(this.at.x - doorOf(h).x, this.at.z - doorOf(h).z) < 2.2;
      if (p.y > tall + 2.6) return false;
      if (p.y > tall - 0.3) return ax < h.w * 1.22 + 0.2 && Math.abs(az) < h.d * 1.3 + 0.2;
      const porch = h.kind !== 'casa' && p.y > 1.8 && !under ? 1.25 : 0.12;
      return ax < h.w * 1.04 + 0.12 && az > -h.d * 1.04 - 0.12 && az < h.d + porch;
    });
  }
  private walk(dt: number, busy: boolean) {
    let [x, y] = this.stick ? [this.stick.x, this.stick.y] : [0, 0];
    const on = (...k: string[]) => (k.some((c) => this.keys.has(c)) ? 1 : 0);
    x += on('d', 'arrowright') - on('a', 'arrowleft');
    y += on('s', 'arrowdown') - on('w', 'arrowup');
    const l = Math.hypot(x, y);
    const go = !busy && l > 0.15;
    if (go) {
      const v = (Math.min(1, l) * SPEED * dt) / l;
      const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      const [dx, dz] = [(x * c + y * s) * v, (y * c - x * s) * v];
      this.at = wander(this.at, dx, dz, 0.32);
      this.face = turn(this.face, Math.atan2(dx, dz), dt * 12);
      // The camera drifts behind when walking to a side, so one thumb is enough.
      if (!this.gaze) this.yaw -= (x / l) * dt * 0.75;
    }
    this.hero.walking += ((go ? 1 : 0) - this.hero.walking) * Math.min(1, dt * 10);
  }
  private gap(p: At) {
    return Math.hypot(p.x - this.at.x, p.z - this.at.z);
  }
  private used(key: string) {
    return (this.game.save()?.used[key] ?? 0) > Date.now();
  }

  /** Who and what is around now. */
  private survey() {
    const now = Date.now();
    const list = roamers(this.at, FAR - 6, now).filter((g) => !this.used(g.key));
    for (const g of list)
      if (!this.beasts.has(g.key))
        this.beasts.set(g.key, {
          g,
          actors: [],
          x: g.x,
          z: g.z,
          face: Math.random() * 6,
          state: 'calma',
          goal: { x: g.x, z: g.z },
          wait: Math.random() * 3,
          daze: this.frames < 5 ? 4 : 0,
        });
    for (const [k, b] of this.beasts)
      if (this.gap(b) > FAR || (this.used(k) && !this.caught)) {
        b.actors.forEach((a) => {
          a.root.visible = false;
          const id = b.g.monster + (b.g.unique === undefined ? '' : '*');
          const kept = this.spare.get(id) ?? [];
          if (kept.length < 2) this.spare.set(id, [...kept, a]);
          else a.dispose();
        });
        b.tag?.removeFromParent();
        this.beasts.delete(k);
        // Those of regions left behind are let go, so phones do not run out of memory.
        for (const [id, pool] of this.spare) {
          if ([...this.spare.values()].flat().length <= 8) break;
          pool.forEach((a) => a.dispose());
          this.spare.delete(id);
        }
      }
    const open = rifts(now).filter((r) => !this.used(r.key));
    this.open.set(open);
    this.world.setRifts(open);
    for (const c of caches(this.at, 55, now)) {
      if (this.chests.has(c.key) || this.used(c.key)) continue;
      const rig = buildChest(c.rank > 2, RANK_COLORS[c.rank]);
      const y = heightAt(c.x, c.z);
      rig.root.position.set(c.x, y, c.z);
      rig.root.rotation.y = c.seed % 6;
      const halo = this.world.halo('#ffd98a', 2.6);
      halo.position.set(c.x, y + 0.12, c.z);
      this.stage.scene.add(rig.root, halo);
      this.chests.set(c.key, { c, rig, halo, open: 0 });
    }
    for (const [k, c] of this.chests)
      if (this.gap(c.c) > 70) {
        c.rig.dispose();
        c.halo.removeFromParent();
        this.chests.delete(k);
      }
  }
  /** Builds at most one figure. True when it did. */
  private raise(): boolean {
    const who = this.people.find((p) => !p.actor && this.gap(p) < 32);
    if (who) {
      const rng = new Rng(who.name.length * 977 + who.name.charCodeAt(0));
      const h = randomHunter(rng, 12 + who.town * 8);
      const a = (who.actor = buildHunter(h.hero, h.equip));
      a.root.add(shadow(1.5));
      a.root.position.set(who.x, 0.04, who.z);
      const tag = (who.tag = label(who.name, '#ffffff', 0.62));
      tag.position.y = 2.25;
      a.root.add(tag);
      this.stage.scene.add(a.root);
      return true;
    }
    const need = [...this.beasts.values()]
      .filter((b) => b.actors.length < this.count(b) && this.gap(b) < NEAR)
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (!need) return false;
    const unique = need.g.unique !== undefined;
    const pool = this.spare.get(need.g.monster + (unique ? '*' : ''));
    const old = pool?.pop();
    const a = old ?? buildMonster(need.g.monster, unique);
    if (!old) {
      a.root.add(shadow(unique ? 3.6 : 1.9));
      if (unique) a.root.scale.setScalar(1.45);
      this.stage.scene.add(a.root);
    }
    need.actors.push(a);
    if (unique && !need.tag) {
      need.tag = label(UNIQUES[need.g.unique!].name, '#ff8094', 1.25);
      this.stage.scene.add(need.tag);
    }
    return !old;
  }
  private count(b: Beast) {
    return this.game.save()!.level >= 4 ? b.g.count : 1;
  }

  private think(b: Beast, dt: number, busy: boolean) {
    const far = this.gap(b);
    const unique = b.g.unique !== undefined;
    const sight = unique ? 10 : 7.5;
    b.daze -= dt;
    let speed = 0;
    if (!busy && b.actors.length) {
      const home = Math.hypot(b.x - b.g.x, b.z - b.g.z);
      // Towns are safe: nobody hunts inside them.
      const safe = townAt(this.at.x, this.at.z, 3) >= 0;
      if (b.state !== 'caza' && b.daze <= 0 && far < sight && home < 10 && !safe) {
        b.state = 'caza';
        this.shout(b);
      } else if (b.state === 'caza' && (home > 20 || far > sight * 2 || safe)) {
        b.state = 'vuelta';
        b.daze = 2.5;
      }
      if (b.state === 'caza') {
        b.goal = { ...this.at };
        speed = unique ? 3.9 : 4.4;
      } else if (b.state === 'vuelta') {
        b.goal = { x: b.g.x, z: b.g.z };
        speed = 3.2;
        if (home < 0.6) b.state = 'calma';
      } else if (Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 0.4) {
        b.wait -= dt;
        if (b.wait < 0) {
          b.wait = 1 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          b.goal = { x: b.g.x + Math.cos(a) * 4, z: b.g.z + Math.sin(a) * 4 };
        }
      } else speed = 1.2;
    }
    const [dx, dz] = [b.goal.x - b.x, b.goal.z - b.z];
    const d = Math.hypot(dx, dz);
    let moved = 0;
    if (speed && d > 0.05) {
      const step = Math.min(d, speed * dt) / d;
      const to = wander(b, dx * step, dz * step, unique ? 0.8 : 0.45);
      moved = Math.hypot(to.x - b.x, to.z - b.z);
      [b.x, b.z] = [to.x, to.z];
      if (moved < speed * dt * 0.2) {
        if (b.state === 'calma') b.goal = { x: b.x, z: b.z };
        // Stuck behind something on the way back: settles there.
        if (b.state === 'vuelta') b.state = 'calma';
      }
      b.face = turn(b.face, Math.atan2(dx, dz), dt * 7);
    }
    b.actors.forEach((a, k) => {
      a.root.visible = far < NEAR + 8;
      if (!a.root.visible) return;
      const off = this.count(b) > 1 ? (k ? -0.8 : 0.8) : 0;
      const [x, z] = [b.x + Math.cos(b.face) * off, b.z - Math.sin(b.face) * off];
      a.root.position.set(x, heightAt(x, z), z);
      a.root.rotation.y = b.face;
      a.walking += ((moved > 0.001 ? 1 : 0) - a.walking) * Math.min(1, dt * 8);
      a.update(dt);
    });
    b.tag?.position.set(b.x, heightAt(b.x, b.z) + (b.actors[0]?.height ?? 2) * 1.45 + 0.9, b.z);
    if (!busy && b.actors.length && far < (unique ? 2 : 1.25) && b.daze <= 0) this.engage(b, false);
  }
  private shout(b: Beast) {
    const a = b.actors[0];
    a.play('roar');
    const s = alarm(new Vector3(b.x, heightAt(b.x, b.z) + a.height * a.root.scale.x + 0.5, b.z));
    this.stage.scene.add(s);
    this.marks.push({ s, t: 0 });
    navigator.vibrate?.(30);
    if (b.g.unique !== undefined) {
      this.say(UNIQUES[b.g.unique].name, '#ff4f6d', 'Monstruo único');
      this.stage.shake = 0.9;
    }
  }

  /** What is within reach, and what this place is called. */
  private sense() {
    const by = (p: At, d: number) => this.gap(p) < d;
    const town = townAt(this.at.x, this.at.z);
    let act: Act | null = null;
    const rift = this.open().find((r) => by(r, 2.6));
    const chest = [...this.chests.values()].find((c) => !this.used(c.c.key) && by(c.c, 1.7));
    if (rift) act = { kind: 'brecha', rift };
    else if (chest) act = { kind: 'cofre', chest: chest.c };
    else if (town >= 0) {
      const who = this.people.find((p) => p.town === town && by(p, 2.1));
      const house = TOWNS[town].houses.find(
        (h) => h.kind !== 'casa' && h.kind !== 'torre' && by(doorOf(h), 1.7),
      );
      if (who) act = { kind: 'hablar', who };
      else if (house) act = { kind: 'tienda', house, town };
      else if (by(TOWNS[town], 3.4)) act = { kind: 'cristal' };
      if (by(TOWNS[town], 5) && !this.known().includes(town)) {
        this.game.roam({ towns: [...this.known(), town] });
        this.game.notify(`Cristal de ${TOWNS[town].name} activado`, '#7fd4ff');
        this.stage.pillar(new Vector3(TOWNS[town].x, 0, TOWNS[town].z), '#7fd4ff', 2);
      }
    }
    const id = (a: Act | null) =>
      a &&
      a.kind +
        (a.kind === 'brecha'
          ? a.rift.key
          : a.kind === 'cofre'
            ? a.chest.key
            : a.kind === 'hablar'
              ? a.who.name
              : a.kind === 'tienda'
                ? a.house.kind
                : '');
    if (id(this.act()) !== id(act)) this.act.set(act);
    this.prey.set(!!this.target());

    const region = regionAt(this.at.x, this.at.z);
    const name = town >= 0 ? TOWNS[town].name : REGIONS[region].name;
    this.region.set(region);
    if (name !== this.spot) {
      this.spot = name;
      this.place.set(name);
      const level = this.game.save()!.level;
      const hard = town < 0 && !canEnter(region, level);
      this.say(
        name,
        hard ? '#ff4f6d' : RANK_COLORS[region],
        hard
          ? `Peligro: monstruos de nivel ${RAID_LEVEL[region]} o más`
          : town >= 0
            ? 'Zona segura'
            : REGIONS[region].text,
      );
    }
    // The way to the nearest rift one may enter.
    const next = this.open()
      .filter((r) => this.allowed(r))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    this.lead.set(
      next
        ? {
            rank: next.rank,
            far: Math.round(this.gap(next)),
            turn: this.yaw + Math.PI - Math.atan2(next.x - this.at.x, next.z - this.at.z),
          }
        : null,
    );
  }
  private target(): Beast | undefined {
    return [...this.beasts.values()]
      .filter((b) => b.actors.length && this.gap(b) < (b.g.unique === undefined ? 2.8 : 3.8))
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
  }

  /* ---------- actions ---------- */
  protected strike() {
    if (this.busy()) return;
    const basic = CLASSES[this.game.save()!.hero.cls].basic;
    this.hero.play(basic === 'slash' ? 'attack' : basic);
    const b = this.target();
    if (b) this.engage(b, true);
  }
  private engage(b: Beast, first: boolean) {
    this.caught = true;
    this.release();
    const s = this.stage;
    const foe = b.actors[0];
    const at = foe.root.position.clone().add(new Vector3(0, foe.height * 0.6, 0));
    this.face = Math.atan2(b.x - this.at.x, b.z - this.at.z);
    if (first)
      this.later(140, () => {
        b.actors.forEach((a) => a.hit());
        s.slash(at, '#ffffff', 1.4);
        s.burst(at, '#ffd257', 22, 1.4);
        s.shake = 0.7;
      });
    else {
      foe.play('strike');
      this.say('¡Te han pillado!', '#ff4f6d');
      s.flash(at, '#ff4f6d', 3);
      s.shake = 0.7;
    }
    navigator.vibrate?.([30, 40, 60]);
    this.keep();
    this.later(520, () => this.veil.set(true));
    this.later(820, () => {
      const level = this.game.save()!.level;
      this.game.encounter.set(roamerFight(b.g, level, randomSeed(), first));
      void this.router.navigateByUrl('/combate');
    });
  }
  protected look(a: Act) {
    const shop = { herrero: 'hammer', alquimista: 'flask', taberna: 'mug' } as Record<
      string,
      string
    >;
    switch (a.kind) {
      case 'brecha':
        return { icon: 'portal', label: 'Brecha' };
      case 'cofre':
        return { icon: 'chest', label: 'Abrir' };
      case 'hablar':
        return { icon: 'scroll', label: 'Hablar' };
      case 'cristal':
        return { icon: 'gem', label: 'Viajar' };
      case 'tienda':
        return { icon: shop[a.house.kind], label: 'Entrar' };
    }
  }
  protected use(a: Act) {
    if (this.busy()) return;
    this.release();
    switch (a.kind) {
      case 'brecha':
        this.gate.set(a.rift);
        break;
      case 'cristal':
        this.atlas.set(true);
        break;
      case 'hablar':
        this.face = Math.atan2(a.who.x - this.at.x, a.who.z - this.at.z);
        this.talk.set({ who: a.who, line: 0 });
        break;
      case 'tienda': {
        this.keep();
        const t = TOWNS[a.town];
        this.game.shop.set({
          key: `mundo:${a.town}:${a.house.kind}`,
          kind: a.house.kind as 'herrero' | 'alquimista' | 'taberna',
          name: t.name,
          pos: { lat: 0, lng: 0 },
          seed: a.town,
          rank: t.rank,
          until: 0,
        });
        void this.router.navigateByUrl('/tienda');
        break;
      }
      case 'cofre': {
        const { chest: c } = a;
        const save = this.game.save()!;
        const loot = chestLoot(c.seed, c.rank, save.level, save.hero.cls, 'calma');
        this.game.use(c.key, c.until);
        this.game.openedChest();
        const overflow = this.game.collect(loot);
        const at = new Vector3(c.x, heightAt(c.x, c.z) + 0.6, c.z);
        this.stage.burst(at, '#ffd257', 30, 1.2);
        this.act.set(null);
        this.caught = true;
        this.later(700, () => {
          this.caught = false;
          this.found.set({ loot, overflow });
        });
      }
    }
  }
  protected listen() {
    this.talk.update((t) =>
      t && t.line < t.who.lines.length - 1 ? { ...t, line: t.line + 1 } : null,
    );
  }
  protected allowed(r: Rift) {
    return canEnter(r.rank, this.game.save()!.level);
  }
  /** Another dungeon would be lost by entering this one. */
  protected halfway(r: Rift) {
    const run = this.game.run();
    return !!run && run.rift?.key !== r.key;
  }
  protected minutes(r: Rift) {
    return Math.max(1, Math.ceil((r.until - Date.now()) / 60_000));
  }
  protected enter(r: Rift) {
    this.keep();
    this.caught = true;
    if (this.game.run()?.rift?.key !== r.key)
      this.game.startRun(r.rank, { key: r.key, until: r.until });
    this.veil.set(true);
    this.later(320, () => void this.router.navigateByUrl('/mazmorra'));
  }
  protected travel(i: number) {
    this.atlas.set(false);
    this.caught = true;
    this.stage.pillar(this.hero.root.position, '#7fd4ff', 1.6);
    this.later(350, () => this.veil.set(true));
    this.later(700, () => {
      this.at = plaza(TOWNS[i]);
      this.face = 0;
      this.yaw = Math.PI * 0.98 + Math.PI;
      this.slow = 9;
      this.pose(1);
      this.keep();
      this.caught = false;
    });
    this.later(1000, () => this.veil.set(false));
  }
  protected home() {
    this.keep();
    void this.router.navigateByUrl('/');
  }
  private readonly keep = () => {
    this.saved = 0;
    if (this.game.save()) this.game.roam({ ...this.at, face: this.face });
  };

  /* ---------- controls ---------- */
  protected aim(e: PointerEvent, start = false) {
    if (start) {
      this.gaze = { x: e.clientX, y: e.clientY, id: e.pointerId };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    const g = this.gaze;
    if (!g || g.id !== e.pointerId) return;
    this.yaw -= (e.clientX - g.x) * 0.0075;
    this.pitch = Math.max(-0.05, Math.min(1.1, this.pitch + (e.clientY - g.y) * 0.004));
    [g.x, g.y] = [e.clientX, e.clientY];
  }
  protected move(e: PointerEvent, start = false) {
    const el = e.currentTarget as HTMLElement;
    if (start) el.setPointerCapture(e.pointerId);
    else if (!this.stick) return;
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.max(1, Math.hypot(x, y));
    x /= l;
    y /= l;
    this.stick = { x, y };
    this.knob.set({ x: x * 38, y: y * 38 });
  }
  protected release() {
    this.stick = null;
    this.knob.set({ x: 0, y: 0 });
  }
  private readonly key = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.type === 'keyup') this.keys.delete(k);
    else this.keys.add(k);
  };

  /* ---------- maps ---------- */
  protected readonly picture = computed(() => (this.atlas() ? chart!.toDataURL() : ''));
  protected pin(p: At) {
    return { left: `${(p.x / 340 + 0.5) * 100}%`, top: `${(p.z / 340 + 0.5) * 100}%` };
  }
  /** Small map, turned the way the camera looks. */
  private draw() {
    const g = this.mini().nativeElement.getContext('2d');
    if (!g || !chart) return;
    const S = 1.75;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 208, 208);
    g.translate(104, 104);
    g.rotate(this.yaw);
    g.save();
    g.scale((S * 340) / CHART, (S * 340) / CHART);
    g.translate((-this.at.x / 340 - 0.5) * CHART, (-this.at.z / 340 - 0.5) * CHART);
    g.drawImage(chart, 0, 0);
    g.restore();
    const mark = (p: At, c: string, size: number, pinned = false) => {
      let [x, z] = [(p.x - this.at.x) * S, (p.z - this.at.z) * S];
      const d = Math.hypot(x, z);
      if (d > 88) {
        if (!pinned) return;
        [x, z] = [(x / d) * 88, (z / d) * 88];
      }
      g.beginPath();
      g.arc(x, z, size + 3, 0, 7);
      g.fillStyle = '#05060f';
      g.fill();
      g.beginPath();
      g.arc(x, z, size, 0, 7);
      g.fillStyle = c;
      g.fill();
    };
    TOWNS.forEach((t) => mark(t, '#7fd4ff', 7, true));
    for (const c of this.chests.values()) if (!this.used(c.c.key)) mark(c.c, '#ffc94a', 4);
    for (const b of this.beasts.values()) mark(b, '#ff4f6d', b.g.unique === undefined ? 4 : 8);
    for (const r of this.open()) mark(r, RANK_COLORS[r.rank], 6, this.gap(r) < 110);
    g.rotate(-this.face);
    g.beginPath();
    g.moveTo(0, 13);
    g.lineTo(9, -9);
    g.lineTo(0, -4);
    g.lineTo(-9, -9);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = '#05060f';
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
  }

  private say(text: string, color: string, more?: string) {
    const b = { text, color, more };
    this.banner.set(b);
    this.later(2100, () => this.banner() === b && this.banner.set(null));
  }
  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  ngOnDestroy() {
    this.timers.forEach(clearTimeout);
    removeEventListener('keydown', this.key);
    removeEventListener('keyup', this.key);
    removeEventListener('pagehide', this.keep);
    if (!this.caught) this.keep();
    [
      this.hero,
      ...[...this.beasts.values()].flatMap((b) => b.actors),
      ...[...this.spare.values()].flat(),
      ...this.people.map((p) => p.actor),
    ].forEach((a) => a?.dispose());
    this.chests.forEach((c) => c.rig.dispose());
    this.world?.dispose();
    this.stage?.dispose();
  }
}
