import { OctahedronGeometry, TorusGeometry, Vector3 } from 'three';
import { tail } from './arcana';
import type { Monarch, MonarchId } from '../core/monarch';
import { MONARCHS } from '../core/monarch';
import type { Guise } from '../core/quirks';
import { Actor } from './actor';
import { facet, lock, Paint, Rig, Skin, spike, V3 } from './kit';

/** What only a monarch wears: something over the head and something behind the back. */
export interface Regalia {
  /** Puts it on; if it was on another figure, it leaves that one. */
  wear(a: Actor): void;
  loosen(): void;
  update(dt: number): void;
  dispose(): void;
}

const horn = (pts: V3[], w: number) => lock(pts, w, w * 0.85, 12, 7);

type Dress = MonarchId | 'colas' | 'aros';
const GUISE: Record<Guise, Dress> = {
  ...{ alas: 'sombras', puas: 'hielo', astas: 'bestias', sol: 'fuego', tambores: 'tormenta' },
  ...{ colas: 'colas', aros: 'aros' },
};
/** That of a monarch by name, or that of a gift let loose. */
export function buildRegalia(who: MonarchId | Monarch): Regalia {
  const m = typeof who === 'string' ? MONARCHS.find((x) => x.id === who)! : who;
  const { color, dark } = m;
  const id: Dress = m.gift ? GUISE[m.gift.mode.guise] : (m.id as MonarchId);
  const skin = new Skin(color, 0.0042);
  const [head, back] = [new Rig(skin), new Rig(skin)];
  head.bone('all', null, [0, 0, 0]);
  back.bone('all', null, [0, 0.4, -0.2]);
  back.bone('turn', 'all', [0, 0.06, -0.12]);
  for (const s of ['L', 'R']) back.bone('wing' + s, 'all', [0, 0, 0]);
  const deep: Paint = { color: dark, metal: 0.7 };
  const lit: Paint = { color, glow: 0.85 };
  const hot: Paint = { color: '#fff6e0', glow: 1, ink: false };

  /** Points around the brow, higher at the front. */
  const crown = (n: number, make: (i: number, k: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const a = ((i - (n - 1) / 2) / (n - 1)) * Math.PI * 1.1;
      const [tall, wide] = make(i, Math.cos(a));
      const at: V3 = [Math.sin(a) * 0.136, 0.262, 0.012 + Math.cos(a) * 0.136];
      const r: V3 = [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.38];
      head.add('all', spike(tall, wide), deep, { p: at, r });
      head.add('all', new OctahedronGeometry(1), lit, {
        p: [at[0] * 1.08, at[1] + 0.012, at[2] + 0.004],
        s: [0.014, 0.026, 0.014],
      });
    }
  };
  /** Blades that open like a fan on each side. */
  const fan = (
    n: number,
    make: (i: number) => { a: number; l: number; w: number; bend: number },
  ) => {
    for (const s of [1, -1])
      for (let i = 0; i < n; i++) {
        const { a, l, w, bend } = make(i);
        const [x, y] = [Math.sin(a) * s, Math.cos(a)];
        const p = (d: number, off = 0): V3 => [
          x * d + y * off * s,
          y * d - x * off * s,
          -0.02 - d * 0.16 - i * 0.012,
        ];
        const path = [p(0.1), p(0.1 + l * 0.5, bend * 0.4), p(0.1 + l, bend)];
        const wing = 'wing' + (s > 0 ? 'L' : 'R');
        back.add(wing, facet(lock(path, w, w * 0.22, 8, 5)), deep);
        // The edge that shines, a little ahead of the blade.
        back.add(
          wing,
          lock(
            path.map(([u, v, d]): V3 => [u, v, d + w * 0.2]),
            w * 0.3,
            w * 0.12,
            8,
            4,
          ),
          lit,
        );
      }
  };
  const ring = (r: number, w: number, paint: Paint) =>
    back.add('turn', new TorusGeometry(r, w, 6, 48), paint);

  const tails: ReturnType<typeof tail>[] = [];
  if (id === 'sombras') {
    crown(7, (i, c) => [0.1 + c * 0.09, 0.02]);
    fan(5, (i) => ({
      a: 0.55 + i * 0.44,
      l: 0.98 - Math.abs(i - 1.5) * 0.12,
      w: 0.075,
      bend: -0.2,
    }));
    ring(0.3, 0.012, lit);
  } else if (id === 'hielo') {
    crown(5, (i, c) => [0.12 + c * 0.13, 0.026]);
    for (let i = 0; i < 11; i++) {
      const a = ((i - 5) / 5) * 2;
      const l = 0.5 + Math.cos(a) * 0.12 + (i % 2) * 0.24;
      const at: V3 = [Math.sin(a) * 0.2, Math.cos(a) * 0.2, -0.05 - (i % 2) * 0.04];
      back.add('all', spike(l, 0.055, 0, 5), i % 2 ? { color: '#bfeeff', metal: 0.9 } : lit, {
        p: at,
        r: [-0.18, 0, -a],
      });
    }
  } else if (id === 'bestias') {
    for (const s of [1, -1]) {
      const p: V3[] = [
        [s * 0.07, 0.2, 0.03],
        [s * 0.2, 0.25, -0.02],
        [s * 0.29, 0.38, 0.02],
        [s * 0.23, 0.52, 0.12],
      ];
      head.add('all', horn(p, 0.036), { color: '#efe0c4', metal: 0.2 });
      head.add('all', horn(p.slice(0, 2), 0.041), deep);
    }
    // Ribs of something that was bigger.
    for (const s of [1, -1])
      for (let i = 0; i < 4; i++) {
        const y = 0.16 - i * 0.17;
        const l = 0.62 - i * 0.08;
        const p: V3[] = [
          [s * 0.05, y, -0.04],
          [s * l * 0.7, y + 0.2, -0.14],
          [s * l, y + 0.05, 0.1],
          [s * l * 0.82, y - 0.08, 0.3],
        ];
        back.add('wing' + (s > 0 ? 'L' : 'R'), horn(p, 0.034), {
          color: i % 2 ? '#d9c29a' : '#f3e6cc',
          metal: 0.2,
        });
      }
    for (let i = 0; i < 5; i++)
      back.add('all', new OctahedronGeometry(1), lit, {
        p: [0, 0.2 - i * 0.15, -0.05],
        s: [0.045, 0.06, 0.03],
      });
  } else if (id === 'fuego') {
    crown(7, (i, c) => [0.09 + c * 0.1 + (i % 2) * 0.05, 0.024]);
    ring(0.42, 0.022, lit);
    ring(0.36, 0.01, hot);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      back.add('turn', spike(i % 2 ? 0.2 : 0.34, 0.05, 0.03), i % 2 ? deep : lit, {
        p: [Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0],
        r: [0, 0, -a],
      });
    }
  } else if (id === 'colas') {
    // Tails of living fire, from the small of the back up and out.
    for (const s of [1, -1])
      for (let i = 0; i < 3; i++) {
        const [wide, tall] = [0.3 + i * 0.34, 0.95 - i * 0.34];
        const p: V3[] = [
          [s * 0.03, -0.42, -0.02],
          [s * wide * 0.5, -0.5 + i * 0.03, -0.32],
          [s * wide * 1.05, -0.3 + tall * 0.35, -0.6],
          [s * wide * 1.25, tall * 0.85, -0.62],
          [s * wide * 0.95, tall * 1.3, -0.42],
        ];
        tails.push(
          tail(
            p.map((q) => new Vector3(...q)),
            color,
            0.105,
            i * 2.1 + s,
          ),
        );
      }
    // Two ears of flame, and nothing on the brow.
    for (const s of [1, -1])
      head.add(
        'all',
        lock(
          [
            [s * 0.07, 0.2, 0.01],
            [s * 0.11, 0.31, -0.01],
            [s * 0.12, 0.42, -0.05],
          ],
          0.045,
          0.022,
          8,
          6,
        ),
        { color, glow: 0.7 },
      );
  } else if (id === 'aros') {
    // Rings that turn behind the back, open like an eye, with sparks that go round.
    ring(0.5, 0.013, lit);
    ring(0.38, 0.007, hot);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 ? 0.5 : 0.38;
      back.add('turn', new OctahedronGeometry(1), i % 2 ? lit : hot, {
        p: [Math.sin(a) * r, Math.cos(a) * r, 0],
        s: [0.03, 0.075, 0.03],
        r: [0, 0, -a],
      });
    }
  } else {
    // A bolt for each horn.
    for (const s of [1, -1])
      head.add(
        'all',
        facet(
          lock(
            [
              [s * 0.08, 0.23, 0.05],
              [s * 0.17, 0.36, 0.03],
              [s * 0.13, 0.37, 0.03],
              [s * 0.26, 0.56, 0],
            ],
            0.026,
            0.014,
            3,
            4,
          ),
        ),
        lit,
      );
    ring(0.46, 0.012, lit);
    // The drums of thunder.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p: V3 = [Math.sin(a) * 0.46, Math.cos(a) * 0.46, 0];
      back.add('turn', facet(new OctahedronGeometry(0.13, 1)), deep, { p, s: [1, 1, 0.62] });
      back.add('turn', new TorusGeometry(0.09, 0.015, 5, 18), lit, { p: [p[0], p[1], 0.05] });
    }
  }
  head.bake();
  back.bake();
  if (tails.length) back.bones['all'].add(...tails);

  let t = 0;
  const spin = {
    sombras: 0.5,
    hielo: 0,
    bestias: 0,
    fuego: 0.7,
    tormenta: 0.35,
    colas: 0,
    aros: 1.5,
  }[id];
  const own = {
    wear(a: Actor) {
      const { head: h, torso } = a.rig.bones;
      if (head.root.parent === h) return;
      h.add(head.root);
      torso.add(back.root);
    },
    loosen() {
      head.root.removeFromParent();
      back.root.removeFromParent();
    },
    update(dt: number) {
      t += dt;
      skin.u.uTime.value = t;
      for (const o of tails) o.material.uniforms['t'].value = t;
      // It grows out of the back when it comes.
      const k = 1 - (1 - Math.min(1, t * 2.4)) ** 3;
      head.root.scale.setScalar(0.4 + k * 0.6);
      back.root.scale.setScalar(k);
      back.bones['turn'].rotation.z += dt * spin;
      const beat = Math.sin(t * 2.1) * 0.07;
      back.bones['wingL'].rotation.y = beat;
      back.bones['wingR'].rotation.y = -beat;
      back.bones['all'].position.y = 0.4 + Math.sin(t * 1.7) * 0.012;
    },
    dispose() {
      own.loosen();
      for (const o of tails) {
        o.geometry.dispose();
        o.material.dispose();
      }
      head.dispose();
      back.dispose();
    },
  };
  return own;
}
