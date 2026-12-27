import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { Place } from './world';

export const Z = 14;

const SMITH = new Set(['supermarket', 'convenience', 'greengrocer', 'marketplace', 'grocery']);
const ALCHEMIST = new Set(['pharmacy', 'chemist']);
const TAVERN = new Set(['bar', 'pub', 'cafe', 'restaurant', 'biergarten', 'fast_food']);
const LANDMARK = new Set([
  'monument',
  'memorial',
  'castle',
  'museum',
  'attraction',
  'artwork',
  'townhall',
  'theatre',
  'viewpoint',
  'ruins',
  'stadium',
  'library',
  'fountain',
]);

function kindOf(sub: string, cls: string): Place['kind'] | null {
  if (SMITH.has(sub) || cls === 'grocery') return 'herrero';
  if (ALCHEMIST.has(sub)) return 'alquimista';
  if (TAVERN.has(sub)) return 'taberna';
  return LANDMARK.has(sub) || cls === 'castle' ? 'hito' : null;
}
const DEFAULT_NAME = {
  herrero: 'Forja del barrio',
  alquimista: 'Botica',
  taberna: 'Taberna',
  hito: 'monumento',
};

export function parsePlaces(data: Uint8Array, x: number, y: number): Place[] {
  const layer = new VectorTile(new PbfReader(data)).layers['poi'];
  const out: Place[] = [];
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const f = layer.feature(i);
    const kind = kindOf(
      String(f.properties['subclass'] ?? ''),
      String(f.properties['class'] ?? ''),
    );
    if (!kind) continue;
    const g = f.toGeoJSON(x, y, Z).geometry;
    if (g.type !== 'Point') continue;
    const name = f.properties['name:es'] ?? f.properties['name'];
    if (kind === 'hito' && !name) continue;
    out.push({
      kind,
      name: name ? String(name) : DEFAULT_NAME[kind],
      pos: { lng: g.coordinates[0], lat: g.coordinates[1] },
    });
  }
  return out;
}
