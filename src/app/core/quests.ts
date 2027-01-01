import { ARMS, itemName, MONSTERS } from './data';
import { piecesFor } from './figure';
import { itemKey } from './lore';
import { Item, MonsterId, Round, Save } from './models';
import { hash, Rng } from './rng';
import { arsenal, derive } from './rules';
import { bonusOf } from './skills';
import { traded } from './wishes';

/** Everything is measured from the start of the game; daily and weekly goals subtract where they began. */
export type Metric =
  | 'walk'
  | 'wins'
  | 'raids'
  | 'chests'
  | 'monsters'
  | 'bosses'
  | 'duels'
  | 'ambushes'
  | 'flawless'
  | 'gold'
  | 'pieces'
  | 'legends'
  | 'forged'
  | 'upgrades'
  | 'bestPlus'
  | 'infused'
  | 'potions'
  | 'meals'
  | 'dismantled'
  | 'quests'
  | 'days'
  | 'raidRank'
  | 'dungeons'
  | 'rifts'
  | 'uniques'
  | 'shadows'
  | 'camps'
  | 'spirits'
  | 'wishes'
  | 'shifts'
  | 'codex'
  | 'bestiary'
  | 'level'
  | 'tower'
  | 'crown'
  | 'power'
  | MonsterId;

const FAMILIES = Object.keys(MONSTERS) as MonsterId[];

export function measure(s: Save): Record<Metric, number> {
  const c = s.counts ?? {};
  const kills = s.codex?.kills ?? {};
  const all = Object.entries(kills);
  const sum = (l: [string, number][]) => l.reduce((a, [, n]) => a + n, 0);
  const get = (k: keyof NonNullable<Save['counts']>) => c[k] ?? 0;
  return {
    walk: s.totals.walk,
    wins: s.totals.wins,
    raids: s.totals.raids,
    chests: s.totals.chests,
    monsters: sum(all),
    bosses: sum(all.filter(([k]) => k.endsWith('*'))),
    duels: get('duels'),
    ambushes: get('ambushes'),
    flawless: get('flawless'),
    gold: get('gold'),
    pieces: get('pieces'),
    legends: get('legends'),
    forged: get('forged'),
    upgrades: get('upgrades'),
    bestPlus: get('bestPlus'),
    infused: get('infused'),
    potions: get('potions'),
    meals: get('meals'),
    dismantled: get('dismantled'),
    quests: get('quests'),
    days: get('days'),
    raidRank: get('raidRank'),
    dungeons: get('dungeons'),
    rifts: get('rifts'),
    uniques: get('uniques'),
    shadows: get('shadows'),
    camps: get('camps'),
    spirits: s.spirits?.length ?? 0,
    wishes: get('wishes'),
    shifts: get('shifts'),
    codex: s.codex?.items.length ?? 0,
    bestiary: all.filter(([, n]) => n > 0).length,
    level: s.level,
    tower: s.tower?.best ?? 0,
    crown: s.monarch?.level ?? 0,
    power: derive(s.hero.cls, s.level, s.stats, s.equip, bonusOf(s)).power,
    ...(Object.fromEntries(
      FAMILIES.map((m) => [m, (kills[m] ?? 0) + (kills[m + '*'] ?? 0)]),
    ) as Record<MonsterId, number>),
  };
}

export interface Quest {
  id: string;
  metric: Metric;
  goal: number;
  label: string;
  icon: string;
  /** Hunter level from which it can come up. */
  min?: number;
  /** Line under the goal, story only. */
  note?: string;
}

/* ---------- daily and weekly boards ---------- */
const q = (
  id: string,
  metric: Metric,
  goal: number,
  icon: string,
  label: string,
  min?: number,
): Quest => ({ id, metric, goal, icon, label, min });

