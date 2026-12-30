import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { sound } from '../audio/sound';
import { Vector3 } from 'three';
import { turn } from '../art/actor';
import { DungeonWorld, THEMES } from '../art/dungeon-world';
import { buildMonster } from '../art/monsters';
import { drawn } from '../art/sculpt';
import { debris, warmUp } from '../art/spells';
import { Stage } from '../art/stage';
import { MONSTERS, RANK_COLORS, RANKS } from '../core/data';
import {
  bossPack,
  cleared,
  groundOf,
  packEncounter,
  placeOf,
  roomAt,
  sees,
  slide,
  tileAt,
} from '../core/dungeon';
import { mapOf } from '../core/cave';
import { MATS } from '../core/craft';
import { Loot, MatId } from '../core/models';
import { Body } from '../core/motion';
import { CueKey } from '../ui/cue';
import { Icon } from '../ui/icon';
import { LootList } from '../ui/loot-list';
import { Satchel } from '../ui/satchel';
import { DuelBars, DuelPad } from '../ui/duel';
import { Arena, Band, Soul, Wisp } from './arena';

/** Metres at which a group notices you. */
const SIGHT = 5.2;

interface Group extends Band {
  i: number;
  goal: { x: number; z: number };
  wait: number;
  /** Seconds left without noticing anyone. */
  daze: number;
  /** Seconds without seeing the hunter. */
  lost: number;
}
type Act =
  | { kind: 'alma'; soul: Soul }
  | { kind: 'espiritu'; w: Wisp }
  | { kind: 'cofre' | 'veta'; i: number }
  | { kind: 'fuente' | 'puerta' | 'salir' | 'portal' };

/** Exploring a dungeon: walking, fighting its monsters, chests, the key and the boss. */
/** What is heard under the ground. */
const MOOD = { piece: 'mazmorra' as const, air: { cueva: 1, gotas: 0.8, crujidos: 1 } };

