import { RISE } from '../core/strings';
import { Group, Vector3 } from 'three';
import type { Blow } from '../core/skirmish';
import type { Manner } from './bearing';
import { Feet } from './feet';
import { REST, tense } from './archery';
import { Arms } from './limbs';
import { Flow } from './flow';
import { Rig, V3 } from './kit';
import { Mover } from './mover';
import { calmSky } from './soar';
import { Takes, impactOf } from './takes';
import { roomOf, skinOf, spanOf, Touch } from './touch';
import type { Puppet } from './vroid';

export type Anim =
  | 'attack'
  | 'cast'
  | 'shoot'
  | 'dodge'
  | 'hurt'
  | 'windup'
  | 'strike'
  | 'roar'
  | 'slam'
  | 'spin'
  | 'thrust'
  | 'guard'
  | 'chop'
  | 'mine'
  | 'pick'
  | 'open'
  | 'roll'
  | 'land'
  | 'skid'
  | 'halt'
  | 'sheathe'
  | 'leap'
  | 'shade'
  | 'blink'
  | 'parry'
  | 'deflect'
  | 'nova'
  | 'swap'
  | 'backstep'
  | 'knock'
  | 'block'
  | 'recover'
  | 'drink'
  /** Thrown to the ground, back from it, and never again. */
  | 'fall'
  | 'getup'
  | 'ko';
/** What the rules know of somebody thrown up. */
interface Tossed {
  air: number;
  rise: number;
  lying: number;
}
/** Nothing of its own: the recorded move says it all, for as long as it takes. */
const STAY: Clip = { keys: [[60, {}]] };
/** Bone rotations; `at` moves the whole body. Bones not named go back to rest. */
export type Pose = Record<string, V3>;
export interface Clip {
  /** [duration, pose, snappiness] */
  keys: [number, Pose, number?][];
  /** Seconds until the blow that this one announces: it stays in its last pose, more and more tense. */
  hold?: number;
  /** Head over heels: one even turn through all its poses, and the floor is wherever they say. */
  tumble?: boolean;
  /** One curve through all its poses. Those with a snap below zero only move what they name. */
  fluid?: boolean;
  /** Seconds from which it gives way as soon as the feet want to go somewhere. */
  loose?: number;
}
/** Several clips are the steps of a combo. */
export type Clips = Partial<Record<Anim, Clip | Clip[]>>;

/** How a monster gets ready for each blow, in the time that it has, and how it gives it. */
export interface Moves {
  wind(blow: Blow, secs?: number): Clip;
  hit(blow: Blow): Clip;
}

const AHEAD = new Vector3();
/** Metres of two steps, from walking (0) through running (1) to sprinting (2). */
export const strideOf = (run: number) => 1.3 + Math.min(1, run) * 2.3 + Math.max(0, run - 1) * 1.05;

/** Of a beast on four legs, walking (0), trotting (1) or galloping (2): how far each leg swings, how
 * much of the time it is on the ground, how much it bends, and the metres covered, for a leg of one. */
export function paceOf(run: number) {
  const [i, k] = run < 1 ? [0, run] : [1, Math.min(1, run - 1)];
  const at = (l: number[]) => l[i] + (l[i + 1] - l[i]) * k;
  const [swing, duty] = [at([0.42, 0.56, 0.92]), at([0.62, 0.48, 0.3])];
  return { swing, duty, bend: at([0.75, 1.05, 1.5]), stride: (2 * Math.sin(swing)) / duty };
}

const short = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns towards an angle by the short way. */
export function turn(from: number, to: number, k: number) {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, k);
}

