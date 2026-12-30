import { MONSTERS } from './data';
import { TALES } from './lore';
import { MatId, MonsterId, Rank } from './models';
import { At, Ground, House, HouseKind, sites, TOWNS } from './realm';
import { hash, Rng } from './rng';

/** The house one is in, and where one was standing. */
export interface Visit {
  town: number;
  house: number;
  at?: At & { face: number };
}
export type Room = Exclude<
  HouseKind,
  'puesto' | 'pozo' | 'arbol' | 'fuente' | 'jardin' | 'casona' | 'palacio'
>;
/** Houses whose rooms are like those of another. */
const ALIKE: Partial<Record<HouseKind, Room>> = { casona: 'casa', palacio: 'mansion' };
/** Half sizes of what stands on the floor; without them, it is not in the way. */
const PIECES = {
  mesa: [0.62, 0.62],
  tablon: [1.6, 0.5],
  taburete: [0, 0],
  silla: [0, 0],
  barra: [2.2, 0.36],
  mostrador: [1.5, 0.36],
  estante: [1, 0.26],
  libros: [1, 0.26],
  frascos: [1, 0.26],
  cama: [0.72, 1.15],
  hogar: [0.95, 0.45],
  barril: [0.36, 0.36],
  caja: [0.45, 0.45],
  cajas: [0.9, 0.5],
  sacos: [0.65, 0.45],
  arcon: [0.52, 0.32],
  alfombra: [0, 0],
  paso: [0, 0],
  yunque: [0.42, 0.3],
  fragua: [1.2, 0.75],
  armero: [0.95, 0.25],
  maniqui: [0.32, 0.32],
  pila: [0.45, 0.45],
  caldero: [0.62, 0.62],
  planta: [0.3, 0.3],
  altar: [1.1, 0.5],
  banco: [1.35, 0.26],
  columna: [0.36, 0.36],
  velas: [0.22, 0.22],
  telescopio: [0.5, 0.5],
  atril: [0.3, 0.26],
  caracol: [1.05, 1.05],
  escritorio: [0.95, 0.45],
  sofa: [1, 0.42],
  piano: [0.95, 0.5],
  globo: [0.34, 0.34],
  estatua: [0.42, 0.42],
  muela: [1.25, 1.25],
  tablero: [1.1, 0.14],
  mapa: [1.5, 0.85],
  // Only in one's own house.
  repisa: [3.1, 0.28],
  // On the walls.
  marcos: [0, 0],
  ventana: [0, 0],
  vidriera: [0, 0],
  cuadro: [0, 0],
  bandera: [0, 0],
  farol: [0, 0],
} satisfies Record<string, [number, number]>;
export type PieceKind = keyof typeof PIECES;
export interface Piece extends At {
  k: PieceKind;
  /** Quarters of a turn. */
  t: number;
  seed: number;
}
/** What can only be done at home, and what can be done with it while it is not. */
export type OwnSpot = 'pared' | 'baul' | 'comprar';
export type SpotKind =
  'tienda' | 'dormir' | 'buscar' | 'leer' | 'rezar' | 'tablon' | 'mirar' | OwnSpot;
export interface Spot extends At {
  kind: SpotKind;
  /** What it is, to say what has been found in it. */
  name: string;
  /** Number of what can be searched. */
  n: number;
}
export interface Dweller extends At {
  name: string;
  body: 'a' | 'b';
  face: number;
  lines: string[];
}
export interface Interior {
  kind: Room;
  title: string;
  /** Whole width and depth. The door is in the middle of the front. */
  w: number;
  d: number;
  pieces: Piece[];
  spots: Spot[];
  people: Dweller[];
  start: At;
  seed: number;
}