@Component({
  selector: 'app-delve',
  imports: [CueKey, DuelBars, DuelPad, Icon, LootList, Satchel],
  template: `
    <div class="screen">
      <div
        class="scene"
        (pointerdown)="press($event, $event.pointerType !== 'mouse')"
        (pointermove)="pressing($event)"
        (pointerup)="lift($event)"
        (pointercancel)="lift($event)"
      >
        <canvas #c></canvas>
      </div>
      <div #layer class="layer" aria-hidden="true"></div>
      <div class="hurt" [class.on]="brawl()?.pain()"></div>

      <header>
        <div class="grow">
          <p class="row">
            <span class="rank" [style.--rc]="color">{{ rank }}</span>
            <b class="impact name">{{ info.name }}</b>
          </p>
          <div class="row life">
            <div class="bar hp grow"><i [style.transform]="'scaleX(' + hp() + ')'"></i></div>
            <span class="num small"
              >{{ life() }}
              @if (duel()?.shield; as n) {
                <span style="color: var(--system)">+{{ n }}</span>
              }
            </span>
          </div>
          <app-duel-bars [of]="this" />
          @if (!duel()) {
            <p class="goal small"><app-icon [name]="goal().icon" [size]="18" />{{ goal().text }}</p>
          }
        </div>
        <canvas #m class="map" width="192" height="192" aria-hidden="true"></canvas>
      </header>
      <div class="tools">
        <button (click)="leaving.set(true)" aria-label="Salir de la mazmorra">
          <app-icon name="close" /><app-cue k="menu" />
        </button>
        <button (click)="openBag()" aria-label="Mochila: materiales y pociones">
          <app-icon name="bag" /><app-cue k="bag" />
        </button>
        <button
          (click)="drink()"
          [disabled]="!potions() || hp() >= 1 || (duel()?.potionCd ?? 0) > 0"
          aria-label="Beber poción"
        >
          <app-icon name="potion" /><b class="num">{{ potions() }}</b
          ><app-cue k="potion" />
        </button>
      </div>

      @if (banner(); as b) {
        <div class="banner" [class.brief]="b.brief" [style.--c]="b.color">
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
          <app-icon [name]="look(a).icon" [size]="34" /><span>{{ look(a).label }}</span
          ><app-cue k="use" />
        </button>
      } @else {
        <button
          class="act"
          [class.near]="prey()"
          [class.ripe]="brawl()?.ripe()"
          (pointerdown)="hold($event)"
          (pointermove)="sweep($event)"
          (pointerup)="unhold()"
          (pointercancel)="unhold()"
          (lostpointercapture)="unhold()"
          (keydown.enter)="strike()"
        >
          <app-icon name="fist" [size]="34" /><span>Puño</span><app-cue k="hit" />
        </button>
      }

      <app-duel-pad [of]="this" />

      @if (fallen()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Has caído">
            <h1>Has caído</h1>
            <p>
              Pierdes un 5% de tu oro y despiertas en la entrada, ya curado. Los enemigos que
              venciste no vuelven.
            </p>
            <p class="dim">
              Lo rojo del suelo es donde va a caer el golpe. Sal de ahí o rueda justo antes: evitas
              el daño y tu siguiente ataque es crítico.
            </p>
            <button class="btn block" (click)="awaken()">Despertar</button>
          </div>
        </div>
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
      @if (satchel()) {
        <app-satchel [rest]="duel()?.potionCd ?? 0" (drink)="drink()" (closed)="stow()" />
      }
      @if (leaving()) {
        <div class="over">
          <div class="win stack" role="dialog" aria-label="Salir">
            <h1>¿Salir?</h1>
            <p>Puedes seguir más tarde desde este mismo punto.</p>
            <button class="btn block" (click)="home()">Guardar y salir</button>
            <button class="btn ghost block" (click)="leaving.set(false)">Seguir explorando</button>
            <button class="quit" (click)="abandon()">
              Abandonar {{ map.cave ? 'esta cueva' : 'esta mazmorra' }}
            </button>
          </div>
        </div>
      }
      @if (done(); as d) {
        <div class="over">
          <i class="rush" style="color: rgba(255, 210, 87, 0.35)"></i>
          <span class="kanji" aria-hidden="true">制覇</span>
          <div class="win stack" role="dialog" aria-label="Mazmorra completada">
            <h1>{{ map.cave ? 'Cueva explorada' : 'Mazmorra completada' }}</h1>
            <p class="row between">
              Grupos vencidos <b class="num">{{ d.packs }} / {{ map.packs.length }}</b>
            </p>
            <p class="row between">
              Cofres abiertos <b class="num">{{ d.chests }} / {{ map.chests.length }}</b>
            </p>
            @if (rift) {
              @if (map.cave) {
                <p class="row between">
                  Vetas picadas <b class="num">{{ d.veins }} / {{ map.veins!.length }}</b>
                </p>
                <p>Mañana habrá algo nuevo aquí dentro.</p>
              } @else {
                <p>La brecha se ha cerrado.</p>
              }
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
  styleUrls: ['./delve.css', './combat.css', './arena.css'],
})
export class Delve extends Arena implements AfterViewInit, OnDestroy {
  private readonly mini = viewChild.required<ElementRef<HTMLCanvasElement>>('m');

  /** As it was on arrival; changes are read from `now`. */
  private readonly start = this.game.run()!;
  protected readonly rift = !!this.start.rift;
  protected readonly map = mapOf(this.start);
  protected readonly info = placeOf(this.start);
  protected readonly rank = RANKS[this.start.rank];
  protected readonly color = RANK_COLORS[this.start.rank];
  private readonly now = computed(() => this.game.run() ?? this.start);

  protected readonly goal = computed(() => {
    const r = this.now();
    if (cleared(this.map, r))
      return r.opened.includes(3)
        ? { icon: 'portal', text: 'Sal por el portal' }
        : { icon: 'chest', text: 'Abre el cofre del jefe' };
    if (r.cave) return { icon: 'crown', text: 'Llega al fondo y vence a quien vive aquí' };
    if (r.door) return { icon: 'crown', text: 'Vence al jefe' };
    if (r.key) return { icon: 'lock', text: 'Abre la puerta sellada' };
    return { icon: 'lock', text: 'Busca el cofre con la llave' };
  });
  protected readonly act = signal<Act | null>(null);
  protected readonly found = signal<{ loot: Loot; overflow: number; key: boolean } | null>(null);
  protected readonly leaving = signal(false);
  protected readonly done = signal<{ packs: number; chests: number; veins: number } | null>(null);

  protected readonly ground = groundOf(this.map, () => !this.now().door);
  protected readonly body = new Body({ x: this.start.x, z: this.start.z }, this.ground);
  private world!: DungeonWorld;
  private readonly groups = new Map<string, Group>();
  protected get bands() {
    return this.groups;
  }
  private room = -1;
  private clock = 0;
  private frames = 0;

  ngAfterViewInit() {
    const run = this.start;
    const s = (this.stage = new Stage(this.canvas().nativeElement, { open: true }));
    s.camera.fov = 44;
    s.camera.updateProjectionMatrix();
    const w = (this.world = new DungeonWorld(s, this.map, run.rank, run.seed));
    run.opened.forEach((i) => w.setChest(i, true, true));
    run.mined?.forEach((i) => w.setVein(i, false));
    w.setDoor(run.door, true);
    w.setSpring(!run.drunk);
    w.setPortal(cleared(this.map, run));
    this.face = run.face;
    this.map.packs.forEach((p, i) => {
      if (run.dead.includes(i)) return;
      this.groups.set('p' + i, {
        i,
        enc: packEncounter(this.map, run, i),
        actors: [],
        foes: [],
        x: p.x,
        z: p.z,
        face: 0,
        state: 'calma',
        gone: 0,
        goal: { x: p.x, z: p.z },
        wait: 1 + i * 0.7,
        daze: 2,
        lost: 0,
      });
    });
    this.begin();
    warmUp(s);
    this.rehearse();
    this.place(1);
    s.onFrame = (dt) => this.frame(dt);
  }
  protected respawn() {
    const { x, z, face } = this.now();
    this.at = { x, z };
    this.face = face;
    this.place(1);
  }
  protected apt() {
    return !!this.act();
  }
  protected handy() {
    const a = this.act();
    if (a) this.use(a);
    return !!a;
  }
  pause() {
    if (!this.busy()) this.leaving.set(true);
  }
  protected forget() {
    this.act.set(null);
  }
  protected override won(b: Band) {
    if (!this.map.packs[(b as Group).i].boss) return;
    this.world.setPortal(true);
    sound.fx('portal', { late: 1 });
    this.later(1600, () => this.say('Jefe derrotado', '#ffd257', 'Abre su cofre'));
  }
  protected soil() {
    return { dust: '#8b84a6', bare: true, step: 'piedra' as const };
  }
  protected mood() {
    return MOOD;
  }
  protected busy() {
    return (
      this.caught ||
      this.fallen() ||
      this.leaving() ||
      this.satchel() ||
      !!this.found() ||
      !!this.done() ||
      !!this.game.levelUp()
    );
  }

  /* ---------- every frame ---------- */
  private frame(real: number) {
    const dt = this.tempo(real);
    if (this.frames++ === 2) this.veil.set(false);
    // One figure per frame, so arriving does not freeze the phone.
    if (this.frames > 3 && !this.call()) this.raise();
    const busy = this.busy();
    this.steer(dt, busy);
    this.clash(dt, busy);
    for (const [k, g] of this.groups) this.think(k, g, dt, busy);
    this.follow(dt);
    this.hero.update(dt);
    this.world.update(dt);
    this.place(1 - Math.exp(-real * 6));
    this.stage.camera.lookAt(this.stage.look);
    this.stage.camera.updateMatrixWorld();
    this.brawl()!.draw();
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
    this.plant();
    const foe = this.rival();
    // It leans towards whom one is fighting, so both are always in view.
    const k2 = !foe ? 0 : foe === this.fight.lock ? 0.4 : 0.25;
    const [cx, cz] = foe ? [x + (foe.x - x) * k2, z + (foe.z - z) * k2] : [x, z];
    // Tall phones see little to the sides, so the camera goes further back.
    const far = 11.4 + Math.max(0, 0.62 - s.camera.aspect) * 9;
    s.camera.position.lerp(new Vector3(cx, far * 0.74, cz + far * 0.7), k);
    s.look.lerp(new Vector3(cx, 0.75, cz - 0.5), k);
  }
  private raise() {
    const next = [...this.groups.values()]
      .filter((g) => {
        const { monster, boss } = this.map.packs[g.i];
        return drawn(monster, boss) && g.actors.length < g.enc.foes.length;
      })
      .sort((a, b) => this.gap(a) - this.gap(b))[0];
    if (!next) return;
    const p = this.map.packs[next.i];
    const a = buildMonster(p.monster, p.boss);
    this.settle(a, p.boss ? 3.4 : 1.8);
    this.stage.scene.add(a.root);
    next.actors.push(a);
    if (next.actors.length === next.enc.foes.length)
      next.foes = this.fight.add(
        'p' + next.i,
        next.enc,
        next.actors.map((_, k) => this.beside(next, k)),
      );
  }
  protected override beside(b: Band, k: number) {
    return super.beside(b, k, 0.65);
  }

  private think(key: string, g: Group, dt: number, busy: boolean) {
    // Those beaten lie there for a moment.
    if (g.gone && performance.now() - g.gone > 3600) {
      g.actors.forEach((a) => a.dispose());
      this.fight.remove(key);
      this.groups.delete(key);
      return;
    }
    const p = this.map.packs[g.i];
    const far = this.gap(g);
    const sealed = !this.now().door;
    g.daze -= dt;
    let speed = 0;
    if (!busy && g.foes.length && !g.gone) {
      const seen = sees(this.map, g, this.at, sealed);
      const home = this.gap(g, p);
      // Those that have been hit join the fight, wherever they were.
      if (g.state !== 'caza' && g.foes.some((r) => r.awake)) this.rouse(key, g);
      if (g.state !== 'caza' && g.daze <= 0 && far < SIGHT && seen && home < 7) this.rouse(key, g);
      else if (g.state === 'caza') {
        // Out of sight for a while, or too far from its room: it goes back.
        g.lost = seen ? 0 : g.lost + dt;
        if (g.lost > 2.5 || home > 11) {
          this.tire(key, g);
          g.daze = 1.5;
          g.lost = 0;
        }
      }
      if (g.state === 'caza') {
        // The fight moves them now.
        const r = g.foes.find((r) => r.hp > 0);
        if (r) [g.x, g.z] = [r.x, r.z];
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
      const to = slide(this.map, g, dx * step, dz * step, p.boss ? 0.76 : 0.4, sealed);
      moved = Math.hypot(to.x - g.x, to.z - g.z);
      g.x = to.x;
      g.z = to.z;
      // Blocked on its round: thinks of somewhere else to go.
      if (g.state === 'calma' && moved < speed * dt * 0.2) g.goal = { x: g.x, z: g.z };
      g.face = turn(g.face, Math.atan2(dx, dz), dt * 7);
    } else if (p.boss && g.state === 'calma') g.face = turn(g.face, 0, dt * 3);
    const shown = far < 15;
    g.actors.forEach((a) => (a.root.visible = shown));
    if (shown) this.parade(g, moved, busy, dt);
  }

  /** What is within reach, for the button, and which room this is. */
  private sense() {
    const l = this.map;
    const r = this.now();
    const by = (p: { x: number; z: number }, d: number) => this.gap(p) < d;
    const vein = l.veins?.findIndex((v, i) => !r.mined?.includes(i) && by(v, 1.5)) ?? -1;
    let act: Act | null = null;
    const soul = this.feel();
    const w = this.wisp();
    const chest = l.chests.findIndex(
      (c, i) => !r.opened.includes(i) && by(c, 1.55) && (c.kind !== 'jefe' || cleared(l, r)),
    );
    if (this.body.aloft || this.fight.active) act = null;
    else if (w) act = { kind: 'espiritu', w };
    else if (soul) act = { kind: 'alma', soul };
    else if (this.brawl()!.hot) act = null;
    else if (chest >= 0) act = { kind: 'cofre', i: chest };
    else if (vein >= 0) act = { kind: 'veta', i: vein };
    else if (!r.drunk && by(l.spring, 2)) act = { kind: 'fuente' };
    else if (!r.door && by(l.door, 2.4)) act = { kind: 'puerta' };
    else if (cleared(l, r) && by(l.portal, 1.2)) act = { kind: 'portal' };
    else if (by(l.exit, 1)) act = { kind: 'salir' };
    const old = this.act();
    if (
      old?.kind !== act?.kind ||
      (act && old && 'i' in act && 'i' in old && old.i !== act.i) ||
      (act?.kind === 'alma' && old?.kind === 'alma' && old.soul !== act.soul)
    )
      this.act.set(act);
    const room = roomAt(l, this.at.x, this.at.z);
    if (room < 0 || room === this.room) return;
    this.room = room;
    if (!r.seen.includes(room)) this.game.explore({ seen: [...r.seen, room] });
    if (l.rooms[room].kind === 'jefe' && !cleared(l, r)) {
      this.say(MONSTERS[l.packs[bossPack(l)].monster].boss, '#ff4f6d');
      this.stage.shake = 0.8;
      this.groups.get('p' + bossPack(l))?.actors[0]?.play('roar');
    }
  }
  /* ---------- actions ---------- */
  protected look(a: Act) {
    if (a.kind === 'alma') return this.soulLook();
    if (a.kind === 'espiritu') return { icon: 'spirit', label: 'Capturar' };
    return {
      cofre: { icon: 'chest', label: 'Abrir' },
      veta: { icon: 'ore', label: 'Picar' },
      fuente: { icon: 'drop', label: 'Beber' },
      puerta: { icon: 'lock', label: this.now().key ? 'Abrir' : 'Sellada' },
      salir: { icon: 'portal', label: 'Salir' },
      portal: { icon: 'portal', label: 'Terminar' },
    }[a.kind];
  }
  protected use(a: Act) {
    if (this.busy()) return;
    const s = this.stage;
    if (a.kind === 'espiritu') return this.capture(a.w);
    if (a.kind !== 'alma') this.unshape();
    switch (a.kind) {
      case 'alma':
        this.raiseSoul(a.soul);
        break;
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
          sound.fx('cofre');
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
      case 'veta':
        this.dig(a.i);
        break;
      case 'fuente':
        this.game.drinkSpring();
        sound.fx('salpica');
        sound.fx('cura', { late: 0.2 });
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
        sound.fx('seismo', { rate: 0.8 });
        sound.fx('puerta', { rate: 0.6 });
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
        this.done.set({
          packs: this.now().dead.length,
          chests: this.now().opened.length,
          veins: this.now().mined?.length ?? 0,
        });
    }
  }
  /** Three blows with the pickaxe, and the vein comes apart. */
  private dig(i: number) {
    const v = this.map.veins![i];
    this.release();
    this.act.set(null);
    this.face = Math.atan2(v.x - this.at.x, v.z - this.at.z);
    this.caught = true;
    this.arm('pico');
    const at = new Vector3(v.x, 0.5, v.z);
    const color = v.rare ? '#7fdcff' : '#ffb070';
    for (let k = 0; k < 3; k++) {
      this.later(k * 620, () => this.hero.play('mine'));
      this.later(k * 620 + 330, () => {
        this.stage.burst(at, color, 14, 0.8);
        debris(this.stage, at, '#aab2c8', 7, 0.7, 0.05);
        sound.fx('picazo');
      });
    }
    this.later(1720, () => {
      this.caught = false;
      this.arm();
      const got = this.game.mine(i);
      if (!got) return;
      this.world.setVein(i, false);
      sound.fx('recoge');
      debris(this.stage, at, color, 16, 1, 0.07);
      this.game.notify(
        (Object.entries(got) as [MatId, number][])
          .map(([m, n]) => `${MATS[m].name} ×${n}`)
          .join(', '),
        color,
      );
    });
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
  protected readonly keep = () => {
    // Whoever has fallen already wakes up at the entrance.
    if (this.game.run() && !this.fight?.down) this.game.explore({ ...this.at, face: this.face });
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
    l.veins?.forEach((v, i) => {
      if (!r.mined?.includes(i) && this.gap(v) < 14)
        dot(v.x, v.z, v.rare ? '#7fdcff' : '#ff9a4c', 3);
    });
    if (r.key && !r.door) dot(l.door.x, l.door.z, '#ffc94a', 7);
    if (cleared(l, r)) dot(l.portal.x, l.portal.z, '#ffd257', 6);
    for (const p of this.groups.values())
      if (!p.gone && r.seen.includes(l.packs[p.i].room))
        dot(p.x, p.z, '#ff4f6d', l.packs[p.i].boss ? 7 : 4);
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

  ngOnDestroy() {
    this.quit();
    this.world?.dispose();
    this.stage?.dispose();
  }
}
