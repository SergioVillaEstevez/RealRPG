import { elementOf } from '../core/elements';
import { ClassId, Hero, Item, Slot } from '../core/models';
import { alpha, G, mix } from './ink';
import * as body from './portrait-body';
import { Dress, dress, GRIP, GRIP_LOW, Sheet } from './portrait-body';
import * as draw from './portrait-gear';
import { drawBack, drawHead } from './portrait-head';

/** Size of the half-length drawing; the head stands on x = 500. */
export const ART_W = 1000;
export const ART_H = 1300;

type Gear = Partial<Record<Slot, Item>>;
export interface Mood {
  closed?: boolean;
  fierce?: boolean;
}

/** Turn of the weapon in the hand; past half a turn the blade points to the ground. */
const HOLD: Record<ClassId, number> = {
  guerrero: Math.PI + 0.16,
  tanque: Math.PI + 0.2,
  asesino: Math.PI - 0.28,
  mago: -0.05,
  sanador: -0.05,
  arquero: 0.12,
};
function weapon(g: G, cls: ClassId, item: Item) {
  if (cls === 'arquero') draw.bow(g, item);
  else if (cls === 'mago' || cls === 'sanador') draw.staff(g, cls, item);
  else draw.sword(g, cls, item);
}
/** Coat with whatever is worn under it; the arms go between its layers. */
function coat(s: Sheet, d: Dress, arm: () => void) {
  body.coatRight(s, d);
  arm();
  body.sleeveRight(s, d);
  body.hood(s, d);
  body.shoulder(s, d);
  body.coatLeft(s, d);
}

export function drawPortrait(g: G, hero: Hero, gear: Gear, mood: Mood = {}) {
  const { look, cls } = hero;
  const { skin, aura } = look;
  const girl = look.body === 'b';
  const s = new Sheet(g, girl);
  const d = dress(cls, gear.pecho);
  const gloves = gear.guantes;
  const arms = gear.arma;
  const scarf = mix(aura, '#1a1230', 0.25);
  /** The second dagger and the shield need the other arm; the rest keep it in the pocket. */
  const busy = cls === 'asesino' || cls === 'tanque';
  const head = (fn: () => void) => {
    g.save();
    g.translate(girl ? 0 : 6, girl ? 402 : 376);
    g.rotate(girl ? -0.045 : 0.06);
    g.scale(0.94, 0.94);
    fn();
    g.restore();
  };
  const hold = ([x, y]: [number, number], turn: number, fn: () => void) => {
    g.save();
    g.translate(...s.at(x, y));
    g.rotate(turn);
    fn();
    g.restore();
  };
  g.save();
  g.translate(ART_W / 2, 0);
  g.lineCap = 'round';
  if (gear.reliquia) draw.relic(g, gear.reliquia, -440, 420);
  if (gear.capa) body.cape(s, gear.capa);
  if (cls === 'arquero') body.quiver(s, aura, d.trim);
  if (cls === 'asesino') body.scarf(s, scarf, true);
  head(() => drawBack(g, look));
  body.coatBack(s, d);
  body.legs(s, d);
  body.shoes(s, gear.botas);
  body.neck(s, skin);
  body.shirt(s, d);
  body.belt(s, d);
  if (cls === 'arquero') body.strap(s, d.trim);
  if (cls === 'mago' || cls === 'sanador') body.regalia(s, cls, aura, d.trim);
  coat(s, d, () => {
    if (!busy) return body.pocket(s, skin, d, gloves);
    body.armLow(s, skin, gloves);
    if (arms && cls === 'asesino') hold(GRIP_LOW, Math.PI - 0.34, () => draw.sword(g, cls, arms));
    body.fistLow(s, skin, gloves);
  });
  if (gear.capa) body.fur(s, gear.capa);
  if (cls === 'asesino') body.scarf(s, scarf, false);
  body.forearm(s, skin, gloves);
  if (arms) hold(GRIP, HOLD[cls], () => weapon(g, cls, arms));
  body.fist(s, skin, gloves);
  body.sleeveLeft(s, d);
  if (arms && cls === 'tanque') hold([462, 420], -0.06, () => draw.shield(g, arms));
  head(() => {
    drawHead(g, look, mood.closed ?? false, mood.fierce || arms?.rank === 5);
    if (gear.casco) draw.crown(g, gear.casco);
  });
  g.restore();
  // One light for the whole figure: warm from the upper left, sinking into the aura below.
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const sun = g.createRadialGradient(300, 260, 60, 300, 260, 900);
  sun.addColorStop(0, 'rgba(255,240,215,.12)');
  sun.addColorStop(1, 'rgba(255,240,215,0)');
  g.fillStyle = sun;
  g.fillRect(-600, -200, 2400, 1700);
  const deep = g.createLinearGradient(0, 1500, 0, 3000);
  deep.addColorStop(0, 'rgba(9,7,20,0)');
  deep.addColorStop(1, alpha(mix(aura, '#090714', 0.8), 0.22));
  g.fillStyle = deep;
  g.fillRect(-800, 1500, 2800, 1600);
  g.restore();
}

