import { matchOf, might, mitigation, Source } from './combat';
import { CLASSES, MONSTERS, Skill } from './data';
import { ELEMENTS, ElementId } from './elements';
import { ARTS, School, SCHOOLS } from './fighters';
import { ClassId, Derived, Encounter, Foe, MonsterId } from './models';
import { Monarch, REIGN_TAKEN } from './monarch';
import { At, Ground, LAND, UNIQUES } from './realm';
import { Rng } from './rng';
import type { Trait as Nature } from './quirks';
import { Kit } from './skills';
import { LEGENDS, Trait } from './legends';
import {
  closes,
  Ending,
  ENDINGS,
  Feat,
  follow,
  Limb,
  Move,
  MOVES,
  placeOf,
  RISE,
  SINGLE,
} from './strings';
import { Evasion, EVASIONS, Hold, STYLES, weighty } from './styles';
import type { LawId } from './tower';

export type Blow =
  | 'zarpazo'
  | 'brutal'
  | 'embestida'
  | 'pisoton'
  | 'escupe'
  // Only lords know these: several swings, several shots, and a wave along the ground to jump over.
  | 'furia'
  | 'lluvia'
  | 'onda'
  /** A fist or a leg, of those who fight like the hunter: which one, in `move`. */
  | 'artes';
interface BlowDef {
  /** Metres it covers, and half the angle it opens (or half its width, for a charge). */
  reach: number;
  half: number;
  /** Seconds of warning. */
  wind: number;
  power: number;
  /** Gap to the hunter at which it is used. */
  from: number;
  to: number;
  /** Times it comes again right after. */
  again?: number;
}
export const BLOWS: Record<Blow, BlowDef> = {
  zarpazo: { reach: 2.1, half: 0.85, wind: 0.62, power: 1, from: 0, to: 1.3 },
  brutal: { reach: 2.9, half: 1.05, wind: 1.05, power: 1.8, from: 0, to: 1.8 },
  embestida: { reach: 6.5, half: 0.75, wind: 0.85, power: 1.3, from: 2, to: 5.2 },
  pisoton: { reach: 3.3, half: Math.PI, wind: 1.15, power: 1.6, from: 0, to: 2 },
  escupe: { reach: 1.35, half: Math.PI, wind: 1, power: 1.15, from: 2.2, to: 10 },
  furia: { reach: 2.5, half: 1.2, wind: 0.95, power: 0.62, from: 0, to: 1.8, again: 2 },
  lluvia: { reach: 1.3, half: Math.PI, wind: 1.05, power: 0.7, from: 1, to: 12, again: 2 },
  onda: { reach: 8.5, half: Math.PI, wind: 1.35, power: 1.1, from: 0, to: 6 },
  artes: ARTS[0],
};
/** What the blow that it is giving is like. */
export const blowOf = (r: Pick<Rival, 'blow' | 'move'>): BlowDef =>
  r.blow === 'artes' ? ARTS[r.move] : BLOWS[r.blow];
/** How each monster fights; those repeated come up more often. */
const STYLE: Record<MonsterId, Blow[]> = {
  lobo: ['zarpazo', 'zarpazo', 'embestida', 'embestida'],
  goblin: ['zarpazo', 'zarpazo', 'zarpazo', 'brutal'],
  arana: ['zarpazo', 'escupe', 'embestida'],
  golem: ['brutal', 'pisoton'],
  orco: ['zarpazo', 'brutal', 'brutal', 'pisoton'],
  espectro: ['escupe', 'escupe', 'zarpazo'],
  caballero: ['zarpazo', 'zarpazo', 'brutal', 'embestida'],
  dragon: ['escupe', 'escupe', 'pisoton', 'brutal'],
  jabali: ['embestida', 'embestida', 'zarpazo', 'pisoton'],
  escorpion: ['zarpazo', 'zarpazo', 'brutal', 'escupe'],
  minotauro: ['brutal', 'brutal', 'embestida', 'pisoton'],
  serpiente: ['zarpazo', 'escupe', 'embestida'],
  ent: ['brutal', 'pisoton', 'escupe'],
  fenix: ['escupe', 'escupe', 'embestida', 'zarpazo'],
  demonio: ['zarpazo', 'brutal', 'embestida', 'escupe'],
  murcielago: ['embestida', 'embestida', 'zarpazo', 'escupe'],
  hongo: ['escupe', 'escupe', 'brutal', 'pisoton'],
  oso: ['zarpazo', 'zarpazo', 'brutal', 'embestida'],
  lagarto: ['zarpazo', 'embestida', 'zarpazo', 'brutal'],
  yeti: ['brutal', 'pisoton', 'brutal', 'escupe'],
  momia: ['zarpazo', 'brutal', 'escupe'],
  gusano: ['brutal', 'escupe', 'embestida', 'pisoton'],
};
/** What the lord of each kind adds once it takes the fight seriously. */
const LORDS: Record<MonsterId, Blow[]> = {
  lobo: ['furia', 'furia'],
  goblin: ['lluvia', 'furia'],
  arana: ['lluvia', 'onda'],
  golem: ['onda', 'lluvia'],
  orco: ['onda', 'furia'],
  espectro: ['lluvia', 'onda'],
  caballero: ['furia', 'onda'],
  dragon: ['lluvia', 'onda'],
  jabali: ['onda', 'furia'],
  escorpion: ['lluvia', 'furia'],
  minotauro: ['onda', 'furia'],
  serpiente: ['lluvia', 'onda'],
  ent: ['onda', 'lluvia'],
  fenix: ['lluvia', 'onda'],
  demonio: ['furia', 'lluvia', 'onda'],
  murcielago: ['furia', 'lluvia'],
  hongo: ['lluvia', 'onda'],
  oso: ['furia', 'onda'],
  lagarto: ['furia', 'lluvia'],
  yeti: ['onda', 'lluvia'],
  momia: ['lluvia', 'furia'],
  gusano: ['onda', 'lluvia'],
};
/** What comes with the sea. */
const TIDE: Blow[] = ['onda', 'onda', 'zarpazo', 'embestida', 'escupe'];
export const heavy = ({ blow: b, move }: Pick<Rival, 'blow' | 'move'>) =>
  b === 'artes'
    ? !!MOVES[move].feat && !MOVES[move].hits
    : b === 'brutal' || b === 'pisoton' || b === 'onda';
/** Lands on a spot instead of around the monster. */
export const aimed = (b: Blow) => b === 'escupe' || b === 'lluvia';
/** How far from the monster the wave is. */
export const waveAt = (r: Rival) => r.r + BLOWS.onda.reach * (1 - Math.max(0, r.t) / r.total);

export interface Rival extends At {
  /** Those that came together. */
  group: string;
  foe: Foe;
  hp: number;
  face: number;
  /** Radius of its body. */
  r: number;
  awake: boolean;
  state: 'acecha' | 'carga' | 'golpe' | 'repone' | 'muerto';
  /** Seconds left of that state, and how long it was. */
  t: number;
  total: number;
  blow: Blow;
  /** Where what it spits will land. */
  spot: At;
  stun: number;
  frozen: number;
  burn: number;
  poison: number;
  enraged: boolean;
  /** Lords change twice as they lose life. */
  phase: 0 | 1 | 2;
  /** Times the blow will come again. */
  again: number;
  /** Metres walked in the last step. */
  moved: number;
  /** How firm it stands, from 1 to 0: then it falls open, and the next blow is a great one. */
  poise: number;
  open: boolean;
  /** Cracks that go on growing by themselves, from 0 to 10. */
  ruin: number;
  /** Metres over the ground after a blow that lifts, how fast it goes up, and seconds lying on it. */
  air: number;
  rise: number;
  lying: number;
  /** Of the Seven: the rule that each one bends, and times it hits harder than when it began. */
  trait?: Trait;
  heat: number;
  /** Of those who fight like the hunter: where they learnt, and which blow they are giving. */
  school?: School;
  move: number;
  /** Seconds left covered, out of reach, and of having felt a blow. */
  cover: number;
  slip: number;
  flinch: number;
  /** The blow that it is giving goes for the arms of whoever only covers. */
  crush: boolean;
}
/** How a blow of the hand is given, when it is not one more of the chain. */
export interface Swing {
  /** Held back before letting it go: from 0 to 1. */
  charge?: number;
  /** From the air: seconds until the ground. */
  plunge?: number;
  /** At a full run. */
  rush?: boolean;
  /** With nothing in the hands: the fists, or the legs. */
  limb?: Limb;
  /** Part of its strength that it keeps, given before the last one was over. */
  force?: number;
}
interface Mind {
  idle: number;
  side: number;
  vx: number;
  vz: number;
  poisonTime: number;
  dot: number;
  /** Until when a blow cannot break its attack again. */
  firm: number;
  /** Until when it cannot be dazed again. */
  clear: number;
  struck: boolean;
  /** Seconds since it last lost some of its footing. */
  firmed: number;
  /** Blows taken in the air, until when it cannot be thrown again, and whom it ran into. */
  juggled: number;
  steady: number;
  bowled: Rival[] | null;
  /** Of the Seven: when it may vanish or call the sky again, and whether it has already come back. */
  trick: number;
  rained: boolean;
  reborn: boolean;
  /** Of the fighters: the string that they are giving, blows of it given, and hits left of this one. */
  path: string;
  given: number;
  hits: number;
  /** Goes in at a run. */
  rush: boolean;
  /** Comes back as soon as it is out of the way. */
  back: boolean;
  /** What they mean to do as soon as it is their turn, and how far they stay until then. */
  plan: 'cadena' | 'carrera' | 'don' | null;
  want: number;
  /** Blows taken in a row, and stopped; and until when they do not read another one. */
  taken: number;
  stopped: number;
  /** How many of those were fists, one after the other. */
  drummed: number;
  wary: number;
  /** The strings that they have already seen from start to end, and how many times. */
  known: Record<string, number>;
  /** Metres per second that the feet go at. */
  gx: number;
  gz: number;
}

/** What is left of a monster when the week makes them burst. */
export interface Bomb extends At {
  t: number;
  by: Rival;
  power?: number;
}
export const FUSE = 1.15;
export const BLAST = 2.6;
/** Seconds that armour stays open after getting out of a blow in style. */
const BARE = 6;