export const DAY_POOL: Quest[] = [
  q('d-paseo', 'walk', 1000, 'walk', 'Camina 1 km'),
  q('d-ronda', 'walk', 2000, 'walk', 'Camina 2 km'),
  q('d-marcha', 'walk', 3500, 'walk', 'Camina 3,5 km', 5),
  q('d-pelea', 'wins', 3, 'swords', 'Gana 3 combates'),
  q('d-racha', 'wins', 6, 'swords', 'Gana 6 combates', 4),
  q('d-limpieza', 'monsters', 5, 'skull', 'Vence a 5 monstruos'),
  q('d-plaga', 'monsters', 10, 'skull', 'Vence a 10 monstruos', 6),
  q('d-cofres', 'chests', 3, 'chest', 'Abre 3 cofres'),
  q('d-tesoro', 'chests', 5, 'chest', 'Abre 5 cofres', 4),
  q('d-duelo', 'duels', 1, 'hunter', 'Vence a un cazador rival'),
  q('d-impecable', 'flawless', 2, 'heart', 'Gana 2 combates con el 90% de la vida o más'),
  q('d-emboscada', 'ambushes', 1, 'eye', 'Sobrevive a una emboscada', 2),
  q('d-grieta', 'raids', 1, 'portal', 'Cierra una incursión', 3),
  q('d-mazmorra', 'dungeons', 1, 'crown', 'Completa una mazmorra'),
  q('d-brecha', 'rifts', 1, 'portal', 'Cierra una brecha del mundo virtual'),
  q('d-unico', 'uniques', 1, 'eye', 'Vence a un monstruo único del mundo virtual', 4),
  q('d-fragua', 'upgrades', 2, 'hammer', 'Mejora 2 veces tu equipo en el herrero'),
  q('d-forja', 'forged', 1, 'hammer', 'Forja una pieza en el herrero', 3),
  q('d-pocion', 'potions', 2, 'potion', 'Bebe 2 pociones'),
  q('d-taberna', 'meals', 1, 'mug', 'Come en una taberna o una hoguera'),
  q('d-chatarra', 'dismantled', 3, 'gem', 'Desmonta 3 piezas'),
  q('d-monedas', 'gold', 300, 'coin', 'Reúne 300 de oro'),
  q('d-botin', 'pieces', 3, 'bag', 'Encuentra 3 piezas de equipo'),
  q('d-lobos', 'lobo', 2, 'skull', 'Vence a 2 lobos de niebla'),
  q('d-goblins', 'goblin', 2, 'skull', 'Vence a 2 goblins'),
  q('d-aranas', 'arana', 2, 'skull', 'Vence a 2 arañas de cristal', 5),
  q('d-golems', 'golem', 2, 'skull', 'Vence a 2 gólems', 8),
  q('d-orcos', 'orco', 2, 'skull', 'Vence a 2 orcos', 11),
  q('d-espectros', 'espectro', 2, 'skull', 'Vence a 2 espectros', 15),
];
export const WEEK_POOL: Quest[] = [
  q('s-camino', 'walk', 10000, 'walk', 'Camina 10 km'),
  q('s-travesia', 'walk', 20000, 'walk', 'Camina 20 km', 8),
  q('s-guerra', 'wins', 25, 'swords', 'Gana 25 combates'),
  q('s-caza', 'monsters', 35, 'skull', 'Vence a 35 monstruos', 4),
  q('s-jefes', 'bosses', 3, 'crown', 'Derriba a 3 jefes de incursión', 3),
  q('s-grietas', 'raids', 4, 'portal', 'Cierra 4 incursiones', 3),
  q('s-mazmorras', 'dungeons', 4, 'crown', 'Completa 4 mazmorras'),
  q('s-brechas', 'rifts', 5, 'portal', 'Cierra 5 brechas del mundo virtual'),
  q('s-rivales', 'duels', 4, 'hunter', 'Vence a 4 cazadores rivales'),
  q('s-cofres', 'chests', 15, 'chest', 'Abre 15 cofres'),
  q('s-intacto', 'flawless', 10, 'heart', 'Gana 10 combates con el 90% de la vida o más'),
  q('s-emboscadas', 'ambushes', 5, 'eye', 'Sobrevive a 5 emboscadas', 2),
  q('s-martillo', 'upgrades', 10, 'hammer', 'Mejora 10 veces tu equipo'),
  q('s-forja', 'forged', 4, 'hammer', 'Forja 4 piezas', 4),
  q('s-taberna', 'meals', 4, 'mug', 'Come 4 veces en tabernas u hogueras'),
  q('s-fortuna', 'gold', 2500, 'coin', 'Reúne 2.500 de oro'),
  q('s-coleccion', 'codex', 8, 'book', 'Añade 8 piezas nuevas al códice'),
  q('s-botin', 'pieces', 15, 'bag', 'Encuentra 15 piezas de equipo'),
  q('s-diarias', 'quests', 12, 'scroll', 'Cobra 12 misiones'),
];
const POOLS = {
  day: { list: DAY_POOL, picks: 5 },
  week: { list: WEEK_POOL, picks: 5 },
};
export type Board = keyof typeof POOLS;