/* ---------- pictures of single pieces ---------- */
const pictures = new Map<string, string>();
/** The piece as it is drawn on the hunter, trimmed and centred for a tile. */
export function itemArt(item: Item, own: ClassId): string {
  const cls = item.cls ?? own;
  const key = [
    item.slot,
    item.rank,
    item.variant % 3,
    item.slot === 'arma' || item.slot === 'pecho' ? cls + (elementOf(item) ?? '') : '',
  ].join();
  const hit = pictures.get(key);
  if (hit) return hit;
  const paint = (g: G) => {
    const s = new Sheet(g, false);
    g.lineCap = 'round';
    switch (item.slot) {
      case 'pecho': {
        const d = dress(cls, item);
        // Down to the hips: with the tails it would be tiny.
        g.beginPath();
        g.rect(-1200, 0, 2400, 1560);
        g.clip();
        body.coatBack(s, d);
        body.shirt(s, d);
        body.belt(s, d);
        coat(s, d, () => undefined);
        return body.sleeveLeft(s, d);
      }
      case 'casco':
        return draw.crown(g, item);
      case 'guantes':
        body.forearm(s, '', item);
        return body.fist(s, '', item);
      case 'botas':
        return body.shoes(s, item);
      case 'capa':
        body.cape(s, item);
        return body.fur(s, item);
      case 'reliquia':
        return draw.relic(g, item, 0, 0);
      case 'arma': {
        const turned = (a: number, fn: () => void, x = 0) => {
          g.save();
          g.translate(x, 0);
          g.rotate(a);
          fn();
          g.restore();
        };
        if (cls === 'arquero') return turned(0.5, () => draw.bow(g, item));
        // Only the head of the staff: whole, it would be a line.
        if (cls === 'mago' || cls === 'sanador') {
          g.rotate(0.6);
          g.beginPath();
          g.rect(-600, -1600, 1200, 1340);
          g.clip();
          return draw.staff(g, cls, item);
        }
        if (cls === 'asesino') {
          turned(-0.5, () => draw.sword(g, cls, item), 90);
          return turned(0.5, () => draw.sword(g, cls, item), -90);
        }
        turned(cls === 'tanque' ? 0.3 : 0.72, () => draw.sword(g, cls, item));
        if (cls === 'tanque') turned(0.06, () => draw.shield(g, item), 330);
      }
    }
  };
  // Measure on a small sheet, then draw at the final size.
  const probe = document.createElement('canvas');
  const n = 260;
  const span = 3400;
  probe.width = probe.height = n;
  const p = probe.getContext('2d', { willReadFrequently: true })!;
  const y0 = -1500 + (['casco', 'reliquia', 'arma'].includes(item.slot) ? 0 : 1300);
  p.scale(n / span, n / span);
  p.translate(span / 2, -y0);
  p.save();
  paint(p);
  p.restore();
  const px = p.getImageData(0, 0, n, n).data;
  let [l, t, r, b] = [n, n, 0, 0];
  for (let i = 0; i < n * n; i++)
    if (px[i * 4 + 3] > 90) {
      const [x, y] = [i % n, (i / n) | 0];
      l = Math.min(l, x);
      r = Math.max(r, x + 1);
      t = Math.min(t, y);
      b = Math.max(b, y + 1);
    }
  const k = span / n;
  const size = 208;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const z = size / (Math.max(r - l, b - t, 1) * k * 1.06);
  g.translate(size / 2, size / 2);
  g.scale(z, z);
  g.translate(-(((l + r) / 2) * k - span / 2), -(((t + b) / 2) * k + y0));
  paint(g);
  const url = c.toDataURL('image/png');
  pictures.set(key, url);
  return url;
}