/** What the screen says of the hunter in each step. */
export interface Stance extends At {
  face: number;
  /** Metres over the ground. */
  high: number;
  /** Seconds since the last roll began. */
  rolled: number;
  /** Covered: behind the shield, or behind the arms. */
  guard?: boolean;
  /** What is left of its breath, out of a hundred. */
  breath?: number;
}
/** The double of a mage: the monsters believe it. */
export interface Decoy extends At {
  /** Seconds left. */
  t: number;
}
/** Another one like the hunter, with legs and fists of its own. */
export interface Twin extends At {
  id: number;
  /** Seconds left. */
  t: number;
  face: number;
  /** Metres walked in the last step. */
  moved: number;
  cd: number;
}
/** Out of a hundred, how much of the gift the body stands at each level. */
export const standOf = (level: number) => Math.min(100, 25 + level * 3);
/** Seconds between two blows that find nobody, and without a scratch until the skin is back. */
export const MIRAGE = 14;
export const PLATE = 7;
/** Seconds that each sign of the hands takes. */
export const SIGN = 0.12;
export type Event =
  | {
      t: 'damage';
      to: Rival;
      amount: number;
      crit: boolean;
      pet: boolean;
      proc: boolean;
      color?: string;
      match: number;
      /** Which blow of the chain it was, when it is one of the hand. */
      step?: number;
      last?: boolean;
      /** Against the arms of somebody covered. */
      held?: boolean;
    }
  /** Of the fighters: they cover themselves, their guard breaks, or they are not there any more. */
  | { t: 'cover' | 'crack'; by: Rival }
  /** Fists on a closed guard bounce, two blows meet halfway, or a string is known by heart. */
  | { t: 'repel' | 'clash' | 'known'; by: Rival }
  /** A blow given right behind one that was stopped. */
  | { t: 'answer'; to: Rival }
  | { t: 'evade'; by: Rival; way: number; roll: boolean }
  | { t: 'element'; to: Rival; element: ElementId }
  | { t: 'surprise'; to: Rival }
  | { t: 'windup'; by: Rival }
  | { t: 'spit'; by: Rival }
  | { t: 'strike'; by: Rival }
  | { t: 'broken'; to: Rival }
  /** It has lost its footing, and it has been made to pay for it. */
  | { t: 'open'; to: Rival }
  | { t: 'riposte'; to: Rival }
  /** An ending has begun, and each of its blows sets off to land in `at` seconds. */
  | { t: 'finale'; to: Rival; name: string }
  | { t: 'beat'; to: Rival; step: number; at: number; last: boolean }
  /** A blow has lifted it or thrown it, and it has come down. */
  | { t: 'flung'; to: Rival; feat: Feat }
  | { t: 'thud'; to: Rival }
  | {
      t: 'hurt';
      by: Rival;
      amount: number;
      absorbed: boolean;
      heavy: boolean;
      held: boolean;
      firm: boolean;
      /** Breath that stopping it takes, and whether there was not enough. */
      cost: number;
      crushed: boolean;
    }
  | { t: 'dodge' }
  | { t: 'parry'; by: Rival }
  | { t: 'dazed'; to: Rival }
  | { t: 'pop'; at: At }
  /** Of the gifts: another self that comes, strikes or bursts; an eye that opens or closes. */
  | { t: 'twin' | 'poof'; who: Twin }
  | { t: 'jab'; who: Twin; to: Rival }
  | { t: 'eye'; on: boolean }
  /** The last blow of a hot chain, what falls apart passing on to another, and skin again. */
  | { t: 'boom'; at: At; k: number }
  | { t: 'spread'; from: Rival; to: Rival }
  | { t: 'plate' }
  /** Whoever was hit was not there. And the arm that has let out more than it can stand. */
  | { t: 'mirage'; by: Rival }
  | { t: 'strain'; amount: number }
  | { t: 'fuse'; at: At }
  | { t: 'blast'; at: At }
  /** What a monarch does without lifting a finger. */
  | { t: 'pulse'; to: Rival[] }
  | { t: 'heal'; amount: number }
  | { t: 'echo' }
  | { t: 'revive' }
  | { t: 'phase'; by: Rival }
  /** Of the Seven: comes back to life, hits harder, or is somewhere else; and a blow given back. */
  | { t: 'reborn' | 'heat' | 'oath'; by: Rival }
  | { t: 'vanish'; by: Rival; from: At }
  | { t: 'foeDead'; who: Rival }
  | { t: 'cleared'; group: string; last: Rival }
  | { t: 'fallen'; by: Rival };

/** Metres a weapon reaches, and half the angle it sweeps. */
export const REACH = 2.5;
const SWEEP = 1.15;
/** Seconds in which the shield gives a blow back. */
const PARRY = 0.34;
/** Seconds after covering in which a blow is not stopped but thrown back; hammering the button, less. */
const JUST = 0.2;
const HASTY = 0.07;
/** Breath that each blow takes from the arms that stop it. */
const WEAR = { fist: 8, leg: 12, great: 28, crush: 70 };
/** Below this the blows come out slow and weak. */
export const WEARY = 14;
/** Seconds after stopping one in which one's own goes first. */
const ANSWER = 0.55;
/** Metres of the flash of light. */
export const NOVA = 3.8;
export const RANGE = 13;
const BODY = 0.35;
/** Rolling, nothing touches the hunter for this long. */
const SAFE = 0.45;
const PERFECT = 0.3;
/** Damage, in attacks, that knocks someone off its feet; and seconds that it stays like that. */
const FOOTING = { one: 4.6, lord: 13, seven: 24, fighter: 9.5 };
const OPEN = 2.3;
/** Seconds without a blow that end a string. */
const LULL = 1.35;
/** In the air or on the ground, with no say in it. */
export const prone = (r: Rival) => r.air > 0 || r.lying > 0;

const RUIN = '#cbb8d8';
const gap = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z);
const way = (a: At, b: At) => Math.atan2(b.x - a.x, b.z - a.z);
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Whether a blow reaches a point, with some room to spare. */
export function within(r: Rival, p: At, room = 0): boolean {
  const b = blowOf(r);
  if (aimed(r.blow)) return gap(r.spot, p) < b.reach + room;
  const d = gap(r, p);
  if (r.blow === 'onda') return Math.abs(d - waveAt(r)) < 0.45 + room * 0.5;
  if (r.blow === 'embestida') return d < r.r + b.half + room;
  return d < b.reach + r.r + room && (d < r.r + 0.3 || apart(way(r, p), r.face) < b.half + room);
}

/**
 * Fighting out in the open, with places and distances and no drawing: the hunter strikes
 * what stands before the weapon, and the monsters announce their blows so one can get out.
 */
export class Skirmish {
  rivals: Rival[] = [];
  /** The one the hunter does not take the eyes off, if any. */
  lock: Rival | null = null;
  hp: number;
  mana = 60;
  ult = 0;
  shield = 0;
  skillCd = [0, 0, 0];
  attackCd = 0;
  potionCd = 0;
  combo = 0;
  time = 0;
  down = false;

  private readonly minds = new WeakMap<Rival, Mind>();
  private events: Event[] = [];
  private queue: {
    at: number;
    mult: number;
    from: Source;
    to?: Rival;
    color: string;
    sure?: boolean;
    /** Of the hand: which one, how far and how wide. */
    step?: number;
    last?: boolean;
    reach?: number;
    half?: number;
    stun?: number;
    feat?: Feat;
    /** Of the double. */
    twin?: boolean;
    /** Touches nobody else. */
    alone?: boolean;
    /** Times it shakes the footing. */
    weight?: number;
    /** Right where it hurts. */
    weak?: boolean;
    /** Right behind one that was stopped. */
    answer?: boolean;
    /** What it is made of, and seconds that it burns. */
    own?: ElementId | null;
    ember?: number;
    /** Part of it that comes back as life. */
    drain?: number;
    /** Until when the hands are still making signs, and how long it stuns once out. */
    sealed?: number;
    numb?: number;
  }[] = [];
  /** How far the gift has gone, from 0 to 100, and seconds since the last thing that fed it. */
  power = 0;
  private rested = 9;
  /** Seconds left with the eye open, until the next blow that finds nobody, and unhurt. */
  eye = 0;
  mirage = 0;
  unhurt = 0;
  twins: Twin[] = [];
  private born = 0;
  private step = 0;
  private last = -9;
  /** The buttons of the string being given. */
  trail = '';
  /** Which limb is giving a blow, and the seconds that it takes in all. */
  private giving: { limb: Limb; time: number } | null = null;
  /** Seconds until one can get out of the way again. */
  dodgeCd = 0;
  decoy: Decoy | null = null;
  private parry = 0;
  /** Seconds since the arms went up, how many of them count as just in time, and when they went down. */
  private raised = 9;
  private keen = 0;
  private lowered = -9;
  /** How long it has been hiding behind them. */
  private hiding = 0;
  /** Seconds left to answer a blow that was stopped, and since two of them met. */
  private answer = 0;
  private met = -9;
  /** Seconds left of being a shadow, and whom it has already cut. */
  private slip = 0;
  private cut = new Set<Rival>();
  /** Skills still resting with the other weapons. */
  private readonly racks: Partial<Record<Hold, { cd: number[]; at: number }>> = {};
  private counter = false;
  /** The ending being given: to whom, for how long, and how many of its blows are out. */
  finale: { to: Rival; how: Ending; t: number; sent: number; hit: number } | null = null;
  private ended = 0;
  /** Rules of the week in the tower. */
  laws: ReadonlySet<LawId> = new Set();
  /** Fighting as a monarch: what its presence does. */
  reign: Monarch['pulse'] | null = null;
  private beat = 0;
  private bombs: Bomb[] = [];
  private bare = 0;
  private revived = false;
  private mercy = 0;
  /** Between the blows of different monsters. */
  private turn = 0;
  private hero: Stance = { x: 0, z: 0, face: 0, high: 0, rolled: 9 };
  private readonly rng: Rng;

  constructor(
    public cls: ClassId,
    public me: Derived,
    public level: number,
    hp: number,
    public kit: Kit,
    seed: number,
    private readonly ground: Ground = LAND,
  ) {
    this.rng = new Rng(seed);
    this.hp = Math.max(1, me.hp * hp);
  }
  /** After a change of gear, of level or of powers. */
  renew(me: Derived, level: number, hp: number, kit: Kit, cls = this.cls) {
    const hold: Hold = kit.fists ? 'punos' : cls;
    if (hold !== this.hold) {
      this.racks[this.hold] = { cd: this.skillCd, at: this.time };
      const old = this.racks[hold];
      this.skillCd = old ? old.cd.map((c) => Math.max(0, c - this.time + old.at)) : [0, 0, 0];
      this.step = this.parry = this.slip = 0;
      this.trail = '';
      this.last = -9;
      this.dodgeCd = Math.min(this.dodgeCd, 1);
      this.queue = this.queue.filter((q) => q.from !== 'basic');
    }
    if (kit.trait !== this.kit.trait) {
      this.power = this.eye = this.mirage = this.unhurt = 0;
      this.disband();
    }
    [this.me, this.level, this.kit, this.cls] = [me, level, kit, cls];
    this.hp = Math.max(1, me.hp * hp);
  }
  /** Turned into a spirit, one gives its blows. */
  shape: { steps: Move[]; taken: number; firm: boolean } | null = null;
  get melee() {
    return this.fists ? !this.far : CLASSES[this.cls].basic === 'slash';
  }
  /** Bare hands whose blows fly. */
  get far() {
    return this.fists && !!this.kit.far;
  }
  private get fists() {
    return !!this.kit.fists;
  }
  /** What it fights with. */
  get hold(): Hold {
    return this.kit.fists ? 'punos' : this.cls;
  }
  get steps() {
    return this.shape?.steps ?? weighty(this.hold);
  }
  /** How it gets out of the way now. */
  get dodge(): Evasion {
    return this.kit.dodge ?? STYLES[this.hold].dodge;
  }
  get active() {
    return this.rivals.some((r) => r.awake);
  }
  get ultimate(): Skill {
    return this.kit.ultimate ?? CLASSES[this.cls].ultimate;
  }
  /** Whether blows go through its armour, in the weeks that have one. */
  exposed(r: Rival) {
    return (
      !(this.laws.has('coraza') || r.trait === 'guardia') || r.stun > 0 || prone(r) || this.bare > 0
    );
  }
  /** Nothing solid between the hunter and it. */
  sees(r: At, from: At = this.hero) {
    return this.ground.clear?.(from, r) ?? true;
  }
  matches(r: Rival) {
    return matchOf(this.kit, r.foe);
  }

