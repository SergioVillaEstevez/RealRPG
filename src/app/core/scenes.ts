import { Save } from './models';
import { CHAPTERS, TALE, taleOf } from './tales';

/** The places where the scenes of the tale happen; art/diorama.ts builds them. */
export type Place =
  | 'calle'
  | 'grieta'
  | 'prado'
  | 'nieve'
  | 'canon'
  | 'faroles'
  | 'dragon'
  | 'rey'
  | 'cielo'
  | 'colosos'
  | 'doble'
  | 'cara'
  | 'vieja'
  | 'puerta'
  | 'cosido'
  | 'vuelta';
export interface Shot {
  at: Place;
  /** Which of the views of that place. */
  view?: number;
  who?: string;
  text: string;
  /** How it comes in. */
  hit?: 'tinta' | 'luz' | 'golpe';
}
export interface Scene {
  id: string;
  /** Opens with the title of this chapter. */
  chapter?: number;
  name: string;
  shots: Shot[];
  /** A decision at the end, and the scene each answer leads to. */
  ask?: { text: string; options: { text: string; to: string }[] };
}
const KING = 'El Rey sin Corona';
const FIRST = 'El Primero';
const LAST: Shot = {
  at: 'calle',
  view: 2,
  text: 'Al final de tu calle, la grieta sigue ahí. Puedes ir y venir cuando quieras. En casa solo ha pasado un minuto.',
};

