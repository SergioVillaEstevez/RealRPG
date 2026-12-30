import { MATS } from './craft';
import { canEnter } from './dungeon';
import { MatId, Rank, Save } from './models';
import { lostIn, REGIONS, TOWNS, UNIQUES } from './realm';
import { hash, Rng } from './rng';
import { SELF } from './specs';

/** The tale of the virtual world and the errands of its people. */
export type Goal =
  | { do: 'hablar'; who: string }
  | { do: 'matar'; rank: Rank; n: number }
  | { do: 'recoger'; mat: MatId; n: number }
  | { do: 'unico' | 'cerrar' | 'mirar' | 'ruina' | 'llegar'; id: number };
/** Something that has just happened. */
export type Deed =
  | { do: 'hablar'; who: string }
  | { do: 'matar'; rank: Rank; n: number }
  | { do: 'recoger'; mat: MatId; n: number }
  | { do: 'unico' | 'cerrar' | 'mirar' | 'ruina' | 'llegar'; id: number };
export const needOf = (g: Goal) => ('n' in g ? g.n : 1);
/** How much a deed counts towards a goal. */
export function counts(g: Goal, d: Deed): number {
  if (g.do !== d.do) return 0;
  if (g.do === 'hablar') return g.who === (d as typeof g).who ? 1 : 0;
  if (g.do === 'matar') return g.rank === (d as typeof g).rank ? (d as typeof g).n : 0;
  if (g.do === 'recoger') return g.mat === (d as typeof g).mat ? (d as typeof g).n : 0;
  return g.id === (d as typeof g).id ? 1 : 0;
}

