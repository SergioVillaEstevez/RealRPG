import type { Item, MatId, Save, Slot } from './models';
import type { QuirkId } from './quirks';
import { hash, Rng } from './rng';
import { hourAt } from './sky';

/**
 * The other half of the hero: a trade, a farm, neighbours who must not suspect, and somebody
 * who calls for help when one was about to water the wheat. All in the days of the virtual world.
 */
export const DAY = 24 * 60_000;
/** Number of the day, which begins with the sun. */
export const dayOf = (now: number) => Math.floor(now / DAY);

/* ---------- trades ---------- */
export type JobId = 'agricultor' | 'lenador' | 'minero' | 'pescador' | 'herbolario' | 'mensajero';
/** What counts as work: something done in the farm, something gathered, or an errand handed over. */
export type Chore = 'granja' | 'carta' | MatId;
export interface Job {
  id: JobId;
  name: string;
  icon: string;
  color: string;
  text: string;
  /** What has to be done each day, and how many times. */
  task: string;
  counts: Chore[];
  need: number;
  wage: number;
}
export const JOBS: Job[] = [
  {
    ...{ id: 'agricultor', name: 'Agricultor', icon: 'leaf', color: '#8fe06a' },
    text: 'Tu campo, tus animales y tus manos. Lo que cosechas es tuyo y además lo vendes.',
    task: 'Trabaja la granja',
    counts: ['granja'],
    need: 10,
    wage: 70,
  },
  {
    ...{ id: 'lenador', name: 'Leñador', icon: 'log', color: '#e0a468' },
    text: 'El bosque da madera y silencio. Nadie pregunta por qué tienes esos brazos.',
    task: 'Corta madera',
    counts: ['madera'],
    need: 12,
    wage: 85,
  },
  {
    ...{ id: 'minero', name: 'Minero', icon: 'ore', color: '#ffb070' },
    text: 'Piedra, hierro y polvo. El trabajo duro mejor pagado de Albor.',
    task: 'Pica piedra o mena',
    counts: ['piedra', 'hierro', 'cristal', 'diamante'],
    need: 14,
    wage: 105,
  },
  {
    ...{ id: 'pescador', name: 'Pescador', icon: 'fish', color: '#8fd0ff' },
    text: 'Madrugar, esperar y volver oliendo a río. La mejor coartada que existe.',
    task: 'Pesca',
    counts: ['pez', 'dorado'],
    need: 4,
    wage: 110,
  },
  {
    ...{ id: 'herbolario', name: 'Herbolario', icon: 'flask', color: '#c9a2ff' },
    text: 'Conoces cada mata. Curas a los vecinos y a veces a ti, sin dar explicaciones.',
    task: 'Recoge plantas',
    counts: ['hierba', 'escudo', 'flor'],
    need: 10,
    wage: 95,
  },
  {
    ...{ id: 'mensajero', name: 'Mensajero', icon: 'scroll', color: '#ffd257' },
    text: 'Llevas cartas de puerta en puerta. Te enteras de todo antes que nadie.',
    task: 'Entrega cartas a los vecinos',
    counts: ['carta'],
    need: 4,
    wage: 90,
  },
];
export const jobOf = (id?: JobId) => JOBS.find((j) => j.id === id);
/** Days worked for each step of the trade, and what one is called then. */
const LADDER = [0, 2, 5, 9, 15];
export const GRADES = ['Aprendiz', 'Oficial', 'De confianza', 'Maestro', 'Leyenda del oficio'];
export const gradeOf = (days = 0) => LADDER.filter((n) => days >= n).length - 1;
export const wageOf = (j: Job, days: number, level: number) =>
  Math.round(j.wage * (1 + gradeOf(days) * 0.35) + level * 5);