export const dayId = (d = new Date()) => d.toLocaleDateString('sv');
export function weekId(d = new Date()) {
  const m = new Date(d);
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return dayId(m);
}

export function draw(board: Board, id: string, level: number): string[] {
  const rng = new Rng(hash(board + id));
  const { list, picks } = POOLS[board];
  const left = list.filter((x) => (x.min ?? 0) <= level);
  const out: Quest[] = [];
  // There is always one to do just by walking.
  const walks = left.filter((x) => x.metric === 'walk');
  out.push(rng.pick(walks));
  while (out.length < picks) {
    const free = left.filter((x) => out.every((o) => o.metric !== x.metric));
    if (!free.length) break;
    out.push(rng.pick(free));
  }
  return out.map((x) => x.id);
}
const fresh = (board: Board, id: string, s: Save, m: Round['base']): Round => ({
  id,
  picks: draw(board, id, s.level),
  base: m,
  claimed: [],
});

/** Opens the boards of a new day or week before anything else is counted. */
export function rolled(s: Save, now = new Date()): Save {
  const day = dayId(now);
  const week = weekId(now);
  const r = s.rounds;
  if (r?.day.id === day && r.week.id === week) return s;
  const newDay = r?.day.id !== day;
  const next = newDay ? { ...s, counts: { ...s.counts, days: (s.counts?.days ?? 0) + 1 } } : s;
  const m = measure(next);
  return {
    ...next,
    rounds: {
      day: r && !newDay ? r.day : fresh('day', day, s, m),
      week: r?.week.id === week ? r.week : fresh('week', week, s, m),
    },
  };
}

export interface Task extends Quest {
  value: number;
  done: boolean;
  claimed: boolean;
}
const task = (x: Quest, value: number, claimed: boolean): Task => ({
  ...x,
  value: Math.min(x.goal, Math.max(0, Math.floor(value))),
  done: value >= x.goal,
  claimed,
});
export const ALL = 'todas';
export function tasksOf(board: Board, s: Save, m = measure(s)): Task[] {
  const r = s.rounds?.[board];
  if (!r) return [];
  return r.picks.flatMap((id) => {
    const x = POOLS[board].list.find((e) => e.id === id);
    return x ? [task(x, m[x.metric] - (r.base[x.metric] ?? 0), r.claimed.includes(id))] : [];
  });
}

/* ---------- story ---------- */
export interface Chapter {
  name: string;
  kanji: string;
  text: string;
  end: string;
  quests: Quest[];
}
const step = (
  id: string,
  metric: Metric,
  goal: number,
  icon: string,
  label: string,
  note: string,
): Quest => ({ id: 'h-' + id, metric, goal, icon, label, note });