export interface Step {
  chapter: number;
  text: string;
  goal: Goal;
  /** What is said when the goal is to talk. */
  lines?: string[];
  /** What one can answer after the last line, and what is said to that. */
  replies?: [string, string][];
  /** Least rank of the piece given at the end of the step. */
  gift?: number;
}
export const CHAPTERS = [
  'La puerta de Albor',
  'Huellas en la nieve',
  'Tambores en el cañón',
  'Los faroles de Candil',
  'La última cama',
  'El rey sin corona',
  'El cielo sigue abierto',
  'Los seis clavos',
  'La voz con tu cara',
  'El prado',
];
export const SIGNS = ['門', '雪', '鼓', '灯', '炎', '王', '空', '釘', '声', '扉'];
const say = (chapter: number, who: string, text: string, ...lines: string[]): Step => ({
  chapter,
  text,
  goal: { do: 'hablar', who },
  lines,
});
const kill = (chapter: number, id: number, gift?: number): Step => ({
  chapter,
  text: `Vence a ${UNIQUES[id].name}`,
  goal: { do: 'unico', id },
  gift,
});
/** The same words, with something to answer at the end. */
const asks = (s: Step, ...replies: [string, string][]): Step => ({ ...s, replies });
// New steps go at the end: saved games remember their place by its number.
export const TALE: Step[] = [
  say(
    0,
    'Capitana Ruth',
    'Habla con la Capitana Ruth en Ciudad de Albor',
    'Acabas de llegar, se te nota en los zapatos. No pregunto de dónde vienes, aquí nadie lo recuerda.',
    'Anoche se abrieron tres brechas más. Alguien las abre, y lo hace desde este lado.',
    'Demuéstrame que sabes usar eso que llevas. Tres monstruos de la pradera y hablamos.',
  ),
  {
    chapter: 0,
    text: 'Vence a 3 monstruos en la Pradera del Alba',
    goal: { do: 'matar', rank: 0, n: 3 },
  },
  {
    chapter: 0,
    text: 'Sube al mirador de la pradera',
    goal: { do: 'mirar', id: 0 },
  },
  {
    chapter: 0,
    text: 'Cierra una brecha de rango E',
    goal: { do: 'cerrar', id: 0 },
  },
  say(
    0,
    'Capitana Ruth',
    'Vuelve con la Capitana Ruth',
    'La has cerrado. ¿Viste algo dentro? ¿Una marca, como una corona partida?',
    'Mi hermano la llevaba tatuada. Entró en una brecha hace seis inviernos y no volvió.',
    'Habla con Tomé. Él también vio esa marca, en el lomo de un lobo.',
  ),
  say(
    0,
    'Abuelo Tomé',
    'Pregunta al Abuelo Tomé por la marca',
    'Colmillo Blanco no era malo. Yo le daba de comer. Un día volvió con esa corona quemada en el lomo.',
    'Desde entonces no reconoce a nadie. Haz lo que haya que hacer. Y si puedes, con cuidado.',
  ),
  {
    chapter: 0,
    text: 'Vence a Colmillo Blanco',
    goal: { do: 'unico', id: 0 },
    gift: 1,
  },
  say(
    1,
    'Abuelo Tomé',
    'Cuéntaselo al Abuelo Tomé',
    '¿Y se ha ido contigo? Entonces la marca se borra. Se puede borrar.',
    'Lleva la noticia al norte. En Villa Escarcha hay una monja que lleva años estudiando esas coronas.',
  ),
  { chapter: 1, text: 'Viaja hasta Villa Escarcha, al norte', goal: { do: 'llegar', id: 1 } },
  say(
    1,
    'Hermana Nieve',
    'Habla con la Hermana Nieve',
    'La corona partida. Es el sello de un rey que rompió la suya para no tener que entregarla.',
    'Cada bestia marcada le presta los ojos. Nos está mirando ahora mismo, desde el hielo.',
    'Ciégalo un poco. Cinco menos y podré leer los textos sin que me observe.',
  ),
  {
    chapter: 1,
    text: 'Vence a 5 monstruos en el Valle de Escarcha',
    goal: { do: 'matar', rank: 1, n: 5 },
  },
  {
    chapter: 1,
    text: 'Cierra una brecha de rango D',
    goal: { do: 'cerrar', id: 1 },
  },
  say(
    1,
    'Hermana Nieve',
    'Vuelve con la Hermana Nieve',
    'Ya lo he leído. La corona se rompió en trozos, y cada trozo tiene un guardián.',
    'El más ruidoso está al este, con los orcos. Pregunta por Zaira en Puerta Roja. Dile que voy detrás.',
  ),
  { chapter: 2, text: 'Viaja hasta Puerta Roja, al este', goal: { do: 'llegar', id: 2 } },
  say(
    2,
    'Exploradora Zaira',
    'Habla con la Exploradora Zaira',
    '¿Nieve viene andando? Entonces tenemos una semana antes de que llegue y se queje del calor.',
    'Grom lleva un trozo de corona colgado del cuello. Antes de ir a por él, pasa por las ruinas del cañón.',
    'Cuatro piedras y una tablilla. Tócalas en el orden que dice y se abre. Yo no tengo paciencia.',
  ),
  {
    chapter: 2,
    text: 'Resuelve la ruina del Cañón Rojo',
    goal: { do: 'ruina', id: 2 },
  },
  {
    chapter: 2,
    text: 'Vence a Grom Rompemontes',
    goal: { do: 'unico', id: 2 },
    gift: 2,
  },
  say(
    3,
    'Exploradora Zaira',
    'Enseña el trozo de corona a Zaira',
    'Pesa menos de lo que parece. Como si faltara algo dentro.',
    'En la marisma hay un pueblo de pescadores que enciende un farol por cada persona perdida.',
    'Hace un mes encendieron uno por el rey. ¿Quién llora a un rey sin corona? Averígualo.',
  ),
  { chapter: 3, text: 'Viaja hasta Candil, en la marisma', goal: { do: 'llegar', id: 4 } },
  say(
    3,
    'Madre Candil',
    'Habla con Madre Candil',
    'Lo encendí yo. Antes de ser rey fue mi hijo.',
    'Partió la corona para que nadie pudiera obligarle a abrir el cielo. Pero los trozos lo hacen solos.',
    'Tráeme flores de luna. Con ellas mi farol se ve incluso desde dentro del vacío.',
  ),
  {
    chapter: 3,
    text: 'Recoge 3 flores de luna',
    goal: { do: 'recoger', mat: 'flor', n: 3 },
  },
  {
    chapter: 3,
    text: 'Cierra una brecha de rango B',
    goal: { do: 'cerrar', id: 3 },
  },
  say(
    3,
    'Madre Candil',
    'Vuelve con Madre Candil',
    'Ahora arde bien. Si lo ve, sabrá que alguien va a buscarle.',
    'El último trozo se lo tragó un dragón. En Último Fuego hay un hombre encapuchado que lo vio.',
  ),
  { chapter: 4, text: 'Viaja hasta Último Fuego, al sur', goal: { do: 'llegar', id: 3 } },
  say(
    4,
    'El Encapuchado',
    'Habla con El Encapuchado',
    'Conozco esa cara de haber dormido poco. La tuya, digo. La mía no la enseño.',
    'Ignaroth se lo tragó hace seis inviernos. Yo estaba allí. Tenía que haberlo impedido.',
    'Cierra primero una de sus brechas o tendrá por dónde escapar.',
  ),
  {
    chapter: 4,
    text: 'Cierra una brecha de rango A',
    goal: { do: 'cerrar', id: 4 },
  },
  {
    chapter: 4,
    text: 'Vence a Ignaroth',
    goal: { do: 'unico', id: 4 },
    gift: 4,
  },
  say(
    5,
    'El Encapuchado',
    'Cuéntaselo a El Encapuchado',
    'Seis inviernos. Dile a Ruth que su hermano sigue siendo un cobarde, pero que está vivo.',
    'El Bastión es lo último que queda en pie en el Páramo. Pregunta por Iria. Y no mires mucho al cielo.',
  ),
  {
    chapter: 5,
    text: 'Viaja hasta el Bastión del Eclipse, en el Páramo',
    goal: { do: 'llegar', id: 5 },
  },
  say(
    5,
    'Centinela Iria',
    'Habla con la Centinela Iria',
    'Desde aquí se ve su trono. Lleva días de pie, mirando hacia la marisma. Hacia una luz.',
    'Todavía es él. Pero sus sombras no lo saben. Abre camino.',
  ),
  {
    chapter: 5,
    text: 'Vence a 6 monstruos en el Páramo del Vacío',
    goal: { do: 'matar', rank: 5, n: 6 },
  },
  {
    chapter: 5,
    text: 'Vence a El Rey sin Corona',
    goal: { do: 'unico', id: 5 },
    gift: 5,
  },
  say(
    5,
    'Madre Candil',
    'Lleva la noticia a Madre Candil',
    'Lo sé. Esta noche el farol se ha apagado solo, sin viento.',
    'No llores tú también. Cuelga el tuyo donde quieras: aquí ya tienes casa.',
    'Pero el cielo no se ha cerrado, ¿verdad? Vuelve a Albor. Ruth te estará buscando.',
  ),
  asks(
    say(
      6,
      'Capitana Ruth',
      'Vuelve a Albor y habla con la Capitana Ruth',
      'Mi hermano llegó de madrugada. Le di un puñetazo y después le di de cenar. Gracias.',
      'Pero mira arriba. El rey ya no está y el cielo sigue abierto.',
      'Y otra cosa. Anoche te saludé en la muralla y no contestaste. Tenías los ojos raros.',
    ),
    [
      'Anoche no estuve en la muralla',
      'Entonces tenemos un problema que anda por ahí con tu cara. Ve a ver a Nieve, rápido.',
    ],
    ['Sería el cansancio', 'Sería. Ve a ver a Nieve de todas formas. Y duerme con la luz puesta.'],
  ),
  asks(
    say(
      6,
      'Hermana Nieve',
      'Pregunta a la Hermana Nieve por qué el cielo sigue abierto',
      'Traduje mal una palabra. No era «corona». Era «quien la lleva».',
      'Cada cierto tiempo alguien despierta en el prado sin memoria y sin oficio. Los textos lo llaman el Vacante.',
      'El último fue el rey. Ahora eres tú. Por eso el poder despierta contigo, un golpe detrás de otro.',
      'Hay seis colosos que sujetan el cielo, uno en cada tierra. Alguien los está enfureciendo. Empieza por el más viejo.',
    ),
    [
      '¿Para qué sirve un Vacante?',
      'Para llenar un hueco. Todavía no sé cuál, y eso es lo que no me deja dormir.',
    ],
    [
      'Nadie me preguntó si quería',
      'Al rey tampoco. Dijo que no, y le costó la corona. Puedes decirlo tú también.',
    ],
  ),
  say(
    6,
    'Molinera Jimena',
    'Habla con la Molinera Jimena, en Molinos de Trigal',
    'El viejo jabalí nunca había bajado al trigo. Ahora se golpea la cabeza contra el suelo, siempre en el mismo sitio.',
    'Es como si quisiera arrancarse algo. Acaba con eso, por favor.',
  ),
  kill(6, 6, 3),
  say(
    7,
    'Guía Sorel',
    'Habla con el Guía Sorel, en Abrigo del Glaciar',
    'Cuando cayó el jabalí, el hielo dejó de crujir. Es la primera vez que lo oigo callado.',
    'Llevaba un clavo bajo la piel, ¿verdad? Grande como una puerta. La sierpe tiene otro en la garganta.',
    'La gente dice que Nívea canta. No canta. Se queja.',
  ),
  kill(7, 7),
  say(
    7,
    'Curtidor Rasil',
    'Habla con el Curtidor Rasil, en Mercado del Cobre',
    'Asterión perdió su laberinto el día que le pusieron el clavo. Desde entonces da vueltas en campo abierto.',
    'Se le ve cansado. Que la última vuelta la dé contigo.',
  ),
  kill(7, 8, 4),
  say(
    7,
    'Raicera Nuna',
    'Habla con la Raicera Nuna, en Raíz Honda',
    'Raízmadre fue árbol antes que clavo. Le dio sombra a mi abuela.',
    'No la odies mientras lo haces. Ella lo nota.',
  ),
  kill(7, 9),
  asks(
    say(
      7,
      'Madre Candil',
      'Habla con Madre Candil',
      'Cuatro clavos fuera, y se me han apagado cuatro faroles. Vuelven a casa.',
      'En cada clavo había alguien cosido. Los estás soltando, y a quien los cosió no le gusta.',
      'Por eso me extrañó que vinieras anoche a pedirme que parara.',
    ),
    ['Yo no vine anoche', 'Ya lo sé, criatura. Tú te limpias las botas antes de entrar.'],
    [
      '¿Qué te dije exactamente?',
      'Que el cielo se iba a caer. Era tu voz, pero no respiraba entre palabra y palabra.',
    ],
  ),
  say(
    8,
    'Veterano Cinco',
    'Habla con el Veterano Cinco, en Forja Cenicienta',
    'Te vi ayer al lado de Sol Caído. Le hablabas al oído y el pájaro ardía más.',
    'Si no eras tú, corre a pararlo. Si eras tú, corre más.',
  ),
  kill(8, 10, 5),
  asks(
    say(
      8,
      'Niña Eco',
      'Habla con la Niña Eco, en Santuario del Velo',
      'La voz del Páramo sabe mi nombre. Antes no tenía cara. Ahora tiene la tuya.',
      'Dice que el quinto clavo le ha dolido. Y que el sexto es su puño.',
    ),
    ['¿Es un monstruo?', 'No. Está sola desde hace muchísimo. Pero hace cosas de monstruo.'],
    ['¿Qué más dice?', 'Que ojalá hubieras tardado un poco más. Le gustaba oírte dormir.'],
  ),
  kill(8, 11, 5),
  say(
    8,
    'El Encapuchado',
    'Habla con El Encapuchado, en Último Fuego',
    'He vuelto a por mis cosas. Me llamo Elías. Mi hermana dice que un hombre con nombre no necesita capucha.',
    'La noche que huí, el rey me contó algo. Todos los Vacantes despertaron en el mismo prado, al sur de Albor.',
    'La voz también empezó allí. Vuelve donde empezaste. Y no la dejes hablar demasiado.',
  ),
  kill(9, SELF, 5),
  say(
    9,
    'Capitana Ruth',
    'Vuelve a Albor y cuéntaselo a la Capitana Ruth',
    'Seis inviernos vigilando esta puerta, y hoy la guardia se ha dormido de puro aburrimiento.',
    'Está llegando gente por el camino del sur. Preguntan en qué año estamos. Les he puesto un plato y ya haremos cuentas.',
    'Quédate, vete, vuelve. La puerta de Albor no se cierra para ti.',
  ),
];
/** Whether the one with the face of the player is waiting: only then can it be seen. */
export const facing = (s: Pick<Save, 'tale'>): boolean => {
  const g = TALE[taleOf(s).step]?.goal;
  return g?.do === 'unico' && g.id === SELF;
};
export const taleOf = (s: Pick<Save, 'tale'>) => s.tale ?? { step: 0, n: 0 };
export const stepOf = (s: Pick<Save, 'tale'>): Step | undefined => TALE[taleOf(s).step];

