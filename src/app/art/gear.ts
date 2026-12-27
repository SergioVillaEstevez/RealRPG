import { ELEMENTS, ElementId, elementOf } from '../core/elements';
import { BoxGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import { ClassId, Item, Slot } from '../core/models';
import { bust, facet, loft, lock, Paint, Rig, sculpt, sheet, spike, V3 } from './kit';

export interface Palette {
  plate: string;
  dark: string;
  trim: string;
  glow: string;
  cloth: string;
}
/** Low ranks are leather and dull iron; high ranks go black and burn. */
export const PALETTES: Palette[] = [
  { plate: '#5b5f6b', dark: '#3a2f2a', trim: '#7d6a4f', glow: '#8fa3c0', cloth: '#4a4038' },
  { plate: '#5f7a78', dark: '#22312f', trim: '#a9c4b4', glow: '#4dffa0', cloth: '#1f4a3a' },
  { plate: '#3f6597', dark: '#17243d', trim: '#b9d8f2', glow: '#3fc0ff', cloth: '#16386b' },
  { plate: '#4b3a78', dark: '#1a1330', trim: '#c9b2ff', glow: '#a15cff', cloth: '#3a1a6e' },
  { plate: '#6b1f2a', dark: '#1d0b10', trim: '#f0bd57', glow: '#ff9a2e', cloth: '#7a1420' },
  { plate: '#20202c', dark: '#0b0b13', trim: '#7d7f98', glow: '#ff2f55', cloth: '#12101c' },
];
const M = (color: string, metal = 1): Paint => ({ color, metal });
const G = (color: string): Paint => ({ color, glow: 1 });

export const paletteOf = (item: Item): Palette => {
  const p = PALETTES[item.rank];
  // S gear glows in one of three colours so two sets never look alike.
  return item.rank === 5 ? { ...p, glow: ['#ff2f55', '#7d5bff', '#2fd6ff'][item.variant % 3] } : p;
};

/* ---------- armour ---------- */
export function addArmor(rig: Rig, item: Item, slim = false) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  switch (item.slot) {
    case 'pecho': {
      rig.add(
        'torso',
        slim
          ? facet(
              sculpt(
                loft(
                  [
                    [0.0, 0.126, 0.1],
                    [0.1, 0.104, 0.088],
                    [0.2, 0.122, 0.1, 0.004],
                    [0.31, 0.158, 0.116, 0.006],
                    [0.42, 0.168, 0.104],
                    [0.5, 0.104, 0.08],
                  ],
                  22,
                  3,
                ),
                bust(0.084),
              ),
            )
          : facet(
              loft(
                [
                  [0.02, 0.138, 0.104],
                  [0.14, 0.142, 0.112],
                  [0.3, 0.182, 0.138, 0.008],
                  [0.42, 0.19, 0.12],
                  [0.5, 0.12, 0.088],
                ],
                10,
                1,
                0.12,
              ),
            ),
        M(c.plate, r ? 1 : 0.3),
      );
      // Breast plates and sternum line.
      if (slim) {
        // Trim following the lower edge of each cup.
        rig.pair(
          'torso',
          lock(
            [
              [0.0, 0.246, 0.118],
              [0.066, 0.232, 0.146],
              [0.14, 0.262, 0.066],
            ],
            0.009,
            0.007,
            8,
            4,
            0.6,
          ),
          r >= 2 ? M(c.trim) : M(c.dark, 0.6),
        );
      } else
        rig.pair(
          'torso',
          facet(
            loft(
              [
                [0.19, 0.03, 0.014],
                [0.25, 0.08, 0.045],
                [0.36, 0.088, 0.05],
                [0.44, 0.05, 0.02],
              ],
              6,
              1,
              0.1,
            ),
          ),
          M(c.plate, r ? 1 : 0.4),
          { p: [0.084, 0, 0.112], r: [-0.06, 0.22, 0.06] },
        );
      if (r >= 1)
        rig.add(
          'torso',
          facet(
            loft(
              [
                [0.06, 0.012, 0.01],
                [0.3, 0.026, 0.018],
                [0.46, 0.01, 0.01],
              ],
              4,
              1,
            ),
          ),
          M(c.trim),
          slim ? { p: [0, 0, 0.108], s: [0.7, 1, 1] } : { p: [0, 0, 0.142] },
        );
      if (r >= 2) {
        rig.add('torso', facet(new OctahedronGeometry(0.03)), G(c.glow), {
          p: slim ? [0, 0.375, 0.128] : [0, 0.33, 0.168],
          s: [0.8, 1.4, 0.5],
        });
        rig.pair(
          'torso',
          lock(
            slim
              ? [
                  [0.012, 0.21, 0.108],
                  [0.055, 0.16, 0.1],
                  [0.1, 0.07, 0.062],
                ]
              : [
                  [0.02, 0.3, 0.17],
                  [0.09, 0.25, 0.165],
                  [0.15, 0.12, 0.1],
                ],
            0.007,
            0.006,
          ),
          G(c.glow),
        );
      }
      // Abs plates.
      for (let i = 0; i < 3; i++)
        rig.add(
          'torso',
          facet(
            loft(
              [
                [-0.03, 0.1 - i * 0.004, 0.03],
                [0.03, 0.112, 0.035],
              ],
              8,
              1,
              0.3,
            ),
          ),
          M(i % 2 ? c.plate : c.dark, r ? 0.9 : 0.2),
          slim
            ? { p: [0, 0.17 - i * 0.062, 0.07 + i * 0.006], s: [0.72, 1, 0.9] }
            : { p: [0, 0.18 - i * 0.065, 0.088] },
        );
      // Pauldrons: more layers and more spikes with rank.
      for (const side of [1, -1]) {
        const bone = side > 0 ? 'armL' : 'armR';
        const layers = 1 + Math.min(3, Math.ceil(r / 1.5));
        for (let i = 0; i < layers; i++)
          rig.add(
            bone,
            facet(
              loft(
                [
                  [0.075, 0.03, 0.04],
                  [0.045, 0.085, 0.092],
                  [-0.035, 0.1, 0.1],
                  [-0.05, 0.085, 0.088],
                ],
                8,
                1,
                0.15,
              ),
            ),
            M(i % 2 ? c.dark : c.plate, r ? 1 : 0.3),
            {
              p: [0.028, 0.045 - i * 0.055, 0],
              r: [0, 0, -0.35 + i * 0.12],
              s: (1 - i * 0.12) * (1 + r * 0.045) * (slim ? 0.8 : 1),
            },
            side < 0,
          );
        if (r >= 1)
          rig.add(
            bone,
            new TorusGeometry(0.088, 0.008, 4, 10, Math.PI * 1.1),
            M(c.trim),
            { p: [0.035, 0.015, 0], r: [Math.PI / 2, 0.4, -0.9], s: 1 + r * 0.04 },
            side < 0,
          );
        const spikes = [0, 0, 1, 2, 2, 3][r];
        for (let i = 0; i < spikes; i++)
          rig.add(
            bone,
            spike(0.13 + r * 0.022 - i * 0.03, 0.026, v === 1 ? 0.06 : -0.03),
            r === 5 && i === 0 ? G(c.glow) : M(v === 2 ? c.plate : c.trim),
            { p: [0.05 + i * 0.03, 0.09 - i * 0.045, -0.02], r: [-0.2, 0, -0.45 - i * 0.42] },
            side < 0,
          );
        if (r >= 3)
          rig.add(
            bone,
            facet(new OctahedronGeometry(0.022)),
            G(c.glow),
            { p: [0.11, 0.03, 0.055] },
            side < 0,
          );
      }
      // Faulds.
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.62;
        const len = 0.13 + (r >= 3 ? 0.06 : 0) + (Math.abs(i - 2) === 1 ? 0.03 : 0);
        rig.add(
          'hips',
          facet(
            loft(
              [
                [0.06, 0.05, 0.014],
                [-len * 0.4, 0.056, 0.016, 0.012],
                [-len, r >= 2 ? 0.012 : 0.044, 0.008, 0.02],
              ],
              6,
              1,
              0.3,
            ),
          ),
          M(i % 2 ? c.dark : c.plate, r ? 1 : 0.2),
          {
            p: [Math.sin(a) * (slim ? 0.166 : 0.148), 0.02, Math.cos(a) * 0.115],
            r: slim ? [-0.12 * Math.cos(a), a, 0.2 * Math.sin(a)] : [0, a, 0],
          },
        );
      }
      rig.add(
        'torso',
        facet(
          loft(
            [
              [0.47, 0.115, 0.095],
              [0.52, 0.084, 0.08],
              [0.548, 0.092, 0.086],
            ],
            10,
            1,
          ),
        ),
        M(c.dark, 0.6),
      );
      break;
    }
    case 'casco': {
      // Open-faced so the character stays recognisable; crowns, horns and visors come with rank.
      rig.add(
        'head',
        loft(
          [
            [0.1, 0.112, 0.118, -0.012],
            [0.17, 0.123, 0.134, -0.01],
            [0.235, 0.105, 0.118, -0.01],
            [0.285, 0.04, 0.05, -0.01],
            [0.295, 0.004, 0.004, -0.01],
          ],
          14,
          3,
        ),
        M(c.plate, r ? 1 : 0.4),
      );
      rig.pair(
        'head',
        facet(
          loft(
            [
              [-0.02, 0.012, 0.03, 0.03],
              [0.06, 0.016, 0.055, 0.012],
              [0.15, 0.014, 0.06, 0],
            ],
            6,
            1,
          ),
        ),
        M(c.plate, r ? 1 : 0.4),
        { p: [0.108, 0.02, 0.01], r: [0, 0.1, 0.06] },
      );
      rig.add(
        'head',
        facet(
          loft(
            [
              [-0.018, 0.1, 0.02],
              [0.02, 0.112, 0.024],
              [0.045, 0.02, 0.012, 0.004],
            ],
            8,
            1,
            0.1,
          ),
        ),
        M(c.trim),
        { p: [0, 0.165, 0.112], r: [-0.12, 0, 0] },
      );
      if (r >= 1)
        rig.add(
          'head',
          lock(
            [
              [0, 0.2, 0.13],
              [0, 0.3, 0.06],
              [0, 0.3, -0.08],
              [0, 0.2, -0.17],
            ],
            0.014,
            0.03,
          ),
          M(c.trim),
        );
      if (r >= 2)
        rig.add('head', facet(new OctahedronGeometry(0.02)), G(c.glow), {
          p: [0, 0.195, 0.14],
          s: [0.8, 1.5, 0.6],
        });
      if (r >= 2) {
        const n = r >= 4 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const L = 0.13 + r * 0.03 - i * 0.07;
          const path: V3[] =
            v === 0
              ? [
                  [0.1, 0.2, 0],
                  [0.18, 0.24 - i * 0.05, -0.02],
                  [0.2, 0.24 + L, -0.02],
                ]
              : v === 1
                ? [
                    [0.09, 0.22, 0],
                    [0.15, 0.27, -0.08],
                    [0.13 + i * 0.05, 0.25 + L * 0.5, -0.12 - L],
                  ]
                : [
                    [0.06 + i * 0.045, 0.24, 0.03],
                    [0.07 + i * 0.06, 0.26 + L * 0.5, 0.01],
                    [0.075 + i * 0.075, 0.24 + L, -0.01],
                  ];
          rig.pair(
            'head',
            lock(path, 0.024, 0.02, 8, 5),
            r === 5 && i === 1 ? G(c.glow) : M(r === 5 ? c.dark : c.trim),
          );
        }
      }
      if (r >= 3)
        rig.pair(
          'head',
          lock(
            [
              [0.02, 0.155, 0.137],
              [0.07, 0.165, 0.125],
              [0.118, 0.19, 0.06],
            ],
            0.006,
            0.006,
          ),
          G(c.glow),
        );
      break;
    }
    case 'guantes':
      for (const side of [1, -1]) {
        const m = side < 0;
        const bone = m ? 'foreR' : 'foreL';
        rig.add(
          bone,
          facet(
            loft(
              [
                [-0.02, 0.05, 0.052],
                [-0.09, 0.056, 0.058],
                [-0.2, 0.042, 0.044],
                [-0.225, 0.048, 0.05],
              ],
              8,
              1,
              0.1,
            ),
          ),
          M(c.plate, r ? 1 : 0.3),
          {},
          m,
        );
        rig.add(
          bone,
          facet(
            loft(
              [
                [-0.215, 0.034, 0.042],
                [-0.27, 0.04, 0.05],
                [-0.33, 0.028, 0.036],
              ],
              7,
              1,
            ),
          ),
          M(c.dark, 0.7),
          {},
          m,
        );
        if (r >= 1)
          rig.add(
            bone,
            facet(
              loft(
                [
                  [-0.03, 0.006, 0.02],
                  [-0.1, 0.02, 0.03],
                  [-0.2, 0.004, 0.01],
                ],
                4,
                1,
              ),
            ),
            M(c.trim),
            { p: [0.05, 0, 0] },
            m,
          );
        if (r >= 2)
          rig.add(
            bone,
            lock(
              [
                [0.058, -0.04, 0.02],
                [0.066, -0.11, 0.02],
                [0.05, -0.2, 0.02],
              ],
              0.006,
              0.006,
            ),
            G(c.glow),
            {},
            m,
          );
        for (let i = 0; i < [0, 0, 1, 2, 2, 3][r]; i++)
          rig.add(
            bone,
            spike(0.1 + r * 0.01, 0.02, 0.02),
            M(c.trim),
            { p: [0.045, -0.06 - i * 0.05, -0.02], r: [0.3, 0, -0.75] },
            m,
          );
        if (r >= 4)
          for (let i = 0; i < 3; i++)
            rig.add(
              bone,
              spike(0.06, 0.009),
              M(c.trim),
              { p: [0.012, -0.32, -0.02 + i * 0.022], r: [Math.PI, 0, 0.1] },
              m,
            );
      }
      break;
    case 'botas':
      for (const side of [1, -1]) {
        const m = side < 0;
        const shin = m ? 'shinR' : 'shinL';
        rig.add(
          shin,
          facet(
            loft(
              [
                [-0.02, 0.062, 0.068, 0.004],
                [-0.13, 0.068, 0.072, -0.004],
                [-0.3, 0.046, 0.05],
                [-0.38, 0.052, 0.058],
              ],
              8,
              1,
              0.1,
            ),
          ),
          M(c.plate, r ? 1 : 0.2),
          {},
          m,
        );
        rig.add(
          shin,
          facet(
            loft(
              [
                [-0.375, 0.05, 0.06, 0],
                [-0.415, 0.052, 0.1, 0.04],
                [-0.445, 0.054, 0.12, 0.052],
              ],
              8,
              1,
              0.2,
            ),
          ),
          M(c.dark, r ? 0.8 : 0.2),
          {},
          m,
        );
        rig.add(
          shin,
          facet(
            loft(
              [
                [-0.41, 0.038, 0.04],
                [-0.445, 0.048, 0.05],
              ],
              6,
              1,
            ),
          ),
          M(c.trim, r ? 1 : 0.2),
          { p: [0, 0, 0.13] },
          m,
        );
        rig.add(
          shin,
          facet(
            loft(
              [
                [-0.05, 0.02, 0.012],
                [0.02, 0.056, 0.034],
                [0.075, 0.022, 0.012],
              ],
              6,
              1,
            ),
          ),
          M(c.trim, r ? 1 : 0.2),
          { p: [0, 0, 0.055] },
          m,
        );
        if (r >= 2)
          rig.add(
            shin,
            lock(
              [
                [0.02, -0.06, 0.082],
                [0.03, -0.2, 0.066],
                [0, -0.33, 0.06],
              ],
              0.006,
              0.006,
            ),
            G(c.glow),
            {},
            m,
          );
        if (r >= 3)
          rig.add(
            shin,
            spike(0.12 + r * 0.015, 0.022, -0.03),
            M(c.trim),
            { p: [0.05, -0.06, -0.02], r: [-0.3, 0, -0.5] },
            m,
          );
        if (r >= 3)
          rig.add(
            m ? 'thighR' : 'thighL',
            facet(
              loft(
                [
                  [-0.06, 0.05, 0.02],
                  [-0.16, 0.07, 0.03],
                  [-0.3, 0.036, 0.018],
                ],
                6,
                1,
              ),
            ),
            M(c.plate),
            { p: [0.028, 0, 0.062], r: [0, 0.4, 0] },
            m,
          );
      }
      break;
    case 'capa': {
      const long = 0.72 + r * 0.075;
      const wide = 0.24 + r * 0.03;
      const hem = (u: number) => {
        const t = Math.abs(u * 2 - 1);
        // Plain hem, swallowtail or shredded.
        const cut = v === 0 ? 0 : v === 1 ? (1 - t) * 0.2 : 0;
        const rag = r >= 2 ? Math.abs(((u * (v === 2 ? 5 : 7)) % 1) - 0.5) * (0.1 + r * 0.035) : 0;
        return long - cut - rag;
      };
      const point =
        (lift: number) =>
        (u: number, t: number): V3 => {
          const x = u * 2 - 1;
          const fold = Math.cos(u * Math.PI * 8) * 0.022 * (0.3 + t);
          const w = 0.155 + (wide - 0.155) * Math.pow(t, 0.8);
          const back = -0.115 - 0.09 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) - t * 0.09;
          return [x * w, 0.51 - t * hem(u), back + x * x * 0.075 * (1 - t * 0.6) + fold - lift];
        };
      const body = point(0);
      rig.add('torso', sheet(body, 24, 10), { color: c.cloth, sway: 0.8 });
      // Lining, seen from the front.
      rig.add(
        'torso',
        sheet(
          (u, t) => {
            const p = body(u, t);
            return [p[0] * 0.98, p[1] + 0.004, p[2] + 0.012];
          },
          24,
          10,
          0.004,
        ),
        { color: c.dark, sway: 0.8 },
      );
      if (r >= 2) {
        const skin = point(0.008);
        const line = (u: number, from: number, to: number, w: number) =>
          rig.add(
            'torso',
            lock(
              Array.from({ length: 6 }, (_, i) => skin(u, from + ((to - from) * i) / 5)),
              w,
              0.004,
              10,
              4,
              0.5,
            ),
            {
              color: r >= 3 ? c.glow : c.trim,
              glow: r >= 3 ? 1 : 0,
              metal: 1,
              sway: 0.8 * to * to,
            },
          );
        line(0.03, 0.05, 1, 0.007);
        line(0.97, 0.05, 1, 0.007);
        // Crest on the back.
        if (r >= 3)
          for (const s of [-1, 1])
            for (let i = 0; i < 3; i++) {
              const p = (k: number): V3 =>
                skin(
                  0.5 + s * (0.03 + k * (0.13 - i * 0.02)),
                  0.24 + i * 0.075 + (1 - k) * 0.12 - k * 0.05,
                );
              rig.add('torso', lock([p(0), p(0.5), p(1)], 0.017 - i * 0.003, 0.004, 6), {
                color: c.glow,
                glow: 1,
                sway: 0.1,
              });
            }
      }
      rig.add(
        'torso',
        loft(
          [
            [0.45, 0.165, 0.115, -0.02],
            [0.52, 0.125, 0.105, -0.015],
            [0.56, 0.105, 0.1, -0.012],
          ],
          12,
          2,
        ),
        { color: c.cloth },
      );
      if (r >= 4)
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * 0.5 + (i / 8) * Math.PI;
          rig.add(
            'torso',
            lock(
              [
                [Math.cos(a) * -0.14, 0.47, Math.sin(a) * -0.02 - 0.07],
                [Math.sin((i / 8 - 0.5) * Math.PI) * 0.21, 0.54, -0.13],
                [Math.sin((i / 8 - 0.5) * Math.PI) * 0.26, 0.5, -0.2],
              ],
              0.04,
              0.03,
            ),
            { color: r === 5 ? '#0e0d16' : '#e8dcc6' },
          );
        }
      break;
    }
    case 'reliquia': {
      const geo = facet(
        v === 1 ? new SphereGeometry(0.05, 8, 6) : new OctahedronGeometry(0.055, v === 2 ? 1 : 0),
      );
      rig.add('relic', geo, G(c.glow), { s: v === 0 ? [0.8, 1.5, 0.8] : 1 });
      for (let i = 0; i <= Math.min(2, r >> 1); i++)
        rig.add('relic', new TorusGeometry(0.085 + i * 0.026, 0.006, 4, 20), M(c.trim), {
          r: [i * 1.1 + 0.5, i * 0.8, 0],
        });
      if (r >= 3)
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          rig.add('relic', facet(new OctahedronGeometry(0.014)), G(c.glow), {
            p: [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0],
            s: [1, 2, 1],
          });
        }
      break;
    }
  }
}

