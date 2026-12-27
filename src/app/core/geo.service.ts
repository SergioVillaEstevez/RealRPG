import { Injectable, signal } from '@angular/core';
import { bearing, distance, offset } from './geo';
import { LatLng } from './models';

export type GeoMode = 'off' | 'gps' | 'sim';
const LAST = 'realrpg.pos';
/** Puerta del Sol, used by the joystick mode when there is no known position. */
const FALLBACK: LatLng = { lat: 40.4169, lng: -3.7035 };
/** Faster than this and the player is in a vehicle: nothing counts. */
const MAX_WALK_SPEED = 6.5;

@Injectable({ providedIn: 'root' })
export class GeoService {
  readonly mode = signal<GeoMode>('off');
  readonly pos = signal<LatLng | null>(null);
  readonly heading = signal(0);
  readonly moving = signal(false);
  readonly tooFast = signal(false);
  readonly error = signal<string | null>(null);

  /** The map screen consumes walked meters from here. */
  onWalk: ((meters: number) => void) | null = null;

  private watch?: number;
  private last?: { pos: LatLng; time: number };
  private still?: ReturnType<typeof setTimeout>;

  startGps() {
    this.stop();
    if (!('geolocation' in navigator)) {
      this.error.set('Este navegador no tiene GPS. Puedes usar el modo joystick.');
      return;
    }
    this.error.set(null);
    this.mode.set('gps');
    this.watch = navigator.geolocation.watchPosition(
      (p) =>
        this.fix(
          { lat: p.coords.latitude, lng: p.coords.longitude },
          p.coords.accuracy,
          p.timestamp,
        ),
      (e) => {
        if (e.code === e.PERMISSION_DENIED) {
          this.stop();
          this.error.set(
            'Has bloqueado la ubicación. Actívala en los ajustes del navegador o usa el modo joystick.',
          );
        } else if (!this.pos()) this.error.set('Buscando señal GPS. Sal a cielo abierto.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
  }

  startSim() {
    this.stop();
    this.error.set(null);
    if (!this.pos()) this.pos.set(this.stored() ?? FALLBACK);
    this.mode.set('sim');
  }

  stop() {
    if (this.watch !== undefined) navigator.geolocation.clearWatch(this.watch);
    this.watch = undefined;
    this.last = undefined;
    this.mode.set('off');
    this.moving.set(false);
    this.tooFast.set(false);
  }

  /** Joystick step in meters. */
  nudge(east: number, north: number) {
    const from = this.pos();
    if (!from || this.mode() !== 'sim') return;
    const to = offset(from, east, north);
    this.pos.set(to);
    this.heading.set(bearing(from, to));
    this.markMoving(200);
    this.onWalk?.(Math.hypot(east, north));
  }

  private fix(p: LatLng, accuracy: number, time: number) {
    this.error.set(null);
    // A poor fix may place the player for the first time, but never counts as walking.
    if (!this.last || !this.pos()) {
      this.pos.set(p);
      if (accuracy < 60) this.last = { pos: p, time };
      this.store(p);
      return;
    }
    if (accuracy > 60) return;
    const d = distance(this.last.pos, p);
    // Below this it is GPS jitter; keep the old anchor so slow walking still adds up.
    if (d < Math.max(4, accuracy * 0.3)) return;
    const speed = d / Math.max(1, (time - this.last.time) / 1000);
    this.heading.set(bearing(this.last.pos, p));
    this.last = { pos: p, time };
    this.pos.set(p);
    this.store(p);
    this.tooFast.set(speed > MAX_WALK_SPEED);
    this.markMoving(3500);
    if (speed <= MAX_WALK_SPEED) this.onWalk?.(d);
  }

  private markMoving(ms: number) {
    this.moving.set(true);
    clearTimeout(this.still);
    this.still = setTimeout(() => this.moving.set(false), ms);
  }
  private store(p: LatLng) {
    try {
      localStorage.setItem(LAST, JSON.stringify(p));
    } catch {
      /* storage full or blocked: only the joystick start point is lost */
    }
  }
  private stored(): LatLng | null {
    try {
      return JSON.parse(localStorage.getItem(LAST) ?? 'null');
    } catch {
      return null;
    }
  }
}