/** Anything alive on stage. Poses are targets the joints chase, which blends every clip for free. */
export class Actor {
  readonly root: Group;
  walking = 0;
  /** Speed of its steps. */
  pace = 1;
  /** Steps that match the ground covered: phase, and from walk (0) through run (1) to sprint (2). */
  gait: {
    phase: number;
    run: number;
    /** Where it goes from where it looks, in radians: a step to its left is a quarter of a turn. */
    drift?: number;
  } | null = null;
  /** Where the tip of what each hand holds points at a run: up is 0, ahead a quarter of a turn. */
  carry: { R?: number; L?: number } | null = null;
  /** Times that its own blows last. */
  tempo = 1;
  /** Off the ground: going up, coming down or flying. */
  air: 'sube' | 'baja' | 'vuela' | null = null;
  /** How it flies, while it does. */
  readonly sky = calmSky();
  /** Leans into a turn. */
  lean = 0;
  /** Carries something in the left hand too. */
  laden = false;
  /** Sitting on a mount: it goes up and down with it. */
  horse: Actor | null = null;
  /** Tips back when braking and forward when it sets off. */
  surge = 0;
  dead = false;
  /** Never touches the ground. */
  flies = false;
  /** The figure that is seen, when it is not made of the bones themselves. */
  puppet?: Puppet;
  /** Size it was built with. */
  readonly size: number;
  private clip: Clip | null = null;
  /** Bones that stay like this whatever the rest does. */
  brace: Pose | null = null;
  /** In the middle of a blow. */
  swinging = false;
  /** The blade is cutting the air right now. */
  cutting = false;
  /** Height of the ground, where it is not flat. */
  floor?: (x: number, z: number) => number;
  /** Someone else carries it forward in its blows: the pose only leans into them. */
  rooted = false;
  /** On guard. */
  alert = false;
  /** What its guard is like, if it is not like that of anybody else. */
  manner: Manner | null = null;
  /** With empty hands: what it fights with is on its back. */
  away = false;
  /** In the air, how fast it goes up (1) or down (-1), and how fast it goes ahead. */
  loft: [number, number] = [0, 0];
  private combo = 0;
  private since = 9;
  private t = 0;
  private time = Math.random() * 10;
  private flash = 0;
  private blink = 1.5;
  private fall = 0;
  private readonly at: V3 = [0, 0, 0];
  private readonly flow: Flow;
  private readonly feet: Feet;
  private readonly arms: Arms;
  /** Moves made by animators, with the weight of the body on top. */
  private mover: Mover | null = null;
  private takes: Takes = {};
  /** The move with which it waits for a fight; without one, the pose drawn for it. */
  private guard?: string;
  /** How far it trembles, stuck on the blow it has just taken. */
  private shiver = 0;
  /** How closely the legs follow their steps: they would lag behind if eased like the rest. */
  private crisp = 7;

  constructor(
    readonly rig: Rig,
    readonly height: number,
    private idle: Pose,
    private readonly clips: Clips,
    private readonly motion: (a: Actor, time: number, pose: Pose) => void,
    private readonly moves?: Moves,
    /** What never stops, whatever the rest does: a tail, or the wings of what is in the air. */
    private readonly alive?: (a: Actor, time: number, pose: Pose) => void,
  ) {
    this.root = rig.root;
    this.size = rig.root.scale.y;
    this.flow = new Flow(rig, this.at);
    this.feet = new Feet(rig);
    this.arms = new Arms(rig);
    this.snap();
  }

