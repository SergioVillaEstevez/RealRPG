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
import { Sprite, Vector3 } from 'three';
import { Actor, turn } from '../art/actor';
import { alarm, DungeonWorld, shadow, THEMES } from '../art/dungeon-world';
import { buildHunter } from '../art/hunter';
import { buildMonster } from '../art/monsters';
import { debris } from '../art/spells';
import { Stage } from '../art/stage';
import { edgeTrail } from '../art/tools';
import { CLASSES, MONSTERS, RANK_COLORS, RANKS } from '../core/data';
import {
  bossPack,
  cleared,
  DUNGEONS,
  layout,
  packEncounter,
  roomAt,
  sees,
  slide,
  tileAt,
} from '../core/dungeon';
import { GameService } from '../core/game.service';
import { Loot } from '../core/models';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';

const SPEED = 4.3;
const RADIUS = 0.32;
/** Metres at which a group notices you, touches you, and can be hit. */
const SIGHT = 5.2;
const TOUCH = 1.15;
const REACH = 2.3;

interface Group {
  i: number;
  /** Built one at a time, nearest first. */
  actors: Actor[];
  x: number;
  z: number;
  face: number;
  state: 'calma' | 'caza' | 'vuelta';
  goal: { x: number; z: number };
  wait: number;
  /** Seconds left without noticing anyone. */
  daze: number;
}
type Act = { kind: 'cofre'; i: number } | { kind: 'fuente' | 'puerta' | 'salir' | 'portal' };

/** Exploring a dungeon: walking, sneaking up on monsters, chests, the key and the boss. */
@Component({
  selector: 'app-delve',
  imports: [Icon, LootList],
  template: `
    <div class="screen">
      <div class="scene"><canvas #c></canvas></div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="color">{{ rank }}</span>
            <b class="impact name">{{ info.name }}</b>
          </p>
          <div class="row life">
            <div class="bar hp grow"><i [style.transform]="'scaleX(' + hp() + ')'"></i></div>
            <span class="num small">{{ life() }}</span>
          </div>
          <p class="goal small"><app-icon [name]="goal().icon" [size]="18" />{{ goal().text }}</p>
        </div>
        <canvas #m class="map" width="192" height="192" aria-hidden="true"></canvas>
      </header>
      <div class="tools">
        <button (click)="leaving.set(true)" aria-label="Salir de la mazmorra">
          <app-icon name="close" />
        </button>
        <button (click)="game.sip()" [disabled]="!potions() || hp() >= 1" aria-label="Beber poción">
          <app-icon name="potion" /><b class="num">{{ potions() }}</b>
        </button>
      </div>

      @if (banner(); as b) {
        <div class="banner" [style.--c]="b.color">
          <p class="impact">{{ b.text }}</p>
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

      @if (found(); as f) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Cofre">
            <h1>{{ f.key ? '¡Tienes la llave!' : 'Cofre abierto' }}</h1>
            @if (f.key) {
              <p>Abre la puerta sellada del jefe. Está al norte, marcada en el mapa.</p>
            }
            <app-loot [loot]="f.loot" />
            @if (f.overflow) {
              <p class="dim small">Mochila llena: lo que no cabía se ha convertido en esencia.</p>
            }
            <button class="btn block" (click)="found.set(null)">Recoger</button>
          </div>
        </div>
      }
      @if (leaving()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Salir">
            <h1>¿Salir?</h1>
            <p>Puedes seguir más tarde desde este mismo punto.</p>
            <button class="btn block" (click)="home()">Guardar y salir</button>
            <button class="btn ghost block" (click)="leaving.set(false)">Seguir explorando</button>
            <button class="quit" (click)="abandon()">Abandonar esta mazmorra</button>
          </div>
        </div>
      }
      @if (done(); as d) {
        <div class="over">
          <i class="rush" style="color: rgba(255, 210, 87, 0.35)"></i>
          <span class="kanji" aria-hidden="true">制覇</span>
          <div class="win stack" role="dialog" aria-label="Mazmorra completada">
            <h1>Mazmorra completada</h1>
            <p class="row between">
              Grupos vencidos <b class="num">{{ d.packs }} / {{ map.packs.length }}</b>
            </p>
            <p class="row between">
              Cofres abiertos <b class="num">{{ d.chests }} / {{ map.chests.length }}</b>
            </p>
            @if (rift) {
              <p>La brecha se ha cerrado.</p>
              <button class="btn gold block" (click)="finish()">Volver al mundo</button>
            } @else {
              <button class="btn gold block" (click)="abandon()">Elegir otra mazmorra</button>
              <button class="btn ghost block" (click)="finish()">Volver a casa</button>
            }
          </div>
        </div>
      }
      <div class="veil" [class.on]="veil()"></div>
    </div>
  `,
  styleUrl: './delve.css',
})
export class Delve implements AfterViewInit, OnDestroy {
  protected readonly game = inject(GameService);
  private readonly router = inject(Router);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly mini = viewChild.required<ElementRef<HTMLCanvasElement>>('m');