/** What each piece is good for, and how it is called. */
const USES: Partial<Record<PieceKind, [SpotKind, string]>> = {
  barra: ['tienda', 'la barra'],
  mostrador: ['tienda', 'el mostrador'],
  cama: ['dormir', 'la cama'],
  barril: ['buscar', 'el barril'],
  caja: ['buscar', 'la caja'],
  cajas: ['buscar', 'las cajas'],
  sacos: ['buscar', 'los sacos'],
  arcon: ['buscar', 'el arcón'],
  escritorio: ['buscar', 'el escritorio'],
  libros: ['leer', 'la estantería'],
  atril: ['leer', 'el atril'],
  altar: ['rezar', 'el altar'],
  tablero: ['tablon', 'el tablón'],
  telescopio: ['mirar', 'el telescopio'],
};
const OWN: typeof USES = {
  marcos: ['pared', 'la pared'],
  arcon: ['baul', 'el baúl'],
};
type Row = [PieceKind, number, number, number?];
/** Width, depth and what there is in each kind of house. Several, where there are many alike. */
const PLANS: Record<
  Room,
  { title: string; w: number; d: number; rows: Row[]; at: [number, number, number][] }[]
> = {
  taberna: [
    {
      ...{ title: 'Taberna', w: 13, d: 10 },
      rows: [
        ['barra', -3, -2.4],
        ['estante', -4.1, -4.6],
        ['estante', -1.9, -4.6],
        ['hogar', 3.2, -4.5],
        ['alfombra', 3.2, -2.2],
        ['mesa', 3.2, -1.7],
        ['mesa', -4, 1.3],
        ['mesa', 3.9, 1.9],
        ['mesa', 0, -0.4],
        ...stools(3.2, -1.7),
        ...stools(-4, 1.3),
        ...stools(3.9, 1.9),
        ...stools(0, -0.4),
        ['barril', 5.8, -4.2],
        ['barril', 5.9, -3.3],
        ['sacos', -5.6, 3.9],
        ['cuadro', 0.4, -5],
        ['farol', -5.6, -5],
        ['farol', 1.4, -5],
        ['farol', 5, -5],
        ['ventana', -6.5, 0.4, 1],
        ['ventana', 6.5, 0.2, 3],
        ['bandera', -3, -5],
      ],
      at: [
        [-3, -3.4, 0],
        [4.5, -1.5, -1.4],
        [-5.2, 1.2, 1.5],
        [2.7, 2.2, 1.7],
      ],
    },
  ],
  herrero: [
    {
      ...{ title: 'Herrería', w: 12, d: 9 },
      rows: [
        ['fragua', -3.8, -3.6],
        ['yunque', -2.3, -1.6],
        ['pila', -4.9, -1.5],
        ['mostrador', 2, -1.6],
        ['armero', 1, -4.2],
        ['armero', 3.4, -4.2],
        ['maniqui', 5.2, -3.6],
        ['maniqui', 5.3, 1.4],
        ['caja', -5.3, 1.6],
        ['barril', -5.3, 2.8],
        ['cajas', 4.6, 3.4],
        ['farol', -1.4, -4.5],
        ['farol', 5, -4.5],
        ['ventana', -6, 0.2, 1],
        ['ventana', 6, -0.6, 3],
        ['bandera', -0.6, -4.5],
      ],
      at: [
        [2, -2.7, 0],
        [-1.2, -1.5, -1.5],
      ],
    },
  ],
  alquimista: [
    {
      ...{ title: 'Botica', w: 11, d: 9 },
      rows: [
        ['mostrador', 1.8, -1.6],
        ['frascos', 0.8, -4.1],
        ['frascos', 3, -4.1],
        ['caldero', -3, -1.7],
        ['libros', -4, -4.1],
        ['hogar', -1.7, -4.1],
        ['planta', -5, -2.9],
        ['planta', 4.9, -3.6],
        ['planta', 5, 0.9],
        ['escritorio', -4.4, 1.6, 1],
        ['alfombra', -3, -1.7],
        ['caja', 4.7, 2.6],
        ['arcon', -4.6, 3.4],
        ['farol', 1.9, -4.5],
        ['ventana', -5.5, 0, 1],
        ['ventana', 5.5, -1.2, 3],
        ['farol', 4.8, -4.5],
      ],
      at: [
        [1.8, -2.7, 0],
        [-1.7, -1.1, -1.2],
      ],
    },
  ],
  hogar: [
    {
      ...{ title: 'Tu casa', w: 12.5, d: 9 },
      rows: [
        ['marcos', 0.6, -4.5],
        ['repisa', 0.6, -4.1],
        ['cama', -5.2, -2.9],
        ['arcon', -3.7, -4.1],
        ['hogar', 5.1, -4.1],
        ['alfombra', 1.5, -0.7],
        ['sofa', 4.7, -0.7, 3],
        ['mesa', -3.1, 1.1],
        ...stools(-3.1, 1.1),
        ['libros', -5.95, 1.2, 1],
        ['maniqui', 5.6, 1.8],
        ['globo', -5.6, 3.6],
        ['planta', -5.7, -0.9],
        ['planta', 5.7, 3.7],
        ['farol', -3, -4.5],
        ['farol', 4, -4.5],
        ['cuadro', -5.2, -4.5],
        ['ventana', -6.25, -1.2, 1],
        ['ventana', 6.25, 1.2, 3],
      ],
      at: [],
    },
  ],
  gremio: [
    {
      ...{ title: 'Gremio de cazadores', w: 15, d: 11 },
      rows: [
        ['tablero', -3.6, -5.2],
        ['mapa', 0, -1.6],
        ['estatua', 6.3, -4.6],
        ['estatua', -6.8, -4.6],
        ['libros', 3.6, -5.1],
        ['escritorio', 3.6, -3],
        ['armero', 6.9, -1.4, 3],
        ['armero', 6.9, 1, 3],
        ['tablon', -4.6, 1.6],
        ['banco', -4.6, 0.6],
        ['banco', -4.6, 2.6, 2],
        ['columna', -2.2, -4.2],
        ['columna', 1.6, -4.2],
        ['paso', 0, 3],
        ['arcon', 6.6, 3.8],
        ['caja', -6.7, 4.2],
        ['bandera', -0.3, -5.5],
        ['bandera', -5.6, -5.5],
        ['bandera', 5.4, -5.5],
        ['farol', -1.6, -5.5],
        ['farol', 1.6, -5.5],
        ['ventana', -7.5, -0.6, 1],
        ['ventana', -7.5, 2.4, 1],
        ['ventana', 7.5, 2.9, 3],
      ],
      at: [
        [3.6, -4, 0],
        [1.9, -0.9, -1.9],
        [-2.9, 1.7, -1.5],
        [-6.3, -2.6, 0.9],
      ],
    },
  ],
  casa: [
    {
      ...{ title: 'Casa', w: 9.5, d: 8 },
      rows: [
        ['cama', -3.8, -2.5],
        ['hogar', 1.4, -3.6],
        ['alfombra', 1.2, -1.2],
        ['mesa', 1.2, -1.1],
        ...stools(1.2, -1.1),
        ['estante', 3.7, -3.7],
        ['arcon', -2.3, -3.5],
        ['planta', 4.3, 0.3],
        ['barril', 4.2, 2.8],
        ['cuadro', -1, -4],
        ['ventana', -4.75, 0.6, 1],
        ['ventana', 4.75, -1, 3],
        ['farol', 2.9, -4],
      ],
      at: [[2.7, -1.2, -1.2]],
    },
    {
      ...{ title: 'Casa', w: 10, d: 8 },
      rows: [
        ['cama', 4.1, -2.5],
        ['hogar', -2.6, -3.6],
        ['tablon', -2.4, -0.9],
        ['silla', -3.3, 0.1, 2],
        ['silla', -1.6, 0.1, 2],
        ['libros', 0.4, -3.7],
        ['sofa', 4.4, 1.4, 3],
        ['alfombra', 2.4, 0.4],
        ['caja', -4.4, 2.7],
        ['arcon', 2.5, -3.5],
        ['planta', -4.5, -3.4],
        ['ventana', -5, -0.4, 1],
        ['ventana', 5, 0.2, 3],
        ['cuadro', 2.4, -4],
        ['farol', -0.9, -4],
      ],
      at: [
        [-0.2, -1.6, 0.2],
        [3.2, 1.6, -1],
      ],
    },
    {
      ...{ title: 'Casa', w: 9.5, d: 8.5 },
      rows: [
        ['cama', -3.8, -2.8],
        ['cama', -2, -2.8],
        ['hogar', 3.4, -3.8],
        ['mesa', 2.4, -0.5],
        ...stools(2.4, -0.5),
        ['estante', 0.8, -4],
        ['sacos', 4.1, 2.8],
        ['arcon', -4.1, 0.7, 1],
        ['alfombra', -1.4, 0.6],
        ['planta', -4.2, 3],
        ['ventana', -4.75, -0.6, 1],
        ['ventana', 4.75, 0.6, 3],
        ['farol', -0.6, -4.25],
        ['cuadro', -2.9, -4.25],
      ],
      at: [
        [0.8, -2.4, 0.1],
        [-2.2, 0.9, 0.7],
      ],
    },
  ],
  mansion: [
    {
      ...{ title: 'Mansión', w: 14, d: 11 },
      rows: [
        ['paso', 0, 2],
        ['paso', 0, -1.6],
        ['columna', -2.3, -3.4],
        ['columna', 2.3, -3.4],
        ['columna', -2.3, 1.4],
        ['columna', 2.3, 1.4],
        ['hogar', 0, -5],
        ['piano', -5, -3.8],
        ['silla', -5, -2.9, 2],
        ['sofa', 5.9, 0.4, 3],
        ['sofa', 3.6, 3.2, 2],
        ['alfombra', 4.6, 0.8],
        ['libros', 4.2, -5.1],
        ['cama', -5.9, 1.6],
        ['escritorio', 6.2, -2.6, 3],
        ['arcon', -4.3, 0.8],
        ['estatua', -3.4, 4],
        ['estatua', 6.2, 4.4],
        ['planta', -6.4, -1.4],
        ['cuadro', -3.4, -5.5],
        ['cuadro', 2.2, -5.5],
        ['cuadro', -5.6, -5.5],
        ['farol', -1.6, -5.5],
        ['farol', 1.6, -5.5],
        ['ventana', -7, -2.9, 1],
        ['ventana', -7, 3.4, 1],
        ['ventana', 7, -0.8, 3],
      ],
      at: [
        [1.2, -3.8, 0.2],
        [-3.9, -2.4, 0.6],
      ],
    },
  ],
  templo: [
    {
      ...{ title: 'Templo', w: 12, d: 14 },
      rows: [
        ['altar', 0, -5.2],
        ['paso', 0, 4],
        ['paso', 0, 0.4],
        ['paso', 0, -3],
        ['velas', -1.9, -5.4],
        ['velas', 1.9, -5.4],
        ...([-1.4, 0.8, 3] as const).flatMap((z): Row[] => [
          ['banco', -3, z],
          ['banco', 3, z],
        ]),
        ['columna', -5, -4],
        ['columna', 5, -4],
        ['columna', -5, 0],
        ['columna', 5, 0],
        ['columna', -5, 4],
        ['columna', 5, 4],
        ['atril', 3, -4],
        ['vidriera', 0, -7],
        ['vidriera', -3.4, -7],
        ['vidriera', 3.4, -7],
        ['ventana', -6, -2, 1],
        ['ventana', -6, 2, 1],
        ['ventana', 6, -2, 3],
        ['ventana', 6, 2, 3],
        ['arcon', -4.6, 6.2],
      ],
      at: [
        [1.9, -3.9, 0],
        [-3.4, 0, 3.1],
      ],
    },
  ],
  torre: [
    {
      ...{ title: 'Torre del vigía', w: 10, d: 10 },
      rows: [
        ['caracol', -3.5, -3.4],
        ['telescopio', 0.6, -2.9],
        ['libros', 3.4, -4.6],
        ['libros', 4.6, -2.4, 3],
        ['escritorio', 3.2, -1.4],
        ['globo', 1.5, -4.2],
        ['alfombra', 0, 0.6],
        ['atril', -3.9, 0.8, 1],
        ['caja', 4.2, 2.8],
        ['arcon', -4.1, 3.2],
        ['farol', 1.9, -5],
        ['farol', -1.8, -5],
        ['ventana', 0.4, -5],
        ['ventana', -5, 2, 1],
        ['ventana', 5, 1, 3],
        ['bandera', 4.9, -5],
      ],
      at: [[3.2, -2.5, 0]],
    },
  ],
  almacen: [
    {
      ...{ title: 'Almacén', w: 13, d: 10 },
      rows: [
        ['cajas', -5.3, -4.2],
        ['cajas', -3, -4.3],
        ['caja', -5.7, -2.6],
        ['barril', -1.4, -4.4],
        ['barril', -0.6, -4.3],
        ['barril', -1, -3.6],
        ['sacos', 1.3, -4.3],
        ['estante', 3.4, -4.6],
        ['estante', 5.4, -4.6],
        ['cajas', 5.4, -1.4],
        ['cajas', 5.4, -0.2],
        ['caja', 5.8, 1.6],
        ['sacos', -5.5, 1],
        ['sacos', -5.5, 2.1],
        ['escritorio', 1.8, -1.2],
        ['tablon', -2.6, 0.2],
        ['barril', 5.7, 3.7],
        ['caja', -5.6, 3.9],
        ['farol', 0.2, -5],
        ['farol', -4.4, -5],
        ['ventana', -6.5, -0.8, 1],
        ['ventana', 6.5, 2.4, 3],
      ],
      at: [
        [1.8, -2.3, 0],
        [-2.6, -1, 0.3],
      ],
    },
  ],
  molino: [
    {
      ...{ title: 'Molino', w: 10.5, d: 9.5 },
      rows: [
        ['muela', -1.8, -1.7],
        ['sacos', 3.9, -4],
        ['sacos', 4.3, -2.9],
        ['sacos', 2.4, -4.1],
        ['caja', 4.6, 0.6],
        ['caracol', -4, 2.7],
        ['barril', -4.7, -4],
        ['tablon', 2.6, 1.4],
        ['arcon', 4.5, 3.2],
        ['farol', 0.6, -4.75],
        ['farol', -3.9, -4.75],
        ['ventana', -5.25, 0, 1],
        ['ventana', 5.25, -1, 3],
      ],
      at: [[1.2, -2.6, 0.4]],
    },
  ],
};
/** Four stools around a table. */
function stools(x: number, z: number): Row[] {
  return [0.4, 1.9, 3.5, 5].map((a) => [
    'taburete',
    x + Math.sin(a) * 1.05,
    z + Math.cos(a) * 1.05,
  ]);
}

