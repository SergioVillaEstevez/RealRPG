import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Map as GlMap, Marker, setWorkerUrl } from 'maplibre-gl';
import { Actor } from '../art/actor';
import { buildHunter } from '../art/hunter';
import { Stage } from '../art/stage';
import { monsterImage } from '../art/thumbs';
import { RAID_LEVEL, RANK_COLORS, RANKS } from '../core/data';
import { AFFINITY, ELEMENTS } from '../core/elements';
import { GameService } from '../core/game.service';
import { distance } from '../core/geo';
import { GeoService } from '../core/geo.service';
import { Encounter, LatLng, Loot, Spot, SpotKind } from '../core/models';
import { PlacesService } from '../core/places.service';
import { chestLoot, fieldEncounter, raidEncounter, rivalEncounter, ZONES } from '../core/rules';
import { randomSeed } from '../core/rng';
import { RAID_REACH, REACH, shopsAround, spotsAround, zoneAt } from '../core/world';
import { iconSvg, Icon } from '../ui/icon';
import { PortraitView } from '../ui/portrait-view';
import { LootList } from '../ui/loot-list';
import { MAP_STYLE } from './map-style';

const LOOK: Record<SpotKind, { icon: string; color: string; label: string }> = {
  herrero: { icon: 'hammer', color: '#ff9a4c', label: 'Herrero' },
  alquimista: { icon: 'flask', color: '#4fe08f', label: 'Alquimista' },
  taberna: { icon: 'mug', color: '#f2c14e', label: 'Taberna' },
  cofre: { icon: 'chest', color: '#f2c14e', label: 'Cofre' },
  monstruo: { icon: 'swords', color: '#ff4f6d', label: 'Monstruo' },
  rival: { icon: 'swords', color: '#ff6bd6', label: 'Cazador rival' },
  incursion: { icon: 'portal', color: '#8b6bff', label: 'Incursión' },
};
const SIM_SPEED = 14; // m/s: testing from the sofa should not take an afternoon
const reachOf = (s: Spot) => (s.kind === 'incursion' ? RAID_REACH : REACH);

/** Meters between ambushes. Kept outside the screen, or every fight would start the count again. */
const rollAmbush = () => 130 + Math.random() * 190;
let ambushFrom: number | null = null;
let ambushAfter = rollAmbush();