/* ---------- the farm ---------- */
export type CropId = 'nabo' | 'trigo' | 'tomate' | 'maiz' | 'calabaza' | 'uva';
export interface Crop {
  id: CropId;
  name: string;
  color: string;
  /** Price of the seed and of what comes out. */
  seed: number;
  price: number;
  /** Time that it needs with the ground wet. */
  time: number;
  gives: number;
  /** Farm level at which the seeds are sold. */
  level: number;
}
const MIN = 60_000;
export const CROPS: Crop[] = [
  { id: 'nabo', name: 'Nabos', color: '#e9a6d8', seed: 4, price: 9, time: 5 * MIN, gives: 2, level: 0 }, // prettier-ignore
  { id: 'trigo', name: 'Trigo', color: '#f0c95a', seed: 6, price: 8, time: 9 * MIN, gives: 4, level: 0 }, // prettier-ignore
  { id: 'tomate', name: 'Tomates', color: '#ff5a3c', seed: 10, price: 13, time: 14 * MIN, gives: 4, level: 1 }, // prettier-ignore
  { id: 'maiz', name: 'Maíz', color: '#ffd23f', seed: 14, price: 15, time: 20 * MIN, gives: 5, level: 2 }, // prettier-ignore
  { id: 'calabaza', name: 'Calabazas', color: '#ff8a2e', seed: 24, price: 42, time: 28 * MIN, gives: 3, level: 3 }, // prettier-ignore
  { id: 'uva', name: 'Uvas de luna', color: '#a06bff', seed: 40, price: 40, time: 40 * MIN, gives: 5, level: 4 }, // prettier-ignore
];
export const cropOf = (id: CropId) => CROPS.find((c) => c.id === id)!;
export interface Plot {
  /** 0 as nature left it, 1 ready to be sown. */
  dug: 0 | 1;
  crop?: CropId;
  /** How much it had grown at `at`, and until when the ground is wet. */
  grown: number;
  at: number;
  wet: number;
}
/** Rows and columns of the field, how many plots there are at first and how many come each time. */
export const FIELD = { across: 6, deep: 4 };
export const PLOTS = FIELD.across * FIELD.deep;
const FIRST = 12;
export const plotsOf = (farm: number) => Math.min(PLOTS, FIRST + farm * 3);
const WET = DAY * 0.75;
export const bare = (): Plot => ({ dug: 0, grown: 0, at: 0, wet: 0 });
/** From none to one. It only grows while there is water. */
export function growth(p: Plot, now: number): number {
  if (!p.crop) return 0;
  const drunk = Math.max(0, Math.min(now, p.wet) - p.at);
  return Math.min(1, (p.grown + drunk) / cropOf(p.crop).time);
}
/** Writes down how much it has grown so far. */
const upTo = (p: Plot, now: number): Plot => ({
  ...p,
  grown: p.crop ? growth(p, now) * cropOf(p.crop).time : 0,
  at: now,
});
export type Tending = 'cavar' | 'sembrar' | 'regar' | 'cosechar';
/** What a plot is asking for, if anything. */
export function wants(p: Plot, now: number): Tending | null {
  if (!p.dug) return 'cavar';
  if (!p.crop) return 'sembrar';
  if (growth(p, now) >= 1) return 'cosechar';
  return p.wet > now ? null : 'regar';
}
export function tend(p: Plot, how: Tending, now: number, crop?: CropId): Plot {
  if (how === 'cavar') return { ...bare(), dug: 1 };
  if (how === 'sembrar') return { ...upTo(p, now), crop, grown: 0 };
  if (how === 'regar') return { ...upTo(p, now), wet: now + WET };
  return { ...bare(), dug: 1, wet: p.wet, at: now };
}
/** What each gift does for a whole field, once a day. */
const HELP: Record<QuirkId, { does: Tending[]; grow?: number }> = {
  titan: { does: ['cavar'], grow: 0.1 },
  remolino: { does: ['cavar', 'regar'] },
  centella: { does: ['sembrar', 'regar'] },
  luna: { does: ['cavar'], grow: 0.15 },
  detonar: { does: ['cavar'], grow: 0.15 },
  ceniza: { does: ['cavar', 'sembrar'] },
  llama: { does: ['cavar'], grow: 0.2 },
  escarcha: { does: ['regar'], grow: 0.1 },
  trueno: { does: ['cavar', 'sembrar'] },
  raiz: { does: [], grow: 0.5 },
  umbra: { does: ['cavar', 'regar'] },
  vector: { does: ['cavar', 'regar'] },
  alba: { does: ['regar'], grow: 0.25 },
};
/** The whole field after the gift has gone over it. `seeds` is how many can be sown. */
export function bless(
  plots: Plot[],
  quirk: QuirkId,
  now: number,
  crop: CropId,
  seeds: number,
): { plots: Plot[]; sown: number; done: number } {
  const { does, grow } = HELP[quirk];
  let [sown, done] = [0, 0];
  const next = plots.map((p) => {
    let q = p;
    for (const how of does) {
      if (wants(q, now) !== how || (how === 'sembrar' && sown >= seeds)) continue;
      if (how === 'sembrar') sown++;
      q = tend(q, how, now, crop);
      done++;
    }
    if (grow && q.crop && growth(q, now) < 1) {
      const c = cropOf(q.crop);
      q = { ...upTo(q, now), grown: Math.min(c.time, growth(q, now) * c.time + grow * c.time) };
      done++;
    }
    return q;
  });
  return { plots: next, sown, done };
}
/** Farm: harvests for each level, and what it opens. */
const FARM_STEPS = [0, 20, 60, 130, 240];
export const farmLevel = (picked = 0) => FARM_STEPS.filter((n) => picked >= n).length - 1;
export const farmNext = (picked = 0) => FARM_STEPS[farmLevel(picked) + 1];