const NAMES = {
  a: 'Bruno,Dorian,Fausto,Hugo,Leandro,Nuño,Pío,Ramiro,Telmo,Valerio,Yago,Amaro,Cosme,Eloy,Gael,Iker,Lope,Osorio,Roque,Tadeo',
  b: 'Aldara,Cira,Elvira,Greta,Inés,Jacinta,Marta,Olalla,Quima,Sancha,Úrsula,Ximena,Zoe,Berta,Delia,Fabia,Hilda,Mencía,Noa,Petra,Sira,Vega',
};
/** What people say in each place. The first line belongs to whoever is in charge. */
const WORDS: Record<Room, string[]> = {
  taberna: [
    'Acércate a la barra y dime qué te pongo. El fuego es gratis.',
    'Aquí se habla de todo menos de lo que hay debajo del suelo.',
    'Vine a tomar una y llevo tres inviernos.',
    'El de la mesa del fondo paga con dientes de lobo. Nadie le dice nada.',
  ],
  herrero: [
    'Si buscas una buena pechera, ven al mostrador. Si buscas conversación, habla más alto que el yunque.',
    'Estoy aprendiendo. Llevo cien clavos y el maestro solo ha aprobado seis.',
  ],
  alquimista: [
    'No toques lo que burbujea. Lo demás está a la venta.',
    'El caldero lleva encendido desde antes de que yo naciera. Si se apaga, hay que empezar de cero.',
  ],
  gremio: [
    'Los encargos del día están en el tablón. Cobra antes de medianoche.',
    'Ese mapa se queda viejo cada semana. Las brechas no avisan.',
    'La mitad de lo que se cuenta en esta mesa es mentira. La otra mitad da más miedo.',
    'Me quité la armadura hace un año y todavía noto el peso.',
  ],
  hogar: ['Pasa y mira. La cama es cómoda y el tejado casi no gotea.'],
  casa: [
    'Pasa, pasa. Aquí las puertas no se cierran a quien mata lobos.',
    'Coge lo que necesites. Lo que has hecho ahí fuera vale más.',
    'De mayor quiero cazar dragones. Mi madre dice que primero recoja el cuarto.',
  ],
  mansion: [
    'Límpiese las botas, si es tan amable. La alfombra tiene más años que el rey.',
    'En todos los retratos salgo yo. Me gusta comparar.',
  ],
  templo: [
    'Reza o calla, las dos cosas ayudan. El altar cura a quien se arrodilla.',
    'Vengo cada día a dar las gracias. Todavía no sé a quién.',
  ],
  torre: ['Desde el telescopio se ven sitios que no salen en ningún mapa. Mira tú mismo.'],
  almacen: [
    'Si encuentras algo que no esté en mi lista, es tuyo. No quiero más papeleo.',
    'Cuento cajas. Siempre hay una de más y nunca es la misma.',
  ],
  molino: ['Cuidado con la muela, no sabe parar. Yo tampoco, la verdad.'],
};