export const STORY: Chapter[] = [
  {
    name: 'La primera grieta',
    kanji: '起',
    text: 'Anoche se abrió una grieta al final de tu calle. El gremio te ha mandado una licencia de rango E, unas botas usadas y una nota: «Sal a mirar. No te hagas el héroe todavía».',
    end: 'La grieta se cierra. En el suelo queda una huella demasiado grande para ser de un lobo.',
    quests: [
      step('1a', 'walk', 500, 'walk', 'Camina 500 m', 'Empieza por reconocer tu barrio.'),
      step('1b', 'wins', 1, 'swords', 'Gana tu primer combate', 'Toca una presencia en el mapa.'),
      step('1c', 'chests', 1, 'chest', 'Abre un cofre', 'Alguien los dejó ahí para ti.'),
      step('1d', 'upgrades', 1, 'hammer', 'Mejora una pieza en el herrero', 'Pregunta por él.'),
      step('1e', 'lobo', 2, 'skull', 'Vence a 2 lobos de niebla', 'Bajan cuando refresca.'),
      step('1f', 'goblin', 2, 'skull', 'Vence a 2 goblins', 'Han robado la llave del gremio.'),
    ],
  },
  {
    name: 'Pasos en la niebla',
    kanji: '霧',
    text: 'Las huellas cruzan toda la ciudad y siempre terminan en un espejo roto. Otros cazadores también las siguen, y no todos quieren compartir la pista.',
    end: 'El último espejo no refleja tu cara, sino una sala enorme llena de hilos de cristal.',
    quests: [
      step('2a', 'walk', 5000, 'walk', 'Camina 5 km en total', 'Las huellas no se acaban nunca.'),
      step('2b', 'level', 5, 'up', 'Llega al nivel 5', 'El gremio empieza a hablar de ti.'),
      step('2c', 'duels', 1, 'hunter', 'Vence a un cazador rival', 'Tiene el mapa que necesitas.'),
      step('2d', 'ambushes', 1, 'eye', 'Sobrevive a una emboscada', 'Alguien sabe que miras.'),
      step('2e', 'raids', 1, 'portal', 'Cierra tu primera incursión', 'No irás solo.'),
      step('2f', 'meals', 1, 'mug', 'Come en una taberna', 'Allí se oye todo.'),
    ],
  },
  {
    name: 'La red de cristal',
    kanji: '網',
    text: 'Las grietas están cosidas entre sí. Alguien teje desde el otro lado, y cada hilo que cortas hace temblar el siguiente. Bajo la red, algo de piedra ha empezado a andar.',
    end: 'La red cae como lluvia de vidrio. Detrás había una puerta, y la guardaban unos orcos. ¿De quién?',
    quests: [
      step(
        '3a',
        'arana',
        6,
        'skull',
        'Vence a 6 arañas de cristal',
        'Corta los hilos por la base.',
      ),
      step('3b', 'golem', 5, 'skull', 'Vence a 5 gólems', 'Se han puesto en marcha a la vez.'),
      step('3c', 'level', 10, 'up', 'Llega al nivel 10', 'La red también se hace fuerte.'),
      step('3d', 'bosses', 3, 'crown', 'Derriba a 3 jefes', 'Cada uno sostiene un nudo.'),
      ARMS
        ? step(
            '3e',
            'infused',
            1,
            'flame',
            'Infunde un elemento a tu arma',
            'El acero solo no basta.',
          )
        : step(
            '3e',
            'forged',
            1,
            'hammer',
            'Forja una pieza de armadura',
            'El valor solo no basta.',
          ),
      step('3f', 'codex', 25, 'book', 'Registra 25 piezas en el códice', 'El saber también corta.'),
    ],
  },
  {
    name: 'El mercado de las sombras',
    kanji: '影',
    text: 'Hay cazadores que venden grietas al mejor postor. Se reúnen de noche, con máscaras, y pagan a los orcos para que nadie moleste. Esta noche vas a molestar.',
    end: 'La última máscara cae. Debajo está quien firmó tu licencia. «Yo solo compraba tiempo», dice. «Él ya ha despertado.»',
    quests: [
      step('4a', 'orco', 8, 'skull', 'Vence a 8 orcos', 'Son la seguridad del mercado.'),
      step('4b', 'duels', 8, 'hunter', 'Vence a 8 cazadores rivales', 'Máscara a máscara.'),
      step('4c', 'gold', 8000, 'coin', 'Reúne 8.000 de oro en total', 'La entrada no es barata.'),
      step('4d', 'raidRank', 3, 'portal', 'Cierra una incursión de rango C o más', 'La mercancía.'),
      step('4e', 'bestPlus', 5, 'hammer', 'Lleva una pieza hasta +5', 'Aquí te miran el equipo.'),
      step('4f', 'level', 16, 'up', 'Llega al nivel 16', 'Que te vean llegar.'),
    ],
  },
  {
    name: 'El trono hueco',
    kanji: '王',
    text: 'Un ejército de armaduras vacías ha tomado posiciones alrededor de un trono en el que no se sienta nadie. No atacan. Esperan una orden, y los espectros han empezado a llevarles mensajes.',
    end: 'El comandante se arrodilla y te tiende su espada. «Nosotros no guardábamos el trono. Guardábamos lo que hay debajo.»',
    quests: [
      step('5a', 'espectro', 10, 'skull', 'Vence a 10 espectros', 'Intercepta a los mensajeros.'),
      step('5b', 'caballero', 10, 'skull', 'Vence a 10 caballeros huecos', 'Rompe el cerco.'),
      step('5c', 'level', 25, 'up', 'Llega al nivel 25', 'El trono pesa.'),
      step('5d', 'raids', 25, 'portal', 'Cierra 25 incursiones en total', 'Una muralla cada vez.'),
      step(
        '5e',
        'flawless',
        40,
        'heart',
        'Gana 40 combates con el 90% de la vida o más',
        'Impecable.',
      ),
      step(
        '5f',
        'raidRank',
        4,
        'portal',
        'Cierra una incursión de rango B o más',
        'La sala del trono.',
      ),
    ],
  },
  {
    name: 'El último amanecer',
    kanji: '龍',
    text: 'Bajo el trono hay un ojo abierto. El dragón que hizo la primera grieta lleva siglos contando a los cazadores que se hacían fuertes, y por fin ha terminado de contar: solo faltabas tú.',
    end: 'Amanece sobre tu calle y no hay ninguna grieta. En el buzón, una licencia nueva: rango S. Y otra nota: «Ahora sí. Hazte el héroe».',
    quests: [
      step('6a', 'dragon', 12, 'skull', 'Vence a 12 dragones', 'Primero, a sus crías.'),
      step('6b', 'level', 40, 'up', 'Llega al nivel 40', 'Te está esperando.'),
      step('6c', 'legends', 3, 'star', 'Consigue 3 piezas de rango S', 'Nada menos le hará daño.'),
      step('6d', 'bestPlus', 9, 'hammer', 'Lleva una pieza hasta +9', 'La obra de tu herrero.'),
      step('6e', 'walk', 150000, 'walk', 'Camina 150 km en total', 'Mira todo lo que has andado.'),
      step('6f', 'raidRank', 5, 'portal', 'Cierra una incursión de rango A o más', 'La herida.'),
    ],
  },
];
/** The chapter being played; equals the number of chapters when all are finished. */
export function chapterNow(s: Save): number {
  const i = STORY.findIndex((c) => c.quests.some((x) => !s.story?.includes(x.id)));
  return i < 0 ? STORY.length : i;
}
export const chapterTasks = (i: number, s: Save, m = measure(s)): Task[] =>
  STORY[i].quests.map((x) => task(x, m[x.metric], !!s.story?.includes(x.id)));