  /* ---------- who is in it ---------- */
  add(group: string, enc: Encounter, spots: At[]): Rival[] {
    const huge = enc.unique !== undefined && UNIQUES[enc.unique].huge;
    const list = enc.foes.map((foe, i): Rival => {
      const r: Rival = {
        ...spots[i],
        group,
        foe,
        hp: foe.hp,
        face: 0,
        r: foe.school ? 0.45 : huge ? 1.5 : foe.boss ? 0.95 : 0.5,
        awake: false,
        state: 'acecha',
        t: 0,
        total: 1,
        blow: 'zarpazo',
        spot: { ...spots[i] },
        stun: 0,
        frozen: 0,
        burn: 0,
        poison: 0,
        ruin: 0,
        air: 0,
        rise: 0,
        lying: 0,
        enraged: false,
        phase: 0,
        again: 0,
        moved: 0,
        poise: 1,
        open: false,
        trait: enc.legend === undefined ? undefined : LEGENDS[enc.legend].trait,
        heat: 1,
        school: foe.school && SCHOOLS[foe.school],
        ...{ move: 0, cover: 0, slip: 0, flinch: 0, crush: false },
      };
      this.minds.set(r, {
        idle: 0.5 + i * 0.8,
        side: this.rng.next() < 0.5 ? 1 : -1,
        vx: 0,
        vz: 0,
        poisonTime: 0,
        dot: 0,
        firm: 0,
        clear: 0,
        struck: false,
        firmed: 9,
        juggled: 0,
        steady: 0,
        bowled: null,
        trick: 4,
        rained: false,
        reborn: false,
        ...{ path: '', given: 0, hits: 0, rush: false, back: false, plan: null, want: 2.4 },
        ...{ taken: 0, stopped: 0, drummed: 0, wary: 0, known: {}, gx: 0, gz: 0 },
      });
      return r;
    });
    this.rivals.push(...list);
    return list;
  }
  remove(group: string) {
    this.rivals = this.rivals.filter((r) => r.group !== group);
    if (this.lock?.group === group) this.lock = null;
  }
  wake(group: string) {
    if (!this.active) {
      this.shield = Math.max(this.shield, this.me.hp * this.kit.bonus.barrier);
      this.ult = Math.max(this.ult, Math.min(100, this.kit.bonus.opener * 100));
      this.revived = false;
      this.combo = 0;
    }
    for (const r of this.rivals) if (r.group === group && r.hp > 0) r.awake = true;
  }
  /** They give up; their wounds close while they walk away. */
  calm(group?: string) {
    for (const r of this.rivals)
      if (r.hp > 0 && (!group || r.group === group)) {
        r.awake = r.enraged = false;
        r.phase = r.again = 0;
        r.poise = r.heat = 1;
        r.open = false;
        r.state = 'acecha';
        r.stun = r.frozen = r.burn = r.poison = r.ruin = 0;
        r.air = r.rise = r.lying = 0;
        r.cover = r.slip = r.flinch = 0;
        r.crush = false;
      }
    if (this.lock && (!group || this.lock.group === group)) this.lock = null;
  }

  /* ---------- the hunter ---------- */
  /** Whom a blow would go for: the locked one, or the closest in front. */
  aim(reach = this.melee ? 4 : RANGE): Rival | undefined {
    const h = this.hero;
    if (this.lock && this.lock.hp > 0 && gap(h, this.lock) < Math.max(reach, 9))
      if (this.sees(this.lock)) return this.lock;
    const worth = (r: Rival) => gap(h, r) - r.r + apart(way(h, r), h.face) * (r.awake ? 1.2 : 2);
    return this.rivals
      .filter((r) => r.hp > 0 && gap(h, r) - r.r < reach && this.sees(r))
      .sort((a, b) => worth(a) - worth(b))[0];
  }
  /** Which blow comes now, and whether it closes the string. */
  private pick({ charge, plunge, rush, limb = 'p' }: Swing): [number, boolean] {
    const chain = this.steps;
    const on = !rush && this.time - this.last < LULL;
    if (this.fists) {
      const alone =
        charge !== undefined ? 'charge' : plunge !== undefined ? 'plunge' : rush ? 'rush' : null;
      if (alone) {
        this.trail = '';
        return [placeOf(SINGLE[alone][limb]), true];
      }
      const next = follow(on ? this.trail : '', limb);
      this.trail = next.path;
      return [next.step, closes(next.path)];
    }
    const great = charge !== undefined || plunge !== undefined;
    const step = great ? chain.length - 1 : on ? (this.step + 1) % chain.length : 0;
    return [step, step === chain.length - 1];
  }
  attack(how: Swing = {}): {
    to?: Rival;
    last: boolean;
    step: number;
    at: number;
  } | null {
    const { charge, plunge, rush } = how;
    if (this.down || this.attackCd > 0 || this.hero.rolled < 0.34) return null;
    const great = charge !== undefined || plunge !== undefined;
    const [step, last] = this.pick(how);
    this.step = step;
    this.last = this.time;
    const s = this.steps[step];
    // With no breath left the arms hardly answer.
    const weary = this.fists && (this.hero.breath ?? 100) < WEARY;
    this.attackCd = (s.cd * (weary ? 1.4 : 1)) / this.me.haste;
    this.mana = Math.min(100, this.mana + 8 * s.cd);
    const to = this.aim();
    const wait = plunge === undefined ? (s.at ?? 0.15) : Math.max(0.12, plunge);
    const more =
      charge !== undefined ? 1.1 + charge : plunge !== undefined ? 1.25 : rush ? 1.25 : 1;
    this.giving = this.fists ? { limb: how.limb ?? 'p', time: this.attackCd } : null;
    const answer = this.fists && this.answer > 0;
    this.answer = 0;
    const mult = s.mult * more * (how.force ?? 1) * (weary ? 0.55 : answer ? 1.35 : 1);
    const weight = great ? 1.3 : 1;
    const n = s.hits ?? 1;
    // Nobody has time to look at what comes back at once.
    if (to?.school && !answer) this.read(to, last);
    for (let i = 0; i < n; i++) {
      // What a blow of the hands does besides hurting comes with the last of its hits.
      const end = !this.fists || i === n - 1;
      const feat = end && this.fists ? MOVES[step].feat : undefined;
      const blow = {
        mult,
        weight,
        from: 'basic' as const,
        color: '',
        step,
        last: last && end,
        answer,
      };
      const at = this.time + wait + i * (s.gap ?? 0.09);
      if (this.melee)
        this.queue.push({
          ...{ ...blow, at, feat },
          ...{ reach: s.reach, half: s.half, stun: end ? s.stun : undefined },
        });
      else if (to) {
        this.queue.push({ ...blow, at: at + gap(this.hero, to) * 0.02, to });
        if (this.decoy)
          this.queue.push({
            at: at + 0.1 + gap(this.decoy, to) * 0.02,
            mult: mult * 0.45,
            from: 'basic',
            to,
            color: '',
            twin: true,
          });
      }
    }
    return { to, last, step, at: wait };
  }
  /** Somebody within reach whose balance is gone, and who fights like the hunter. */
  ripe(): Rival | undefined {
    if (!this.fists || this.down || this.finale || this.hero.high > 0.4) return;
    const r = this.aim(3.2);
    if (r?.school && r.open && r.stun > 0 && !prone(r) && gap(this.hero, r) - r.r < 2.6) return r;
    return;
  }
  /** Ends it: a whole string that nobody can stop. False when there is nobody ready for it. */
  finish(limb: Limb): boolean {
    const to = this.ripe();
    if (!to || this.attackCd > 0.12 || this.hero.rolled < 0.34) return false;
    const all = ENDINGS[limb];
    const how = all[this.ended++ % all.length];
    this.finale = { to, how, t: 0, sent: 0, hit: 0 };
    to.open = false;
    this.queue = this.queue.filter((q) => q.from !== 'basic' || q.twin);
    this.trail = '';
    this.giving = null;
    this.attackCd = how.beats.at(-1)!.at + 0.45;
    this.events.push({ t: 'finale', to, name: how.name });
    return true;
  }
  /** While it lasts the two of them are alone in the world. */
  private conclude(dt: number) {
    const f = this.finale;
    if (!f) return;
    const { to: r, how } = f;
    // Getting out of the way goes before anything else, even this.
    if (this.hero.rolled < 0.34 || r.hp <= 0 || this.down) {
      this.finale = null;
      this.attackCd = Math.min(this.attackCd, 0.1);
      return;
    }
    f.t += dt;
    r.stun = Math.max(r.stun, 0.5);
    r.face = way(r, this.hero);
    this.mercy = Math.max(this.mercy, 0.35);
    this.turn = Math.max(this.turn, 0.5);
    const next = how.beats[f.sent];
    const at = next && next.at - Math.max(this.steps[next.move].at ?? 0.15, 0.16);
    if (next && f.t >= at) {
      f.sent++;
      const last = f.sent === how.beats.length;
      this.events.push({ t: 'beat', to: r, step: next.move, at: next.at - f.t, last });
    }
    const beat = how.beats[f.hit];
    if (!beat || f.t < beat.at) return;
    f.hit++;
    const last = f.hit === how.beats.length;
    // It is the last one that decides.
    const left = r.hp;
    this.hit(r, beat.k * (r.foe.boss ? 0.8 : 1), '', 'basic', true, false, { step: beat.move, last, shown: !last }); // prettier-ignore
    if (!last) return;
    this.finale = null;
    r.stun = 0;
    if (r.hp > 0 && left > 0) this.fling(r, 'lanza', true);
  }
  /** An arrow that was aimed by hand: it goes where it was sent, if there is anybody there. */
  shoot(mult: number, great: boolean, to?: Rival, weak = false): boolean {
    if (this.down || this.attackCd > 0) return false;
    this.step = this.steps.length - 1;
    this.last = this.time;
    this.attackCd = 0.42 / this.me.haste;
    this.mana = Math.min(100, this.mana + 5);
    if (to)
      this.queue.push({
        at: this.time + 0.03 + gap(this.hero, to) * 0.012,
        mult,
        from: 'basic',
        to,
        color: '',
        step: 0,
        last: great,
        weight: great ? 1.3 : 1,
        weak,
      });
    return true;
  }
  /** The other limb goes first: what was being given is left as it is, and the way is clear for the
   * new one. Those that were `waiting` count in the string though nobody sees them. Returns the part
   * of its strength that the next one keeps, or nothing when there is no blow to leave. */
  cede(limb: Limb, waiting: Limb[] = []): number | null {
    const now = this.attackCd > 0 ? this.giving : null;
    if (!now || now.limb === limb || this.down) return null;
    // The one that is about to touch does touch.
    this.queue = this.queue.filter((q) => q.from !== 'basic' || q.twin || q.at < this.time + 0.06);
    const left = Math.min(1, this.attackCd / now.time);
    for (const l of waiting) this.trail = follow(this.trail, l).path;
    this.attackCd = 0;
    this.giving = null;
    return (1 - 0.5 * left) * (1 - 0.1 * waiting.length);
  }
  /** Takes back a blow that has not landed yet. False when there is none. */
  recall(): boolean {
    const n = this.queue.length;
    this.queue = this.queue.filter((q) => q.from !== 'basic' && !((q.sealed ?? 0) > this.time));
    if (this.queue.length === n) return false;
    this.attackCd = 0;
    return true;
  }
  /** A blow taken undoes the signs that were being made. */
  falter() {
    this.queue = this.queue.filter((q) => !((q.sealed ?? 0) > this.time));
  }
  /** Gets ready to be out of the way, each in its own fashion. False while it rests. */
  evade(): boolean {
    const kind = this.dodge;
    // The mage can always step aside; what rests is the double.
    if (this.down || (this.dodgeCd > 0 && kind !== 'clon')) return false;
    if (kind === 'parada') this.parry = PARRY;
    if (this.trait === 'ojo' && this.power >= 100) this.lookUp();
    if (kind === 'sombra') {
      this.slip = 0.3;
      this.cut.clear();
    }
    if (kind === 'clon' && this.dodgeCd <= 0) this.decoy = { ...this.at, t: 3.6 };
    else if (kind === 'clon') return true;
    if (kind === 'destello') {
      this.mercy = Math.max(this.mercy, 0.4);
      if (this.active) this.heal(0.03 * (1 + this.kit.bonus.heal));
      for (const r of this.rivals)
        if (r.hp > 0 && gap(this.hero, r) - r.r < NOVA && this.sees(r)) {
          if (!r.awake) this.wake(r.group);
          this.daze(r, 1.3);
          this.hit(r, 0.5, '#fff0a8', 'skill');
        }
    }
    this.dodgeCd = EVASIONS[kind].rest;
    return true;
  }
  private get at(): At {
    return { x: this.hero.x, z: this.hero.z };
  }
  /** Leaves it out for a while; it cannot be kept like that for ever. */
  private daze(r: Rival, time: number) {
    const m = this.minds.get(r)!;
    if (r.state === 'carga' || r.state === 'golpe') this.breakOff(r);
    if (this.time < m.clear) return;
    r.stun = Math.max(r.stun, time * (1 + this.kit.bonus.stun) * (r.foe.boss ? 0.55 : 1));
    this.bare = Math.max(this.bare, 3);
    m.clear = this.time + r.stun + (r.trait ? 5 : r.school ? 3.5 : 1.2);
    this.events.push({ t: 'dazed', to: r });
  }
  /** The double bursts, by itself or because it was hit. */
  private burst() {
    const d = this.decoy;
    if (!d) return;
    this.decoy = null;
    this.events.push({ t: 'pop', at: { x: d.x, z: d.z } });
    for (const r of [...this.rivals])
      if (r.hp > 0 && r.awake && gap(d, r) - r.r < 2.6) this.hit(r, 0.9, '#b9a8ff', 'skill');
  }
  cast(slot: 0 | 1 | 2 | 'ult'): { skill: Skill; to?: Rival; ultimate: boolean } | 'lejos' | null {
    const s = slot === 'ult' ? this.ultimate : slot === 2 ? this.kit.art : this.kit.skills[slot];
    const { bonus } = this.kit;
    if (!s) return null;
    if (this.down || this.level < s.level) return null;
    if (slot === 'ult' ? this.ult < 100 : this.skillCd[slot] > 0 || this.mana < s.mana) return null;
    const to = this.aim(RANGE);
    if (s.mult && !to) return 'lejos';
    if (slot === 'ult') this.ult = 0;
    else {
      this.skillCd[slot] = s.cd * (1 - bonus.cdr);
      this.mana -= s.mana;
    }
    const wait = (s.signs ?? 0) * SIGN;
    this.attackCd = 0.45 + wait;
    this.giving = null;
    const surge = s.mult ? this.overdo() : 1;
    const from = slot === 'ult' ? 'ult' : 'skill';
    const echo = slot !== 'ult' && s.hits > 0 && this.rng.next() < bonus.echo;
    if (echo) this.events.push({ t: 'echo' });
    for (let i = 0; i < s.hits * (echo ? 2 : 1); i++)
      this.queue.push({
        at: this.time + wait + 0.34 + i * 0.09 + (i >= s.hits ? 0.25 : 0),
        mult: (s.mult / s.hits) * (i >= s.hits ? 0.5 : 1) * surge,
        own: s.own,
        ember: s.ember,
        ...(wait && { sealed: this.time + wait, numb: i ? 0 : s.stun }),
        from,
        to,
        color: s.color,
        sure: s.element,
        drain: s.drain,
        feat: i === s.hits - 1 ? s.feat : undefined,
      });
    if (s.clones) this.summon(s.clones, 9);
    if (s.firm) this.steady = s.firm;
    if (s.storm) this.thunder = s.storm;
    if (s.oath) this.oath = s.oath;
    if (s.double) this.decoy = { ...this.at, t: 3.6 };
    if (s.double || s.behind) this.mercy = Math.max(this.mercy, 0.55);
    if (s.stun && to && !wait)
      for (const r of this.around(to)) {
        r.stun = Math.max(r.stun, s.stun * (1 + bonus.stun) * (r.foe.boss ? 0.6 : 1));
        if (r.state === 'carga') this.breakOff(r);
      }
    if (s.shield) this.shield = Math.max(this.shield, this.me.hp * s.shield * (1 + bonus.heal));
    if (s.heal) this.heal(s.heal * (1 + bonus.heal));
    return { skill: s, to, ultimate: slot === 'ult' };
  }
  /** Part of the whole life, from 0 to 1. */
  heal(k: number) {
    const n = Math.round(this.me.hp * k);
    this.hp = Math.min(this.me.hp, this.hp + n);
    this.events.push({ t: 'heal', amount: n });
  }
  /** A creature of the player bites. */
  bite(i: number, to: Rival) {
    const p = this.kit.pets?.[i];
    if (p && to.hp > 0) this.hit(to, p, '', 'basic', false, true);
  }
  private around(to: Rival) {
    return this.rivals.filter(
      (r) => r.hp > 0 && (r === to || (r.awake && gap(r, to) < 2.8 && this.sees(r, to))),
    );
  }