/** Everything there is behind a door. The same door always leads to the same room. */
export function inside(town: number, house: number): Interior | null {
  const h = TOWNS[town]?.houses[house];
  const kind = (ALIKE[h?.kind] ?? h?.kind) as Room;
  if (!(kind in PLANS)) return null;
  const seed = hash(['in', town, house].join());
  const rng = new Rng(seed);
  const p = rng.pick(PLANS[kind]);
  let n = 0;
  const pieces = p.rows.map(([k, x, z, t = 0]) => ({ k, x, z, t, seed: rng.int(1, 1e9) }));
  return {
    ...{ kind, title: p.title, w: p.w, d: p.d, pieces, seed },
    spots: pieces.flatMap((q) => {
      const use = kind === 'hogar' ? (OWN[q.k] ?? USES[q.k]) : USES[q.k];
      if (!use) return [];
      const [w, d] = PIECES[q.k];
      // One stands in front of it; by the front wall there is only room behind.
      const a = (q.t * Math.PI) / 2;
      const gap = q.k === 'marcos' ? 1.1 : d + 0.2;
      const out = (!q.t && q.z + d + 0.9 > p.d / 2 ? -1 : 1) * gap;
      const at =
        q.k === 'cama'
          ? { x: q.x - Math.sign(q.x) * (w + 0.2), z: q.z + 0.4 }
          : { x: q.x + Math.sin(a) * out, z: q.z + Math.cos(a) * out };
      return [{ kind: use[0], name: use[1], n: use[0] === 'buscar' ? n++ : 0, ...at }];
    }),
    people: p.at.map(([x, z, face], i) => {
      // In a home the second one is a child.
      const child = kind === 'casa' && i === 1;
      const body = child || (seed + i) % 2 ? 'b' : 'a';
      const list = NAMES[body].split(',');
      const name = list[(seed + i * 5) % list.length];
      const words = WORDS[kind];
      const line = child ? words[2] : words[kind === 'casa' ? seed % 2 : i % words.length];
      return { name: child ? 'Niña ' + name : name, body, x, z, face, lines: [line] };
    }),
    start: { x: 0, z: p.d / 2 - 1.1 },
  };
}
/** Whether there is something behind its door. */
export const enterable = (h: House) => h.kind in PLANS || h.kind in ALIKE;