/* ---------- achievements ---------- */
export interface Feat {
  id: string;
  name: string;
  icon: string;
  metric: Metric;
  goals: [number, number, number];
  /** Goal, with # in place of the number. */
  text: string;
  /** Worn under the name after the last tier. */
  title: string;
}
const f = (
  id: string,
  name: string,
  icon: string,
  metric: Metric,
  goals: [number, number, number],
  text: string,
  title: string,
): Feat => ({ id, name, icon, metric, goals, text, title });

/** Without weapons nobody can put an element in one. */
export const FEATS: Feat[] = [
  f('nivel', 'Despertar', 'up', 'level', [7, 22, 45], 'Llega al nivel #', 'Alma de monarca'),
  f(
    'torre',
    'Vértigo',
    'tower',
    'tower',
    [10, 30, 60],
    'Vence el piso # de la Torre',
    'Escalón del cielo',
  ),
  f(
    'trono',
    'Corona',
    'crown',
    'crown',
    [1, 10, 30],
    'Llega al nivel # de monarca',
    'Soberano absoluto',
  ),
  f('poder', 'Presión', 'bolt', 'power', [1000, 2500, 5000], 'Alcanza # de poder', 'Presencia S'),
  f('pasos', 'Trotamundos', 'walk', 'walk', [5e3, 5e4, 25e4], 'Camina # km', 'Pies de viento'),
  f('dias', 'Constancia', 'sun', 'days', [2, 14, 60], 'Juega # días', 'Voluntad de hierro'),
  f(
    'combates',
    'En guardia',
    'swords',
    'wins',
    [10, 100, 500],
    'Gana # combates',
    'Filo incansable',
  ),
  f(
    'caza',
    'Cacería',
    'skull',
    'monsters',
    [10, 100, 600],
    'Vence a # monstruos',
    'Azote de bestias',
  ),
  f('jefes', 'Regicidio', 'crown', 'bosses', [1, 15, 75], 'Derriba a # jefes', 'Verdugo de jefes'),
  f(
    'grietas',
    'Cicatriz',
    'portal',
    'raids',
    [1, 20, 100],
    'Cierra # incursiones',
    'Cierragrietas',
  ),
  f(
    'mazmorras',
    'Bajo tierra',
    'crown',
    'dungeons',
    [1, 15, 60],
    'Completa # mazmorras',
    'Señor de las profundidades',
  ),
  f(
    'brechas',
    'Costurero del cielo',
    'portal',
    'rifts',
    [1, 15, 60],
    'Cierra # brechas del mundo virtual',
    'Guardián de las brechas',
  ),
  f(
    'campamentos',
    'Sin invitación',
    'tent',
    'camps',
    [1, 12, 50],
    'Saquea # campamentos',
    'Terror de los campamentos',
  ),
  f(
    'espiritus',
    'Mil caras',
    'spirit',
    'spirits',
    [1, 3, 6],
    'Consigue # espíritus distintos',
    'El de las mil caras',
  ),
  f(
    'deseos',
    'Con los ojos cerrados',
    'wish',
    'wishes',
    [1, 50, 250],
    'Pide # deseos',
    'Amigo de las estrellas',
  ),
  f(
    'formas',
    'Otra piel',
    'spirit',
    'shifts',
    [3, 40, 200],
    'Transfórmate # veces',
    'Más que humano',
  ),
  f(
    'unicos',
    'Solo hay uno',
    'eye',
    'uniques',
    [1, 10, 40],
    'Vence a # monstruos únicos',
    'Cazador de leyendas',
  ),
  f(
    'rango',
    'Más adentro',
    'portal',
    'raidRank',
    [2, 4, 6],
    'Cierra una grieta de rango #',
    'Voz del abismo',
  ),
  f(
    'duelos',
    'Cara a cara',
    'hunter',
    'duels',
    [1, 15, 75],
    'Vence a # rivales',
    'Leyenda del duelo',
  ),
  f(
    'sustos',
    'Sexto sentido',
    'eye',
    'ambushes',
    [1, 20, 100],
    'Sobrevive a # emboscadas',
    'Nervios de acero',
  ),
  f(
    'intacto',
    'Sin un rasguño',
    'heart',
    'flawless',
    [3, 40, 200],
    'Gana # combates con el 90% de la vida',
    'Piel de luna',
  ),
  f('cofres', 'Buscatesoros', 'chest', 'chests', [3, 50, 250], 'Abre # cofres', 'Olfato de oro'),
  f('oro', 'Bolsa llena', 'coin', 'gold', [1e3, 2e4, 2e5], 'Reúne # de oro', 'Manos doradas'),
  f(
    'piezas',
    'Botín de guerra',
    'bag',
    'pieces',
    [10, 100, 500],
    'Encuentra # piezas',
    'Alma de urraca',
  ),
  f(
    'leyenda',
    'Leyendas vivas',
    'star',
    'legends',
    [1, 10, 40],
    'Consigue # piezas de rango S',
    'Sangre de leyenda',
  ),
  f(
    'codice',
    'Bibliófilo',
    'book',
    'codex',
    [15, 120, ARMS ? 400 : 300],
    'Registra # piezas en el códice',
    'Memoria del gremio',
  ),
  f(
    'bestiario',
    'Naturalista',
    'book',
    'bestiary',
    [4, 10, 16],
    'Vence a # criaturas distintas',
    'Pluma del bestiario',
  ),
  f(
    'forja',
    'Al rojo vivo',
    'hammer',
    'forged',
    [1, 20, 100],
    'Forja # piezas',
    'Corazón de fragua',
  ),
  f(
    'mejoras',
    'Un golpe más',
    'hammer',
    'upgrades',
    [3, 40, 200],
    'Mejora con éxito # veces',
    'Martillo eterno',
  ),
  f(
    'maximo',
    'Obra maestra',
    'gem',
    'bestPlus',
    [4, 7, 10],
    'Lleva una pieza a +#',
    'Perfección +10',
  ),
  f(
    'elementos',
    'Alquimia de acero',
    'flame',
    'infused',
    [1, 10, 40],
    'Infunde # elementos',
    'Alma elemental',
  ),
  f(
    'pociones',
    'Hasta la última gota',
    'potion',
    'potions',
    [3, 40, 200],
    'Bebe # pociones',
    'Sangre de alquimia',
  ),
  f(
    'taberna',
    'Otra ronda',
    'mug',
    'meals',
    [1, 15, 60],
    'Come # veces en la taberna',
    'Alma de taberna',
  ),
  f(
    'chatarra',
    'Nada se tira',
    'gem',
    'dismantled',
    [5, 60, 300],
    'Desmonta # piezas',
    'Rompehierros',
  ),
  f(
    'contratos',
    'Palabra cumplida',
    'scroll',
    'quests',
    [5, 60, 300],
    'Cobra # misiones',
    'Mano del gremio',
  ),
  f(
    'lobos',
    'Contra la niebla',
    'skull',
    'lobo',
    [5, 40, 150],
    'Vence a # lobos',
    'Colmillo de niebla',
  ),
  f(
    'goblins',
    'Lo mío es mío',
    'skull',
    'goblin',
    [5, 40, 150],
    'Vence a # goblins',
    'Terror de goblins',
  ),
  f('aranas', 'Hilo a hilo', 'skull', 'arana', [5, 40, 150], 'Vence a # arañas', 'Cortahilos'),
  f('golems', 'Picapedrero', 'skull', 'golem', [5, 40, 150], 'Vence a # gólems', 'Rompemontañas'),
  f('orcos', 'Saludo de guerra', 'skull', 'orco', [5, 40, 150], 'Vence a # orcos', 'Nudo de honor'),
  f(
    'espectros',
    'Descansa en paz',
    'skull',
    'espectro',
    [5, 40, 150],
    'Vence a # espectros',
    'Vela encendida',
  ),
  f(
    'caballeros',
    'Yelmo por yelmo',
    'skull',
    'caballero',
    [5, 40, 150],
    'Vence a # caballeros',
    'Trono vacío',
  ),
  f(
    'dragones',
    'Matadragones',
    'flame',
    'dragon',
    [5, 40, 150],
    'Vence a # dragones',
    'Fin de los dragones',
  ),
].filter((x) => ARMS || x.metric !== 'infused');
export const TIERS = [
  { name: 'bronce', color: '#e0955a' },
  { name: 'plata', color: '#cfdcf2' },
  { name: 'oro', color: '#ffc94a' },
];
const number = (x: Feat, n: number) =>
  x.metric === 'walk'
    ? (n / 1000).toLocaleString('es', { maximumFractionDigits: 1 })
    : x.metric === 'raidRank'
      ? ['E', 'D', 'C', 'B', 'A', 'S'][Math.max(0, n - 1)]
      : n.toLocaleString('es');