/* ---------- weapons: grip at the origin, business end along +Y ---------- */
function blade(
  rig: Rig,
  bone: string,
  len: number,
  w: number,
  curve: number,
  c: Palette,
  r: number,
  v: number,
  lit = false,
  x = 0,
) {
  const e = v === 1 ? 1.25 : 1;
  rig.add(
    bone,
    facet(
      loft(
        [
          [0.05, w * 0.8, 0.012],
          [len * 0.12, w * e, 0.015, 0, curve * 0.02],
          [len * 0.55, w * (v === 2 ? 1.25 : 0.86), 0.013, 0, curve * 0.3],
          [len * 0.85, w * 0.8, 0.01, 0, curve * 0.75],
          [len, 0.001, 0.001, 0, curve],
        ],
        4,
        2,
      ),
    ),
    { color: r === 5 ? '#17161f' : r === 4 ? '#e8d9b8' : '#c4cedd', metal: 1 },
    { p: [x, 0, 0] },
  );
  if (r >= 2 || lit)
    rig.add(
      bone,
      facet(
        loft(
          [
            [0.08, w * 0.2, 0.018],
            [len * 0.55, w * 0.16, 0.018, 0, curve * 0.3],
            [len * 0.9, 0.001, 0.008, 0, curve * 0.82],
          ],
          4,
          2,
        ),
      ),
      G(c.glow),
      { p: [x, 0, 0] },
    );
  if (r >= 4)
    for (let i = 0; i < 3; i++)
      rig.add(bone, spike(0.09, 0.02), i === 0 && r === 5 ? G(c.glow) : M(c.trim), {
        p: [x - w * 0.7, len * (0.16 + i * 0.16), 0],
        r: [0, 0, 0.75],
      });
}
function guard(rig: Rig, bone: string, span: number, grip: number, c: Palette, r: number, x = 0) {
  rig.add(
    bone,
    loft(
      [
        [-grip, 0.014, 0.014],
        [0.02, 0.016, 0.016],
      ],
      7,
      1,
    ),
    { color: c.dark },
    { p: [x, 0, 0] },
  );
  rig.add(bone, facet(new OctahedronGeometry(0.026)), r >= 2 ? G(c.glow) : M(c.trim), {
    p: [x, -grip - 0.015, 0],
  });
  for (const s of [1, -1])
    rig.add(
      bone,
      facet(
        lock(
          [
            [0, 0.03, 0],
            [s * span * 0.6, 0.035, 0],
            [s * span, r >= 2 ? 0.1 : 0.02, 0],
          ],
          0.022,
          0.02,
          5,
          4,
          0.3,
        ),
      ),
      M(c.trim),
      { p: [x, 0, 0] },
    );
  if (r >= 3)
    rig.add(bone, facet(new OctahedronGeometry(0.028)), G(c.glow), { p: [x, 0.04, 0.012] });
}

