import type { Place, Scene, Shot } from '../core/scenes';
import type { Fx } from './effects';
import type { Piece } from './score';
import type { Air, Hear } from './sound';

/** A noise of a scene: when it comes, how, and every how many seconds it comes again. */
type Cue = [fx: Fx, at: number, how?: Hear & { every?: number }];
export interface Take {
  air: Air;
  /** What plays, or nothing: silence also tells. */
  piece: Piece | null;
  cues: Cue[];
}
interface Set {
  air: Air;
  piece: Piece | null;
  /** What happens in each view. */
  views: Cue[][];
}
const beat = (every: number, k = 1): Cue => ['latido', 0.3, { every, k }];
const steps = (fx: Fx, from: number, n: number, gap: number, how: Hear = {}): Cue[] =>
  Array.from({ length: n }, (_, i): Cue => [
    fx,
    from + i * gap,
    { ...how, pan: (i / n) * 0.8 - 0.4 },
  ]);

/** How each place sounds. */
const SETS: Record<Place, Set> = {
  calle: {
    air: { grillos: 0.8, viento: 0.25, grieta: 0.35 },
    piece: null,
    views: [
      [
        ['rasga', 0.9, { far: 6 }],
        ['crujido', 3.2],
      ],
      // Not a dog, not a cricket: only what is in the crack.
      [['latido', 1, { every: 2.4, k: 0.5 }]],
      [['puerta', 1.2, { far: 5 }]],
    ],
  },
  grieta: {
    air: { grieta: 1 },
    piece: null,
    views: [
      [beat(1.25, 0.7), ['susurro', 0.6, { pan: -0.7 }], ['susurro', 2.1, { pan: 0.7, rate: 0.9 }]],
      [beat(0.8), ['piedra', 0.7, { k: 2, rate: 0.8 }], ['rasga', 1.1], ['portal', 1.9]],
    ],
  },
  prado: {
    air: { viento: 0.4, pajaros: 1 },
    piece: 'campo',
    views: [
      [
        ['bendicion', 0],
        ['hierba', 1.4, { k: 1.6 }],
        ['acero', 2.6, { k: 0.35, far: 5 }],
      ],
      [
        ['campana', 0.6, { far: 9 }],
        ['campana', 3.4, { far: 9 }],
        ['hilo', 5, { far: 7 }],
      ],
      [
        ['campana', 0.4, { far: 12, k: 0.7 }],
        ['gentio', 1.4, { every: 2.6, far: 4, k: 2 }],
      ],
    ],
  },
  nieve: {
    air: { viento: 1 },
    piece: 'nieve',
    views: [
      [...steps('nieve', 0.5, 4, 0.62, { k: 1.5 }), ['bramido', 3.4, { far: 14, rate: 1.3 }]],
      [
        ['campana', 0.5, { far: 6 }],
        ['pagina', 1.8, { every: 3.1 }],
        ['susurro', 2.6, { k: 0.5 }],
      ],
    ],
  },
  canon: {
    air: { viento: 0.5, lumbre: 0.8 },
    piece: null,
    views: [
      [
        ['tambor', 0.2, { every: 2.4 }],
        ['tambor', 0.8, { every: 2.4, k: 0.5, rate: 1.25, pan: 0.5 }],
        ['tambor', 1.1, { every: 2.4, k: 0.5, rate: 1.25, pan: 0.5 }],
        ['tambor', 1.4, { every: 2.4, k: 0.8, pan: -0.4 }],
      ],
      [
        ['nana', 0.5, { every: 5.2 }],
        ['tambor', 0.5, { every: 2.6, k: 0.3, far: 6 }],
      ],
    ],
  },
  faroles: {
    air: { agua: 0.6, grillos: 0.6, lumbre: 0.4 },
    piece: 'noche',
    views: [
      [
        ['mecha', 0.8, { k: 0.5, pan: -0.4 }],
        ['mecha', 2.2, { k: 0.5, pan: 0.4 }],
        ['buho', 3.6],
      ],
      [
        ['susurro', 1.2, { k: 0.8 }],
        ['crujido', 2.8],
      ],
    ],
  },
  dragon: {
    air: { viento: 0.6, lumbre: 1 },
    piece: 'desierto',
    views: [
      [
        ['aliento', 1.4, { every: 5, far: 7 }],
        ['piedras', 3.6, { far: 5 }],
      ],
      [
        ['seismo', 0],
        ['bramido', 0.5, { rate: 0.7, k: 1.4 }],
        ['aliento', 3, { every: 4.6 }],
      ],
    ],
  },
  rey: {
    air: { viento: 0.9, crujidos: 0.8 },
    piece: 'paramo',
    views: [
      [['campana', 0.6, { rate: 0.7, far: 8 }]],
      [
        ['tropel', 0.4, { every: 3.3, far: 6 }],
        ['acero', 2.2, { k: 0.4, far: 7 }],
      ],
      [
        ['acero', 0.1],
        ['caida', 1.5, { k: 0.8 }],
      ],
      [beat(2.2, 0.4)],
    ],
  },
  cielo: {
    air: { viento: 0.8, grieta: 0.6 },
    piece: 'historia',
    views: [
      [
        ['trueno', 0.5],
        ['rasga', 2.6, { far: 9 }],
      ],
      [['rasga', 0.3, { k: 0.8 }], ['susurro', 2, { pan: -0.3 }], beat(1.7, 0.45)],
    ],
  },
  colosos: {
    air: { viento: 0.8, cueva: 0.7 },
    piece: 'torre',
    views: [
      [
        ['seismo', 0.3, { rate: 0.7 }],
        ['piedras', 1.6],
        ['hilo', 3, { rate: 0.6, far: 6 }],
      ],
      [
        ['aliento', 0.5, { rate: 0.55, every: 6 }],
        ['hilo', 2.4, { rate: 0.5 }],
        ['piedras', 4],
      ],
    ],
  },
  doble: {
    air: { noche: 1, grillos: 0.3, viento: 0.3 },
    piece: null,
    views: [
      // Two pairs of feet, and the second one is a little late.
      [
        ...steps('piedra', 0.4, 7, 0.55, { k: 2 }),
        ...steps('piedra', 0.56, 7, 0.55, { k: 1.1, rate: 0.85, far: 5 }),
      ],
      [
        ...steps('hierba', 0.4, 4, 0.7, { k: 1.6 }),
        beat(1.4, 0.6),
        ['susurro', 2.8, { rate: 0.8 }],
      ],
    ],
  },
  cara: {
    air: { grieta: 0.8 },
    piece: null,
    views: [
      [['titulo', 0, { rate: 1.3 }], ['susurro', 0.7], ['susurro', 1.1, { rate: 0.75 }], beat(0.9)],
    ],
  },
  vieja: {
    air: { cueva: 0.8, grieta: 0.4 },
    piece: 'historia',
    views: [
      [
        ['rasga', 0],
        ['susurro', 1.2, { rate: 0.7 }],
        ['susurro', 2.4, { rate: 0.6, pan: 0.5 }],
      ],
      [['hilo', 0.8, { every: 3.4, k: 0.7 }]],
    ],
  },
  puerta: {
    air: { grieta: 0.6, gente: 0.7 },
    piece: 'leyenda',
    views: [[['porton', 0]], [beat(1.5, 0.7), ['hilo', 1.4, { k: 0.6 }]]],
  },
  vuelta: {
    air: { gente: 1, lumbre: 0.6, viento: 0.3 },
    piece: 'hogar',
    views: [
      [
        ['tropel', 0.3, { every: 3, far: 4 }],
        ['campana', 1.2, { far: 7 }],
      ],
      [
        ['tropel', 0.2, { every: 3, far: 2 }],
        ['cura', 1.6, { k: 0.6 }],
      ],
    ],
  },
  cosido: {
    air: { viento: 0.4, pajaros: 0.5 },
    piece: 'hogar',
    views: [
      [
        ['hilo', 0.5],
        ['bendicion', 1.7],
      ],
      // Small leaks.
      [
        ['gota', 0.6, { every: 1.7, k: 2 }],
        ['gota', 1.3, { every: 2.3, k: 1.6, pan: 0.6 }],
      ],
    ],
  },
};
/** What only happens in one shot of one scene, on top of its place. */
const ONLY: Record<string, Partial<Take>> = {
  c0: { piece: 'ciudad' },
  c4: { piece: null },
  rey: { piece: 'historia' },
  c9: { piece: 'historia' },
  'rey:3': {
    cues: [
      ['apaga', 0.5],
      ['susurro', 1.6, { k: 0.6 }],
    ],
    piece: null,
  },
  'prologo:1': { air: { grieta: 0.7 } },
  'coser:3': { piece: 'hogar', air: { grillos: 0.8, viento: 0.2 } },
  'abrir:2': {
    cues: [
      ['acero', 0.6],
      ['grunyido', 2, { far: 9 }],
    ],
    piece: 'leyenda',
  },
};

/** Everything that is heard in a shot. */
export function takeOf(scene: Pick<Scene, 'id' | 'shots'>, i: number): Take {
  const shot: Shot = scene.shots[i];
  const set = SETS[shot.at];
  const here = ONLY[`${scene.id}:${i}`];
  const all = ONLY[scene.id];
  const piece = here?.piece !== undefined ? here.piece : all?.piece;
  return {
    air: here?.air ?? set.air,
    piece: piece !== undefined ? piece : set.piece,
    cues: here?.cues ?? set.views[Math.min(shot.view ?? 0, set.views.length - 1)],
  };
}