export type BeastId = 'gallina' | 'vaca' | 'oveja';
export const BEASTS: Record<
  BeastId,
  { name: string; cost: number; most: number; gives: string; price: number; icon: string }
> = {
  gallina: { name: 'Gallina', cost: 120, most: 6, gives: 'Huevos', price: 9, icon: 'wing' },
  oveja: { name: 'Oveja', cost: 420, most: 4, gives: 'Lana', price: 32, icon: 'drop' },
  vaca: { name: 'Vaca', cost: 900, most: 3, gives: 'Leche', price: 64, icon: 'heart' },
};
export const BEAST_IDS = Object.keys(BEASTS) as BeastId[];

/* ---------- the save ---------- */
export type Goods = CropId | BeastId;
export interface Life {
  /** Whose clothes one is wearing. */
  as: 'civil' | 'heroe';
  /** How far ahead of the real clock this world goes: what has been slept. */
  ahead: number;
  job?: JobId;
  /** Days worked in each trade. */
  days: Partial<Record<JobId, number>>;
  /** What has been done of today's work. */
  shift: { day: number; n: number; paid: boolean; who?: string[] };
  /** From 0 to 100: how close they are to putting the two faces together. */
  doubt: number;
  fame: number;
  plots: Plot[];
  /** Crops picked in all, and seed in the hand. */
  picked: number;
  seed: CropId;
  /** What is waiting to be sold. */
  store: Partial<Record<Goods, number>>;
  beasts: Partial<Record<BeastId, number>>;
  /** Last day that they were fed, and that the gift went over the field. */
  fed: number;
  blessed: number;
  /** Calls for help answered. */
  saved: number;
}
export const newLife = (now: number): Life => ({
  // Until there is somebody to hide from, one goes about in the suit.
  as: 'heroe',
  ahead: 0,
  days: {},
  shift: { day: dayOf(now), n: 0, paid: false },
  doubt: 0,
  fame: 0,
  plots: Array.from({ length: PLOTS }, (_, i): Plot => {
    // Somebody left a few things growing before leaving.
    if (i < 3) return { dug: 1, crop: 'nabo', grown: 5 * MIN, at: now, wet: now };
    if (i < 6) return { dug: 1, crop: 'trigo', grown: 5 * MIN, at: now, wet: now };
    return bare();
  }),
  picked: 0,
  seed: 'nabo',
  store: {},
  beasts: { gallina: 2 },
  fed: -1,
  blessed: -1,
  saved: 0,
});