export const tierOf = (x: Feat, value: number) => x.goals.filter((g) => value >= g).length;
export interface FeatState extends Feat {
  /** Tiers reached and tiers already paid. */
  tier: number;
  paid: number;
  ready: boolean;
  goal: string;
  progress: string;
  ratio: number;
}
export function featsOf(s: Save, m = measure(s)): FeatState[] {
  return FEATS.map((x) => {
    const v = m[x.metric];
    const tier = tierOf(x, v);
    const paid = Math.min(s.feats?.[x.id] ?? 0, 3);
    // The card shows the tier waiting to be paid, or the next one to reach.
    const goal = x.goals[Math.min(2, paid)];
    return {
      ...x,
      tier,
      paid,
      ready: tier > paid,
      goal: x.text.replace('#', number(x, goal)),
      progress: v <= 0 ? '0' : number(x, Math.min(v, goal)),
      ratio: Math.min(1, v / goal),
    };
  });
}

/* ---------- codex ---------- */
/** Writes down pieces seen for the first time. */
export function noted(s: Save, items: (Item | undefined)[]): NonNullable<Save['codex']> {
  const now = s.codex ?? { items: [], kills: {} };
  const seen = new Set(now.items);
  for (const i of items) if (i) seen.add(itemKey(i, s.hero.cls));
  return seen.size === now.items.length ? now : { ...now, items: [...seen] };
}

