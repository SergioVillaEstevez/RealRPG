import {
  DataUtils,
  HalfFloatType,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Actor } from './actor';

/** How wide and how high, in pixels; metres that fit in its height, how much higher than the middle
 * of the head it looks, and how far to the side it turns. */
const FRAMES = {
  bust: [560, 560, 0.86, -0.14, 0.45],
  eyes: [1000, 402, 0.22, -0.04, 0.12],
} as const;
const code = (x: number) =>
  255 * (x <= 0.0031308 ? 12.92 * Math.max(0, x) : 1.055 * Math.min(1, x) ** (1 / 2.4) - 0.055);

/** A picture of somebody who is already in a scene, without taking anything from it. */
export function snapshot(gl: WebGLRenderer, a: Actor, frame: keyof typeof FRAMES): string {
  const [w, h, tall, up, turn] = FRAMES[frame];
  const { root } = a;
  const [home, at, face] = [root.parent, root.position.clone(), root.rotation.y];
  const scene = new Scene();
  scene.add(root);
  root.position.set(0, 0, 0);
  root.rotation.y = turn;
  root.updateMatrixWorld(true);
  const head = a.rig.bones['head'].getWorldPosition(new Vector3());
  const cam = new PerspectiveCamera(16, w / h, 0.1, 20);
  // The bone is at the neck.
  const y = head.y + 0.11 + up;
  cam.position.set(head.x, y, head.z + tall / 2 / Math.tan((8 * Math.PI) / 180));
  cam.lookAt(head.x, y, head.z);
  const rt = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: 4 });
  gl.setRenderTarget(rt);
  gl.setClearColor(0, 0);
  gl.clear();
  gl.render(scene, cam);
  const raw = new Uint16Array(w * h * 4);
  gl.readRenderTargetPixels(rt, 0, 0, w, h, raw);
  gl.setRenderTarget(null);
  rt.dispose();
  home?.add(root);
  root.position.copy(at);
  root.rotation.y = face;

  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [to, from] = [(j * w + i) * 4, ((h - 1 - j) * w + i) * 4];
      const alpha = Math.min(1, DataUtils.fromHalfFloat(raw[from + 3]));
      if (alpha <= 0) continue;
      for (let c = 0; c < 3; c++)
        image.data[to + c] = code(DataUtils.fromHalfFloat(raw[from + c]) / alpha);
      image.data[to + 3] = alpha * 255;
    }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