/** The element growing on the weapon: `y0..y1` is the stretch it covers, `w` how wide it is there. */
function elemental(rig: Rig, bone: string, e: ElementId, y0: number, y1: number, w: number, z = 0) {
  const color = ELEMENTS[e].color;
  const glow = { ...G(color), ink: false };
  const n = Math.max(4, Math.round((y1 - y0) / 0.1));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = y0 + (y1 - y0) * t;
    const s = i % 2 ? 1 : -1;
    const k = 0.75 + 0.5 * Math.abs(Math.sin(i * 2.4));
    switch (e) {
      case 'fuego':
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.7, y - 0.03, z],
              [s * (w + 0.035 * k), y + 0.03, z],
              [s * (w + 0.012), y + 0.09 * k, z],
              [s * (w + 0.04 * k), y + 0.17 * k, z],
            ],
            0.021 * k,
            0.012,
            8,
            4,
          ),
          { ...glow, color: i % 3 ? color : '#ffc23d', sway: 0.35 },
        );
        break;
      case 'hielo':
        rig.add(bone, spike(0.11 * k, 0.017), i % 3 ? glow : { color: '#dff8ff', metal: 1 }, {
          p: [s * w * 0.75, y, z],
          r: [(i % 3) * 0.35 - 0.35, 0, -s * (0.75 + 0.25 * k)],
        });
        break;
      case 'rayo':
        // A broken arc jumping from side to side.
        for (const [a, b] of [
          [0, 1],
          [1, 2],
        ]) {
          const at = (q: number): V3 => [
            (q % 2 ? -1 : 1) * s * (w + 0.012 + 0.02 * k),
            y + (q - 1) * ((y1 - y0) / n) * 0.62,
            z + (q - 1) * 0.02 * s,
          ];
          rig.add(bone, lock([at(a), at(b)], 0.007, 0.007, 2, 4, 0.7), glow);
        }
        break;
      case 'veneno':
        rig.add(bone, new SphereGeometry(0.012 + 0.01 * k, 8, 6), glow, {
          p: [s * (w + 0.008), y, z],
        });
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.9, y + 0.01, z],
              [s * (w + 0.012), y - 0.04, z],
              [s * (w + 0.01), y - 0.1 * k, z],
            ],
            0.009,
            0.009,
            5,
            5,
          ),
          { ...glow, sway: 0.1 },
        );
        break;
      case 'luz':
        if (i % 2 === 0)
          rig.add(bone, new TorusGeometry(w + 0.035 + 0.012 * k, 0.0045, 4, 26), glow, {
            p: [0, y, z],
            r: [Math.PI / 2 + 0.25, 0.15, 0],
          });
        else
          rig.add(bone, facet(new OctahedronGeometry(0.013)), glow, {
            p: [s * (w + 0.05), y, z],
            s: [0.6, 2.2, 0.6],
          });
        break;
      case 'sombra':
        rig.add(
          bone,
          lock(
            [
              [s * w * 0.6, y - 0.05, z],
              [s * (w + 0.05 * k), y, z + 0.02],
              [s * (w + 0.02), y + 0.07, z - 0.02],
              [s * (w + 0.075 * k), y + 0.15 * k, z - 0.03],
            ],
            0.02 * k,
            0.012,
            9,
            4,
          ),
          i % 3 === 0 ? { color: '#140a24', sway: 0.45 } : { ...glow, sway: 0.45 },
        );
    }
  }
}