/** Before, one was of a single class for ever: its choices are now those of that weapon. */
function armed(s: Save): Save {
  const { spec, loadout, ...next } = s as Save & { spec?: string; loadout?: string[] };
  const { cls } = s.hero;
  if (spec) next.specs = { [cls]: spec, ...next.specs };
  if (loadout) next.loadouts = { [cls]: loadout, ...next.loadouts };
  // The hand rules.
  const hand = s.equip.arma?.cls;
  if (hand && hand !== cls) next.hero = { ...s.hero, cls: hand };
  if (s.arsenal) return next;
  const all = [s.equip.arma, ...s.bag, ...(s.home?.store ?? []), ...(s.home?.stands ?? [])];
  const own = all.flatMap((i) => (i?.slot === 'arma' ? [i.cls ?? cls] : []));
  const rank = Math.max(0, (s.equip.arma?.rank ?? 0) - 1) as Item['rank'];
  const gift = arsenal(s.level, rank, own);
  return { ...next, arsenal: true, bag: [...s.bag, ...gift], codex: noted(next, gift) };
}

/** Fills in what saves made before the codex and the boards did not have. */
export function modernize(s: Save, now = new Date()): Save {
  const old = s.daily;
  const { daily: _, ...rest } = s;
  const owned = [...Object.values(s.equip), ...s.bag];
  // Early names did not agree in gender: "Botas gastado".
  const named = (i: Item): Item => ({
    ...i,
    name: itemName(i.slot, i.rank, i.variant, i.cls ?? s.hero.cls),
  });
  const { look } = s.hero;
  let next: Save = {
    ...rest,
    hero: { ...s.hero, look: { ...look, kit: piecesFor(look) } },
    codex: noted(s, owned),
    bag: s.bag.map(named),
    equip: Object.fromEntries(Object.entries(s.equip).map(([k, i]) => [k, named(i)])),
  };
  if (!s.counts)
    next.counts = {
      legends: owned.filter((i) => i?.rank === 5).length,
      bestPlus: Math.max(0, ...owned.map((i) => i?.plus ?? 0)),
    };
  next = rolled(armed(traded(next)), now);
  // What was already done today still counts today.
  if (!s.rounds && old?.date === dayId(now)) {
    const { day } = next.rounds!;
    const base = { ...day.base };
    for (const k of ['walk', 'wins', 'chests'] as const) base[k] = (base[k] ?? 0) - old[k];
    next.rounds = { ...next.rounds!, day: { ...day, base } };
  }
  return next;
}