/* ---------- the day ---------- */
export type Part = 'manana' | 'tarde' | 'noche' | 'madrugada';
export const PARTS: Record<Part, { name: string; icon: string; text: string }> = {
  manana: { name: 'Mañana', icon: 'sun', text: 'Hora de trabajar' },
  tarde: { name: 'Tarde', icon: 'mug', text: 'La plaza está llena' },
  noche: { name: 'Noche', icon: 'moon', text: 'Hora de patrullar' },
  madrugada: { name: 'Madrugada', icon: 'moon', text: 'Deberías dormir algo' },
};
export function partOf(now: number): Part {
  const h = hourAt(now);
  return h >= 6 && h < 14
    ? 'manana'
    : h >= 14 && h < 20
      ? 'tarde'
      : h >= 20
        ? 'noche'
        : 'madrugada';
}
/** How long until the next sunrise: what is slept. */
export const untilDawn = (now: number) => DAY - (now % DAY);
/** Work of today, starting again when the day changes. */
export function today(l: Life, now: number): Life['shift'] {
  const day = dayOf(now);
  return l.shift.day === day ? l.shift : { day, n: 0, paid: false };
}
export interface Duty {
  id: 'trabajo' | 'granja' | 'patrulla' | 'dormir';
  icon: string;
  text: string;
  n: number;
  need: number;
}
/** What there is to do today, in the order in which one would do it. */
export function routine(l: Life, now: number): Duty[] {
  const job = jobOf(l.job);
  const s = today(l, now);
  const late = partOf(now) === 'noche' || partOf(now) === 'madrugada';
  const thirsty = l.plots.slice(0, plotsOf(farmLevel(l.picked)));
  const ask = thirsty.filter((p) => p.crop && ['regar', 'cosechar'].includes(wants(p, now)!));
  return [
    job
      ? { id: 'trabajo', icon: job.icon, text: `${job.task}`, n: s.n, need: job.need }
      : { id: 'trabajo', icon: 'scroll', text: 'Busca un oficio', n: 0, need: 1 },
    {
      id: 'granja',
      icon: 'leaf',
      text: ask.length ? 'Riega o cosecha tu campo' : 'El campo está atendido',
      n: ask.length ? 0 : 1,
      need: 1,
    },
    {
      id: 'patrulla',
      icon: 'bolt',
      text: late ? 'Patrulla: alguien puede necesitarte' : 'De noche, patrulla',
      n: 0,
      need: 0,
    },
    { id: 'dormir', icon: 'moon', text: 'Duerme en casa', n: 0, need: 0 },
  ];
}

/* ---------- the secret ---------- */
export const DOUBTS = ['Nadie sospecha', 'Algún comentario', 'Te miran raro', 'Casi lo saben'];
export const doubtName = (n: number) => DOUBTS[Math.min(3, Math.floor(n / 25))];
/** What gives one away, and what makes them forget. */
export const TELLS = {
  cambio: 22,
  poder: 9,
  vuelo: 14,
  trabajo: -14,
  faltar: 8,
  dormir: -6,
} as const;
export type Tell = keyof typeof TELLS;
/** How close a neighbour has to be to see something. */
export const EYES_REACH = 17;
/** Found out: what is lost, and where the doubt is left. */
export const FOUND_OUT = { doubt: 55, days: 2 };

/* ---------- fame ---------- */
const TITLES: [number, string][] = [
  [0, 'Un rumor'],
  [40, 'Alguien con antifaz'],
  [120, 'El héroe del barrio'],
  [260, 'Esperanza de Albor'],
  [480, 'Símbolo del reino'],
  [800, 'Leyenda viva'],
];
export const titleOf = (fame: number) => TITLES.filter(([n]) => fame >= n).at(-1)![1];
export const nextTitle = (fame: number) => TITLES.find(([n]) => fame < n);

/* ---------- calls for help ---------- */
export type AlertKind = 'asalto' | 'incendio' | 'rescate' | 'ladron';
export const ALERTS: Record<AlertKind, { title: string; text: string; icon: string; tip: string }> =
  {
    asalto: {
      title: 'Asalto en el camino',
      text: 'Unos bandidos han rodeado a un mercader.',
      icon: 'skull',
      tip: 'Derrota a los bandidos',
    },
    incendio: {
      title: '¡Fuego!',
      text: 'Arde una casa y hay chispas en todas partes.',
      icon: 'flame',
      tip: 'Acércate a cada fuego y apágalo',
    },
    rescate: {
      title: 'Alguien en el tejado',
      text: 'Una niña ha subido a por su gato y no sabe bajar.',
      icon: 'heart',
      tip: 'Sube volando y bájala',
    },
    ladron: {
      title: '¡Al ladrón!',
      text: 'Corre con la caja de los impuestos bajo el brazo.',
      icon: 'coin',
      tip: 'Alcánzalo antes de que se pierda',
    },
  };
