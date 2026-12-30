import { At, EDGE, Ground, LAND, WATER } from './realm';

/** Metres per second. */
export const WALK = 2.9;
export const RUN = 6.4;
export const SPRINT = 9.4;
/** Flying: at ease, and with everything one has. */
export const FLY = 13;
export const BOOST = 25;
/** Up and down, in metres per second, and the highest one gets over the ground. */
const CLIMB = 9;
const SINK = 12;
export const SKY = 48;
/** Seconds that the jump has to be held on the ground to end up flying. */
const HELD = 0.24;
/** Metres per second and seconds of each way of getting out of the way. */
export const DASHES = {
  rueda: [9, 0.6],
  sombra: [20, 0.24],
  clon: [22, 0.17],
  /** A hop back, for who does not say where. */
  atras: [8, 0.36],
} as const;
export type Dash = keyof typeof DASHES;
const GRAVITY = 21;
export const JUMP = 7.6;
/** Above this, trees and walls are left below. */
const CLEAR = 6;
/** What each effort takes from a hundred, per second or at once. */
const COST = { sprint: 13, boost: 7, roll: 16, jump: 5 };

export interface Wish {
  /** Direction in the world, up to a length of one. */
  x: number;
  z: number;
  sprint: boolean;
  /** How much faster the mount is; zero on foot. */
  mount: number;
  /** Times the speed on foot: in the shape of something else, or watching a foe. */
  pace?: number;
  /** Nobody is after us: running does not tire. */
  calm?: boolean;
  /** Up (1) or down (-1), for who is flying. */
  rise?: number;
  /** With the arms up, breath comes back slowly. */
  guard?: boolean;
}
export type Feat =
  | 'salta'
  | 'aterriza'
  | 'golpe'
  | Dash
  /** Takes off, and leaves with everything it has. */
  | 'vuela'
  | 'estalla'
  /** Comes down from a flight, softly or like a stone. */
  | 'posa'
  | 'cae'
  | 'frena'
  | 'para'
  | 'gira';

/** The body of the hunter: runs, jumps, rolls and flies. Knows nothing of screens. */
export class Body {
  y: number;
  vx = 0;
  vz = 0;
  vy = 0;
  stamina = 100;
  /** Out of breath until it recovers a little. */
  spent = false;
  flying = false;
  /** Flies with everything it has. */
  boost = false;
  /** Seconds left of the roll, or of whatever is done instead of it. */
  roll = 0;
  dash: Dash = 'rueda';
  aloft = false;
  sprinting = false;
  /** How much of its last step it could take: against a wall or the shore, nothing. */
  free = 1;
  /** What has just happened, for the screen to show it. */
  feats: Feat[] = [];
  /** Seconds since the last roll began. */
  rolled = 9;
  private shoved = 0;
  /** A step into a blow: which way, how far, and when. */
  private thrust: {
    x: number;
    z: number;
    far: number;
    wait: number;
    time: number;
    t: number;
  } | null = null;
  /** Seconds since the feet left the ground. */
  private off = 0;
  private went = false;
  private rest = 0;
  private fast = 0;
  private wish: Wish = { x: 0, z: 0, sprint: false, mount: 0 };

