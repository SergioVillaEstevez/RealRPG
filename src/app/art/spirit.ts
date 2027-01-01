import { blowsOf, FORMS } from '../core/forms';
import type { Look, Spirit, WarriorId } from '../core/models';
import { MOVES } from '../core/strings';
import type { Actor } from './actor';
import { WARRIORS } from './guise';
import { buildHunter } from './hunter';
import { Part, part, Takes, takesOf } from './takes';
import { patiently } from './toil';
import { rousing } from './vroid';

/** The spirits in the game: their figure, and which move of theirs answers to each blow. */
const FREE = { free: true, way: 0.25 };
const TWO = { both: true };
interface Dance {
  /** By the name of the blow of the hunter it takes the place of; the rest are given as he does. */
  blows: Partial<Record<string, Part>>;
  /** Its two powers and the great one. */
  first: Part;
  second: Part;
  great: Part;
}
const across = (more = {}) => part('great-across', 0.2, 0.6, 1.9, 1.3, { ...TWO, ...more });
const cleave = (more = {}) => part('great-cleave', 0.36, 0.74, 1.8, 1.25, more);
const spin = (more = {}) => part('great-spin', 0.24, 0.72, 2, 1.35, more);

const DANCES: Record<WarriorId, Dance> = {
  // Everything goes from above to below, and with the whole body.
  rhaz: {
    blows: {
      directo: part('haymaker', 0.24, 0.6, 1.4, 1.15),
      cruzado: part('great-across', 0.28, 0.6, 1.9, 1.2),
      gancho: part('great-cleave', 0.44, 0.74, 1.8, 1.15),
      reves: part('great-across', 0.28, 0.6, 1.9, 1.2, { flip: true }),
      codo: part('great-spin', 0.3, 0.72, 2, 1.25),
      ascenso: part('haymaker', 0.16, 0.6, 1.4, 1.1, { flip: true }),
      palmas: part('wave', 0.2, 0.6, 1.7, 1.15),
      meteoro: part('pound', 0.5, 1.36, 2.6, 1.2, FREE),
      hacha: part('pound', 0.7, 1.36, 2.6, 1.25, FREE),
      huracan: part('great-spin', 0.2, 0.72, 2, 1.15),
      demoledor: part('haymaker', 0.12, 0.6, 1.4, 1.05),
    },
    first: part('haymaker', 0.1, 0.6, 1.4, 0.95),
    second: part('rise', 0.3, 0.86, 1.55, 0.9),
    great: part('pound', 0.32, 1.36, 2.6, 1.05, FREE),
  },
  // It never stops turning.
  nivara: {
    blows: {
      directo: part('wave', 0.32, 0.6, 1.7, 1.35),
      cruzado: part('crescent-spin', 0.18, 0.5, 1.45, 1.25),
      gancho: part('staff-swing', 0.4, 0.74, 1.6, 1.3),
      reves: part('spin-back-kick', 0.24, 0.55, 1.4, 1.3),
      ascenso: part('rise', 0.4, 0.86, 1.55, 1.1),
      codo: part('capoeira', 0.1, 0.5, 1.5, 1.2),
      frontal: part('crescent-spin', 0.14, 0.5, 1.45, 1.25, { flip: true }),
      circular: part('capoeira', 0.12, 0.5, 1.5, 1.25),
      meteoro: part('rise', 0.2, 0.86, 1.55, 0.95),
      demoledor: part('staff-swing', 0.24, 0.74, 1.6, 1.15),
    },
    first: part('crescent-spin', 0.02, 0.5, 1.45, 1.1),
    second: part('dodge-back', 0.05, 0.3, 1, 1.3),
    great: part('rise', 0.1, 0.86, 1.55, 0.75),
  },
  zharek: {
    blows: {
      directo: part('dual-lunge', 0.2, 0.38, 1.2, 1.7),
      cruzado: part('dual-cross', 0.14, 0.33, 1.2, 1.7),
      gancho: part('dual-fury', 0.14, 0.36, 1, 1.8),
      reves: part('dual-lunge', 0.2, 0.38, 1.2, 1.7, { flip: true }),
      rafaga: part('dual-fury', 0.1, 0.36, 2, 1.9),
      ascenso: part('uppercut-right', 0.14, 0.42, 1.2, 1.4),
      codo: part('dual-spin', 0.05, 0.32, 1.9, 2.8),
      palmas: part('dual-cross', 0.06, 0.33, 1.2, 1.4),
      meteoro: part('dual-leap', 0.9, 1.5, 2.5, 1.5, FREE),
      circular: part('dual-spin', 0.05, 0.32, 1.9, 3),
      hacha: part('dual-leap', 1, 1.5, 2.5, 1.6, FREE),
      huracan: part('capoeira', 0.1, 0.5, 1.5, 1.4),
      demoledor: part('dual-fury', 0.7, 1.1, 2.2, 1.5),
    },
    first: part('dual-cross', 0.04, 0.33, 1.2, 1.5),
    second: part('rise', 0.3, 0.86, 1.55, 1.1),
    great: part('dual-leap', 0.6, 1.5, 2.5, 1.3, FREE),
  },
  // Its arms are blades and its legs are longer than they should.
  vespera: {
    blows: {
      directo: part('dual-lunge', 0.18, 0.38, 1.2, 1.5),
      cruzado: part('dual-cross', 0.12, 0.33, 1.2, 1.5),
      gancho: part('spin-back-kick', 0.24, 0.55, 1.4, 1.35),
      rafaga: part('dual-fury', 0.1, 0.36, 2, 1.7),
      codo: part('dual-spin', 0.05, 0.32, 1.9, 2.8),
      frontal: part('side-kick', 0.14, 0.42, 1.25, 1.35),
      circular: part('spin-back-kick', 0.24, 0.55, 1.4, 1.35),
      meteoro: part('flip-heel', 0.2, 0.8, 1.6, 1.25, FREE),
      hacha: part('flip-heel', 0.3, 0.8, 1.6, 1.3, FREE),
      demoledor: part('dual-cross', 0.04, 0.33, 1.2, 1.2),
    },
    first: part('dual-cross', 0.04, 0.33, 1.2, 1.3),
    second: part('air-kicks', 0.12, 0.43, 1.6, 1.5, FREE),
    great: part('flip-heel', 0.1, 0.8, 1.6, 1.1, FREE),
  },
  // It hardly moves its hands: the light does the rest.
  solarion: {
    blows: {
      directo: part('palm', 0.2, 0.46, 1.4, 1.3),
      cruzado: part('palm', 0.2, 0.46, 1.4, 1.3, { flip: true }),
      gancho: part('great-spin', 0.36, 0.72, 2, 1.4),
      reves: part('backfist', 0.12, 0.42, 1.25, 1.2),
      codo: part('great-spin', 0.3, 0.72, 2, 1.35),
      ascenso: part('superman-punch', 0.2, 0.58, 1.5, 1.3, FREE),
      palmas: part('wave', 0.2, 0.6, 1.7, 1.2),
      meteoro: part('comet', 0.4, 1.21, 1.9, 1.3, FREE),
      demoledor: part('superman-punch', 0.1, 0.58, 1.5, 1.2, FREE),
    },
    first: part('palm', 0.05, 0.46, 1.4, 1),
    second: part('rise', 0.2, 0.86, 1.55, 0.85),
    great: part('comet', 0.2, 1.21, 1.9, 1.05, FREE),
  },
  // Both hands on the scythe.
  korvus: {
    blows: {
      directo: across(),
      cruzado: spin(TWO),
      gancho: cleave(TWO),
      reves: spin(TWO),
      rafaga: part('great-spin', 0.2, 0.72, 2.2, 1.6, TWO),
      ascenso: part('great-leap', 0.7, 1.02, 2.4, 1.3, TWO),
      codo: across(),
      palmas: cleave(TWO),
      meteoro: part('great-leap', 0.4, 1.02, 2.5, 1.25, TWO),
      hacha: part('great-leap', 0.5, 1.02, 2.5, 1.3, TWO),
      superman: part('great-leap', 0.6, 1.02, 2.5, 1.3, TWO),
      demoledor: part('great-cleave', 0.24, 0.74, 1.8, 1.1, TWO),
    },
    first: part('great-across', 0.1, 0.6, 1.9, 1.05, TWO),
    second: part('great-spin', 0.1, 0.72, 2, 1.2, TWO),
    great: part('great-leap', 0.24, 1.02, 2.5, 1.05, TWO),
  },
};
/** Seconds until a power lands, with all the time that a great one deserves. */
const LANDS = 0.34;

