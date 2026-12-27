import { FilterSpecification, StyleSpecification } from 'maplibre-gl';

const road = (classes: string[]): FilterSpecification =>
  ['in', ['get', 'class'], ['literal', classes]] as unknown as FilterSpecification;
const width = (a: number, b: number) =>
  ['interpolate', ['exponential', 1.6], ['zoom'], 14, a, 19, b] as never;

/** Night city over OpenFreeMap's OpenMapTiles data: streets glow, buildings are dungeon walls. */
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  sky: {
    'sky-color': '#0b0820',
    'horizon-color': '#4a2f9c',
    'fog-color': '#1a1240',
    'sky-horizon-blend': 0.7,
    'horizon-fog-blend': 0.8,
    'fog-ground-blend': 0.55,
  },
  light: { anchor: 'viewport', color: '#b9a5ff', intensity: 0.5, position: [1.3, 200, 40] },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#11122a' } },
    {
      id: 'landuse',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landuse',
      paint: { 'fill-color': '#161735', 'fill-opacity': 0.7 },
    },
    {
      id: 'green',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      paint: { 'fill-color': '#123a3a', 'fill-opacity': 0.75 },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'omt',
      'source-layer': 'park',
      paint: { 'fill-color': '#14463f', 'fill-opacity': 0.6 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'omt',
      'source-layer': 'water',
      paint: { 'fill-color': '#0d3a6e' },
    },
    {
      id: 'river',
      type: 'line',
      source: 'omt',
      'source-layer': 'waterway',
      paint: { 'line-color': '#14508f', 'line-width': 2 },
    },
    {
      id: 'path',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: road(['path', 'track', 'pedestrian']),
      paint: { 'line-color': '#5a58a0', 'line-width': width(0.8, 6), 'line-dasharray': [2, 1] },
    },
    {
      id: 'case',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: road(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#5f6bd0', 'line-width': width(2.6, 34), 'line-blur': width(1, 5) },
    },
    {
      id: 'minor',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: road(['minor', 'service', 'tertiary']),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#262a58', 'line-width': width(1.6, 27) },
    },
    {
      id: 'major',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: road(['motorway', 'trunk', 'primary', 'secondary']),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#363c80', 'line-width': width(2.4, 32) },
    },
    {
      id: 'building',
      type: 'fill-extrusion',
      source: 'omt',
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 6],
          0,
          '#1f1d45',
          20,
          '#2b2860',
          60,
          '#4338a0',
        ],
        // Lower than real life so the hunter is never hidden behind a block.
        'fill-extrusion-height': ['*', 0.4, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['*', 0.4, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.72,
      },
    },
    {
      id: 'names',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'transportation_name',
      minzoom: 15.5,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': 13,
      },
      paint: { 'text-color': '#c3caf5', 'text-halo-color': '#11122a', 'text-halo-width': 1.6 },
    },
  ],
};
