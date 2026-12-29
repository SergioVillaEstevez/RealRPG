import { Encounter, MonsterId, Rank, Save } from './models';
import { Rng } from './rng';
import { monsterFoe } from './rules';

/** How each of the Seven bends the rules of a fight. */
export type Trait = 'acecho' | 'guardia' | 'marea' | 'renace' | 'lluvia' | 'crece' | 'todo';
/** What whoever beats one keeps for ever, one at a time: a power with its own button. */
export interface Boon {
  name: string;
  icon: string;
  text: string;
  /** Seconds of rest. */
  rest: number;
}
export interface Legend {
  name: string;
  title: string;
  monster: MonsterId;
  color: string;
  /** Times the size of others of its kind. */
  size: number;
  trait: Trait;
  /** How to get the better of it: the stele tells. */
  tell: string;
  /** What is cut in its stele, and what is heard when it comes. */
  verse: string;
  voice: string;
  /** Letter at the foot of the stele. */
  letter: string;
  boon: Boon;
}
export const LEGENDS: Legend[] = [
  {
    name: 'Nyx',
    title: 'La Loba que Devoró la Noche',
    monster: 'lobo',
    color: '#7d6bff',
    size: 1.75,
    trait: 'acecho',
    tell: 'Desaparece y ataca por la espalda. Cuando deje de estar delante, rueda.',
    verse: 'Se comió las estrellas una a una. Si oyes tu propia respiración detrás, no es la tuya.',
    voice: 'La noche tiene dientes.',
    letter: 'E',
    boon: {
      name: 'Paso de medianoche',
      icon: 'spirit',
      text: 'Apareces a la espalda del enemigo con un tajo tremendo que no se puede esquivar.',
      rest: 28,
    },
  },
  {
    name: 'Morvain',
    title: 'Guardián de las Tumbas sin Nombre',
    monster: 'caballero',
    color: '#ff5a4a',
    size: 1.4,
    trait: 'guardia',
    tell: 'Su armadura no cede. Esquiva justo a tiempo o rómpele la postura y pega entonces.',
    verse: 'Juró vigilar hasta que alguien le relevara. Nadie le ha dicho que la guerra acabó.',
    voice: 'Di tu nombre. Lo grabaré yo mismo.',
    letter: 'C',
    boon: {
      name: 'Juramento de hierro',
      icon: 'shield',
      text: 'Durante cuatro segundos nada te hiere, y cada golpe que recibes vuelve a su dueño.',
      rest: 50,
    },
  },
  {
    name: 'Thalgor',
    title: 'La Marea que Camina',
    monster: 'serpiente',
    color: '#2fc4ff',
    size: 1.6,
    trait: 'marea',
    tell: 'Sus olas van a ras de suelo y vienen de dos en dos. Salta las dos.',
    verse: 'El mar quiso ver las montañas y le crecieron escamas. Aún no ha decidido volver.',
    voice: 'Todo fue agua. Todo lo será.',
    letter: 'L',
    boon: {
      name: 'Ola que recuerda',
      icon: 'wave',
      text: 'Una ola sale de ti, derriba a todos los que te rodean y los deja aturdidos.',
      rest: 36,
    },
  },
  {
    name: 'Aurelion',
    title: 'El Sol Enjaulado',
    monster: 'fenix',
    color: '#ffab2e',
    size: 1.5,
    trait: 'renace',
    tell: 'Muere una vez de mentira. Guarda la definitiva para cuando se levante.',
    verse: 'Lo encerraron para que siempre fuera verano. Ardió la jaula y se quedó por costumbre.',
    voice: 'Ya he muerto antes. No me gustó.',
    letter: 'I',
    boon: {
      name: 'Segundo amanecer',
      icon: 'sun',
      text: 'Recuperas casi la mitad de la vida y ardes: todo lo que hay cerca se quema.',
      rest: 70,
    },
  },
  {
    name: 'Vesper',
    title: 'La Reina de los Hilos Rotos',
    monster: 'arana',
    color: '#ff6fd0',
    size: 1.7,
    trait: 'lluvia',
    tell: 'El cielo cae donde estás tú. No te quedes quieto ni para pegar.',
    verse: 'Cada estrella fugaz es un hilo que corta. Algún día cortará el que sostiene el cielo.',
    voice: 'Mira arriba, pequeño nudo.',
    letter: 'P',
    boon: {
      name: 'Cielo de agujas',
      icon: 'gem',
      text: 'Caen agujas de luz sobre todos los enemigos que luchan contra ti, una tras otra.',
      rest: 40,
    },
  },
  {
    name: 'Ossrak',
    title: 'El Coloso que Olvidó Morir',
    monster: 'golem',
    color: '#7be08a',
    size: 1.9,
    trait: 'crece',
    tell: 'Cuanto más dura el combate, más fuerte pega. Ve a por él sin descanso.',
    verse: 'La muerte pasó a buscarle y era tan grande que creyó que era el paisaje.',
    voice: 'Otra. Vez. Alguien.',
    letter: 'S',
    boon: {
      name: 'Cólera antigua',
      icon: 'up',
      text: 'Durante diez segundos pegas un 45% más fuerte y nada te corta los golpes.',
      rest: 55,
    },
  },
  {
    name: 'Ereshkai',
    title: 'La que Cerrará los Ojos del Mundo',
    monster: 'demonio',
    color: '#ff2f5f',
    size: 1.7,
    trait: 'todo',
    tell: 'Sabe lo que saben los otros seis. Tú también.',
    verse:
      'La séptima no tiene historia. Está esperando a que la escribas tú, o a que la acabe ella.',
    voice: 'Seis nombres llevas encima. El mío no cabe.',
    letter: 'E',
    boon: {
      name: 'El mundo cierra los ojos',
      icon: 'crown',
      text: 'Todo se detiene menos tú. Cinco segundos en los que nadie más se mueve.',
      rest: 80,
    },
  },
];
export const LAST = LEGENDS.length - 1;
/** The seven letters, in order. */
export const SECRET = LEGENDS.map((l) => l.letter).join('');