export const warriorOf = (id: WarriorId) => WARRIORS.find((w) => w.id === id)!;
export const lookOf = (id: WarriorId): Look => ({ ...warriorOf(id).look, guise: id });

function takesFor(id: WarriorId): Takes {
  const own = takesOf('punos');
  const { blows, first, second, great } = DANCES[id];
  const usual = own.attack as Part[];
  const steps = blowsOf(id);
  return {
    ...own,
    attack: MOVES.map((m, i) => ({ ...(blows[m.id] ?? usual[i]), at: steps[i].at! })),
    // Each power has its own place among the gestures.
    cast: { ...first, at: LANDS },
    thrust: { ...first, at: LANDS },
    spin: { ...second, at: LANDS },
    nova: { ...second, at: LANDS },
    slam: { ...great, at: LANDS + 0.12 },
    // It comes up from the ground, looking at whoever is there.
    swap: part('rise', 0.36, 0.86, 1.6, 1.05),
  };
}
/** Whether it holds something whose edge has to be seen. */
export const EDGES: Record<WarriorId, [bone: string, from: number, to: number][]> = {
  rhaz: [
    ['handR', -0.2, 0.05],
    ['handL', -0.2, 0.05],
  ],
  nivara: [
    ['handR', -0.18, 0],
    ['footL', -0.1, 0.1],
    ['footR', -0.1, 0.1],
  ],
  zharek: [
    ['handR', -0.32, 0],
    ['handL', -0.32, 0],
  ],
  vespera: [
    ['handR', -0.3, 0],
    ['handL', -0.3, 0],
    ['footR', -0.12, 0.1],
  ],
  solarion: [
    ['handR', -0.16, 0],
    ['handL', -0.16, 0],
  ],
  korvus: [['armsR', 0.7, 1.12]],
};
/** The spirit itself, ready to fight. */
/** The same without stopping the game: `made` gets the figure when there is only the paint left. */
export function* waking(id: WarriorId, made: (a: Actor) => void): Generator<void> {
  yield* rousing(lookOf(id));
  const a = patiently(() => buildSpirit({ id }));
  made(a);
  yield;
  yield* a.rig.toil();
}
export function buildSpirit(s: Pick<Spirit, 'id'>): Actor {
  const w = warriorOf(s.id);
  const a = buildHunter({ name: w.name, cls: 'guerrero', look: lookOf(s.id) }, {});
  a.root.scale.multiplyScalar(w.size ?? 1);
  a.fit(takesFor(s.id), w.guard);
  a.rig.skin.u.uRimA.value.set(FORMS[s.id].color);
  return a;
}