  /* ---------- the gift ---------- */
  /** What it does by itself, unless one is being something else. */
  get trait(): Nature | undefined {
    return this.kit.trait;
  }
  /** Times every blow is worth now. */
  private get force() {
    if (this.trait === 'limite') return 1 + this.power * 0.0045;
    return this.trait === 'sudor' ? 1 + this.power * 0.0025 : 1;
  }
  /** A technique with the gift further than the body can stand costs blood. All of it is worth more. */
  private overdo(): number {
    if (this.trait !== 'limite') return 1;
    const full = this.power >= 100;
    if (this.power > standOf(this.level)) {
      const n = Math.min(this.hp - 1, Math.round(this.me.hp * 0.07));
      this.hp -= n;
      this.events.push({ t: 'strain', amount: n });
    }
    if (full) this.power = 30;
    return full ? 1.5 : 1;
  }
  /** Each blow that lands. */
  private feed(r: Rival, from: Source) {
    this.rested = 0;
    const by = from === 'basic' ? 1 : 1.6;
    const gain = { limite: 3.4, sudor: 2.2, ojo: 4 }[this.trait as string] ?? 0;
    if (gain && this.eye <= 0) this.power = Math.min(100, this.power + gain * by);
    if (this.trait === 'ruina') r.ruin = Math.min(10, r.ruin + by);
  }
  /** Out of the way at the very last moment. */
  private graze() {
    if (this.trait === 'limite') this.power = Math.min(100, this.power + 14);
    if (this.trait === 'ojo') this.lookUp();
    if (this.trait === 'clones') this.summon(1, 7);
  }
  private lookUp() {
    if (this.eye <= 0) this.events.push({ t: 'eye', on: true });
    this.eye = 4.5;
    this.power = 0;
  }
  private nurture(dt: number) {
    this.rested += dt;
    this.mirage = Math.max(0, this.mirage - dt);
    if (this.eye > 0 && (this.eye -= dt) <= 0) this.events.push({ t: 'eye', on: false });
    const t = this.trait;
    if (t === 'sudor' && this.active) this.power = Math.min(100, this.power + dt * 1.6);
    else if (this.rested > 6) this.power = Math.max(0, this.power - dt * 9);
    if (t === 'coraza' && this.active) {
      const n = this.me.hp * 0.13;
      if ((this.unhurt += dt) > PLATE && this.shield < n) {
        this.unhurt = 0;
        this.shield = n;
        this.events.push({ t: 'plate' });
      }
    }
    for (const c of [...this.twins]) this.fend(c, dt);
  }
  /** Hot enough, the last of a chain blows up. */
  private boom(to: Rival) {
    if (this.trait !== 'sudor' || this.power < 40) return;
    const k = this.power / 100;
    this.events.push({ t: 'boom', at: { x: to.x, z: to.z }, k });
    for (const r of [...this.rivals])
      if (r.hp > 0 && gap(r, to) - r.r < 2.2 + k && this.sees(r, to)) {
        this.hit(r, 0.35 + 0.5 * k, '', 'proc');
        if (this.kit.element === 'fuego') r.burn = Math.max(r.burn, 2);
      }
    this.power -= 18;
  }
  /** What was taking it apart goes on to those around. */
  private pass(r: Rival) {
    if (r.ruin < 2) return;
    for (const o of this.rivals)
      if (o !== r && o.hp > 0 && gap(o, r) < 5) {
        o.ruin = Math.min(10, o.ruin + r.ruin * 0.6);
        if (!o.awake) this.wake(o.group);
        this.events.push({ t: 'spread', from: r, to: o });
      }
  }
  /** Others like oneself, around. Never more than six. */
  summon(n: number, time: number) {
    for (let i = 0; i < n; i++) {
      if (this.twins.length >= 6) this.poof(this.twins[0]);
      const a = this.hero.face + (i - (n - 1) / 2) * 1.1 + (n > 1 ? 0 : 1.4);
      const at = this.ground.move(this.at, Math.sin(a) * 1.3, Math.cos(a) * 1.3, 0.3);
      const c: Twin = {
        ...{ x: at.x, z: at.z, id: ++this.born, t: time + i * 0.4 },
        ...{ face: a, moved: 0, cd: 0.25 + i * 0.22 },
      };
      this.twins.push(c);
      this.events.push({ t: 'twin', who: c });
    }
  }
  private poof(c: Twin) {
    this.twins = this.twins.filter((o) => o !== c);
    this.events.push({ t: 'poof', who: c });
  }
  disband() {
    for (const c of [...this.twins]) this.poof(c);
  }
  /** It runs to the foe and strikes until its time comes. */
  private fend(c: Twin, dt: number) {
    if ((c.t -= dt) <= 0) return this.poof(c);
    c.cd -= dt;
    const all = this.rivals.filter((r) => r.awake && r.hp > 0 && gap(r, c) < 14);
    // They spread out: each one has its favourite.
    all.sort((a, b) => gap(a, c) - gap(b, c));
    const to = this.lock?.awake ? this.lock : all[c.id % Math.min(2, all.length || 1)];
    const goal: At = to ?? {
      x: this.hero.x + Math.sin(c.id * 2.1) * 1.8,
      z: this.hero.z + Math.cos(c.id * 2.1) * 1.8,
    };
    const room = to ? to.r + 0.95 : 0.5;
    const d = gap(c, goal);
    const from = { x: c.x, z: c.z };
    if (d > room) {
      const v = Math.min(d - room, (to ? 7.5 : 5.5) * dt);
      const a = way(c, goal);
      // Not all of them on the same spot.
      const p = this.ground.move(c, Math.sin(a) * v, Math.cos(a) * v, 0.3);
      [c.x, c.z] = [p.x, p.z];
    }
    for (const o of this.twins) {
      const near = gap(o, c);
      if (o === c || near > 0.75 || near < 0.001) continue;
      const p = this.ground.move(
        c,
        ((c.x - o.x) / near) * dt * 2,
        ((c.z - o.z) / near) * dt * 2,
        0.3,
      );
      [c.x, c.z] = [p.x, p.z];
    }
    c.moved = gap(from, c);
    if (to || d > room) c.face = way(c, goal);
    if (!to || d > room + 0.35 || c.cd > 0) return;
    c.cd = 0.85;
    this.events.push({ t: 'jab', who: c, to });
    this.queue.push({ at: this.time + 0.16, mult: 0.15, from: 'basic', to, color: '', twin: true });
  }
  /** Whom a monster goes for: the double, another self that is closer, or the hunter. */
  private bait(r: Rival): At {
    if (this.decoy) return this.decoy;
    const [c] = this.twins.filter((o) => gap(o, r) < 9).sort((a, b) => gap(a, r) - gap(b, r));
    return c && gap(c, r) < gap(this.hero, r) + 0.6 ? c : this.hero;
  }