export type Seven = NonNullable<Save['seven']>;
export const sevenOf = (s: Pick<Save, 'seven'>): Seven => s.seven ?? { won: [] };
const MIN = 60_000;
/** After a defeat none of them shows up for a good while; after the rest, for a shorter one. */
export const MARK = 45 * MIN;
export const REST = 20 * MIN;
export const LOST = 8 * MIN;
/** From this level on they may notice someone. */
export const FROM = 8;

/** Milliseconds until one of them can be met again. */
export const away = (s: Pick<Save, 'seven'>, now: number) =>
  Math.max(0, (sevenOf(s).next ?? 0) - now);
/** Whoever carries the mark of one is left alone by lesser creatures. */
export const markOf = (s: Pick<Save, 'seven'>, now: number) => {
  const { mark } = sevenOf(s);
  return mark && mark.until > now ? mark.by : null;
};
/** The last one comes once the other six have fallen, or if somebody has said the word. */
export const ready = (s: Pick<Save, 'seven' | 'finds'>) =>
  sevenOf(s).won.filter((i) => i !== LAST).length >= LAST || !!s.finds?.includes('eclipse');
/** Who would come now, if any. Those still standing come before the ones already beaten. */
export function whoComes(
  s: Pick<Save, 'seven' | 'finds' | 'level'>,
  now: number,
  night: boolean,
  rng: Rng,
): number | null {
  if (s.level < FROM || away(s, now)) return null;
  const { won } = sevenOf(s);
  const all = LEGENDS.map((_, i) => i).filter((i) => i !== LAST || (ready(s) && night));
  // The night belongs to the wolf.
  const can = all.filter((i) => i !== 0 || night);
  const fresh = can.filter((i) => !won.includes(i));
  return rng.pick(fresh.length ? fresh : can);
}
export const legendLevel = (level: number, i: number) =>
  Math.max(level + 5, 14) + (i === LAST ? 3 : 0);
/** Tuned to be the hardest thing in the world for one hunter alone. */
export function legendFight(i: number, level: number, seed: number, key: string, until: number) {
  const l = LEGENDS[i];
  const foe = monsterFoe(l.monster, legendLevel(level, i), true);
  foe.name = l.name;
  foe.hp = Math.round(foe.hp * (i === LAST ? 3.1 : 2.6));
  foe.atk = Math.round(foe.atk * 3.9);
  const enc: Encounter = {
    kind: 'monstruo',
    title: l.name,
    foes: [foe],
    allies: [],
    rank: 5 as Rank,
    seed,
    spotKey: key,
    spotUntil: until,
    world: true,
    legend: i,
  };
  return enc;
}
/** The power at hand: the one chosen, or the last one won. */
export function boonOf(s: Pick<Save, 'seven'>): number | null {
  const { won, boon } = sevenOf(s);
  if (!won.length) return null;
  return boon !== undefined && won.includes(boon) ? boon : won[won.length - 1];
}
