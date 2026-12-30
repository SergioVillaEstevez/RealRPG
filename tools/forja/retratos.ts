/** What `retratos.js` runs in the browser: the game's own figures, photographed. */
import { buildMount } from '../../src/app/art/bound';
import { buildMonster } from '../../src/app/art/monsters';
import { bringMonsters, mouldName } from '../../src/app/art/sculpt';
import { shoot } from '../../src/app/art/thumbs';
import { MONSTERS } from '../../src/app/core/data';
import { MonsterId } from '../../src/app/core/models';
import { MOUNTS } from '../../src/app/core/mounts';

/** Drawn big and brought down, so that no edge is left with teeth. */
async function small(url: string, side: number) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, side, side);
  return c.toDataURL('image/webp', 0.86).split(',')[1];
}
async function all() {
  const out: Record<string, string> = {};
  for (const id of Object.keys(MONSTERS) as MonsterId[])
    for (const boss of [false, true]) {
      await bringMonsters([[id, boss]]);
      const a = buildMonster(id, boss);
      const url = shoot(a.rig, 1280, [0.05, -0.5, 0], 1.02);
      out[mouldName(id, boss)] = await small(url, 224);
      out[mouldName(id, boss) + '-g'] = await small(url, 640);
    }
  for (const m of MOUNTS) {
    await bringMonsters([[m.monster, m.boss]]);
    out['m-' + m.id] = await small(shoot(buildMount(m).rig, 1024, [0.12, 0.75, 0], 1.05), 256);
  }
  return out;
}
(globalThis as unknown as { retratos: typeof all }).retratos = all;