/** Walls and furniture as ground to walk on. */
export function floorOf(r: Interior): Ground {
  const solid = r.pieces.flatMap((p) => {
    const [a, b] = PIECES[p.k];
    if (!a) return [];
    const [w, d] = p.t % 2 ? [b, a] : [a, b];
    return [{ x: p.x, z: p.z, w, d }];
  });
  r.people.forEach((p) => solid.push({ x: p.x, z: p.z, w: 0.24, d: 0.24 }));
  const free = (x: number, z: number, k: number) =>
    Math.abs(x) < r.w / 2 - k - 0.08 &&
    Math.abs(z) < r.d / 2 - k - 0.08 &&
    !solid.some((s) => Math.abs(x - s.x) < s.w + k && Math.abs(z - s.z) < s.d + k);
  return {
    height: () => 0,
    move: (at, dx, dz, k) => {
      let { x, z } = at;
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
      const body = Math.min(k, 0.27);
      for (let i = 0; i < n; i++) {
        if (free(x + dx / n, z, body)) x += dx / n;
        if (free(x, z + dz / n, body)) z += dz / n;
      }
      return { x, z };
    },
    clear: (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 4);
      for (let i = 0; i <= n; i++)
        if (!free(a.x + ((b.x - a.x) * i) / (n || 1), a.z + ((b.z - a.z) * i) / (n || 1), 0))
          return false;
      return true;
    },
  };
}