/* ---------- errands ---------- */
export const PEOPLE = TOWNS.flatMap((t, town) =>
  t.folk.map((f) => ({ name: f.name, town, rank: t.rank, x: f.x, z: f.z })),
);
export interface Errand {
  id: string;
  who: string;
  rank: Rank;
  kind: 'cazar' | 'recoger' | 'llevar' | 'buscar';
  goal: Goal;
  text: string;
  ask: string;
  thanks: string;
}
const LOST = ['Nico', 'Alba', 'Teo', 'Irune', 'Bruno', 'Vera', 'Lía', 'Hugo'];
export const errandDay = (d = new Date()) =>
  d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const known = new Map<number, Errand[]>();
/** What people need today. About two in three ask for something. */
export function errandsOn(day: number): Errand[] {
  const old = known.get(day);
  if (old) return old;
  const list = PEOPLE.flatMap((p, i): Errand[] => {
    const rng = new Rng(hash(`e,${day},${p.name}`));
    if (rng.next() > 0.68) return [];
    const base = { id: `e${i}`, who: p.name, rank: p.rank };
    const land = REGIONS[p.rank].name;
    const kind = rng.pick(['cazar', 'recoger', 'llevar', 'buscar'] as const);
    if (kind === 'cazar') {
      const n = rng.int(3, 5);
      return [
        {
          ...base,
          kind,
          goal: { do: 'matar', rank: p.rank, n },
          text: `Vence a ${n} monstruos en ${land}`,
          ask: `Anoche rondaron la muralla otra vez. Si ves monstruos por ${land}, que sean ${n} menos.`,
          thanks: 'Esta noche dormimos. Toma, te lo has ganado.',
        },
      ];
    }
    if (kind === 'recoger') {
      const mat = rng.pick(['hierba', 'hierro', 'pez'] as const);
      const n = mat === 'pez' ? 2 : rng.int(3, 5);
      return [
        {
          ...base,
          kind,
          goal: { do: 'recoger', mat, n },
          text: `Recoge ${n} de ${MATS[mat].name.toLowerCase()}`,
          ask: `Me hace falta ${MATS[mat].name.toLowerCase()}, con ${n} me apaño. Quédate lo que recojas, yo solo quiero saber dónde hay.`,
          thanks: 'Justo lo que necesitaba saber. Esto es para ti.',
        },
      ];
    }
    if (kind === 'llevar') {
      const to = rng.pick(PEOPLE.filter((q) => q.town !== p.town && q.rank <= p.rank + 1));
      return [
        {
          ...base,
          kind,
          goal: { do: 'hablar', who: to.name },
          text: `Lleva el paquete a ${to.name}, en ${TOWNS[to.town].name}`,
          ask: `¿Pasas por ${TOWNS[to.town].name}? Dale este paquete a ${to.name}. No lo agites.`,
          thanks: '¿Para mí? Ya creía que no llegaba. Espera, que esto no se paga solo.',
        },
      ];
    }
    const name = rng.pick(LOST);
    return [
      {
        ...base,
        kind,
        goal: { do: 'hablar', who: name },
        text: `Busca a ${name} en ${land}`,
        ask: `${name} salió esta mañana y no ha vuelto. Tiene que estar en ${land}. ¿Echas un vistazo?`,
        thanks: `${name} acaba de entrar por la puerta. No sé cómo darte las gracias. Bueno, sí.`,
      },
    ];
  });
  // Two lost people with one name would be confusing.
  const seen = new Set<string>();
  const out = list.filter((e) => {
    if (e.kind !== 'buscar') return true;
    const n = (e.goal as { who: string }).who;
    return !seen.has(n) && !!seen.add(n);
  });
  known.clear();
  known.set(day, out);
  return out;
}
export const lostSpot = (e: Errand, day: number) => lostIn(e.rank, day);
/** -1 paid, undefined not taken yet. */
export const doneOf = (s: Pick<Save, 'errands'>, id: string, day: number) =>
  s.errands?.day === day ? s.errands.list[id] : undefined;