  /** As it was on arrival; changes are read from `now`. */
  private readonly start = this.game.run()!;
  protected readonly rift = !!this.start.rift;
  protected readonly map = layout(this.start.seed, this.start.rank, this.start.level);
  protected readonly info = DUNGEONS[this.start.rank];
  protected readonly rank = RANKS[this.start.rank];
  protected readonly color = RANK_COLORS[this.start.rank];
  private readonly now = computed(() => this.game.run() ?? this.start);

  protected readonly hp = computed(() => this.game.save()?.hp ?? 1);
  protected readonly life = computed(() =>
    Math.ceil(this.hp() * (this.game.derived()?.hp ?? 1)).toLocaleString('es'),
  );
  protected readonly potions = computed(() => this.game.save()?.potions ?? 0);
  protected readonly goal = computed(() => {
    const r = this.now();
    if (cleared(this.map, r))
      return r.opened.includes(3)
        ? { icon: 'portal', text: 'Sal por el portal' }
        : { icon: 'chest', text: 'Abre el cofre del jefe' };
    if (r.door) return { icon: 'crown', text: 'Vence al jefe' };
    if (r.key) return { icon: 'lock', text: 'Abre la puerta sellada' };
    return { icon: 'lock', text: 'Busca el cofre con la llave' };
  });
  protected readonly banner = signal<{ text: string; color: string } | null>(null);
  protected readonly knob = signal({ x: 0, y: 0 });
  protected readonly act = signal<Act | null>(null);
  protected readonly prey = signal(false);
  protected readonly found = signal<{ loot: Loot; overflow: number; key: boolean } | null>(null);
  protected readonly leaving = signal(false);
  protected readonly done = signal<{ packs: number; chests: number } | null>(null);
  /** Dark curtain while the place is built and on the way to a fight. */
  protected readonly veil = signal(true);

