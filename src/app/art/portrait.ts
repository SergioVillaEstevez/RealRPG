import { elementOf } from '../core/elements';
import { ClassId, Hero, Item, Slot } from '../core/models';
import { alpha, G, mix } from './ink';
import { faceOf } from './face-shapes';
import * as body from './portrait-body';
import { dress, Sheet } from './portrait-body';
import * as draw from './portrait-gear';
import { drawBack, drawHead } from './portrait-head';
import { POSES, step } from './portrait-pose';

/** Size of the half-length drawing; the head stands on x = 500. */
export const ART_W = 1000;
export const ART_H = 1300;

type Gear = Partial<Record<Slot, Item>>;
export interface Mood {
  closed?: boolean;
  fierce?: boolean;
  /** Head to toe, fitted to the sheet; otherwise the head stays at its place. */
  full?: boolean;
}
/** The sheet for the whole body. */
export const FULL = { x: -480, y: 10, w: 1960, h: 3010 };

function weapon(g: G, cls: ClassId, item: Item, pull: number) {
  if (cls === 'arquero') draw.bow(g, item, pull);
  else if (cls === 'mago' || cls === 'sanador') draw.staff(g, cls, item);
  else {
    // The greatsword earns its name.
    if (cls === 'guerrero') g.scale(1.26, 1.02);
    draw.sword(g, cls, item);
  }
}
const RAD = Math.PI / 180;

export function drawPortrait(g: G, hero: Hero, gear: Gear, mood: Mood = {}) {
  const { cls } = hero;
  const look = faceOf(hero);
  const { skin, aura } = look;
  const girl = look.body === 'b';
  const pose = POSES[cls];
  const s = new Sheet(g, girl, pose.lean);
  const b = body.bones(s, pose);
  const d = dress(cls, gear.pecho);
  const gloves = gear.guantes;
  const arms = gear.arma;
  const scarf = mix(aura, '#1a1230', 0.25);
  const [nx, ny] = s.at(320, 134);
  const [ux, uy] = new Sheet(g, girl).at(320, 134);
  const head = (fn: () => void) => {
    g.save();
    // The neck is the hinge; without lean the head stands over x = 0.
    g.translate(nx, ny);
    g.rotate(pose.lean * 0.5 + pose.tilt);
    g.translate((girl ? 0 : 6) - ux, (girl ? 402 : 376) - uy);
    g.scale(0.94, 0.94);
    fn();
    g.restore();
  };
  const arm = (i: 0 | 1) => {
    const a = pose.arms[i];
    const bone = b.arms[i];
    const [x, y] = body.gripAt(s, bone, a);
    body.forearm(s, skin, bone, gloves);
    if (arms && a.hold !== undefined) {
      g.save();
      g.translate(x, y);
      g.rotate(a.hold * RAD);
      const [rx, ry] = body.gripAt(s, b.arms[1], pose.arms[1]);
      weapon(g, cls, arms, cls === 'arquero' ? Math.hypot(rx - x, ry - y) - 92 : 0);
      g.restore();
    }
    if (a.hand === 'open') {
      const [ox, oy] = step(bone[2], cls === 'mago' ? 172 : 176, cls === 'mago' ? 96 : 62);
      const [px, py] = [(ox - 318) * 2.9 + (cls === 'mago' ? 0 : 90), oy * 2.9 + 155];
      draw.spell(g, px, py, aura, cls === 'sanador');
    }
    body.hand(s, skin, bone, a, gloves);
    body.sleeve(s, d, bone);
    if (i) body.shoulder(s, d, bone[0], a.upper);
    if (i && arms && cls === 'tanque') {
      g.save();
      g.translate(x - 20, y - 60);
      g.rotate(0.05);
      g.scale(1.12, 1.12);
      draw.shield(g, arms);
      g.restore();
    }
  };

  g.save();
  if (mood.full) {
    const [x, y, w, h] = pose.box;
    const k = Math.min(FULL.w / (w * 2.9), FULL.h / (h * 2.9));
    g.translate(FULL.x + FULL.w / 2, FULL.y + FULL.h);
    g.scale(k, k);
    g.translate(-(x - 318) * 2.9, -((y + h) * 2.9 + 155));
  } else {
    g.translate(ART_W / 2 - (nx - ux), -(ny - uy));
  }
  g.lineCap = 'round';
  g.save();
  g.translate(nx - ux, ny - uy);
  if (gear.reliquia) draw.relic(g, gear.reliquia, cls === 'arquero' ? 420 : -400, 330);
  g.restore();
  if (gear.capa) body.cape(s, gear.capa, pose.cape);
  if (cls === 'arquero') body.quiver(s, aura, d.trim);
  if (cls === 'asesino') body.scarf(s, scarf, true);
  head(() => drawBack(g, look));
  body.coatBack(s, d, pose.back);
  body.legs(s, d, pose, b, gear.botas);
  body.neck(s, skin);
  body.shirt(s, d);
  body.belt(s, d);
  if (cls === 'arquero') body.strap(s, d.trim);
  if (cls === 'mago' || cls === 'sanador') body.regalia(s, cls, aura, d.trim);
  body.coatRight(s, d, pose.tails[1]);
  body.coatLeft(s, d, pose.tails[0]);
  body.hood(s, d);
  if (gear.capa) body.fur(s, gear.capa);
  if (cls === 'asesino') body.scarf(s, scarf, false);
  arm(1);
  head(() => {
    drawHead(g, look, mood.closed ?? false, mood.fierce || arms?.rank === 5);
    if (gear.casco) draw.crown(g, gear.casco);
  });
  arm(0);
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
        const rest = [0, 1].map((k) => {
          const from: [number, number] = k ? [427, 198] : [262, 200];
          const elbow = step(from, k ? 14 : -14, 130);
          return [from, elbow, step(elbow, k ? 5 : -5, 100)] as [number, number][];
        });
        const { tails, back } = POSES.sanador;
        body.coatBack(s, d, back);
        body.shirt(s, d);
        body.belt(s, d);
        body.coatRight(s, d, tails[1]);
        body.coatLeft(s, d, tails[0]);
        body.hood(s, d);
        rest.forEach((r) => body.sleeve(s, d, r));
        return body.shoulder(s, d, rest[1][0], 14);
      }
      case 'casco':
        return draw.crown(g, item);
      case 'guantes': {
        const bone: [number, number][] = [
          [0, 0],
          [250, 300],
          [150, 350],
        ];
        body.forearm(s, '', bone, item);
        return body.hand(s, '', bone, { upper: 0, fore: 0, hand: 'fist' }, item);
      }
      case 'botas':
        return body.shoes(s, item);
      case 'capa':
        body.cape(s, item, { wind: 0, long: 0.9 });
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