export type Chat =
  | {
      kind: 'cuento' | 'paga' | 'hallado';
      lines: string[];
      errand?: Errand;
      replies?: Step['replies'];
    }
  | { kind: 'pide'; lines: string[]; errand: Errand }
  | { kind: 'nada'; lines: string[] };
/** What someone has to say now. */
export function chatWith(s: Save, who: string, usual: string[], day = errandDay()): Chat {
  const step = stepOf(s);
  if (step?.goal.do === 'hablar' && step.goal.who === who)
    return { kind: 'cuento', lines: step.lines!, replies: step.replies };
  const mine = errandsOn(day).map((e) => ({ e, n: doneOf(s, e.id, day) }));
  for (const { e, n } of mine) {
    if (n === undefined || n < 0) continue;
    const there = e.goal.do === 'hablar' && e.goal.who === who;
    if (there && e.kind === 'llevar') return { kind: 'paga', lines: [e.thanks], errand: e };
    if (there && !n)
      return {
        kind: 'hallado',
        lines: [
          `¿Te manda ${e.who}? Menos mal. Seguí una luz y ya no supe volver.`,
          'Voy para allá. Gracias.',
        ],
        errand: e,
      };
    if (e.who === who && e.kind !== 'llevar' && n >= needOf(e.goal))
      return { kind: 'paga', lines: [e.thanks], errand: e };
  }
  const open = mine.find(({ e, n }) => e.who === who && n === undefined);
  if (open && canEnter(open.e.rank, s.level))
    return { kind: 'pide', lines: [open.e.ask], errand: open.e };
  return { kind: 'nada', lines: usual };
}
/** Notes what has been done, in the tale and in the errands taken. */
export function advance(
  s: Save,
  d: Deed,
  day = errandDay(),
): { save: Partial<Save>; steps: Step[]; ready: Errand[] } {
  const steps: Step[] = [];
  const ready: Errand[] = [];
  const save: Partial<Save> = {};
  const step = stepOf(s);
  const k = step ? counts(step.goal, d) : 0;
  if (step && k) {
    const now = taleOf(s);
    const n = now.n + k;
    const done = n >= needOf(step.goal);
    save.tale = done ? { step: now.step + 1, n: 0 } : { step: now.step, n };
    if (done) steps.push(step);
  }
  if (s.errands?.day === day) {
    const list = { ...s.errands.list };
    for (const e of errandsOn(day)) {
      const n = list[e.id];
      const q = n >= 0 ? counts(e.goal, d) : 0;
      if (!q || n >= needOf(e.goal)) continue;
      list[e.id] = Math.min(needOf(e.goal), n + q);
      if (list[e.id] === needOf(e.goal) && e.kind !== 'llevar') ready.push(e);
    }
    save.errands = { day, list };
  }
  return { save, steps, ready };
}