/** What each kind of help is paid with, and how long there is. */
export const REWARD: Record<AlertKind, { fame: number; gold: number; secs: number }> = {
  asalto: { fame: 14, gold: 60, secs: 240 },
  incendio: { fame: 12, gold: 50, secs: 100 },
  rescate: { fame: 10, gold: 40, secs: 120 },
  ladron: { fame: 12, gold: 55, secs: 75 },
};
/** Seconds of quiet between one and the next: fewer at night. */
export const quiet = (rng: Rng, night: boolean) => (night ? 70 : 130) + rng.next() * 90;
export function nextAlert(rng: Rng, last?: AlertKind): AlertKind {
  const all = (Object.keys(ALERTS) as AlertKind[]).filter((k) => k !== last);
  return rng.pick(all);
}

/* ---------- what is worn ---------- */
const made = (slot: Slot, tint?: string): Item => ({
  ...{ id: slot + '-diario', slot, rank: 0, level: 1, plus: 0, variant: 0, name: 'De diario' },
  tint,
});
/** What anybody wears to work: old boots, and cloth of the colour of the land. */
export const PLAIN = { botas: made('botas') };
export const EARTH = ['#7d6144', '#5d6b48', '#8a7a5c', '#4f5f73', '#7a4a3a', '#6a5a78'];
const CAPE = { id: 'capa-heroe', slot: 'capa', rank: 0, level: 1, plus: 0, variant: 0 } as const;
export const COSTUME = { suit: '#27488f', cape: '#a3202e', mask: '#14141c' };
/** Who goes out: the neighbour in plain clothes, or the one with the cape. */
export function attire(s: Save, as = s.life?.as): Pick<Save, 'hero' | 'equip'> {
  if (!s.quirk || !as) return s;
  const { arma } = s.equip;
  if (as === 'civil') {
    const { look } = s.hero;
    return {
      hero: { ...s.hero, look: { ...look, cloth: look.cloth ?? EARTH[0] } },
      equip: { ...PLAIN, ...(arma && { arma }) },
    };
  }
  const dress = s.hero.look.hero ?? COSTUME;
  return {
    hero: { ...s.hero, look: { ...s.hero.look, hero: dress, masked: true } },
    equip: {
      ...s.equip,
      casco: undefined,
      capa: { ...(s.equip.capa ?? CAPE), name: 'Capa', tint: dress.cape },
    },
  };
}

/* ---------- small talk ---------- */
/** What is said in the street about the one in the mask, or to him. */
const GOSSIP = [
  ['¿Has oído lo del enmascarado? Dicen que vuela. Yo digo que salta mucho.'],
  ['Mi primo lo vio de cerca. Bueno, de lejos. Bueno, vio una capa.'],
  ['Con uno así dormimos mejor. Aunque alguien tendrá que pagarle los tejados.'],
  ['Mi hija se ha hecho una capa con mi mejor mantel. Gracias, héroe.'],
];
const CHEERS = [
  ['¡Es él! ¡Es… ella! ¡Es quien sea! ¡Gracias!'],
  ['Mi madre dice que comas algo. Que desde abajo se te ven los huesos.'],
  ['¿Me firmas el cubo? Es lo único que llevo encima.'],
  ['Anoche dormí con la puerta abierta. Por primera vez en años.'],
];
const HUNCH = [
  ['Qué curioso. Nunca os he visto a los dos en la misma plaza.'],
  ['Tienes hollín en la oreja. ¿Otra vez el horno?'],
  ['Trabajas mucho y siempre llegas tarde. Yo no pregunto. Pero me fijo.'],
];
export function smallTalk(l: Life, who: string, now: number): string[] {
  const rng = new Rng(hash(who + dayOf(now)));
  if (l.as === 'heroe') return rng.pick(CHEERS);
  if (l.doubt >= 50) return rng.pick(HUNCH);
  return l.fame ? rng.pick(GOSSIP) : [];
}