export const SCENES: Scene[] = [
  {
    id: 'prologo',
    name: 'La grieta de tu calle',
    shots: [
      { at: 'calle', text: 'Esta noche se ha abierto una grieta al final de tu calle.' },
      {
        at: 'calle',
        view: 1,
        text: 'No hace ruido. Los perros no ladran. Nadie más se ha parado a mirarla.',
      },
      { at: 'grieta', text: 'Del otro lado alguien dice tu nombre. Lo dice con tu propia voz.' },
      { at: 'grieta', view: 1, hit: 'tinta', text: 'Das un paso. Solo uno.' },
      {
        at: 'prado',
        hit: 'luz',
        text: 'Despiertas en un prado. A tu alrededor, clavadas en la hierba, hay espadas de otros. Ninguna te hace falta: cierras los puños y algo dentro contesta.',
      },
      {
        at: 'prado',
        view: 1,
        text: 'Al fondo hay una ciudad con las puertas abiertas. Y arriba, el cielo está cosido.',
      },
    ],
  },
  {
    id: 'c0',
    chapter: 0,
    name: CHAPTERS[0],
    shots: [
      {
        at: 'prado',
        view: 2,
        text: 'En Albor nadie pregunta de dónde vienes. Preguntan cuánto aguantas.',
      },
    ],
  },
  {
    id: 'c1',
    chapter: 1,
    name: CHAPTERS[1],
    shots: [
      {
        at: 'nieve',
        text: 'La marca del lobo se borró como ceniza mojada. Debajo no había herida. Había un ojo cerrado.',
      },
      {
        at: 'nieve',
        view: 1,
        text: 'Al norte, una monja lleva seis inviernos copiando la misma palabra.',
      },
    ],
  },
  {
    id: 'c2',
    chapter: 2,
    name: CHAPTERS[2],
    shots: [
      { at: 'canon', text: 'En el cañón los tambores no paran ni de noche.' },
      {
        at: 'canon',
        view: 1,
        text: 'No es música de guerra. Es una nana. Los orcos llevan años intentando que algo no despierte.',
      },
    ],
  },
  {
    id: 'c3',
    chapter: 3,
    name: CHAPTERS[3],
    shots: [
      { at: 'faroles', text: 'En la marisma encienden un farol por cada persona que se pierde.' },
      {
        at: 'faroles',
        view: 1,
        text: 'Hay uno más grande que los demás. Nadie quiere decir por quién arde.',
      },
    ],
  },
  {
    id: 'c4',
    chapter: 4,
    name: CHAPTERS[4],
    shots: [
      {
        at: 'dragon',
        text: 'Más al sur de Último Fuego ya no hay camas, ni caminos, ni quien los haga.',
      },
      {
        at: 'dragon',
        view: 1,
        hit: 'golpe',
        text: 'Un dragón se despierta con un trozo de corona en el estómago. Llevaba años soñando con puertas.',
      },
    ],
  },
  {
    id: 'c5',
    chapter: 5,
    name: CHAPTERS[5],
    shots: [
      { at: 'rey', text: 'En el Páramo hay un trono, y nadie se sienta en él.' },
      {
        at: 'rey',
        view: 1,
        text: 'El rey lleva días de pie, de espaldas a su ejército, mirando una luz muy lejana.',
      },
    ],
  },
  {
    id: 'rey',
    name: 'Lo que dijo el rey',
    shots: [
      {
        at: 'rey',
        view: 2,
        hit: 'golpe',
        text: 'El rey baja la espada. Por primera vez en seis inviernos no oye las puertas.',
      },
      {
        at: 'rey',
        view: 3,
        who: KING,
        text: 'No era la corona. Era yo. Y ahora que me callo, las oyes tú.',
      },
      {
        at: 'rey',
        view: 3,
        who: KING,
        text: 'No les contestes. Y si algún día te hablan con tu voz, no te fíes de ella.',
      },
      { at: 'faroles', view: 1, hit: 'luz', text: 'En la marisma, un farol se apaga sin viento.' },
    ],
  },
  {
    id: 'c6',
    chapter: 6,
    name: CHAPTERS[6],
    shots: [
      { at: 'cielo', text: 'El rey ha muerto. Las brechas, no.' },
      {
        at: 'cielo',
        view: 1,
        text: 'Esta mañana encontraron una abierta junto a la cama donde dormías. Por dentro, las sábanas estaban calientes.',
      },
    ],
  },
  {
    id: 'c7',
    chapter: 7,
    name: CHAPTERS[7],
    shots: [
      { at: 'colosos', text: 'Hace mucho, alguien clavó el cielo a la tierra con seis colosos.' },
      { at: 'colosos', view: 1, text: 'Nadie les preguntó si dolía.' },
    ],
  },
  {
    id: 'c8',
    chapter: 8,
    name: CHAPTERS[8],
    shots: [
      { at: 'doble', text: 'Anoche te vieron en tres pueblos distintos, a la misma hora.' },
      { at: 'cara', hit: 'tinta', text: 'En ninguno eras tú.' },
    ],
  },
  {
    id: 'c9',
    chapter: 9,
    name: CHAPTERS[9],
    shots: [
      {
        at: 'prado',
        view: 1,
        text: 'Todos los que oyeron las puertas empezaron igual. Un prado, una mañana, las manos vacías.',
      },
      { at: 'doble', view: 1, text: 'Vuelves al tuyo. Ya hay alguien esperándote.' },
    ],
  },
  {
    id: 'final',
    name: 'La puerta grande',
    shots: [
      {
        at: 'vieja',
        hit: 'golpe',
        text: 'Tu reflejo se queda quieto. Se le borra tu cara, y debajo hay otra, y otra. La última es muy vieja.',
      },
      {
        at: 'vieja',
        view: 1,
        who: FIRST,
        text: 'Yo fui el primero que despertó aquí. Vi el cielo abierto, tuve miedo y lo cosí.',
      },
      {
        at: 'vieja',
        view: 1,
        who: FIRST,
        text: 'Cada puntada era una persona. Un Vacante detrás de otro. El rey dijo que no. Tú también.',
      },
      {
        at: 'puerta',
        hit: 'luz',
        text: 'A su espalda está la puerta grande. Al otro lado no hay monstruos. Está toda la gente que se perdió.',
      },
      { at: 'puerta', view: 1, text: 'La aguja está en tu mano.' },
    ],
    ask: {
      text: '¿Qué haces con la puerta?',
      options: [
        { text: 'Sacarlos a todos y cerrarla', to: 'coser' },
        { text: 'Dejarla abierta para siempre', to: 'abrir' },
      ],
    },
  },
  {
    id: 'coser',
    name: 'Final: la última puntada',
    shots: [
      {
        at: 'vuelta',
        text: 'Esperas a que salga el último. Tardan toda la noche. Algunos traen un farol.',
      },
      {
        at: 'cosido',
        hit: 'luz',
        text: 'Luego das una sola puntada, con tu propio hilo. No hace falta nadie más.',
      },
      {
        at: 'cosido',
        view: 1,
        text: 'La costura se nota. Quedan brechas pequeñas, como goteras. Para eso estás tú.',
      },
      LAST,
    ],
  },
  {
    id: 'abrir',
    name: 'Final: la puerta abierta',
    shots: [
      {
        at: 'vuelta',
        hit: 'luz',
        text: 'Cortas el hilo. El cielo se abre despacio, como una ventana atascada.',
      },
      {
        at: 'vuelta',
        view: 1,
        text: 'Salen de uno en uno. Nadie pregunta cuántos inviernos han pasado.',
      },
      {
        at: 'puerta',
        view: 1,
        text: 'También entrarán monstruos. Lo sabes. Por eso no bajas los puños.',
      },
      LAST,
    ],
  },
];
export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);

const first = (chapter: number) => TALE.findIndex((s) => s.chapter === chapter);
/** The step of the tale before which each scene is seen. */
const WHEN: Record<string, number> = {
  prologo: 0,
  ...Object.fromEntries(CHAPTERS.map((_, i) => ['c' + i, first(i)])),
  rey: first(6) - 1,
  final: TALE.length - 1,
};
export const sawOf = (s: Pick<Save, 'finds'>, id: string) => !!s.finds?.includes('h:' + id);
/** The scene to be seen now, if any. Those of steps already past are not brought back. */
export function sceneNow(s: Pick<Save, 'finds' | 'tale'>): string | undefined {
  const { step, n } = taleOf(s);
  if (n) return undefined;
  return SCENES.find((x) => WHEN[x.id] === step && !sawOf(s, x.id))?.id;
}
/** Those that can be seen again: the ones behind, and of the endings only the one chosen. */
export function album(s: Pick<Save, 'finds' | 'tale'>): Scene[] {
  const { step } = taleOf(s);
  return SCENES.filter((x) => (x.id in WHEN ? WHEN[x.id] < step : false) || sawOf(s, x.id));
}