const WINDS = ['norte', 'noroeste', 'oeste', 'suroeste', 'sur', 'sureste', 'este', 'noreste'];
/** Where a hidden cave is, said as people say it. */
export function rumour(town: number, n = 0): string {
  const t = TOWNS[town];
  const far = (s: At) => Math.hypot(s.x - t.x, s.z - t.z);
  const caves = sites()
    .filter((s) => s.kind === 'cueva')
    .sort((a, b) => far(a) - far(b));
  const c = caves[n % 2];
  const a = Math.atan2(-(c.x - t.x), -(c.z - t.z));
  const wind = WINDS[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
  return `Hay una cueva al ${wind} de ${t.name}, a unos ${Math.round(far(c) / 10) * 10} metros. No sale en ningún mapa.`;
}
/** A page of the bestiary, opened anywhere. */
export function reading(seed: number): { title: string; text: string } {
  const rng = new Rng(seed);
  const ids = Object.keys(MONSTERS) as MonsterId[];
  const id = rng.pick(ids);
  const [tale] = TALES[id];
  return {
    title: `${MONSTERS[id].name}: ${tale.epithet}`,
    text: `${tale.text} Dónde vive: ${tale.haunt}`,
  };
}

export interface Trinket {
  gold: number;
  potion: boolean;
  mats: Partial<Record<MatId, number>>;
}
const STUFF: Partial<Record<Room, MatId[]>> = {
  herrero: ['hierro', 'piedra'],
  alquimista: ['hierba', 'escudo', 'flor'],
  taberna: ['pez', 'hierba'],
  almacen: ['madera', 'piedra', 'hierro'],
  molino: ['hierba', 'madera'],
  torre: ['cristal', 'flor'],
};
/** What someone left in a drawer. Sometimes, only dust. */
export function rummaged(kind: Room, rank: Rank, seed: number): Trinket {
  const rng = new Rng(seed);
  const roll = rng.next();
  const rich = kind === 'mansion' ? 2 : 1;
  return {
    gold: roll < 0.5 ? rng.int(4, 14) * (rank + 1) * rich : 0,
    potion: roll > 0.88,
    mats:
      roll >= 0.5 && roll < 0.82
        ? { [rng.pick(STUFF[kind] ?? ['madera', 'hierba', 'piedra'])]: rng.int(1, 2) }
        : {},
  };
}