  /* ---------- time ---------- */
  tick(dt: number, hero: Stance): Event[] {
    this.hero = hero;
    this.time += dt;
    this.mana = Math.min(100, this.mana + dt * 4 * (1 + this.kit.bonus.mana));
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.potionCd = Math.max(0, this.potionCd - dt);
    this.skillCd = this.skillCd.map((c) => Math.max(0, c - dt));
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.nurture(dt);
    this.wall(dt);
    this.parry -= dt;
    this.slip -= dt;
    this.boonCd = Math.max(0, this.boonCd - dt);
    this.wrath -= dt;
    this.oath -= dt;
    this.steady -= dt;
    this.thunder -= dt;
    this.still -= dt;
    if (this.decoy && (this.decoy.t -= dt) <= 0) this.burst();
    if (this.slip > 0)
      for (const r of [...this.rivals])
        if (r.hp > 0 && !this.cut.has(r) && gap(hero, r) < r.r + 1.1) {
          this.cut.add(r);
          this.hit(r, 0.6, '', 'basic');
        }
    this.mercy -= dt;
    this.bare -= dt;
    this.turn -= dt * (this.laws.has('prisa') ? 1.4 : 1);
    if (this.reign) this.preside(dt, this.reign);
    this.explode(dt);
    const due = this.queue.filter((q) => q.at <= this.time);
    this.queue = this.queue.filter((q) => q.at > this.time);
    for (const q of due) this.land(q);
    this.conclude(dt);
    for (const r of this.rivals) {
      if (r.hp <= 0) continue;
      if (r.awake) {
        this.ailments(r, dt);
        if (r.hp > 0 && !this.down) {
          this.bend(r, this.minds.get(r)!, dt);
          if (this.still <= 0) this.foeTurn(r, this.eye > 0 ? dt * 0.4 : dt);
        }
      } else r.hp = Math.min(r.foe.hp, r.hp + r.foe.hp * 0.12 * dt);
    }
    if (this.lock && this.lock.hp <= 0) this.lock = null;
    const out = this.events;
    this.events = [];
    return out;
  }
  /** The arms go up or down. Up, they get used to it, and so do the others. */
  private wall(dt: number) {
    this.answer -= dt;
    if (!this.hero.guard) {
      if (this.raised < 9) this.lowered = this.time;
      this.raised = 9;
      this.hiding = Math.max(0, this.hiding - dt * 0.7);
      return;
    }
    if (this.raised === 9) {
      this.raised = 0;
      this.keen = this.time - this.lowered > 0.5 ? JUST : HASTY;
    } else this.raised = Math.min(8, this.raised + dt);
    this.hiding += dt;
  }
  /** Whether the arms are between the hunter and it. */
  private covers(r: Rival) {
    return !!this.hero.guard && apart(way(this.hero, r), this.hero.face) < 1.35;
  }
  /** The presence of a monarch strikes by itself. */
  private preside(dt: number, p: Monarch['pulse']) {
    this.beat -= dt;
    if (this.beat > 0 || this.down || !this.active) return;
    const near = this.rivals
      .filter((r) => r.awake && r.hp > 0 && gap(this.hero, r) - r.r < p.reach && this.sees(r))
      .sort((a, b) => gap(this.hero, a) - gap(this.hero, b));
    if (!near.length) return;
    this.beat = p.every;
    const own = this.lock && near.includes(this.lock) ? this.lock : near[0];
    const to = p.who === 'todos' ? near : [p.who === 'azar' ? this.rng.pick(near) : own];
    this.events.push({ t: 'pulse', to });
    for (const r of to) {
      if (p.stun) this.daze(r, p.stun);
      this.hit(r, p.mult, '', 'proc');
    }
  }
  private explode(dt: number) {
    const h = this.hero;
    for (const b of this.bombs) {
      b.t -= dt;
      if (b.t > 0) continue;
      this.events.push({ t: 'blast', at: { x: b.x, z: b.z } });
      if (gap(b, h) < BLAST && h.rolled > SAFE && h.high < 1.25 && this.mercy <= 0 && !this.down)
        this.hurt(b.by, b.power ?? 1.3);
    }
    this.bombs = this.bombs.filter((b) => b.t > 0);
  }
  private land(q: (typeof this.queue)[number]) {
    const h = this.hero;
    if (q.to) {
      if (q.numb) for (const r of this.around(q.to)) this.daze(r, q.numb);
      if (q.ember)
        for (const r of this.around(q.to)) r.burn = Math.max(r.burn, r === q.to ? q.ember : 3);
      if (q.to.hp > 0) this.hit(q.to, q.mult, q.color, q.from, q.sure, q.twin, q);
      if (q.drain)
        this.hp = Math.min(
          this.me.hp,
          this.hp + Math.min(this.me.atk * q.mult, this.me.hp * 0.6) * q.drain,
        );
      if (q.feat && q.to.hp > 0) this.fling(q.to, q.feat);
      // The light of the healer comes back.
      if (q.last && this.hold === 'sanador')
        this.hp = Math.min(this.me.hp, this.hp + this.me.hp * 0.012 * (1 + this.kit.bonus.heal));
      if (q.from !== 'basic' && !q.alone)
        for (const r of this.around(q.to))
          if (r !== q.to) this.hit(r, q.mult * 0.5, q.color, q.from);
      if (q.last && q.from === 'basic' && !q.twin) this.boom(q.to);
      return;
    }
    // A roll cuts the swing short.
    if (h.rolled < 0.2) return;
    const reach = q.reach ?? REACH;
    const main = this.aim(reach);
    // A blow into the air is what they are waiting for.
    if (!main && this.fists)
      for (const r of this.rivals)
        if (r.school && r.awake && r.state === 'acecha' && gap(h, r) < 3.4) {
          const m = this.minds.get(r)!;
          m.idle = Math.min(m.idle, 0.1);
        }
    for (const r of [...this.rivals]) {
      const d = gap(h, r) - r.r;
      if (r.hp <= 0 || d > reach || h.high > 2.2 || !this.sees(r)) continue;
      if (d > 0.25 && apart(way(h, r), h.face) > (q.half ?? SWEEP)) continue;
      if (r.school && !q.last && !q.answer && this.crossed(r)) return;
      const all = r === main || q.feat === 'aplasta';
      this.hit(r, q.mult * (all ? 1 : 0.6), '', 'basic', false, false, q);
      if (this.thunder > 0 && all && r.hp > 0) {
        this.events.push({ t: 'element', to: r, element: 'rayo' });
        this.hit(r, 0.35, ELEMENTS.rayo.color, 'proc');
      }
      if (q.stun && r.hp > 0) this.daze(r, q.stun);
      if (q.feat && r.hp > 0) this.fling(r, q.feat);
    }
    if (q.last && main) this.boom(main);
  }