  constructor(
    public at: At,
    private readonly ground: Ground = LAND,
  ) {
    this.y = ground.height(at.x, at.z);
  }
  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  /** Metres between the feet and the ground. */
  get high() {
    return this.y - this.ground.height(this.at.x, this.at.z);
  }
  /** Somewhere else, at once. */
  place(at: At, up = 0) {
    this.at = { ...at };
    this.y = this.ground.height(at.x, at.z) + up;
    this.vx = this.vz = this.vy = this.roll = 0;
    this.thrust = null;
    this.aloft = up > 0.1;
    this.flying = this.boost = false;
  }
  /** Takes breath. Whatever is left is enough for one more effort. */
  pay(n: number) {
    this.stamina = Math.max(0, this.stamina - n);
    this.rest = 0.55;
    if (!this.stamina) this.spent = true;
  }
  /** Jumps from the ground; in the air, it starts to fly, if there is a sky. */
  jump(): boolean {
    if (this.roll > 0) return false;
    this.thrust = null;
    if (this.aloft) {
      return this.off > 0.12 && this.soar();
    }
    this.vy = this.wish.mount ? JUMP * 1.15 : JUMP;
    this.aloft = true;
    this.off = 0;
    this.pay(COST.jump);
    this.feats.push('salta');
    return true;
  }
  /** From the air, off it goes. False where there is no sky, or already there. */
  soar(): boolean {
    if (this.flying || this.wish.mount || this.ground.clear) return false;
    this.flying = true;
    this.vy = 12;
    this.feats.push('vuela');
    return true;
  }
  /** An effort without leaving the spot. False when there is no breath left for it. */
  brace(n = COST.roll): boolean {
    if (this.aloft || this.roll > 0 || this.stamina <= 0 || this.wish.mount) return false;
    this.pay(n);
    this.thrust = null;
    return true;
  }
  /** Rolls where it is going, or where it faces. */
  dive(face: number, dash: Dash = 'rueda'): boolean {
    if (this.aloft || this.roll > 0 || this.stamina <= 0 || this.wish.mount) return false;
    const [dx, dz] = [Math.sin(face), Math.cos(face)];
    const [speed, time] = DASHES[(this.dash = dash)];
    [this.vx, this.vz] = [dx * speed, dz * speed];
    this.roll = time;
    // The end of a step that was being taken would stop it.
    this.ended = false;
    // A hop is safe for less time than a roll.
    this.rolled = dash === 'atras' ? 0.2 : 0;
    this.thrust = null;
    this.pay(COST.roll);
    this.feats.push(dash);
    return true;
  }
  /** From the air, straight down with the blade ahead. Returns the seconds it will take. */
  plunge(): number {
    // From a flight it falls like a meteor.
    const most = this.flying ? -24 : -13;
    this.flying = this.boost = false;
    this.vy = Math.min(this.vy, most);
    [this.vx, this.vz] = [this.vx * 0.6, this.vz * 0.6];
    return most < -13
      ? (Math.sqrt(this.vy ** 2 + 2 * GRAVITY * this.high) + this.vy) / GRAVITY
      : this.high / 14;
  }
  /** A push that dies out by itself: stepping into a blow, or being thrown back by one. */
  shove(vx: number, vz: number) {
    if (this.aloft || this.roll > 0) return;
    [this.vx, this.vz] = [vx, vz];
    this.ended = false;
    this.shoved = 0.3;
    this.thrust = null;
  }
  /** Goes into a blow: the feet wait for the arm, and then the whole body goes with it. It covers those
   * metres exactly, and ends the roll it was in. */
  lunge(way: number, far: number, wait: number, time: number) {
    if (this.aloft || this.wish.mount) return;
    this.roll = 0;
    this.shoved = 0;
    const [x, z] = [Math.sin(way), Math.cos(way)];
    this.thrust = { x, z, far, wait, time, t: 0 };
  }
  step(dt: number, wish: Wish) {
    this.wish = wish;
    this.rolled += dt;
    this.shoved -= dt;
    const l = Math.min(1, Math.hypot(wish.x, wish.z));
    const go = l > 0.15;
    this.sprinting = go && wish.sprint && !this.spent && !this.aloft && this.roll <= 0;
    if (this.sprinting && !wish.calm) this.pay(COST.sprint * dt * (wish.mount ? 0.6 : 1));
    // The stick halfway is a walk; the rest of its way, a run.
    let top = this.sprinting ? SPRINT : l < 0.62 ? WALK * (0.55 + l * 0.73) : RUN;
    if (wish.mount) top = (this.sprinting ? 1.3 : l < 0.62 ? 0.5 : 1) * RUN * wish.mount;
    else top *= wish.pace ?? 1;
    if (this.ended) {
      this.vx = this.vz = 0;
      this.ended = false;
    }
    const was = this.speed;
    if (this.flying) this.wing(dt, wish, go);
    else if (this.roll > 0) {
      this.roll -= dt;
      const [speed, time] = DASHES[this.dash];
      const k = Math.max(0, this.roll) / time;
      const v =
        go && this.dash !== 'atras' ? Math.max(top * 0.7, speed * (0.42 + k * 0.6)) : speed * k;
      const n = v / (was || 1);
      [this.vx, this.vz] = [this.vx * n, this.vz * n];
    } else {
      const d = Math.hypot(wish.x, wish.z) || 1;
      const [tx, tz] = go ? [(wish.x / d) * top, (wish.z / d) * top] : [0, 0];
      // On its feet it answers at once; in the air, it hardly turns.
      const k = 1 - Math.exp(-dt * (this.aloft ? 2.2 : go ? 7.5 : 9.5));
      this.vx += (tx - this.vx) * k;
      this.vz += (tz - this.vz) * k;
    }
    if (this.thrust) this.drive(dt, this.thrust);
    const [dash, run] = [this.roll > 0 || this.shoved > 0 || !!this.thrust, was > RUN * 0.72];
    // A run that ends, or that turns round, asks for a foot in the ground.
    if (run && !dash && !this.aloft && !wish.mount) {
      if (!go && this.went && this.fast <= 0) this.feats.push('para');
      if (go && this.vx * wish.x + this.vz * wish.z < -this.speed * l * 0.3)
        this.feats.push('gira');
    }
    this.went = go;
    if (this.shoved > 0 || this.thrust) this.fast = 0;
    else if (this.speed > RUN * 1.15) this.fast = 0.25;
    else this.fast -= dt;
    if (!go && this.fast > 0 && !this.aloft && this.roll <= 0 && was > 3) {
      this.fast = 0;
      this.feats.push('frena');
    }
    const [dx, dz] = [this.vx * dt, this.vz * dt];
    const up = this.high;
    const over = this.ground.height(this.at.x, this.at.z) < WATER - 0.4;
    if (this.aloft && (up > CLEAR || over || this.above(this.at.x, this.at.z))) {
      this.free = 1;
      const { x, z } = this.at;
      // What is taller than that is gone around.
      const to =
        [
          [x + dx, z + dz],
          [x + dx, z],
          [x, z + dz],
        ].find(([a, b]) => this.roof(a, b) < this.y + 0.6) ??
        (up > CLEAR ? [x, z] : [x + dx, z + dz]);
      const far = Math.max(1, Math.hypot(to[0], to[1]) / EDGE);
      this.at = { x: to[0] / far, z: to[1] / far };
    } else if (Math.hypot(dx, dz) > 1e-5 || !this.aloft) {
      const old = this.at;
      this.at = this.ground.move(old, dx, dz, wish.mount ? 0.45 : 0.32);
      this.free = Math.hypot(this.at.x - old.x, this.at.z - old.z) / (Math.hypot(dx, dz) || 1);
    }

    const floor = this.ground.height(this.at.x, this.at.z);
    if (this.aloft) {
      this.off += dt;
      if (!this.flying && this.off > HELD && (wish.rise ?? 0) > 0 && this.vy > 0) this.soar();
      if (!this.flying) this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      const wet = floor < WATER - 0.4;
      if (this.flying) this.skim(dt, wet ? WATER : floor, !wet && (wish.rise ?? 0) < 0);
      else if (wet) {
        // Never into deep water: it skims the surface until there is land.
        const low = WATER + 0.7;
        if (this.y < low) {
          this.y = low;
          this.vy = 0;
          if (!wish.mount) this.soar();
          this.vy = 0;
          if (this.speed < 3) {
            const d = this.speed || 1;
            const [ux, uz] = this.speed > 0.2 ? [this.vx / d, this.vz / d] : this.shore();
            [this.vx, this.vz] = [ux * 3, uz * 3];
          }
        }
      } else if (this.y <= floor) this.touch(floor, this.vy < -11 ? 'golpe' : 'aterriza');
    } else this.y = floor;

    this.rest -= dt;
    if (this.rest <= 0 && (!this.aloft || this.flying))
      this.stamina = Math.min(100, this.stamina + (wish.guard ? 13 : 40) * dt);
    if (this.stamina > 25) this.spent = false;
  }
  /** How it moves in the air: it takes an instant to leave, and another one to stop. */
  private wing(dt: number, wish: Wish, go: boolean) {
    const rise = wish.rise ?? 0;
    const was = this.boost;
    this.boost = wish.sprint && !this.spent && (go || rise !== 0);
    if (this.boost && !was) this.feats.push('estalla');
    if (this.boost && !wish.calm) this.pay(COST.boost * dt);
    const l = Math.hypot(wish.x, wish.z);
    const top = this.boost ? BOOST : FLY * Math.min(1, 0.35 + l * 0.75);
    const [tx, tz] = go ? [(wish.x / l) * top, (wish.z / l) * top] : [0, 0];
    const k = 1 - Math.exp(-dt * (this.boost ? 3.6 : go ? 3 : 2.6));
    this.vx += (tx - this.vx) * k;
    this.vz += (tz - this.vz) * k;
    const fast = this.boost ? 1.7 : 1;
    // The last metres of the way down are slow, but for who wants to break the ground.
    let up = rise > 0 ? CLIMB * fast : 0;
    if (rise < 0) up = this.boost ? -SINK * fast : -Math.min(SINK, 2.4 + this.high * 1.6);
    if (up > 0) up *= Math.max(0, Math.min(1, (SKY - this.high) / 6));
    this.vy += (up - this.vy) * (1 - Math.exp(-dt * 4));
  }
  /** Over the ground and the roofs, that rise under it; and down to its feet when it wants to. */
  private skim(dt: number, floor: number, down: boolean) {
    const roof = this.roof(this.at.x, this.at.z);
    if (roof > this.y - 0.2) {
      this.y = Math.max(this.y, roof + 0.2);
      this.vy = Math.max(0, this.vy);
      return;
    }
    if (down) {
      if (this.y <= floor) this.touch(floor, this.vy < -13 ? 'cae' : 'posa');
      return;
    }
    const low = floor + 1.1;
    if (this.y >= low) return;
    this.y = Math.max(floor + 0.35, this.y + (low - this.y) * (1 - Math.exp(-dt * 9)));
    this.vy = Math.max(0, this.vy);
  }
  private touch(floor: number, how: Feat) {
    this.feats.push(how);
    this.y = floor;
    this.vy = 0;
    this.aloft = this.flying = this.boost = false;
  }
  private roof(x: number, z: number) {
    return this.ground.roof?.(x, z) ?? -99;
  }
  /** Whether what it has below is a roof. */
  private above(x: number, z: number) {
    return this.flying && this.y > this.roof(x, z) - 0.6 && this.roof(x, z) > -99;
  }
  private drive(dt: number, t: NonNullable<Body['thrust']>) {
    if (this.aloft) return void (this.thrust = null);
    const from = Math.max(0, t.t - t.wait) / t.time;
    t.t += dt;
    const to = Math.min(1, Math.max(0, t.t - t.wait) / t.time);
    if (!to) return;
    // It leaves at once and lands softly.
    const at = (u: number) => u * (1.5 - 0.5 * u * u);
    const v = (t.far * (at(to) - at(from))) / Math.max(dt, 1e-4);
    [this.vx, this.vz] = [t.x * v, t.z * v];
    if (to < 1) return;
    this.thrust = null;
    // What is left of it dies in the next step.
    this.ended = true;
  }
  private ended = false;
  /** Way to the nearest land. */
  private shore(): [number, number] {
    for (let d = 2; d < 60; d += 2)
      for (let i = 0; i < 12; i++) {
        const [x, z] = [Math.sin(i * 0.5236), Math.cos(i * 0.5236)];
        if (this.ground.height(this.at.x + x * d, this.at.z + z * d) > WATER) return [x, z];
      }
    return [0, 1];
  }
}
