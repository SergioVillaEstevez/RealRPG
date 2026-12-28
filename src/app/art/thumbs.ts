import { Box3, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { ClassId, Item, MonsterId } from '../core/models';
import { elementOf } from '../core/elements';
import { addWeapon, paletteOf } from './gear';
import { humanBones } from './hunter';
import { addArmor } from './tailor';
import { Rig, Skin, TONE, V3 } from './kit';
import { Mount } from '../core/mounts';
import { buildMount } from './bound';
import { buildMonster } from './monsters';

let gl: WebGLRenderer | null = null;
const cache = new Map<string, string>();

function shoot(rig: Rig, size: number, turn: V3, pad = 1.08, head = false): string {
  if (!gl) {
    gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    // If the phone drops the context, start again on the next request.
    gl.domElement.addEventListener('webglcontextlost', () => (gl = null));
  }
  const scene = new Scene();
  rig.root.rotation.set(...turn);
  scene.add(rig.root);
  const box = new Box3().setFromObject(rig.root);
  const c = box.getCenter(new Vector3());
  const s = box.getSize(new Vector3());
  if (head) c.set(c.x + s.x * 0.2, c.y + s.y * 0.2, c.z);
  const cam = new PerspectiveCamera(20, 1, 0.01, 50);
  const d = ((Math.max(s.x, s.y) / 2) * pad) / Math.tan((10 * Math.PI) / 180) + s.z / 2;
  cam.position.set(c.x, c.y, c.z + d);
  gl.setSize(size, size, false);
  // Always in plain light, whatever the hour outside.
  const tone = TONE.value.clone();
  TONE.value.set(1, 1, 1);
  gl.render(scene, cam);
  TONE.value.copy(tone);
  const url = gl.domElement.toDataURL('image/png');
  rig.dispose();
  return url;
}

/** A piece of gear on its own, and the way it is best looked at. */
export function pieceRig(item: Item, cls: ClassId): { rig: Rig; turn: V3; pad: number } {
  const c = item.cls ?? cls;
  const rig = new Rig(new Skin(paletteOf(item).glow, 0.006));
  humanBones(rig);
  let turn: V3 = [0.08, -0.45, 0];
  let pad = 1.08;
  if (item.slot === 'arma') {
    for (const [i, b] of ['handR', 'handL', 'shield'].entries()) {
      const g = rig.bones[b];
      rig.root.add(g);
      g.position.set(
        c === 'tanque' ? (i === 2 ? 0.1 : -0.12) : 0,
        c === 'tanque' && i === 0 ? -0.25 : 0,
        i === 2 ? 0.1 : 0,
      );
      g.rotation.set(0, 0, 0);
      if (c === 'asesino') {
        g.position.set(i ? 0.1 : -0.1, 0, i * 0.05);
        g.rotation.z = i ? 0.38 : -0.38;
      }
    }
    addWeapon(rig, c, item);
    turn =
      c === 'arquero'
        ? [0, -1.2, 0.5]
        : c === 'tanque'
          ? [0, -0.25, -0.15]
          : c === 'asesino'
            ? [0, -0.2, 0]
            : [0, -0.35, -0.72];
    pad = 0.98;
    if (c === 'mago' || c === 'sanador') pad = 0.62;
  } else {
    if (item.slot === 'guantes') {
      rig.bones['armL'].rotation.set(-0.3, 0, 0.35);
      rig.bones['armR'].rotation.set(-0.3, 0, -0.35);
      rig.bones['armL'].position.x = 0.03;
      rig.bones['armR'].position.x = -0.03;
    }
    if (item.slot === 'capa') turn = [0.05, Math.PI - 0.4, 0];
    addArmor(rig, item);
  }
  rig.bake();
  return { rig, turn, pad };
}
/** Inventory pictures are the real 3D pieces, so what you see is what you wear. */
export function itemImage(item: Item, cls: ClassId, size = 192): string {
  const c = item.cls ?? cls;
  const key = [
    size,
    item.slot,
    item.rank,
    item.variant,
    item.slot === 'arma' ? c + elementOf(item) : '',
  ].join('-');
  let url = cache.get(key);
  if (url) return url;
  const { rig, turn, pad } = pieceRig(item, cls);
  rig.root.updateMatrixWorld(true);
  url = shoot(rig, size, turn, pad, pad < 0.7);
  cache.set(key, url);
  return url;
}

export function monsterImage(id: MonsterId, boss = false, size = 224): string {
  const key = `m-${id}-${boss}-${size}`;
  let url = cache.get(key);
  if (!url) cache.set(key, (url = shoot(buildMonster(id, boss).rig, size, [0.05, -0.5, 0], 1.02)));
  return url;
}

export function mountImage(m: Mount): string {
  const key = 'mount-' + m.id;
  const url = cache.get(key) ?? shoot(buildMount(m).rig, 256, [0.12, 0.75, 0], 1.05);
  cache.set(key, url);
  return url;
}