  /** Two light blows that meet halfway: neither gets through, and whoever thinks first goes first. */
  private crossed(r: Rival): boolean {
    const own = r.state === 'carga' ? r.t < 0.12 : r.state === 'golpe';
    if (!this.fists || !own || r.blow !== 'artes' || heavy(r) || this.time - this.met < 3.4)
      return false;
    if (apart(way(r, this.hero), r.face) > 0.8) return false;
    this.met = this.time;
    const m = this.minds.get(r)!;
    this.queue = this.queue.filter((q) => q.from !== 'basic' || q.twin);
    this.giving = null;
    this.attackCd = 0.3;
    this.mercy = Math.max(this.mercy, 0.12);
    r.state = 'repone';
    r.t = r.total = 0.36;
    m.hits = 0;
    m.struck = true;
    m.idle = 0;
    const a = way(this.hero, r);
    [m.vx, m.vz] = [Math.sin(a) * 4.5, Math.cos(a) * 4.5];
    this.events.push({ t: 'clash', by: r });
    return true;
  }
  private hit(
    r: Rival,
    mult: number,
    color: string,
    from: Source,
    sure = false,
    pet = false,
    blow?: {
      step?: number;
      last?: boolean;
      weight?: number;
      weak?: boolean;
      answer?: boolean;
      own?: ElementId | null;
      /** One of an ending, before the last: it neither moves it nor takes it down. */
      shown?: boolean;
    },
  ) {
    if (r.hp <= 0) return;
    const m = this.minds.get(r)!;
    // Whoever has got out of the way is not there.
    if (r.slip > 0 && from === 'basic') return;
    const held = r.cover > 0 && !pet && from !== 'proc' && this.stopped(r, m, from, blow);
    const b = this.kit.bonus;
    const proc = from === 'proc';
    const sleeping = !r.awake;
    if (sleeping) this.wake(r.group);
    const counter = !pet && !proc && this.counter;
    if (counter) this.counter = false;
    const surprise = sleeping && !pet && r.hp > r.foe.hp * 0.99;
    const crit =
      !proc &&
      !held &&
      (counter ||
        surprise ||
        !!blow?.weak ||
        this.rng.next() < (pet ? 0.1 : this.me.crit + (this.eye > 0 ? 0.35 : 0)));
    const own = blow?.own;
    const match = pet
      ? 0
      : own === undefined
        ? this.matches(r)
        : matchOf({ ...this.kit, element: own ?? undefined }, r.foe);
    let k = mult * this.rng.range(0.92, 1.08);
    // Whoever is off its feet pays for it, once.
    const riposte = r.open && !pet && !proc && from === 'basic';
    if (riposte) {
      r.open = false;
      k *= r.foe.boss ? 2 : 2.4;
      // That one wakes them up.
      if (r.school) r.stun = Math.min(r.stun, 0.5);
      this.events.push({ t: 'riposte', to: r });
    }
    if (r.air > 0 && !pet && !proc) k *= 1.2;
    if (crit) k *= pet ? 1.8 : 1.8 + b.critDmg + (this.kit.element === 'sombra' ? 0.25 : 0);
    if (!pet) {
      k *= might(this.kit, from, {
        hp: this.hp / this.me.hp,
        foeHp: r.hp / r.foe.hp,
        combo: this.combo,
        match,
        counter,
      });
      if (!proc) {
        this.combo++;
        // Quick hands charge it no faster than slow ones.
        const gain = from === 'basic' ? Math.min(6, 0.4 + 3.1 * mult) : 1.2;
        this.ult = Math.min(100, this.ult + gain * (1 + b.ultGain));
      }
    }
    if (held) k *= 0.16;
    // On the ground there is little to hit, and no weight to hit it with.
    if (r.school && r.lying > 0) k *= 0.45;
    if (this.laws.has('cristal')) k *= 1.6;
    if (!this.exposed(r)) k *= r.trait ? 0.4 : 0.25;
    if (this.wrath > 0 && !pet) k *= 1.45;
    if (!pet && !proc) k *= this.force;
    const amount = Math.max(1, Math.round(this.me.atk * k)) + (surprise ? r.foe.hp * 0.1 : 0);
    r.hp = Math.max(blow?.shown ? 1 : 0, r.hp - Math.round(amount));
    if (surprise) this.events.push({ t: 'surprise', to: r });
    if (!pet && !proc) this.feed(r, from);
    this.events.push({
      t: 'damage',
      to: r,
      amount: Math.round(amount),
      crit,
      pet,
      proc,
      color: color || undefined,
      match,
      step: blow?.step,
      last: blow?.last,
      ...(held && { held }),
    });
    if (!pet && b.leech) this.hp = Math.min(this.me.hp, this.hp + amount * b.leech);
    if (r.hp <= 0 && (r.trait === 'renace' || r.trait === 'todo') && !m.reborn) {
      m.reborn = true;
      r.hp = Math.round(r.foe.hp * (r.trait === 'todo' ? 0.3 : 0.4));
      r.state = 'repone';
      r.t = r.total = 1.6;
      r.again = r.burn = r.poison = r.ruin = 0;
      this.events.push({ t: 'reborn', by: r });
      return;
    }
    if (r.hp <= 0) return this.fell(r);
    if (!proc && !pet) this.shake(r, m, mult * (blow?.weight ?? 1) * (from === 'basic' ? 1 : 0.7));
    if (held) {
      const a = way(this.hero, r);
      [m.vx, m.vz] = [Math.sin(a) * 2.2, Math.cos(a) * 2.2];
      if (m.drummed >= 3) this.repel(r, m);
      return;
    }
    if (r.school && !proc && !pet) {
      m.taken++;
      if (r.state === 'acecha' || r.state === 'repone')
        r.flinch = (blow?.last ? 0.42 : 0.3) * (r.foe.boss ? 0.7 : 1);
    }
    if (!proc) {
      const last = from !== 'basic' || !!blow?.last;
      let v = (last ? 7 : 2.8) * (r.foe.boss ? 0.2 : 1) * (pet ? 0.3 : 1);
      if (blow?.shown) v = 1.1;
      if (r.air > 0 && !pet) {
        // Each blow keeps it up there a little longer, and each time less.
        v = 1;
        r.rise = Math.max(r.rise, 3.6 - m.juggled * 0.35);
        m.juggled++;
      }
      const a = way(this.hero, r);
      [m.vx, m.vz] = [Math.sin(a) * v, Math.cos(a) * v];
      // The light blows of monsters can be cut short; the heavy ones, only by stunning.
      const cuts = last && !r.foe.boss && this.time > m.firm;
      if ((cuts || blow?.answer) && !pet && r.state === 'carga' && !heavy(r)) {
        m.firm = this.time + 3;
        this.breakOff(r);
      }
      if (blow?.answer) this.events.push({ t: 'answer', to: r });
      if (!pet) this.element(r, amount, crit, from, sure, own);
    }
    const phase = r.hp < r.foe.hp / 3 ? 2 : r.hp < (r.foe.hp * 2) / 3 ? 1 : 0;
    if (r.foe.boss && r.hp > 0 && phase > r.phase) {
      r.phase = phase;
      r.enraged = phase === 2;
      // It stops to roar, whatever it was doing.
      r.state = 'repone';
      r.t = r.total = 1.1;
      r.again = 0;
      this.events.push({ t: 'phase', by: r });
    }
  }
  /** Every blow takes some of its footing away, until it falls open. */
  private shake(r: Rival, m: Mind, by: number) {
    if (r.stun > 0 || r.open) return;
    m.firmed = 0;
    const { one, lord, seven, fighter } = FOOTING;
    r.poise -= by / (r.trait ? seven : r.foe.boss ? lord : r.school ? fighter : one);
    if (r.poise > 0) return;
    r.poise = 1;
    if (r.state === 'carga' || r.state === 'golpe') this.breakOff(r);
    r.open = true;
    r.stun = r.school ? OPEN * 0.65 : OPEN;
    m.clear = this.time + OPEN + 1;
    this.bare = Math.max(this.bare, OPEN);
    this.events.push({ t: 'open', to: r });
  }
  /** Off its feet, up in the air or against the ground. The great ones only lose their footing. */
  private fling(r: Rival, feat: Feat, sure = false) {
    const m = this.minds.get(r)!;
    if (feat === 'aturde') return;
    if (!sure && (r.foe.boss || r.trait)) return this.shake(r, m, 0.9);
    const up = r.air > 0;
    if (!sure && !up && (r.lying > 0 || this.time < m.steady)) return;
    if (r.state === 'carga' || r.state === 'golpe') this.breakOff(r);
    r.state = 'repone';
    r.t = r.total = 0.35;
    const a = way(this.hero, r);
    const v = feat === 'lanza' ? (sure ? 8 : 13) : 1.2;
    [m.vx, m.vz] = [Math.sin(a) * v, Math.cos(a) * v];
    // Whoever was in the air comes down at once.
    r.rise = feat === 'alza' ? 6.4 : feat === 'lanza' ? 3.4 : up ? -11 : 2.2;
    r.air = Math.max(r.air, 0.02);
    if (!up) m.juggled = 0;
    m.bowled = feat === 'lanza' ? [r] : null;
    this.events.push({ t: 'flung', to: r, feat });
  }
  /** Goes up and comes down. True while it can do nothing else. */
  private tumble(r: Rival, m: Mind, dt: number): boolean {
    if (r.air > 0) {
      r.rise -= (13 + m.juggled * 2.2) * dt;
      r.air += r.rise * dt;
      if (m.bowled)
        for (const o of this.rivals)
          if (o.hp > 0 && !m.bowled.includes(o) && gap(o, r) < o.r + r.r + 0.35) {
            m.bowled.push(o);
            this.hit(o, 0.6, '', 'proc');
            if (o.hp > 0) this.fling(o, 'tumba');
          }
      if (r.air > 0) return true;
      r.air = r.rise = 0;
      // Those with a body like ours need part of it to get up.
      r.lying = r.school ? 0.4 + RISE : 0.8;
      m.bowled = null;
      this.events.push({ t: 'thud', to: r });
    }
    if (r.lying <= 0) return false;
    r.lying -= dt;
    if (r.lying > 0) return true;
    m.steady = this.time + (r.school ? 3.4 : 1.6);
    // Up again in one go, and out of there.
    if (r.school && this.time > m.wary - 0.5) this.sidestep(r, m);
    return true;
  }
  private breakOff(r: Rival) {
    r.state = 'repone';
    r.again = 0;
    r.t = r.total = 0.55;
    this.events.push({ t: 'broken', to: r });
  }
  private fell(r: Rival) {
    r.state = 'muerto';
    r.awake = false;
    const near = this.lock === r;
    this.events.push({ t: 'foeDead', who: r });
    this.pass(r);
    if (this.laws.has('ayuno')) this.heal(0.12);
    // The last one leaves in peace.
    if (this.laws.has('estalla') && this.rivals.some((o) => o.awake && o.hp > 0)) {
      this.bombs.push({ x: r.x, z: r.z, t: FUSE, by: r });
      this.events.push({ t: 'fuse', at: { x: r.x, z: r.z } });
    }
    if (this.rivals.every((o) => o.group !== r.group || o.hp <= 0))
      this.events.push({ t: 'cleared', group: r.group, last: r });
    // The eyes go to the next one that is still after us.
    if (near)
      this.lock =
        this.rivals
          .filter((o) => o.awake && gap(o, this.hero) < 14)
          .sort((a, b) => gap(a, this.hero) - gap(b, this.hero))[0] ?? null;
  }
  private element(
    r: Rival,
    dealt: number,
    crit: boolean,
    from: Source,
    sure: boolean,
    own?: ElementId | null,
  ) {
    const e = own === undefined ? this.kit.element : own;
    if (!e) return;
    const power = 1 + this.kit.bonus.elem;
    if (e === 'luz') {
      this.hp = Math.min(this.me.hp, this.hp + dealt * 0.035 * power);
      return;
    }
    const base = { fuego: 0.25, hielo: 0.1, rayo: 0.2, veneno: 0.45, sombra: 0.18 }[e];
    if (!sure && this.rng.next() > base * power * (from === 'basic' ? 1 : 0.5)) return;
    if (e === 'fuego') r.burn = Math.max(r.burn, 3);
    if (e === 'veneno') {
      r.poison = Math.min(5, r.poison + 1);
      this.minds.get(r)!.poisonTime = 5;
    }
    if (e === 'hielo') {
      // It cannot be chained: a frozen foe must thaw first.
      if (r.frozen > 0 || r.stun > 0) return;
      r.frozen = r.stun = (r.foe.boss ? 0.5 : 0.9) * (1 + this.kit.bonus.stun);
      if (r.state === 'carga') this.breakOff(r);
    }
    this.events.push({ t: 'element', to: r, element: e });
    if (e === 'rayo') {
      this.hit(r, 0.5 * power * (sure ? 0.6 : 1), ELEMENTS.rayo.color, 'proc');
      this.ult = Math.min(100, this.ult + 2);
    }
    if (e === 'sombra')
      this.hit(r, (crit ? 0.6 : 0.4) * power * (sure ? 0.6 : 1), ELEMENTS.sombra.color, 'proc');
  }
  /** What the Seven do besides their blows. */
  private bend(r: Rival, m: Mind, dt: number) {
    const { trait } = r;
    if (!trait || this.still > 0) return;
    m.trick -= dt;
    if (trait === 'crece') {
      const was = r.heat;
      r.heat = Math.min(2, r.heat + dt * 0.012);
      if (Math.floor(was * 4) !== Math.floor(r.heat * 4)) this.events.push({ t: 'heat', by: r });
    }
    if (m.trick > 0) return;
    if (trait === 'lluvia' || (trait === 'todo' && !m.rained)) {
      // The last one takes turns: the sky first, and then her.
      m.rained = true;
      m.trick = trait === 'todo' ? 2.6 : r.phase ? 1.7 : 2.4;
      const h = this.decoy ?? this.hero;
      const n = trait === 'lluvia' && r.phase === 2 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = this.rng.range(0, 6.28);
        const at = { x: h.x + Math.cos(a) * i * 2.4, z: h.z + Math.sin(a) * i * 2.4 };
        this.bombs.push({ ...at, t: FUSE, by: r, power: 0.85 });
        this.events.push({ t: 'fuse', at });
      }
    }
  }
  /** Out of sight, and behind the hunter before the blow. */
  private vanish(r: Rival, m: Mind) {
    m.trick = r.phase ? 3.4 : 5.5;
    m.rained = false;
    const from = { x: r.x, z: r.z };
    const a = this.hero.face + Math.PI;
    const d = r.r + BODY + 0.9;
    const to = { x: this.hero.x + Math.sin(a) * d, z: this.hero.z + Math.cos(a) * d };
    this.go(r, to.x - r.x, to.z - r.z, true);
    r.face = way(r, this.hero);
    this.events.push({ t: 'vanish', by: r, from });
  }

  /* ---------- the powers of the Seven ---------- */
  /** Seconds until the power can be asked for again. */
  boonCd = 0;
  /** Seconds left of hitting harder, of giving blows back, and of the world standing still. */
  wrath = 0;
  private oath = 0;
  /** Seconds in which nothing cuts its blows short, and in which each of them brings lightning. */
  steady = 0;
  thunder = 0;
  still = 0;
  /** Calls the power won from one of the Seven. */
  boon(i: number): { to: Rival[] } | 'lejos' | null {
    if (this.down || this.boonCd > 0) return null;
    const { trait, boon } = LEGENDS[i];
    const near = (d: number) =>
      this.rivals
        .filter((r) => r.hp > 0 && gap(this.hero, r) - r.r < d && this.sees(r))
        .sort((a, b) => gap(this.hero, a) - gap(this.hero, b));
    const main = this.aim(RANGE);
    const to = trait === 'acecho' ? (main ? [main] : []) : near(trait === 'marea' ? 7 : 12);
    if (!to.length && trait !== 'renace' && trait !== 'crece') return 'lejos';
    this.boonCd = boon.rest * (1 - this.kit.bonus.cdr);
    const wound = (r: Rival, mult: number, wait: number) =>
      this.queue.push({
        at: this.time + wait,
        mult,
        from: 'skill',
        to: r,
        alone: true,
        color: LEGENDS[i].color,
      });
    this.mercy = Math.max(this.mercy, 0.5);
    if (trait === 'acecho') wound(to[0], 4.2, 0.22);
    if (trait === 'guardia') this.oath = 4;
    if (trait === 'crece') this.wrath = 10;
    if (trait === 'todo') this.still = 5;
    if (trait === 'renace') {
      this.heal(0.45);
      for (const r of to) if (gap(this.hero, r) < 7) r.burn = 6;
    }
    for (const r of to) {
      if (!r.awake) this.wake(r.group);
      if (trait === 'marea') {
        this.daze(r, 2);
        wound(r, 2, 0.15);
      }
      if (trait === 'renace' && gap(this.hero, r) < 7) wound(r, 1.4, 0.2);
      if (trait === 'lluvia') for (let n = 0; n < 6; n++) wound(r, 0.6, 0.25 + n * 0.16);
    }
    return { to };
  }
  /** Burn and poison bite twice a second. */
  private ailments(r: Rival, dt: number) {
    const m = this.minds.get(r)!;
    r.frozen = Math.max(0, r.frozen - dt);
    if (r.burn <= 0 && m.poisonTime <= 0 && !r.ruin) return;
    m.dot += dt;
    if (m.dot < 0.5) return;
    m.dot -= 0.5;
    const power = 1 + this.kit.bonus.elem;
    if (r.burn > 0) this.hit(r, 0.13 * power, ELEMENTS.fuego.color, 'proc');
    if (m.poisonTime > 0) this.hit(r, 0.035 * r.poison * power, ELEMENTS.veneno.color, 'proc');
    if (r.ruin) {
      this.hit(r, 0.028 * r.ruin * power, RUIN, 'proc');
      // What the seeds drink is for whoever planted them.
      if (this.kit.quirk === 'raiz')
        this.hp = Math.min(this.me.hp, this.hp + this.me.hp * 0.0012 * r.ruin);
    }
    r.burn = Math.max(0, r.burn - 0.5);
    m.poisonTime = Math.max(0, m.poisonTime - 0.5);
    if (!m.poisonTime) r.poison = 0;
  }

  /* ---------- the monsters ---------- */
  private foeTurn(r: Rival, dt: number) {
    const m = this.minds.get(r)!;
    // Before a double, they go for the double.
    const h: At = this.bait(r);
    r.moved = 0;
    if (Math.hypot(m.vx, m.vz) > 0.1) {
      this.go(r, m.vx * dt, m.vz * dt);
      const k = Math.exp(-dt * (r.air > 0 ? 1.6 : r.slip > 0 ? 3 : 9));
      [m.vx, m.vz] = [m.vx * k, m.vz * k];
    }
    if (r.stun > 0 || prone(r)) r.cover = r.slip = r.flinch = 0;
    if (this.tumble(r, m, dt)) return;
    m.firmed += dt;
    if (m.firmed > 3.5) r.poise = Math.min(1, r.poise + dt * 0.25);
    if (r.stun > 0) {
      r.stun -= dt;
      if (r.stun <= 0) r.open = false;
      return;
    }
    const pace = (r.enraged ? 1.3 : 1) * (this.laws.has('prisa') ? 1.25 : 1);
    if (r.school && this.spar(r, r.school, m, dt, pace)) return;
    const tempo = r.foe.monster ? MONSTERS[r.foe.monster].tempo : 1;
    const far = gap(r, h) - r.r - BODY;
    const to = way(r, h);
    const look = (k: number) => {
      const d = Math.atan2(Math.sin(to - r.face), Math.cos(to - r.face));
      r.face += d * Math.min(1, dt * k);
    };
    switch (r.state) {
      case 'acecha': {
        look(7);
        const seen = this.sees(r);
        m.idle -= dt * pace;
        if (m.idle <= 0 && this.turn <= 0) {
          const id = r.foe.monster ?? 'goblin';
          const own = r.trait === 'marea' ? TIDE : STYLE[id];
          const can = [...own, ...(r.phase || r.trait ? LORDS[id] : [])].filter(
            (b) => far >= BLOWS[b].from && far <= BLOWS[b].to,
          );
          if (can.length && seen) {
            r.blow = this.rng.pick(can);
            r.again = r.trait === 'marea' && r.blow === 'onda' ? 1 : (BLOWS[r.blow].again ?? 0);
            if ((r.trait === 'acecho' || r.trait === 'todo') && m.trick <= 0 && !aimed(r.blow))
              this.vanish(r, m);
            this.wind(r, m, (BLOWS[r.blow].wind * Math.sqrt(tempo)) / pace);
            return;
          }
        }
        // Until its turn comes it walks around the hunter; then it goes in.
        const want = m.idle > 0 || this.turn > 0 ? 2.7 : 0.7;
        // Round a corner, being near is not enough: it comes until it sees the hunter.
        const v = !seen ? 4 : far > 6 ? 5.4 : far > want + 0.4 ? 4 : far < want - 0.8 ? -1.6 : 0;
        const round = seen && want > 1 && far < 5 ? 1.3 * m.side : 0;
        const [s, c] = [Math.sin(to), Math.cos(to)];
        const before = { x: r.x, z: r.z };
        this.go(r, (s * v + c * round) * dt * pace, (c * v - s * round) * dt * pace);
        r.moved = gap(before, r);
        if (!seen) {
          // Against the wall of a corner, all its strength goes along the wall.
          if (r.moved < v * dt * 0.7) this.go(r, Math.sign(s) * v * dt, Math.sign(c) * v * dt);
          r.moved = gap(before, r);
        } else if (v > 0 && r.moved < v * dt * 0.15) {
          // Something is in the way: it goes round it, and tries the other side if it cannot.
          const k = 3.5 * m.side * dt * pace;
          this.go(r, c * k, -s * k);
          r.moved = gap(before, r);
          if (r.moved < Math.abs(k) * 0.3) m.side *= -1;
        } else if (round && r.moved < Math.abs(round) * dt * 0.3) m.side *= -1;
        break;
      }
      case 'carga': {
        // It follows the hunter at first; near the end there is no turning back.
        if (r.t > r.total * 0.38) {
          look(9);
          r.spot = { x: h.x, z: h.z };
        }
        const was = r.t;
        r.t -= dt;
        if (aimed(r.blow) && was > 0.24 && r.t <= 0.24) this.events.push({ t: 'spit', by: r });
        if (r.t > 0) return;
        r.state = 'golpe';
        r.t = r.total = r.blow === 'embestida' ? 0.38 : r.blow === 'onda' ? 0.75 : 0.28;
        this.events.push({ t: 'strike', by: r });
        if (r.blow !== 'embestida' && r.blow !== 'onda') this.reach(r, m);
        break;
      }
      case 'golpe':
        r.t -= dt;
        if (r.blow === 'embestida') {
          const v = (BLOWS.embestida.reach / r.total) * dt;
          this.go(r, Math.sin(r.face) * v, Math.cos(r.face) * v, true);
          this.reach(r, m);
        }
        if (r.blow === 'onda') this.reach(r, m);
        if (r.blow === 'furia' && far > 0.4)
          this.go(r, Math.sin(r.face) * 5 * dt, Math.cos(r.face) * 5 * dt);
        if (r.t <= 0 && r.again > 0) {
          r.again--;
          this.wind(r, m, (r.blow === 'furia' ? 0.52 : 0.6) / pace);
        } else if (r.t <= 0) {
          r.state = 'repone';
          // The great blows of a lord leave it open for a good while.
          const grand = r.blow === 'onda' || !!BLOWS[r.blow].again;
          r.t = r.total = (grand ? 1.6 : heavy(r) || r.blow === 'embestida' ? 0.95 : 0.5) / pace;
        }
        break;
      case 'repone':
        r.t -= dt;
        if (r.t > 0) return;
        r.state = 'acecha';
        m.idle = this.rng.range(...(r.school?.rest ?? [0.5, 1.4])) * tempo * (r.trait ? 0.6 : 1);
        m.plan = null;
        if (this.rng.next() < 0.4) m.side *= -1;
    }
  }
  /* ---------- those who fight like the hunter ---------- */
  /** They have eyes: a blow that comes from the front may find the arms, or nobody. */
  private read(r: Rival, last: boolean) {
    const m = this.minds.get(r)!;
    const { trail } = this;
    const seen = m.known[trail] ?? 0;
    // The third time that they see the same string, they know how it goes.
    if (last && trail) m.known[trail] = Math.min(4, seen + 1);
    const busy = r.state !== 'acecha' || r.stun > 0 || r.flinch > 0 || prone(r);
    if (!r.awake || busy || r.cover > 0 || r.slip > 0 || this.time < m.wary) return;
    if (gap(this.hero, r) - r.r > 2.6) return;
    m.wary = this.time + 0.8;
    const { cover, slip } = r.school!;
    // Whoever always does the same is seen coming.
    const times = Math.max(0, ...Object.keys(m.known).filter((k) => k.startsWith(trail)).map((k) => m.known[k])); // prettier-ignore
    const wise = Math.min(0.5, Math.max(0, times - 1) * 0.2) + (r.phase ? 0.08 : 0);
    const dice = this.rng.next();
    if (times > 2 && dice < slip + cover + wise) this.events.push({ t: 'known', by: r });
    if (dice < slip + wise / 2) this.sidestep(r, m);
    else if (dice < slip + cover + wise) {
      this.shut(r, m);
    }
  }
  /** Behind its own arms. */
  private shut(r: Rival, m: Mind) {
    r.cover = 0.8;
    r.flinch = m.taken = m.stopped = m.drummed = 0;
    this.events.push({ t: 'cover', by: r });
  }
  /** Whether the arms stop it. The last blow of a string, or a technique, goes through them. */
  private stopped(r: Rival, m: Mind, from: Source, blow?: { last?: boolean; step?: number }) {
    if (apart(way(r, this.hero), r.face) > 1.3) return false;
    const leg = from === 'basic' && this.fists && MOVES[blow?.step ?? 0].limb === 'k';
    m.stopped += leg ? 2.2 : 1;
    if (from === 'basic') m.drummed = leg ? 0 : m.drummed + 1;
    if (from === 'basic' && !blow?.last && m.stopped < 5) {
      r.cover = Math.max(r.cover, 0.45);
      return true;
    }
    r.cover = 0;
    r.stun = Math.max(r.stun, r.foe.boss ? 0.6 : 0.8);
    m.idle = Math.max(m.idle, 0.4);
    this.events.push({ t: 'crack', by: r });
    return false;
  }
  /** Three fists on the same arms, and they throw them open: now it is the hunter who is late. */
  private repel(r: Rival, m: Mind) {
    m.drummed = 0;
    r.cover = 0;
    this.queue = this.queue.filter((q) => q.from !== 'basic' || q.twin);
    this.giving = null;
    this.trail = '';
    this.attackCd = 0.46;
    this.events.push({ t: 'repel', by: r });
    this.begin(r, m, r.school!, 1, true);
  }
  /** Out of the way, and maybe right back in. */
  private sidestep(r: Rival, m: Mind) {
    r.slip = 0.36;
    r.cover = r.flinch = 0;
    m.taken = 0;
    m.wary = this.time + 1.3;
    const side = this.rng.pick([-1.35, -0.7, 0, 0.7, 1.35]);
    const a = way(this.hero, r) + side;
    [m.vx, m.vz] = [Math.sin(a) * 8.4, Math.cos(a) * 8.4];
    m.back = this.rng.next() < 0.7;
    // Aside, it goes head over heels, and then it looks where it goes.
    if (side) r.face = a;
    this.events.push({ t: 'evade', by: r, way: a, roll: !!side });
  }
  /** The next blow of the string that it has in mind. */
  private give(r: Rival, m: Mind, time: number, crush = false) {
    r.blow = 'artes';
    r.crush = crush;
    r.again = 0;
    if (!m.rush) r.move = follow(m.path.slice(0, m.given), m.path[m.given] as Limb).step;
    this.wind(r, m, time);
  }
  private begin(r: Rival, m: Mind, s: School, pace: number, quick = false) {
    m.path = this.rng.pick(s.strings.filter((p) => p !== m.path));
    m.given = 0;
    m.rush = false;
    // Now and then it holds the first one back, for whoever covers too soon.
    const late = !quick && this.rng.next() < 0.2 ? 1.5 : 1;
    this.give(r, m, quick ? 0.34 : (0.52 * s.tempo * late) / pace);
  }
  /** Against whoever only hides: the whole leg, slow and with all the weight behind it. */
  private smash(r: Rival, m: Mind, s: School, pace: number) {
    m.rush = true;
    [m.path, m.given] = ['k', 0];
    r.move = placeOf(SINGLE.charge.k);
    this.hiding = 0;
    this.give(r, m, (0.72 * s.tempo) / pace, true);
  }
  /** From a few metres away, at a run, with everything in one blow. */
  private charge(r: Rival, m: Mind, s: School, time: number) {
    m.rush = true;
    [m.path, m.given] = ['p', 0];
    r.move = placeOf(SINGLE.rush[s.strings[0][0] as Limb]);
    this.give(r, m, time);
  }
  /** Its turn, when it does not go like that of a monster. Returns false to leave the rest to it. */
  private spar(r: Rival, s: School, m: Mind, dt: number, pace: number): boolean {
    r.slip = Math.max(0, r.slip - dt);
    if (r.slip > 0) return true;
    const h = this.bait(r);
    const far = gap(r, h) - r.r - BODY;
    const to = way(r, h);
    const look = (k: number) => {
      const d = Math.atan2(Math.sin(to - r.face), Math.cos(to - r.face));
      r.face += d * Math.min(1, dt * k);
    };
    if (r.flinch > 0) {
      r.flinch -= dt;
      m.idle -= dt;
      // Nobody stands there for ever.
      if (r.flinch > 0 || m.taken < 3) return true;
      if (this.rng.next() < s.cover / (s.cover + s.slip)) this.shut(r, m);
      else this.sidestep(r, m);
      return true;
    }
    // Out of the way, and back in with a blow of its own before one has turned round.
    if (m.back) {
      m.back = false;
      if (far < 4.4 && this.turn <= 0.2 && this.sees(r)) {
        r.face = to;
        if (far > 1.5) this.charge(r, m, s, 0.5 / pace);
        else this.begin(r, m, s, pace, true);
        return true;
      }
    }
    if (r.cover > 0) {
      look(12);
      r.cover -= dt;
      // It was waiting for its moment.
      if (r.cover <= 0 && far < 1.6 && m.stopped > 0) this.begin(r, m, s, pace, true);
      return true;
    }
    switch (r.state) {
      case 'acecha': {
        look(10);
        m.idle -= dt * pace;
        m.trick -= dt;
        m.taken = Math.max(0, m.taken - dt * 1.5);
        const seen = this.sees(r);
        const go = m.idle <= 0 && this.turn <= 0 && seen;
        if (go && !m.plan) {
          const dice = this.rng.next();
          m.plan = r.phase && dice < 0.34 ? 'don' : dice > 0.6 && far > 1.8 ? 'carrera' : 'cadena';
        }
        if (go && m.plan === 'don') {
          r.blow = s.gift;
          r.again = BLOWS[r.blow].again ?? 0;
          this.wind(r, m, BLOWS[r.blow].wind / pace);
          return true;
        }
        if (go && this.hiding > 1 && far < 2.4) {
          this.smash(r, m, s, pace);
          return true;
        }
        if (go && s.vanish && m.trick <= 0 && far < 7) {
          this.vanish(r, m);
          this.begin(r, m, s, pace);
          return true;
        }
        if (go && m.plan === 'carrera' && far > 1.8 && far < 4.4) {
          this.charge(r, m, s, (0.62 * s.tempo) / pace);
          return true;
        }
        if (go && far < 1.15) {
          this.begin(r, m, s, pace);
          return true;
        }
        // Until then it goes round, in and out, without ever standing still.
        if (this.rng.next() < dt * 0.7) m.want = this.rng.range(1.5, 3.1);
        if (this.rng.next() < dt * 0.4) m.side *= -1;
        const want = go ? 0.6 : m.want;
        const v = !seen ? 4 : far > 6 ? 6 : far > want + 0.3 ? (go ? 5.6 : 2.6) : far < want - 0.5 ? -2.2 : 0; // prettier-ignore
        const round = seen && !go && far < 5.5 ? 1.7 * m.side : 0;
        const [sin, cos] = [Math.sin(to), Math.cos(to)];
        const k = 1 - Math.exp(-dt * 9);
        m.gx += (sin * v + cos * round - m.gx) * k;
        m.gz += (cos * v - sin * round - m.gz) * k;
        const before = { x: r.x, z: r.z };
        const ask = Math.hypot(m.gx, m.gz) * dt * pace;
        this.go(r, m.gx * dt * pace, m.gz * dt * pace);
        r.moved = gap(before, r);
        // Something is in the way: round it, by one side or by the other.
        if (v > 0 && r.moved < ask * 0.4) {
          this.go(r, cos * 3.5 * m.side * dt, -sin * 3.5 * m.side * dt);
          r.moved = gap(before, r);
          if (r.moved < dt) m.side *= -1;
        }
        return true;
      }
      case 'carga': {
        if (r.blow !== 'artes') return false;
        m.gx = m.gz = 0;
        if (r.t > r.total * 0.22) look(11);
        // The body goes in behind the blow.
        const near = m.rush ? 0.42 : MOVES[r.move].limb === 'p' ? 0.26 : 0.44;
        if (far > near + 0.05 && r.t < (m.rush ? r.total * 0.8 : 0.24)) {
          const d = Math.min(far - near, (m.rush ? 7.6 : 6.4) * dt);
          this.go(r, Math.sin(to) * d, Math.cos(to) * d);
        }
        r.t -= dt;
        if (r.t > 0) return true;
        if (!heavy(r) && !r.crush && this.due() && this.crossed(r)) return true;
        const { hits = 1, gap: beat = 0.2 } = weighty('punos')[r.move];
        m.hits = hits - 1;
        r.state = 'golpe';
        r.t = r.total = m.hits ? beat : 0.14;
        this.events.push({ t: 'strike', by: r });
        this.reach(r, m);
        return true;
      }
      case 'golpe': {
        if (r.blow !== 'artes') return false;
        r.t -= dt;
        if (r.t > 0) return true;
        if (m.hits > 0) {
          m.hits--;
          m.struck = false;
          r.t = r.total = m.hits ? (weighty('punos')[r.move].gap ?? 0.2) : 0.14;
          this.events.push({ t: 'strike', by: r });
          this.reach(r, m);
          return true;
        }
        m.given++;
        if (!m.rush && m.given < m.path.length && far < 2.6) {
          const next = follow(m.path.slice(0, m.given), m.path[m.given] as Limb).step;
          this.give(r, m, (ARTS[next].wind * s.tempo) / pace);
          return true;
        }
        r.state = 'repone';
        // Whoever puts everything in one blow takes a while to come back from it.
        r.t = r.total = (MOVES[r.move].feat ? 1.15 : 0.5) / pace;
        m.want = this.rng.range(1.6, 3);
        return true;
      }
    }
    return false;
  }
  /** A light blow of the hunter is about to land. */
  private due() {
    return this.queue.some(
      (q) => q.from === 'basic' && !q.twin && !q.last && !q.answer && q.at < this.time + 0.1,
    );
  }
  private wind(r: Rival, m: Mind, time: number) {
    r.state = 'carga';
    if (r.blow !== 'artes') r.crush = false;
    r.t = r.total = time;
    const { x, z } = this.bait(r);
    r.spot = { x, z };
    m.struck = false;
    this.turn = time + 0.25;
    this.events.push({ t: 'windup', by: r });
  }
  private go(r: Rival, dx: number, dz: number, through = false) {
    const step = (x: number, z: number) => {
      const p = this.ground.move(r, x, z, r.r * 0.8);
      [r.x, r.z] = [p.x, p.z];
    };
    step(dx, dz);
    const off = (o: At, room: number) => {
      const d = gap(r, o);
      if (d >= room || d < 0.001) return;
      step(((r.x - o.x) / d) * (room - d), ((r.z - o.z) / d) * (room - d));
    };
    for (const o of this.rivals) if (o !== r && o.hp > 0 && o.awake) off(o, r.r + o.r + 0.35);
    if (!through && this.hero.high < 1.2) off(this.hero, r.r + BODY);
  }
  private reach(r: Rival, m: Mind) {
    const h = this.hero;
    if (m.struck) return;
    if (this.decoy && within(r, this.decoy, BODY)) this.burst();
    for (const c of [...this.twins]) if (within(r, c, BODY)) this.poof(c);
    const just = this.covers(r) && this.raised < this.keen;
    if ((this.parry > 0 && within(r, h, 0.5)) || (just && within(r, h, BODY * 0.6))) {
      m.struck = true;
      this.counter = true;
      this.parry = 0;
      this.dodgeCd = 0.1;
      this.bare = BARE;
      this.graze();
      this.mercy = 0.5;
      this.mana = Math.min(100, this.mana + 18);
      this.ult = Math.min(100, this.ult + 14);
      this.events.push({ t: 'parry', by: r });
      // What comes from afar only bounces off.
      if (!aimed(r.blow) && r.blow !== 'onda') {
        m.clear = 0;
        m.hits = 0;
        const great = r.blow !== 'artes' || heavy(r);
        // Its balance goes first: whoever had little left falls open.
        if (r.school) this.shake(r, m, great ? 3 : 1.8);
        if (!r.open) this.daze(r, great ? 1.7 : 1.15);
        this.hit(r, 0.7, '#cfe4ff', 'skill');
      }
      return;
    }
    if (h.rolled < SAFE) {
      if (h.rolled > PERFECT || !within(r, h, 1.6)) return;
      m.struck = true;
      this.counter = true;
      this.mana = Math.min(100, this.mana + 18);
      this.ult = Math.min(100, this.ult + 14);
      this.bare = BARE;
      this.graze();
      this.events.push({ t: 'dodge' });
      return;
    }
    if (!within(r, h, BODY * 0.6) || h.high > (r.blow === 'onda' ? 0.3 : 1.25) || this.mercy > 0)
      return;
    if (!this.sees(aimed(r.blow) ? r.spot : r)) return;
    m.struck = true;
    this.hurt(r);
  }
  private hurt(r: Rival, power = blowOf(r).power) {
    const b = this.kit.bonus;
    if (this.oath > 0) {
      this.mercy = 0.4;
      this.events.push({ t: 'oath', by: r });
      return this.hit(r, 1.6, '#ff8a6a', 'proc');
    }
    if (this.trait === 'ilusion' && this.mirage <= 0) {
      this.mirage = MIRAGE;
      this.mercy = 0.8;
      this.counter = true;
      this.events.push({ t: 'mirage', by: r });
      return;
    }
    this.unhurt = 0;
    let dmg =
      r.foe.atk *
      r.heat *
      power *
      mitigation(this.me.def) *
      (this.shape?.taken ?? CLASSES[this.cls].taken * (this.reign ? REIGN_TAKEN : 1)) *
      (this.laws.has('cristal') ? 1.6 : 1) *
      (1 - b.taken) *
      this.rng.range(0.9, 1.1);
    const great = heavy(r);
    const covered = this.covers(r);
    // Nothing covers like a shield; the arms get tired sooner.
    const wood = this.hold === 'tanque';
    const leg = r.blow === 'artes' && MOVES[r.move].limb === 'k';
    const cost = covered
      ? (r.crush ? WEAR.crush : great ? WEAR.great : leg ? WEAR.leg : WEAR.fist) * (wood ? 0.7 : 1)
      : 0;
    const crushed = covered && cost > (this.hero.breath ?? 100);
    const held = covered && !crushed;
    if (held) dmg *= (great ? 0.4 : 0.18) * (wood ? 0.65 : 1);
    if (held && !great) this.answer = ANSWER;
    const take = Math.min(this.shield, dmg);
    this.shield -= take;
    dmg = Math.round(dmg - take);
    this.hp = Math.max(0, this.hp - dmg);
    // A great sword already on its way is only stopped by a great blow.
    const firm =
      dmg <= 0 ||
      held ||
      this.wrath > 0 ||
      this.steady > 0 ||
      (!great && this.shape?.firm) ||
      (!great && this.hold === 'guerrero' && this.queue.some((q) => q.from === 'basic'));
    // The next one of a string comes right behind.
    this.mercy = (great || crushed) && !firm ? 0.95 : r.blow === 'artes' ? 0.18 : 0.5;
    if (!firm) {
      this.recall();
      this.giving = null;
      this.attackCd = Math.max(this.attackCd, crushed ? 0.95 : great ? 0.62 : 0.3);
    }
    this.events.push({
      t: 'hurt',
      by: r,
      amount: dmg,
      absorbed: dmg <= 0,
      heavy: great,
      held,
      firm,
      cost,
      crushed,
    });
    if (dmg > 0) this.combo = 0;
    if (dmg > 0 && r.hp > 0 && this.laws.has('sangre'))
      r.hp = Math.min(r.foe.hp, r.hp + r.foe.hp * (r.foe.boss ? 0.03 : 0.12));
    if (b.thorns) this.hit(r, b.thorns, '#ff7a5c', 'proc');
    if (this.hp > 0) return;
    if (b.revive && !this.revived) {
      this.revived = true;
      this.hp = Math.round(this.me.hp * b.revive);
      this.events.push({ t: 'revive' });
      return;
    }
    this.down = true;
    this.disband();
    this.queue = [];
    this.events.push({ t: 'fallen', by: r });
  }
}