  /** From now on it moves like someone with muscles and weight, if those moves are here. */
  fit(takes: Takes, guard?: string) {
    if (!Mover.ready) return;
    this.guard = guard;
    this.takes = takes;
    this.mover = new Mover(this.rig);
  }
  /** Metres of two steps, going from walking (0) to sprinting (2). */
  strideOf(run: number) {
    return this.mover ? this.mover.stride(run) : strideOf(run);
  }
  /** Metres from the feet to the head, as it is seen now. */
  get tall() {
    return (this.height * this.root.scale.y) / this.size;
  }
  /** Jump straight to the idle pose. */
  snap() {
    this.feet.lose();
    for (const [n, b] of Object.entries(this.rig.bones)) {
      const p = this.idle[n] ?? this.rig.rest[n];
      b.rotation.set(p[0], p[1], p[2]);
    }
  }
  /** From now on it rests like this. */
  stance(p: Pose) {
    this.idle = p;
  }
  get still(): Pose {
    return this.idle;
  }
  /** Seconds of the clip it is acting; none, nothing. */
  get acting(): number | null {
    return this.clip ? this.t : null;
  }
  /** Whether it knows how to do that in particular. */
  has(a: Anim) {
    return !!this.clips[a];
  }
  /** Of a combo, the step it is told, or the next one. */
  play(a: Anim, step?: number) {
    // Nobody winces twice on the way to the ground.
    if (this.felled && (a === 'hurt' || a === 'knock')) return;
    const c = this.clips[a] ?? this.clips.attack;
    if (this.dead || !c) return;
    if (Array.isArray(c)) {
      this.combo = (step ?? (this.since < 1.15 ? this.combo + 1 : 0)) % c.length;
      this.since = 0;
      this.begin(this.slower(c[this.combo]));
    } else this.begin(c);
    const own = this.takes[a];
    if (own && this.mover) {
      const take = Array.isArray(own) ? own[this.combo % own.length] : own;
      this.mover.begin(take && { ...take, at: take.at ?? impactOf(this.clip!) });
    }
    this.swinging = ['attack', 'strike', 'slam', 'spin', 'thrust'].includes(a);
    this.knack = this.knack.map(() => (this.swinging ? Math.random() * 2 - 1 : 0));
  }
  /** The fist or the foot, on its way to somebody. */
  private readonly touch = new Touch();
  /** The blow that has just begun is for that one: it ends on its body, not in the air before it. */
  strikeAt(to: Actor, limb: 'p' | 'k') {
    if (!this.mover) return;
    this.touch.aim(this.mover.act, limb, this.rig, (y, from, spot) => {
      skinOf(to.root, to.rig, y, from, spot);
      if (!to.brace) return spot;
      // The arms are in the way.
      const [x, z] = [from.x - spot.x, from.z - spot.z];
      const d = 0.2 / (Math.hypot(x, z) || 1);
      return spot.set(spot.x + x * d, spot.y, spot.z + z * d);
    });
  }
  /** Which hand or foot gives it. */
  get striker(): 'L' | 'R' | null {
    return this.touch.side;
  }
  /** Where that blow has landed, if it has. */
  get contact(): Vector3 | null {
    return this.touch.landed ? this.touch.spot : null;
  }
  /** Metres from the other body at which a blow of the string lands by itself. */
  roomFor(step: number, limb: 'p' | 'k'): number | null {
    const takes = this.takes.attack;
    const own = Array.isArray(takes) ? takes[step % takes.length] : takes;
    if (!own || !this.mover) return null;
    const s = spanOf({ at: 0, ...own }, limb, this.rig);
    return s && roomOf(s) * this.root.scale.y;
  }
  private readonly slowed = new Map<Clip, Clip>();
  /** Heavier weapons take longer to go the same way. */
  private slower(c: Clip): Clip {
    const k = this.tempo;
    if (k === 1) return c;
    let s = this.slowed.get(c);
    if (!s) {
      s = { ...c, keys: c.keys.map(([d, p, n]) => [d * k, p, n] as Clip['keys'][number]) };
      this.slowed.set(c, s);
    }
    return s;
  }
  /** Acts a clip that is not among its own. */
  act(c: Clip) {
    if (this.dead) return;
    this.swinging = false;
    this.begin(c);
  }
  /** Where it looks, on top of whatever it does: down and to its left, in radians. */
  gaze: [number, number] | null = null;
  private readonly eyes: [number, number] = [0, 0];
  /** No two blows of the same kind are quite the same: how this one is different. */
  private knack = [0, 0, 0];
  private begin(c: Clip) {
    this.loosen();
    this.mover?.begin(null);
    this.touch.drop();
    this.clip = c;
    this.t = 0;
    this.unwind();
    this.flow.start();
  }
  /** Gets ready for a blow that will come in those seconds. */
  wind(blow: Blow, secs?: number) {
    if (this.dead) return;
    if (!this.moves) return this.play('windup');
    this.begin(this.moves.wind(blow, secs));
    this.swinging = false;
  }
  /** One of its blows, so slow at first that it lands in those seconds: whoever it is for can see it
   * come. What comes after goes at its own pace. */
  deal(step: number, secs: number) {
    const c = this.clips.attack;
    if (this.dead || !Array.isArray(c)) return;
    this.combo = step % c.length;
    this.since = 0;
    const own = c[this.combo];
    const k = secs / impactOf(own);
    let on = false;
    this.begin({
      ...own,
      keys: own.keys.map(([d, p, n = 0]) => {
        const late = on;
        on ||= Math.abs(n) >= 34;
        return [late ? d : d * k, p, n] as Clip['keys'][number];
      }),
    });
    const takes = this.takes.attack;
    const take = Array.isArray(takes) ? takes[this.combo % takes.length] : takes;
    this.mover?.begin(take ? { ...take, at: secs } : null);
    this.swinging = true;
  }
  /** Gives the blow it was getting ready for. */
  strike(blow: Blow) {
    if (this.dead) return;
    if (!this.moves) return this.play('strike');
    this.begin(this.moves.hit(blow));
    this.swinging = true;
  }
  /** Whether its legs bend, and so it can walk, trot and gallop. */
  get nimble() {
    return !!this.rig.bones['legFLk'];
  }
  /** Goes at `v` metres per second: the steps cover the ground that is covered. */
  tread(v: number, dt: number, turning = 0) {
    const k = Math.min(1, dt * 7);
    const g = (this.gait ??= { phase: 0, run: 0 });
    const leg = 0.71 * this.root.scale.y;
    const lim = (x: number) => Math.max(0, Math.min(1, x));
    const run = lim((v / leg - 1.4) / 2.4) + lim((v / leg - 4.6) / 2.6);
    g.run += (run - g.run) * k;
    this.walking += (Math.min(1, v / 0.9) - this.walking) * Math.min(1, dt * 10);
    // Not faster than legs can go.
    g.phase += Math.min(2.7, v / paceOf(g.run).stride / leg) * dt * Math.PI * 2;
    const lean = Math.max(-0.34, Math.min(0.34, -turning * v * 0.02));
    this.lean += (lean - this.lean) * k;
    const push = Math.max(-0.22, Math.min(0.22, (v - this.last) / dt / 90));
    this.last = v;
    this.surge += (push - this.surge) * Math.min(1, dt * 5);
  }
  private last = 0;
  /** Drops the pose it was holding. */
  free() {
    if (this.felled) return;
    if (this.clip) this.unwind();
    this.clip = null;
    this.swinging = this.cutting = false;
  }
  hit() {
    // Fast combos would otherwise keep the target solid white.
    if (this.flash < 0.05) this.flash = 0.2;
  }
  /** Back on its feet, as good as new. */
  rise() {
    this.dead = this.gone = false;
    this.felled = 0;
    this.fall = this.flash = 0;
    this.rig.skin.u.uDissolve.value = this.rig.skin.u.uTinge.value = 0;
    this.free();
    this.snap();
  }
  /** It is over. Those with a body like ours go down first: where they stand, or `thrown` back. */
  die(thrown = false) {
    if (this.dead) return;
    this.gone = !!this.takes.ko && !!this.mover;
    if (this.gone && !this.felled) this.down('ko', undefined, thrown ? 1 : 0);
    this.dead = true;
    this.swinging = false;
    if (!this.gone) this.clip = null;
  }
  /** Dead, and its body is still to be seen on the ground. */
  private gone = false;
  /** Thrown to the ground (1), or on the way up from it (2). */
  private felled: 0 | 1 | 2 = 0;
  /** One of those moves that last until something else comes. */
  private down(a: 'fall' | 'getup' | 'ko', at?: number, nth = 0) {
    const own = this.takes[a];
    const take = Array.isArray(own) ? own[nth % own.length] : own;
    if (!take) return;
    this.begin(STAY);
    this.swinging = false;
    this.mover!.begin({ ...take, at: at ?? take.at ?? 0.2 });
  }
  /** Another blow on the way down: it falls again from there. */
  refell(folded: boolean) {
    this.felled = 0;
    this.folded = folded;
  }
  /** By a kick in the belly, and not by a blow that takes the head away. */
  private folded = false;
  private topple(by: Tossed | null, dt: number) {
    this.lift = by?.air || Math.max(0, this.lift - dt * 7);
    if (!by || (by.air <= 0 && by.lying <= 0)) {
      if (this.felled && !this.dead) {
        this.felled = 0;
        this.free();
      }
      return;
    }
    if (by.air > 0) {
      if (this.felled === 1) return;
      this.felled = 1;
      // The back meets the ground when the rules say so.
      this.down('fall', (by.rise + Math.sqrt(by.rise ** 2 + 26 * by.air)) / 13, +this.folded); // prettier-ignore
    } else if (by.lying < RISE && this.felled === 1) {
      this.felled = 2;
      this.down('getup', RISE * 0.55);
    }
  }