  private stage!: Stage;
  private world!: DungeonWorld;
  private hero!: Actor;
  private groups: Group[] = [];
  private marks: { s: Sprite; t: number }[] = [];
  private stick: { x: number; y: number } | null = null;
  private readonly keys = new Set<string>();
  private at = { x: this.start.x, z: this.start.z };
  private face = this.start.face;
  private room = -1;
  private clock = 0;
  private frames = 0;
  /** A fight is starting: nobody moves any more. */
  private caught = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  ngAfterViewInit() {
    const run = this.start;
    const save = this.game.save()!;
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true }));
    s.camera.fov = 44;
    s.camera.updateProjectionMatrix();
    const w = (this.world = new DungeonWorld(s, this.map, run.rank, run.seed));
    run.opened.forEach((i) => w.setChest(i, true, true));
    w.setDoor(run.door, true);
    w.setSpring(!run.drunk);
    w.setPortal(cleared(this.map, run));
    this.hero = buildHunter(save.hero, save.equip);
    this.hero.root.add(shadow(1.5));
    s.scene.add(this.hero.root);
    edgeTrail(s, this.hero, save.hero.cls, save.hero.look.aura);
    this.groups = this.map.packs
      .map((p, i): Group => {
        return {
          i,
          actors: [],
          x: p.x,
          z: p.z,
          face: 0,
          state: 'calma',
          goal: { x: p.x, z: p.z },
          wait: 1 + i * 0.7,
          // Time to step back after running away from a fight.
          daze: 3.5,
        };
      })
      .filter((g) => !run.dead.includes(g.i));
    this.place(1);
    s.onFrame = (dt) => this.frame(dt);
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    addEventListener('pagehide', this.keep);
  }

  /* ---------- every frame ---------- */
  private frame(dt: number) {
    if (this.frames++ === 2) this.veil.set(false);
    // One figure per frame, so arriving does not freeze the phone.
    if (this.frames > 3) this.raise();
    const busy = this.caught || !!this.found() || this.leaving() || !!this.done();
    this.walk(dt, busy);
    for (const g of this.groups) this.think(g, dt, busy);
    this.hero.update(dt);
    this.world.update(dt);
    this.place(1 - Math.exp(-dt * 6));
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
      this.chart();
    }
  }
  private place(k: number) {
    const s = this.stage;
    const { x, z } = this.at;
    this.hero.root.position.set(x, 0, z);
    this.hero.root.rotation.y = this.face;
    // Tall phones see little to the sides, so the camera goes further back.
    const far = 11.4 + Math.max(0, 0.62 - s.camera.aspect) * 9;
    s.camera.position.lerp(new Vector3(x, far * 0.74, z + far * 0.7), k);
    s.look.lerp(new Vector3(x, 0.75, z - 0.5), k);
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
      this.at = slide(this.map, this.at, x * v, y * v, RADIUS, !this.now().door);
      this.face = turn(this.face, Math.atan2(x, y), dt * 12);
    }
    this.hero.walking += ((go ? 1 : 0) - this.hero.walking) * Math.min(1, dt * 10);
  }
  private raise() {
    const next = this.groups
      .filter((g) => g.actors.length < this.map.packs[g.i].count)
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (!next) return;
    const p = this.map.packs[next.i];
    const a = buildMonster(p.monster, p.boss);
    a.root.add(shadow(p.boss ? 3.4 : 1.8));
    this.stage.scene.add(a.root);
    next.actors.push(a);
  }
  private gap(g: { x: number; z: number }) {
    return Math.hypot(g.x - this.at.x, g.z - this.at.z);
  }

  private think(g: Group, dt: number, busy: boolean) {
    const p = this.map.packs[g.i];
    const far = this.gap(g);
    const sealed = !this.now().door;
    g.daze -= dt;
    let speed = 0;
    if (!busy) {
      const spotted = g.daze <= 0 && far < SIGHT && sees(this.map, g, this.at, sealed);
      const home = Math.hypot(g.x - p.x, g.z - p.z);
      if (spotted && g.state !== 'caza' && home < 7) {
        g.state = 'caza';
        this.shout(g);
      } else if (g.state === 'caza' && (home > 9 || far > SIGHT * 1.7)) {
        g.state = 'vuelta';
        g.daze = 2;
      }
      if (g.state === 'caza') {
        g.goal = { ...this.at };
        speed = p.boss ? 2.4 : 2.9;
      } else if (g.state === 'vuelta') {
        g.goal = { x: p.x, z: p.z };
        speed = 2.2;
        if (home < 0.4) g.state = 'calma';
      } else if (Math.hypot(g.goal.x - g.x, g.goal.z - g.z) < 0.25) {
        g.wait -= dt;
        // A slow round about its room; the boss does not leave its place.
        if (g.wait < 0 && !p.boss) {
          g.wait = 1 + Math.random() * 2.5;
          const a = Math.random() * Math.PI * 2;
          const goal = { x: p.x + Math.cos(a) * 1.8, z: p.z + Math.sin(a) * 1.8 };
          if (sees(this.map, g, goal, sealed)) g.goal = goal;
        }
      } else speed = 0.9;
    }
    const [dx, dz] = [g.goal.x - g.x, g.goal.z - g.z];
    const d = Math.hypot(dx, dz);
    let moved = 0;
    if (speed && d > 0.05) {
      const step = Math.min(d, speed * dt) / d;
      const to = slide(this.map, g, dx * step, dz * step, 0.4, sealed);
      moved = Math.hypot(to.x - g.x, to.z - g.z);
      g.x = to.x;
      g.z = to.z;
      // Blocked on its round: thinks of somewhere else to go.
      if (g.state === 'calma' && moved < speed * dt * 0.2) g.goal = { x: g.x, z: g.z };
      g.face = turn(g.face, Math.atan2(dx, dz), dt * 7);
    } else if (p.boss) g.face = turn(g.face, 0, dt * 3);
    const shown = far < 15;
    g.actors.forEach((a, k) => {
      a.root.visible = shown;
      if (!shown) return;
      const off = p.count > 1 ? (k ? -0.65 : 0.65) : 0;
      a.root.position.set(
        g.x + Math.cos(g.face) * off,
        0,
        g.z - Math.sin(g.face) * off - (k ? 0.25 : 0),
      );
      a.root.rotation.y = g.face;
      a.walking += ((moved > 0.001 ? 1 : 0) - a.walking) * Math.min(1, dt * 8);
      a.update(dt);
    });
    if (!busy && g.actors.length && far < TOUCH * (p.boss ? 1.5 : 1) && g.daze <= 0)
      this.engage(g, false);
  }
  private shout(g: Group) {
    const a = g.actors[0];
    if (!a) return;
    a.play('roar');
    const s = alarm(new Vector3(g.x, a.height + 0.5, g.z));
    this.stage.scene.add(s);
    this.marks.push({ s, t: 0 });
    navigator.vibrate?.(30);
  }

  /** What is within reach, for the button, and which room this is. */
  private sense() {
    const l = this.map;
    const r = this.now();
    const by = (p: { x: number; z: number }, d: number) => this.gap(p) < d;
    let act: Act | null = null;
    const chest = l.chests.findIndex(
      (c, i) => !r.opened.includes(i) && by(c, 1.55) && (c.kind !== 'jefe' || cleared(l, r)),
    );
    if (chest >= 0) act = { kind: 'cofre', i: chest };
    else if (!r.drunk && by(l.spring, 2)) act = { kind: 'fuente' };
    else if (!r.door && by(l.door, 2.4)) act = { kind: 'puerta' };
    else if (cleared(l, r) && by(l.portal, 1.2)) act = { kind: 'portal' };
    else if (by(l.exit, 1)) act = { kind: 'salir' };
    const old = this.act();
    if (
      old?.kind !== act?.kind ||
      (act?.kind === 'cofre' && old?.kind === 'cofre' && old.i !== act.i)
    )
      this.act.set(act);
    this.prey.set(!!this.target());
    const room = roomAt(l, this.at.x, this.at.z);
    if (room < 0 || room === this.room) return;
    this.room = room;
    if (!r.seen.includes(room)) this.game.explore({ seen: [...r.seen, room] });
    if (l.rooms[room].kind === 'jefe' && !cleared(l, r)) {
      this.say(MONSTERS[l.packs[bossPack(l)].monster].boss, '#ff4f6d');
      this.stage.shake = 0.8;
      this.groups.find((g) => g.i === bossPack(l))?.actors[0]?.play('roar');
    }
  }
  private target(): Group | undefined {
    return this.groups
      .filter(
        (g) =>
          g.actors.length &&
          this.gap(g) < REACH + (this.map.packs[g.i].boss ? 0.6 : 0) &&
          sees(this.map, this.at, g, !this.now().door),
      )
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
  }

  /* ---------- actions ---------- */
  protected strike() {
    if (this.caught || this.found() || this.leaving() || this.done()) return;
    const basic = CLASSES[this.game.save()!.hero.cls].basic;
    this.hero.play(basic === 'slash' ? 'attack' : basic);
    const g = this.target();
    if (g) this.engage(g, true);
  }
  private engage(g: Group, first: boolean) {
    this.caught = true;
    this.release();
    const s = this.stage;
    const foe = g.actors[0];
    const at = foe.root.position.clone().add(new Vector3(0, foe.height * 0.6, 0));
    const aim = Math.atan2(g.x - this.at.x, g.z - this.at.z);
    this.face = aim;
    if (first) {
      this.later(140, () => {
        g.actors.forEach((a) => a.hit());
        s.slash(at, '#ffffff', 1.4);
        s.burst(at, '#ffd257', 22, 1.4);
        s.shake = 0.7;
      });
    } else {
      foe.play('strike');
      this.say('¡Te han pillado!', '#ff4f6d');
      s.flash(at, '#ff4f6d', 3);
      s.shake = 0.7;
    }
    navigator.vibrate?.([30, 40, 60]);
    this.keep();
    this.later(520, () => this.veil.set(true));
    this.later(820, () => {
      this.game.encounter.set(packEncounter(this.map, this.now(), g.i, first));
      void this.router.navigateByUrl('/combate');
    });
  }
  protected look(a: Act) {
    return {
      cofre: { icon: 'chest', label: 'Abrir' },
      fuente: { icon: 'drop', label: 'Beber' },
      puerta: { icon: 'lock', label: this.now().key ? 'Abrir' : 'Sellada' },
      salir: { icon: 'portal', label: 'Salir' },
      portal: { icon: 'portal', label: 'Terminar' },
    }[a.kind];
  }
  protected use(a: Act) {
    if (this.caught || this.found()) return;
    const s = this.stage;
    switch (a.kind) {
      case 'cofre': {
        const c = this.map.chests[a.i];
        const got = this.game.loot(a.i);
        if (!got) return;
        this.release();
        this.face = Math.atan2(c.x - this.at.x, c.z - this.at.z);
        this.act.set(null);
        this.caught = true;
        const arms = this.hero.rig.bones;
        const bare = (yes: boolean) =>
          ['armsR', 'armsL', 'shield'].forEach((b) => (arms[b].visible = !yes));
        bare(true);
        this.hero.play('open');
        this.later(430, () => {
          this.world.setChest(a.i, true);
          const at = new Vector3(c.x, 0.6, c.z);
          s.burst(at, '#ffd257', 34, 1.4);
          s.pillar(at, '#ffd257', 0.8);
          debris(s, at, '#ffd257', 14, 0.9, 0.05, true);
        });
        // The lid opens before the window covers it.
        this.later(1250, () => {
          this.caught = false;
          bare(false);
          this.found.set({ ...got, key: c.kind === 'llave' });
        });
        break;
      }
      case 'fuente':
        this.game.drinkSpring();
        this.world.setSpring(false);
        s.pillar(this.hero.root.position, '#7dffb8', 1.1);
        this.say('Vida al máximo', '#4fe08f');
        this.act.set(null);
        break;
      case 'puerta':
        if (!this.now().key) {
          this.game.notify('Está sellada. La llave está en un cofre morado', 'var(--gold)');
          return;
        }
        this.game.explore({ door: true });
        this.world.setDoor(true);
        s.shake = 1;
        s.shockwave(
          new Vector3(this.map.door.x, 0, this.map.door.z),
          THEMES[this.start.rank].lamp,
          2,
        );
        this.act.set(null);
        break;
      case 'salir':
        this.release();
        this.leaving.set(true);
        break;
      case 'portal':
        this.release();
        this.done.set({ packs: this.now().dead.length, chests: this.now().opened.length });
    }
  }
  protected home() {
    this.keep();
    void this.router.navigateByUrl(this.rift ? '/mundo' : '/');
  }
  /** Back to the list, which is what shows once there is no run. */
  protected abandon() {
    if (this.rift) return this.finish();
    this.caught = true;
    this.game.endRun();
  }
  protected finish() {
    this.caught = true;
    // Leaves first, or the list of dungeons would flash by.
    void this.router.navigateByUrl(this.rift ? '/mundo' : '/').then(() => this.game.endRun());
  }
  private readonly keep = () => {
    if (this.game.run()) this.game.explore({ ...this.at, face: this.face });
  };

  /* ---------- controls ---------- */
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

  /* ---------- small map ---------- */
  private chart() {
    const g = this.mini().nativeElement.getContext('2d');
    if (!g) return;
    const l = this.map;
    const r = this.now();
    const S = 5.4;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 192, 192);
    g.translate(96 - this.at.x * S, 96 - this.at.z * S);
    const known = r.seen.map((i) => l.rooms[i]);
    const reach = 18;
    for (let z = Math.round(this.at.z) - reach; z <= this.at.z + reach; z++)
      for (let x = Math.round(this.at.x) - reach; x <= this.at.x + reach; x++) {
        const t = tileAt(l, x, z);
        // Visited rooms, and the mouths of the corridors that leave them.
        if (
          !t ||
          !known.some(
            (k) => Math.max(Math.abs(x - k.x), Math.abs(z - k.z)) <= k.half + (t === 2 ? 5 : 0),
          )
        )
          continue;
        g.fillStyle = t === 1 ? 'rgba(150,185,255,.62)' : 'rgba(110,140,220,.42)';
        g.fillRect((x - 0.5) * S, (z - 0.5) * S, S + 0.4, S + 0.4);
      }
    const dot = (x: number, z: number, c: string, size: number) => {
      g.save();
      g.translate(x * S, z * S);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#05060f';
      g.fillRect(-size - 2, -size - 2, size * 2 + 4, size * 2 + 4);
      g.fillStyle = c;
      g.fillRect(-size, -size, size * 2, size * 2);
      g.restore();
    };
    l.chests.forEach((c, i) => {
      if (r.seen.includes(c.room) && !r.opened.includes(i))
        dot(c.x, c.z, c.kind === 'llave' ? '#d59bff' : '#ffc94a', 5);
    });
    if (r.key && !r.door) dot(l.door.x, l.door.z, '#ffc94a', 7);
    if (cleared(l, r)) dot(l.portal.x, l.portal.z, '#ffd257', 6);
    for (const p of this.groups)
      if (r.seen.includes(l.packs[p.i].room)) dot(p.x, p.z, '#ff4f6d', l.packs[p.i].boss ? 7 : 4);
    g.save();
    g.translate(this.at.x * S, this.at.z * S);
    g.rotate(-this.face);
    g.beginPath();
    g.moveTo(0, 12);
    g.lineTo(8, -8);
    g.lineTo(0, -3);
    g.lineTo(-8, -8);
    g.closePath();
    g.lineWidth = 4;
    g.strokeStyle = '#05060f';
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
  }

  private say(text: string, color: string) {
    const b = { text, color };
    this.banner.set(b);
    this.later(1700, () => this.banner() === b && this.banner.set(null));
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
    // Leaving by the back button also counts; a fight has already kept the place.
    if (!this.caught) this.keep();
    [this.hero, ...this.groups.flatMap((g) => g.actors)].forEach((a) => a?.dispose());
    this.world?.dispose();
    this.stage?.dispose();
  }
}