@Component({
  selector: 'app-map',
  imports: [Icon, LootList, PortraitView],
  template: `
    <div class="screen">
      <div
        #map
        class="map"
        (pointerdown)="spinStart($event)"
        (pointermove)="spin($event)"
        (pointerup)="spinning = null"
        (pointercancel)="spinning = null"
      ></div>
      <div #avatar class="avatar"><canvas></canvas></div>

      @if (geo.mode() !== 'off') {
        <header>
          <div class="row between">
            <span class="face" [style.--c]="game.save()!.hero.look.aura"
              ><app-portrait [hero]="game.save()!.hero" [equip]="game.save()!.equip" frame="face"
            /></span>
            <div class="grow">
              <p class="impact zone" [style.color]="zone().color">{{ zone().name }}</p>
              <p class="small">{{ zone().text }}</p>
            </div>
            <div class="hp">
              <p class="num small">Nv. {{ game.save()!.level }}</p>
              <div class="bar hp">
                <i [style.transform]="'scaleX(' + game.save()!.hp + ')'"></i>
              </div>
            </div>
          </div>
          @if (notice(); as n) {
            <p class="notice">{{ n }}</p>
          }
        </header>
        <div class="side">
          <button (click)="modes.set(true)" [attr.aria-label]="'Cambiar modo de movimiento'">
            <app-icon name="walk" />
          </button>
          <button (click)="zoom()" aria-label="Acercar o alejar">
            <b class="num">{{ far() ? '+' : '−' }}</b>
          </button>
        </div>
      }
      @if (geo.mode() === 'sim') {
        <div
          class="stick"
          (pointerdown)="stickMove($event, true)"
          (pointermove)="stickMove($event)"
          (pointerup)="stickEnd()"
          (pointercancel)="stickEnd()"
          aria-label="Joystick"
        >
          <i [style.transform]="'translate(' + knob().x + 'px,' + knob().y + 'px)'"></i>
        </div>
      }

      @if (geo.mode() === 'off' || modes()) {
        <div class="intro">
          <div class="win stack">
            <h1>Tu ciudad es la mazmorra</h1>
            <p>
              Camina por tus calles para encontrar monstruos, cofres y grietas. El supermercado es
              el herrero, la farmacia es el alquimista y los bares son tabernas.
            </p>
            @if (geo.error(); as e) {
              <p style="color: var(--gold)">{{ e }}</p>
            }
            <button class="btn block" (click)="startGps()">
              <app-icon name="map" />Jugar caminando
            </button>
            <button class="btn ghost block" (click)="startSim()">
              Probar en casa con joystick
            </button>
            <p class="dim small">
              Mira siempre por dónde andas. El juego se detiene si vas en coche o en bici. Tu
              ubicación se usa solo en este teléfono, salvo para pedir el mapa de tu zona a
              OpenFreeMap.
            </p>
            @if (modes()) {
              <button class="link" (click)="modes.set(false)">Seguir como estaba</button>
            }
          </div>
        </div>
      }

      @if (picked(); as s) {
        <div class="sheet-bg" (click)="close()">
          <div class="sheet win stack" role="dialog" (click)="$event.stopPropagation()">
            <div class="row">
              @if (rival(); as r) {
                <span class="face big" [style.--c]="r.hero.look.aura"
                  ><app-portrait [hero]="r.hero" [equip]="r.equip" frame="bust"
                /></span>
              } @else if (preview(); as img) {
                <img class="mob" [src]="img" alt="" />
              } @else {
                <span class="glyph" [style.color]="tint(s)"
                  ><app-icon [name]="look[s.kind].icon" [size]="34"
                /></span>
              }
              <div class="grow">
                <h2>
                  {{
                    encounter()?.kind === 'rival' || s.kind === 'monstruo'
                      ? encounter()!.title
                      : s.name
                  }}
                </h2>
                <p class="dim">
                  {{ look[s.kind].label }}
                  @if (encounter(); as e) {
                    , nivel {{ s.kind === 'incursion' ? raidLevel[s.rank] : e.foes[0].level }}
                  }
                </p>
              </div>
              @if (s.kind === 'incursion' || s.kind === 'cofre') {
                <span class="rank" [style.--rc]="colors[s.rank]">{{ ranks[s.rank] }}</span>
              }
            </div>
            @if (opened(); as l) {
              <app-loot [loot]="l" />
              <button class="btn block" (click)="close()">Recoger</button>
            } @else {
              @if (foeAffinity(); as a) {
                <p>
                  Débil a <b [style.color]="a.weak.color">{{ a.weak.name }}</b>, resiste
                  <b [style.color]="a.resist.color">{{ a.resist.name }}</b>.
                </p>
              }
              @switch (s.kind) {
                @case ('incursion') {
                  <p>Dos guardianes y un jefe. Te acompañan {{ party() }}.</p>
                  @if (raidLevel[s.rank] > game.save()!.level + 3) {
                    <p style="color: var(--gold)">Es muy peligrosa para tu nivel.</p>
                  }
                  <p class="dim small">Se cierra en {{ left(s) }}.</p>
                }
                @case ('rival') {
                  <p>Te mira fijamente y desenvaina. Si ganas, casi siempre suelta equipo.</p>
                }
                @case ('cofre') {
                  <p>Alguien lo dejó atrás con prisa.</p>
                }
                @case ('herrero') {
                  <p>
                    {{
                      s.real
                        ? 'Tras el mostrador hay una fragua que solo ven los cazadores.'
                        : 'En tu zona no hay supermercados en el mapa, así que el herrero ha venido a ti.'
                    }}
                  </p>
                }
                @case ('alquimista') {
                  <p>Pociones y remedios para seguir en la calle.</p>
                }
                @case ('taberna') {
                  <p>Un plato caliente y vuelves como nuevo.</p>
                }
              }
              @if (gap() > 0) {
                <button class="btn block" disabled>Acércate {{ gap() }} m</button>
              } @else {
                <button class="btn block" (click)="enter(s)">
                  {{
                    s.kind === 'cofre'
                      ? 'Abrir'
                      : s.kind === 'incursion'
                        ? 'Entrar en la grieta'
                        : encounter()
                          ? 'Luchar'
                          : 'Entrar'
                  }}
                </button>
              }
            }
          </div>
        </div>
      }

      @if (ambush(); as a) {
        <div class="ambush">
          <i class="rush"></i>
          <span class="kanji" aria-hidden="true">奇襲</span>
          <div class="win stack" role="alertdialog">
            <h1>Emboscada</h1>
            @if (a.foes[0].monster; as m) {
              <img [src]="image(m)" alt="" />
            }
            <p>
              {{
                a.foes.length > 1
                  ? a.foes.length + ' enemigos te cierran el paso.'
                  : a.foes[0].name + ' te cierra el paso.'
              }}
              Párate en un sitio seguro antes de luchar.
            </p>
            <button class="btn danger block" (click)="start(a)">Luchar</button>
            <button class="btn ghost block" (click)="ambush.set(null)">Huir</button>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './map.css',
})
export class WorldMap implements AfterViewInit, OnDestroy {
  protected readonly game = inject(GameService);
  protected readonly geo = inject(GeoService);
  private readonly places = inject(PlacesService);
  /** What to bring to the fight on screen; in a raid, against its boss. */
  protected readonly foeAffinity = computed(() => {
    const m = this.encounter()?.foes.at(-1)?.monster;
    return m && { weak: ELEMENTS[AFFINITY[m].weak], resist: ELEMENTS[AFFINITY[m].resist] };
  });
  private readonly router = inject(Router);
  private readonly mapEl = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly avatarEl = viewChild.required<ElementRef<HTMLElement>>('avatar');

  protected readonly look = LOOK;
  protected readonly ranks = RANKS;
  protected readonly colors = RANK_COLORS;
  protected readonly raidLevel = RAID_LEVEL;
  protected readonly image = monsterImage;
  protected readonly modes = signal(false);
  protected readonly far = signal(false);
  protected readonly picked = signal<Spot | null>(null);
  protected readonly opened = signal<Loot | null>(null);
  protected readonly ambush = signal<Encounter | null>(null);
  protected readonly knob = signal({ x: 0, y: 0 });
  private readonly mapDown = signal(false);
  private readonly clock = signal(Date.now());

  protected readonly zone = computed(() => ZONES[this.zoneId()]);
  private readonly zoneId = computed(() => {
    const p = this.geo.pos();
    return p ? zoneAt(p) : 'calma';
  });
  protected readonly notice = computed(() => {
    if (this.geo.tooFast())
      return 'Vas demasiado rápido. Las distancias no cuentan hasta que vuelvas a caminar.';
    if (this.geo.error()) return this.geo.error();
    if (!this.geo.pos()) return 'Buscando señal GPS.';
    return this.mapDown() ? 'No se puede cargar el mapa. Comprueba tu conexión.' : null;
  });
  protected readonly encounter = computed<Encounter | null>(() => {
    const s = this.picked();
    const level = untracked(() => this.game.save()?.level ?? 1);
    if (s?.kind === 'monstruo') return fieldEncounter(s.seed, level, false);
    if (s?.kind === 'rival') return rivalEncounter(s.seed, level);
    return s?.kind === 'incursion' ? raidEncounter(s, level) : null;
  });
  protected readonly rival = computed(() => this.encounter()?.foes[0].hunter);
  protected readonly preview = computed(() => {
    const f = this.encounter()?.foes.at(-1);
    return f?.monster ? monsterImage(f.monster, f.boss) : null;
  });
  protected readonly party = computed(() => {
    const n = this.encounter()?.allies.map((a) => a.hero.name) ?? [];
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n.join('');
  });
  protected readonly gap = computed(() => {
    const s = this.picked(),
      p = this.geo.pos();
    // In test mode everything is within reach.
    return s && p && !this.game.save()?.dev
      ? Math.max(0, Math.ceil(distance(s.pos, p) - reachOf(s)))
      : 0;
  });

  private map?: GlMap;
  private stage?: Stage;
  private actor?: Actor;
  private shown: LatLng | null = null;
  private readonly markers = new Map<string, { marker: Marker; el: HTMLElement; spot: Spot }>();
  private refreshed: { pos: LatLng; time: number; places: unknown } | null = null;
  private stick: { x: number; y: number } | null = null;
  protected spinning: { x: number; bearing: number } | null = null;
  private wake?: { release(): Promise<void> };
  private readonly timer = setInterval(() => this.clock.set(Date.now()), 10_000);

  constructor() {
    effect(() => {
      const pos = this.geo.pos();
      const list = this.places.places();
      const now = this.clock();
      if (!pos) return;
      untracked(() => {
        void this.places.around(pos);
        this.refresh(pos, now, list);
      });
    });
    effect(() => {
      const walked = this.game.save()?.totals.walk ?? 0;
      untracked(() => this.checkAmbush(walked));
    });
  }

  ngAfterViewInit() {
    this.game.setMode('real');
    setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
    const start = this.geo.pos() ?? { lat: 40.4169, lng: -3.7035 };
    try {
      this.map = new GlMap({
        container: this.mapEl().nativeElement,
        style: MAP_STYLE,
        center: [start.lng, start.lat],
        zoom: 17.2,
        pitch: 58,
        maxPitch: 65,
        minZoom: 15,
        maxZoom: 19,
        dragPan: false,
        dragRotate: false,
        doubleClickZoom: false,
        keyboard: false,
        touchPitch: false,
        scrollZoom: { around: 'center' },
        touchZoomRotate: { around: 'center' },
        attributionControl: { compact: true },
        fadeDuration: 0,
      });
      this.map.on('error', () => this.mapDown.set(!this.map?.isSourceLoaded('omt')));
      this.map.on('sourcedata', (e) => e.isSourceLoaded && this.mapDown.set(false));
    } catch {
      this.mapDown.set(true);
    }

    const el = this.avatarEl().nativeElement;
    const s = this.game.save()!;
    this.stage = new Stage(el.querySelector('canvas')!, { bare: true });
    this.stage.camera.position.set(0, 3.1, 5.4);
    this.stage.look.set(0, 0.9, 0);
    this.actor = buildHunter(s.hero, s.equip);
    this.stage.scene.add(this.actor.root);
    this.stage.onFrame = (dt) => this.frame(dt);
    void this.lockScreen();
    // A restored session may already have a position.
    const p = this.geo.pos();
    if (p) this.refresh(p, Date.now(), this.places.places());
  }

  private frame(dt: number) {
    if (this.stick) {
      const l = Math.hypot(this.stick.x, this.stick.y);
      if (l > 0.12) {
        const b = ((this.map?.getBearing() ?? 0) * Math.PI) / 180;
        const [x, y] = [this.stick.x * SIM_SPEED * dt, -this.stick.y * SIM_SPEED * dt];
        this.geo.nudge(x * Math.cos(b) + y * Math.sin(b), -x * Math.sin(b) + y * Math.cos(b));
      }
    }
    const pos = this.geo.pos();
    if (pos) {
      if (!this.shown || distance(this.shown, pos) > 300) this.shown = pos;
      const k = 1 - Math.exp(-dt * 4);
      this.shown = {
        lat: this.shown.lat + (pos.lat - this.shown.lat) * k,
        lng: this.shown.lng + (pos.lng - this.shown.lng) * k,
      };
      this.map?.setCenter([this.shown.lng, this.shown.lat]);
    }
    const a = this.actor!;
    a.walking += ((this.geo.moving() ? 1 : 0) - a.walking) * Math.min(1, dt * 8);
    const face = Math.PI - ((this.geo.heading() - (this.map?.getBearing() ?? 0)) * Math.PI) / 180;
    const d = Math.atan2(Math.sin(face - a.root.rotation.y), Math.cos(face - a.root.rotation.y));
    a.root.rotation.y += d * Math.min(1, dt * 9);
    a.update(dt);
  }

  /* ---------- world ---------- */
  private refresh(pos: LatLng, now: number, places: ReturnType<PlacesService['places']>) {
    const r = this.refreshed;
    if (!this.map || (r && r.places === places && now - r.time < 9000 && distance(r.pos, pos) < 15))
      return;
    this.refreshed = { pos, time: now, places };
    const used = this.game.save()?.used ?? {};
    const spots = [...spotsAround(pos, now, places), ...shopsAround(pos, places)].filter(
      (s) => !(used[s.key] > now) && distance(s.pos, pos) < 700,
    );
    const keep = new Set(spots.map((s) => s.key));
    for (const [k, m] of this.markers)
      if (!keep.has(k)) {
        m.marker.remove();
        this.markers.delete(k);
      }
    for (const s of spots) {
      let m = this.markers.get(s.key);
      // Raids move onto a landmark once the town's places have loaded.
      if (m && distance(m.spot.pos, s.pos) > 1) {
        this.drop(s.key);
        m = undefined;
      }
      if (!m) {
        const el = this.marker(s);
        m = {
          el,
          spot: s,
          marker: new Marker({ element: el, anchor: 'bottom' })
            .setLngLat([s.pos.lng, s.pos.lat])
            .addTo(this.map),
        };
        this.markers.set(s.key, m);
      }
      m.el.classList.toggle('near', !!this.game.save()?.dev || distance(s.pos, pos) <= reachOf(s));
    }
  }

  private marker(s: Spot): HTMLElement {
    const el = document.createElement('button');
    el.className = `spot ${s.kind}`;
    el.style.setProperty('--c', this.tint(s));
    el.setAttribute('aria-label', `${LOOK[s.kind].label}: ${s.name}`);
    const inner = document.createElement('span');
    inner.className = 'in';
    if (s.kind === 'monstruo') {
      const img = document.createElement('img');
      img.alt = '';
      img.src = monsterImage(
        fieldEncounter(s.seed, this.game.save()!.level, false).foes[0].monster!,
      );
      inner.append(img);
    } else inner.innerHTML = iconSvg(LOOK[s.kind].icon, s.kind === 'incursion' ? 34 : 24);
    el.append(inner);
    if (s.kind === 'incursion') {
      const r = document.createElement('b');
      r.textContent = RANKS[s.rank];
      el.append(r);
    }
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.opened.set(null);
      this.picked.set(s);
    });
    return el;
  }
  protected tint(s: Spot) {
    return s.kind === 'incursion' || s.kind === 'cofre' ? RANK_COLORS[s.rank] : LOOK[s.kind].color;
  }
  protected left(s: Spot) {
    const m = Math.max(1, Math.round((s.until - this.clock()) / 60_000));
    return m > 59 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  }

  protected enter(s: Spot) {
    const save = this.game.save()!;
    if (s.kind === 'cofre') {
      const loot = chestLoot(s.seed ^ save.level, s.rank, save.level, save.hero.cls, this.zoneId());
      this.game.use(s.key, s.until);
      this.game.openedChest();
      if (this.game.collect(loot))
        this.game.notify('Mochila llena: el equipo se ha convertido en esencia');
      this.opened.set(loot);
      this.drop(s.key);
      return;
    }
    const enc = this.encounter();
    if (enc) return this.start({ ...enc, spotKey: s.key, spotUntil: s.until });
    this.game.shop.set(s);
    this.router.navigateByUrl('/tienda');
  }
  protected start(enc: Encounter) {
    this.game.encounter.set(enc);
    this.router.navigateByUrl('/combate');
  }
  private drop(key: string) {
    this.markers.get(key)?.marker.remove();
    this.markers.delete(key);
  }
  protected close() {
    this.picked.set(null);
    this.opened.set(null);
  }

  private checkAmbush(walked: number) {
    // A new or restored save can have walked less than the last one.
    if (ambushFrom === null || walked < ambushFrom) ambushFrom = walked;
    const k = { caza: 0.55, calma: 2, armas: 1, tesoro: 1 }[this.zoneId()];
    if (walked - ambushFrom < ambushAfter * k || this.picked() || this.ambush() || this.modes())
      return;
    ambushFrom = walked;
    ambushAfter = rollAmbush();
    this.stickEnd();
    this.ambush.set(fieldEncounter(randomSeed(), this.game.save()!.level, true));
    navigator.vibrate?.([80, 60, 160]);
  }

  /* ---------- controls ---------- */
  protected startGps() {
    this.modes.set(false);
    this.geo.startGps();
  }
  protected startSim() {
    this.modes.set(false);
    this.geo.startSim();
  }
  protected zoom() {
    this.far.update((f) => !f);
    this.map?.easeTo({ zoom: this.far() ? 15.7 : 17.2, duration: 500 });
  }
  protected spinStart(e: PointerEvent) {
    if (e.isPrimary) this.spinning = { x: e.clientX, bearing: this.map?.getBearing() ?? 0 };
    else this.spinning = null;
  }
  protected spin(e: PointerEvent) {
    if (this.spinning && Math.abs(e.clientX - this.spinning.x) > 5)
      this.map?.setBearing(this.spinning.bearing - (e.clientX - this.spinning.x) * 0.45);
  }
  protected stickMove(e: PointerEvent, start = false) {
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
    this.knob.set({ x: x * 34, y: y * 34 });
  }
  protected stickEnd() {
    this.stick = null;
    this.knob.set({ x: 0, y: 0 });
  }
  private async lockScreen() {
    try {
      this.wake = await (
        navigator as unknown as {
          wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> };
        }
      ).wakeLock?.request('screen');
      if (this.gone) void this.wake?.release();
    } catch {
      /* Not allowed right now: the screen will just dim as usual. */
    }
  }
  private gone = false;

  ngOnDestroy() {
    this.gone = true;
    clearInterval(this.timer);
    void this.wake?.release();
    this.markers.forEach((m) => m.marker.remove());
    this.actor?.dispose();
    this.stage?.dispose();
    this.map?.remove();
  }
}