  /** Metres that a blow has it over the ground, and how far it has tipped over. */
  lift = 0;
  private tip = 0;
  /** Follows the body that was thrown up, or gets back on its feet. Dead, it just comes down. */
  toss(by: Tossed | null, dt: number) {
    if (this.mover && this.takes.fall) return this.topple(by, dt);
    const over = !!by && (by.air > 0.25 || by.lying > 0.18);
    const goal = over ? -1.42 : 0;
    if (!goal && !this.tip && !this.lift && !by?.air) return;
    this.tip += (goal - this.tip) * (1 - Math.exp(-dt * (over ? 11 : 9)));
    if (!goal && this.tip > -0.01) this.tip = 0;
    const up = by ? by.air : Math.max(0, this.lift - dt * 7);
    // Lying down, half of its bulk stays under the back.
    this.lift = up || this.tip ? up - Math.sin(this.tip) * this.tall * 0.11 * +!!by : 0;
    this.root.rotation.order = 'YXZ';
    this.root.rotation.x = this.tip;
  }
  /** The joints go back to where their springs had them. */
  private loosen() {
    this.feet.undo();
    this.mover?.undo();
    this.arms.undo();
  }
  update(dt: number) {
    this.loosen();
    this.live(dt);
    if (!this.dead)
      this.arms.shape(dt, {
        rest: !!this.horse || !!this.clip?.tumble || !!this.brace || this.air === 'vuela',
        both: !!this.puppet?.both && !this.away,
      });
    this.puppet?.spar(
      this.alert || this.swinging,
      this.air === 'vuela' && this.sky.go + this.sky.rise > 0.4,
    );
    const m = this.dead && !this.gone ? null : this.mover;
    if (m) this.embody(m, dt);
    const { wrist } = m?.wear ?? this.arms;
    this.puppet?.follow(dt, this.swinging || !!this.clip?.hold, wrist, m?.fine);
    tense(this.rig);
  }
  private embody(m: Mover, dt: number) {
    const { gait } = this;
    const hold = m.shape({
      dt,
      time: this.time,
      walking: Math.min(1, this.walking),
      phase: gait?.phase ?? this.time * 8,
      run: gait?.run ?? 0.3,
      drift: gait?.drift ?? 0,
      lean: this.lean,
      surge: this.surge,
      ready: this.alert || !!this.brace,
      busy: !!this.clip,
      own: !!this.horse || this.air === 'vuela',
      alert: this.alert || !this.away,
      guard: this.brace ? undefined : this.guard,
      armed: {
        L: !this.away && (this.laden || this.carry?.L !== undefined),
        R: !this.away && this.carry?.R !== undefined,
      },
      both: !!this.puppet?.both && !this.away,
      air: this.air === 'vuela' ? null : this.air,
      loft: this.loft,
      gaze: this.eyes,
      wrist: this.arms.wrist,
      full: this.puppet?.full ?? { L: true, R: true },
    });
    if (this.shiver) this.rig.bones['body'].position.x += this.shiver;
    this.bend += (this.slant - this.bend) * (1 - Math.exp(-dt * 16));
    if (Math.abs(this.bend) > 0.002) m.wear.tilt(this.bend);
    this.nock(m, dt);
    this.touch.reach(this.rig, m.since);
    if (m.cutting !== null) this.cutting = this.swinging && m.cutting;
    if (this.air || this.horse) this.feet.lose();
    else
      this.feet.plant(dt, {
        solid: hold,
        hold: hold && this.walking <= 0.05,
        quick: !!this.clip && this.clip.loose !== 0,
        floor: this.floor,
      });
  }
  /** How far up it aims, in radians, and how much its back has bent for it. */
  slant = 0;
  private bend = 0;
  /** The hand on the string: how much it holds it, and how far it had taken it. */
  private hooked = 0;
  private taut = 0;
  /** It has just let go: the string comes to rest before it is taken again. */
  private shot = false;
  private nock(m: Mover, dt: number) {
    const string = this.rig.bones['string'];
    const { puppet } = this;
    if (!string || !puppet) return;
    const pull = Math.max(0, Math.min(1, string.rotation.x));
    // It lets go at once, and the fingers open.
    const on = !this.away && !this.shot && pull > 0.06 && this.taut - pull < Math.max(dt, 1e-3) * 5;
    if (this.hooked > 0.5 && !on) this.shot = true;
    else if (pull < 0.03) this.shot = false;
    this.taut = pull;
    this.hooked = on ? this.hooked + (1 - this.hooked) * (1 - Math.exp(-dt * 40)) : 0;
    const at = m.wear.shoot(
      this.hooked,
      pull,
      puppet.fingers.hook.R,
      REST,
      this.brace?.['string'] && AHEAD.set(0, Math.sin(this.bend), Math.cos(this.bend)),
    );
    string.userData['nock'] = at && this.hooked > 0.5 ? at : null;
    if (!this.away) puppet.fingers.take('R', on ? 'gancho' : this.clip ? 'abre' : 'suelta');
  }
  private live(dt: number) {
    this.time += dt;
    this.since += dt;
    const u = this.rig.skin.u;
    u.uTime.value = this.time;
    u.uWind.value += (this.walking * 0.7 - u.uWind.value) * Math.min(1, dt * 4);
    this.flash = Math.max(0, this.flash - Math.max(dt, 0.008) * 5);
    u.uFlash.value = this.flash;
    // Blink now and then, and wince when hit.
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3.5;
    u.uBlink.value = this.blink < 0 || this.flash > 0.1 || this.dead ? 1 : 0;

    let pose: Pose = { ...this.idle };
    let speed = 7;
    if (this.clip?.loose !== undefined && this.t >= this.clip.loose)
      if (this.walking > 0.05 || this.air || this.brace) this.free();
    if (this.clip) {
      this.t += dt;
      let t = this.t;
      const key = this.clip.keys.find(([d]) => (t -= d) < 0);
      if (key) {
        pose = this.flow.aim(this.clip, this.t, this.idle);
        // A curve that is already smooth has to be followed closely, or half the gesture is lost.
        speed = Math.max(this.clip.fluid ? 34 : 20, Math.abs(key[2] ?? 18));
        // The light starts and ends with the cut, not with the arm that is drawn back.
        const cut = this.clip.keys.findIndex(([, , n]) => Math.abs(n ?? 0) >= 34);
        const from = this.clip.keys.slice(0, cut).reduce((n, [d]) => n + d, 0);
        const own = this.clip.keys.filter(([, , n]) => Math.abs(n ?? 0) >= 34);
        const long = own.reduce((n, [d]) => n + d, 0);
        this.cutting =
          this.swinging && cut >= 0 && this.t > from - 0.03 && this.t < from + long + 0.07;
        if (this.rooted && pose['at']) pose['at'][2] *= 0.3;
        if (this.manner && this.swinging) this.differ(pose, this.clip);
        const { hold } = this.clip;
        if (hold && this.rig.bones['torso']) {
          // The strain before the blow is seen in the whole body.
          const k = Math.max(0, Math.min(1, this.t / hold) - 0.45) * 0.045;
          const [x, y, z] = pose['torso'];
          pose['torso'] = [x + Math.sin(this.t * 61) * k, y, z + Math.cos(this.t * 73) * k];
        }
        this.alive?.(this, this.time, pose);
      } else {
        const { clip: done, swinging } = this;
        this.clip = null;
        this.swinging = this.cutting = false;
        this.unwind();
        if (swinging && this.alert && this.walking <= 0.05) this.gatherUp(done);
        if (this.clip) pose = this.flow.aim(this.clip, 0, this.idle);
      }
    }
    if (!this.clip && !this.dead) this.motion(this, this.time, pose);
    if (this.brace && !this.clip && !this.dead) {
      Object.assign(pose, this.brace);
      speed = 20;
    }
    const human = !!this.rig.bones['footL'];
    for (const i of [0, 1])
      this.eyes[i] += ((this.gaze?.[i] ?? 0) - this.eyes[i]) * Math.min(1, dt * 3.4);
    if (Math.abs(this.eyes[0]) + Math.abs(this.eyes[1]) > 0.002) {
      // The head goes first and the chest follows it a little.
      const more = (b: string, k: number) => {
        const [x, y, z] = pose[b] ?? this.rig.rest[b] ?? [0, 0, 0];
        pose[b] = [x + this.eyes[0] * k, y + this.eyes[1] * k, z];
      };
      more('head', 0.75);
      more('torso', 0.25);
    }
    const steps =
      (this.gait || human) && this.walking > 0.05 && !this.clip && !this.dead && !this.air;
    this.crisp = steps && !this.horse ? Math.min(70, this.crisp + dt * 260) : 7;
    if (steps && human) speed = 22;
    else if (this.air && !this.clip) speed = this.air === 'vuela' ? 11 : 9;
    if (this.clip || !pose['footL']) this.flow.level(pose, !!this.air || !!this.horse?.air);
    if (this.horse && !this.clip) speed = 20;
    if (this.dead) {
      this.fall += dt;
      const wait = this.gone ? 1.5 : 0.25;
      u.uDissolve.value = Math.min(1.01, Math.max(0, this.fall - wait) * 0.95);
      if (this.gone) return;
      pose['at'] = [0, -0.06 * this.fall, -0.25];
    }
    const { flow } = this;
    if (!this.dead) {
      flow.chase(pose, speed, dt, steps && !this.horse ? this.crisp : 0);
      this.settle(
        flow.plant(
          dt,
          !steps && !this.air && !this.horse && !this.clip?.tumble,
          !!this.clip?.tumble,
        ),
      );
      if (this.mover) return;
      if (this.air || this.horse) this.feet.lose();
      else if (!this.flies)
        this.feet.plant(dt, {
          hold: !steps && this.at[1] < 0.1 && !this.clip?.tumble,
          // Gathering itself it takes its time.
          quick: !!this.clip && this.clip.loose !== 0,
          floor: this.floor,
        });
      return;
    }
    flow.calm();
    const k = 1 - Math.exp(-dt * speed);
    for (const [n, b] of Object.entries(this.rig.bones)) {
      const p = pose[n] ?? this.rig.rest[n];
      b.rotation.x += (p[0] - b.rotation.x) * k;
      b.rotation.y += (p[1] - b.rotation.y) * k;
      b.rotation.z += (p[2] - b.rotation.z) * k;
    }
    const at = pose['at'] ?? [0, 0, 0];
    for (let i = 0; i < 3; i++) this.at[i] += (at[i] - this.at[i]) * k;
    this.settle(flow.plant(dt, false));
  }
  private settle(y: number) {
    const body = this.rig.bones['body'];
    // It trembles from one frame to the next, even if time stands still.
    this.shiver *= -0.86;
    const x = this.at[0] + (Math.abs(this.shiver) > 0.004 ? this.shiver : 0);
    if (body) body.position.set(x, this.rig.rest['bodyPos'][1] + y, this.at[2]);
  }
  /** A full turn ends where it began, instead of going back. */
  private unwind() {
    const short = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    const body = this.rig.bones['body']?.rotation;
    if (body) body.set(short(body.x), short(body.y), short(body.z));
    for (const n of ['handL', 'handR']) {
      const hand = this.rig.bones[n]?.rotation;
      // Hands rest near half a turn: what is a lap for them is a little further.
      if (hand) hand.set(short(hand.x - 1.6) + 1.6, short(hand.y), short(hand.z));
    }
  }
  /** The joints feel a blow, given or taken. */
  jar(power = 1, way?: number) {
    if (this.dead) return;
    // From where it is hit, as it sees it.
    const own = way === undefined ? undefined : way - this.root.rotation.y;
    if (this.mover) this.mover.jar(power, own);
    else this.flow.jar(power, own);
  }
  /** A little more of the hip, a little less of the arm: only in the middle, so that it begins and
   * ends like all the others. */
  private differ(pose: Pose, clip: Clip) {
    const long = clip.keys.reduce((n, [d]) => n + d, 0);
    const k = Math.sin(Math.PI * Math.min(1, this.t / long));
    const [a, b, c] = this.knack.map((n) => n * k);
    const add = (bone: string, x: number, y: number, z: number) => {
      const p = pose[bone];
      if (p) pose[bone] = [p[0] + x, p[1] + y, p[2] + z];
    };
    add('torso', a * 0.05, b * 0.07, c * 0.06);
    add('head', -a * 0.04, -b * 0.06, -c * 0.03);
    add('armR', c * 0.07, 0, a * 0.07);
    add('armL', b * 0.09, 0, c * 0.08);
    add('at', a * 0.025, 0, 0);
  }
  /** After a blow with no other behind it: it stays for a moment where the blow left it, so that the
   * next one can start from there, and then goes back to its guard. */
  private gatherUp(done: Clip) {
    const back = this.clips.recover;
    if (!back || Array.isArray(back)) return;
    const end = done.keys[done.keys.length - 1][1];
    const stay: Pose = {};
    for (const [n, p] of Object.entries(end)) {
      if (n === 'body') continue;
      const r = this.idle[n] ?? this.rig.rest[n] ?? [0, 0, 0];
      // The feet do not move yet, and whole turns do not count.
      const k = /^(thigh|shin|foot)/.test(n) ? 1 : 0.55;
      stay[n] = [0, 1, 2].map((i) => r[i] + short(p[i] - r[i]) * k) as V3;
    }
    const { mover } = this;
    const next: Clip = { ...back, keys: [[0.13, stay, 14], ...back.keys] };
    // The end of a move is its own: this waits behind it.
    this.mover = mover?.acting ? null : mover;
    this.begin(next);
    this.mover = mover;
  }
  /** Stuck on a blow, it trembles. */
  tremble(power: number) {
    if (!this.dead) this.shiver = 0.05 * power;
  }
  /** The same one again, that moves by itself. */
  double(): Actor {
    // What is seen is not copied with the bones: it is made again.
    this.puppet?.group.removeFromParent();
    const rig = this.rig.twin();
    if (this.puppet) this.root.add(this.puppet.group);
    const a = new Actor(
      rig,
      this.height,
      this.idle,
      this.clips,
      this.motion,
      this.moves,
      this.alive,
    );
    a.laden = this.laden;
    a.carry = this.carry;
    a.tempo = this.tempo;
    a.away = this.away;
    a.floor = this.floor;
    a.manner = this.manner;
    a.puppet = this.puppet?.twin(rig);
    if (this.mover) a.fit(this.takes, this.guard);
    return a;
  }
  dispose() {
    // Its pieces are shared with others.
    this.puppet?.dispose();
    this.rig.dispose();
  }
}
