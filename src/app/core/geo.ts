import { LatLng } from './models';

const M_PER_DEG = 111_320;
export const lngScale = (lat: number) => Math.max(0.05, Math.cos((lat * Math.PI) / 180));

export function distance(a: LatLng, b: LatLng): number {
  const dy = (a.lat - b.lat) * M_PER_DEG;
  const dx = (a.lng - b.lng) * M_PER_DEG * lngScale((a.lat + b.lat) / 2);
  return Math.hypot(dx, dy);
}
export function offset(p: LatLng, east: number, north: number): LatLng {
  return { lat: p.lat + north / M_PER_DEG, lng: p.lng + east / (M_PER_DEG * lngScale(p.lat)) };
}
/** Degrees clockwise from north. */
export function bearing(a: LatLng, b: LatLng): number {
  return (Math.atan2((b.lng - a.lng) * lngScale(a.lat), b.lat - a.lat) * 180) / Math.PI;
}