export function addWeapon(rig: Rig, cls: ClassId, item: Item, right = 'handR', left = 'handL') {
  const e = elementOf(item);
  const c = e ? { ...paletteOf(item), glow: ELEMENTS[e].color } : paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const big = 1 + r * 0.05;
  switch (cls) {
    case 'guerrero':
      guard(rig, right, 0.13 * big, 0.26, c, r);
      blade(rig, right, 1.02 * big, 0.062 * big, v === 0 ? 0 : 0.05, c, r, v, !!e);
      if (e) elemental(rig, right, e, 0.14, 0.92 * big, 0.05 * big);
      break;
    case 'asesino':
      for (const b of [right, left]) {
        guard(rig, b, 0.05, 0.1, c, r);
        blade(rig, b, 0.42 * big, 0.034, v === 2 ? 0.13 : 0.06, c, r, v, !!e);
        if (e) elemental(rig, b, e, 0.07, 0.36 * big, 0.026);
      }
      break;
    case 'tanque': {
      guard(rig, right, 0.09, 0.12, c, r);
      blade(rig, right, 0.72 * big, 0.042, 0, c, r, v, !!e);
      if (e) elemental(rig, right, e, 0.12, 0.62 * big, 0.034);
      const s = 0.92 + r * 0.05;
      const plate = facet(
        loft(
          [
            [-0.38, 0.01, 0.01],
            [-0.18, 0.16, 0.035],
            [0.14, 0.21, 0.045],
            [0.27, v === 1 ? 0.1 : 0.19, 0.03],
          ],
          8,
          2,
          0.25,
        ),
      );
      rig.add('shield', plate, M(c.trim), { s: s * 1.06, p: [0, 0, -0.008] });
      rig.add('shield', plate, M(c.plate), { s: [s * 0.95, s * 0.95, s * 1.15] });
      rig.add(
        'shield',
        facet(
          loft(
            [
              [-0.32, 0.008, 0.01],
              [0.02, 0.03, 0.02],
              [0.24, 0.012, 0.01],
            ],
            4,
            1,
          ),
        ),
        M(c.trim),
        { p: [0, 0, 0.045], s },
      );
      rig.add('shield', facet(new OctahedronGeometry(0.05)), r >= 2 ? G(c.glow) : M(c.trim), {
        p: [0, 0.06, 0.06],
        s: [0.9, 1.3, 0.5],
      });
      if (r >= 3)
        rig.pair(
          'shield',
          lock(
            [
              [0.03, 0.1, 0.06],
              [0.12, 0.12, 0.055],
              [0.15, 0, 0.045],
              [0.05, -0.22, 0.045],
            ],
            0.008,
            0.006,
            10,
          ),
          G(c.glow),
          { s },
        );
      if (r >= 4)
        for (let i = 0; i < 3; i++)
          rig.pair('shield', spike(0.13, 0.026), M(c.trim), {
            p: [0.18, 0.16 - i * 0.12, 0],
            r: [0, 0, -1 - i * 0.3],
          });
      break;
    }
    case 'arquero': {
      const L = 0.6 * big;
      for (const s of [1, -1]) {
        rig.add(
          left,
          facet(
            lock(
              [
                [0, 0, 0.03],
                [0, s * L * 0.45, 0.1],
                [0, s * L * 0.85, 0.02],
                [0, s * L, -0.1],
              ],
              0.03,
              0.022,
              9,
              4,
              0.25,
            ),
          ),
          M(r >= 4 ? c.plate : r ? c.trim : '#6b4a2e', r ? 1 : 0.1),
        );
        if (r >= 2)
          rig.add(
            left,
            lock(
              [
                [0.018, s * 0.08, 0.05],
                [0.018, s * L * 0.45, 0.115],
                [0.01, s * L * 0.85, 0.035],
              ],
              0.007,
              0.007,
            ),
            G(c.glow),
          );
        if (r >= 3)
          for (let i = 0; i < 2; i++)
            rig.add(left, spike(0.13, 0.022, 0.03), M(c.trim), {
              p: [0, s * L * (0.4 + i * 0.25), 0.09 - i * 0.03],
              r: [s > 0 ? 0.7 : Math.PI - 0.7, 0, 0],
            });
      }
      rig.add(
        left,
        loft(
          [
            [-0.07, 0.02, 0.024],
            [0.07, 0.02, 0.024],
          ],
          6,
          1,
        ),
        { color: c.dark },
        { p: [0, 0, 0.03] },
      );
      if (e) {
        elemental(rig, left, e, 0.14, L * 0.85, 0.022, 0.08);
        elemental(rig, left, e, -L * 0.85, -0.14, 0.022, 0.08);
      }
      rig.add(left, new BoxGeometry(0.004, L * 2, 0.004), G(r >= 2 ? c.glow : '#d8d8e0'), {
        p: [0, 0, -0.1],
      });
      break;
    }
    case 'mago':
    case 'sanador': {
      const L = cls === 'mago' ? 0.78 : 0.62;
      rig.add(
        right,
        loft(
          [
            [-0.62, 0.012, 0.012],
            [-0.3, 0.015, 0.015],
            [L * 0.8, 0.018, 0.018],
          ],
          7,
          2,
        ),
        M(r >= 2 ? c.dark : '#5a4030', r >= 2 ? 0.8 : 0.1),
      );
      rig.add(right, facet(new OctahedronGeometry(0.03)), M(c.trim), {
        p: [0, -0.63, 0],
        s: [0.7, 1.8, 0.7],
      });
      const y = L + 0.06;
      rig.add(
        right,
        facet(new OctahedronGeometry(0.062 + r * 0.004, cls === 'sanador' ? 1 : 0)),
        G(r === 0 && !e ? '#4f7fd6' : c.glow),
        { p: [0, y, 0], s: [0.85, 1.35, 0.85] },
      );
      if (e) elemental(rig, right, e, y - 0.1, y + 0.22, 0.06);
      if (cls === 'sanador') {
        rig.add(right, new TorusGeometry(0.13 + r * 0.006, 0.011, 5, 24), M(c.trim), {
          p: [0, y, 0],
        });
        for (let i = 0; i < 4 + r; i++) {
          const a = (i / (4 + r)) * Math.PI * 2 + Math.PI / 2;
          rig.add(right, spike(0.05 + r * 0.014, 0.016), i % 2 && r >= 2 ? G(c.glow) : M(c.trim), {
            p: [Math.cos(a) * 0.135, y + Math.sin(a) * 0.135, 0],
            r: [0, 0, a - Math.PI / 2],
          });
        }
      } else
        for (const s of [1, -1]) {
          rig.add(
            right,
            facet(
              lock(
                [
                  [0, L * 0.72, 0],
                  [s * 0.12, y - 0.06, 0],
                  [s * 0.11, y + 0.09, 0],
                  [s * 0.02, y + 0.2 + r * 0.02, 0],
                ],
                0.022,
                0.02,
                9,
                4,
              ),
            ),
            M(r >= 1 ? c.trim : '#5a4030', r ? 1 : 0.1),
          );
          if (r >= 3)
            rig.add(right, spike(0.13, 0.02, 0), M(c.trim), {
              p: [s * 0.12, y, 0],
              r: [0, 0, -s * 1],
            });
        }
      break;
    }
  }
}

export const GEAR_SLOTS: Slot[] = ['pecho', 'casco', 'guantes', 'botas', 'capa', 'reliquia'];
