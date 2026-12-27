import { Injectable, signal } from '@angular/core';
import { LatLng } from './models';
import { parsePlaces, Z } from './places';
import { Place } from './world';

const TILEJSON = 'https://tiles.openfreemap.org/planet';

/** Reads real shops out of the same OpenStreetMap vector tiles the map is drawn with. */
@Injectable({ providedIn: 'root' })
export class PlacesService {
  readonly places = signal<Place[]>([]);
  private template?: Promise<string>;
  private readonly tiles = new Map<string, Place[]>();
  private readonly retryAt = new Map<string, number>();
  private current = '';

  async around(at: LatLng) {
    const n = 2 ** Z;
    const x = Math.floor(((at.lng + 180) / 360) * n);
    const rad = (at.lat * Math.PI) / 180;
    const y = Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n);
    const id = `${x}/${y}`;
    const wanted: [number, number][] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) wanted.push([x + dx, y + dy]);
    const missing = wanted.filter(
      ([a, b]) => !this.tiles.has(`${a}/${b}`) && (this.retryAt.get(`${a}/${b}`) ?? 0) < Date.now(),
    );
    if (id === this.current && !missing.length) return;
    this.current = id;
    for (const [a, b] of missing) this.retryAt.set(`${a}/${b}`, Date.now() + 30_000);
    await Promise.allSettled(missing.map(([a, b]) => this.load(a, b)));
    if (id === this.current)
      this.places.set(wanted.flatMap(([a, b]) => this.tiles.get(`${a}/${b}`) ?? []));
  }

  private async load(x: number, y: number) {
    this.template ??= fetch(TILEJSON)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`tilejson ${r.status}`))))
      .then((j) => j.tiles[0] as string);
    let url: string;
    try {
      url = await this.template;
    } catch (e) {
      this.template = undefined;
      throw e;
    }
    const res = await fetch(
      url.replace('{z}', `${Z}`).replace('{x}', `${x}`).replace('{y}', `${y}`),
    );
    if (!res.ok) throw new Error(`tile ${res.status}`);
    this.tiles.set(`${x}/${y}`, parsePlaces(new Uint8Array(await res.arrayBuffer()), x, y));
  }
}