/* ---------- riddles and the diary ---------- */
/** 0 sun, 1 moon, 2 snow, 3 flame: the order each ruin asks for, and how it says it. */
export const RIDDLES: { order: number[]; text: string }[] = [
  {
    order: [0, 3, 1, 2],
    text: 'El sol abre el día. La llama lo alarga. La luna lo cierra y la nieve lo tapa.',
  },
  {
    order: [2, 0, 1, 3],
    text: 'Primero cayó la nieve. Después salió el sol, y la luna detrás de él. El fuego llegó tarde.',
  },
  {
    order: [1, 2, 3, 0],
    text: 'El último en irse es el sol. Justo antes, el fuego. La nieve no fue la primera.',
  },
  {
    order: [0, 3, 2, 1],
    text: 'El sol va el primero. La llama no quiere estar en un extremo ni entre la nieve y la luna. La luna mira a la nieve desde atrás.',
  },
  {
    order: [3, 0, 2, 1],
    text: 'El fuego manda. El sol y la luna no se tocan. La luna espera al final.',
  },
  { order: [2, 1, 3, 0], text: 'Haz al revés lo que pide la ruina de la Pradera del Alba.' },
];
/** Written by whoever came here first. */
export const DIARY: { title: string; text: string }[] = [
  {
    title: 'Día 1',
    text: 'He despertado en un prado que no conozco. Hay una ciudad cerca. Las puertas están abiertas y nadie pregunta mi nombre. Mejor, porque no lo sé.',
  },
  {
    title: 'Día 9',
    text: 'Un cachorro blanco me sigue a todas partes. Le doy la mitad de mi pan. Él me da la mitad de sus conejos. Salgo ganando.',
  },
  {
    title: 'Día 40',
    text: 'En el norte el hielo suena por la noche, como si alguien caminara por debajo. He dejado de dormir de cara al suelo.',
  },
  {
    title: 'Día 63',
    text: 'La monja dice que el cielo tiene costuras. Le he preguntado quién lo cosió. Me ha mirado como si tuviera que saberlo yo.',
  },
  {
    title: 'Día 101',
    text: 'Los orcos no son salvajes. Tocan el tambor para que algo no se despierte. Hoy han perdido el compás.',
  },
  {
    title: 'Día 120',
    text: 'Me han dado una corona. Nadie me la ha puesto: ya la llevaba cuando me miré en el agua. Pesa cuando miento.',
  },
  {
    title: 'Día 188',
    text: 'He vuelto a la marisma. Ella me ha reconocido antes que yo. Hemos cenado pescado y no hemos hablado del cielo.',
  },
  {
    title: 'Día 190',
    text: 'La corona quiere abrir. No sé decirlo de otra manera. Cuando duermo, mis manos dibujan puertas.',
  },
  {
    title: 'Día 233',
    text: 'He pedido a un dragón que se trague un trozo. Ha aceptado. Creo que le daba pena.',
  },
  {
    title: 'Día 240',
    text: 'Un soldado me ha visto hacerlo. Le he dicho que corriera y ha corrido. Espero que no se lo reproche.',
  },
  {
    title: 'Día 300',
    text: 'Ya no queda corona y sigue abriéndose. Entonces no era la corona. Entonces era yo.',
  },
  {
    title: 'Sin fecha',
    text: 'Si lees esto, tú también despertaste en el prado. El siguiente que oiga las puertas serás tú. No las abras solo. Cuida de mi lobo.',
  },
];
