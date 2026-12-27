import { ELEMENTS, elementOf } from '../core/elements';
import { Hero, Item, Slot } from '../core/models';
import { paletteOf, Palette } from './gear';
import { alpha, blot, both, cel, dusk, G, glow, INK, mix, P, pen, steel } from './ink';
import { shade } from './kit';
import { drawBack, drawHead } from './portrait-head';

/** Size of the drawing; the figure stands on x = 500 and runs off the lower edge. */
export const ART_W = 1000;
export const ART_H = 1300;

/* ---------- body ---------- */
interface Fit {
  girl: boolean;
  /** Shoulder, waist and hip half widths. */
  sh: number;
  torso: string;
  arm: string;
}
const fit = (girl: boolean): Fit =>
  girl
    ? {
        girl,
        sh: 186,
        torso:
          'M0 640 L-58 640 C-96 668 -150 670 -176 706 C-168 770 -164 800 -160 838 C-172 884 -164 918 -140 950 C-122 1000 -108 1030 -108 1064 C-116 1130 -168 1170 -186 1310 L0 1310Z',
        arm: 'M-168 690 C-222 692 -244 742 -240 812 C-238 890 -236 960 -244 1040 C-250 1130 -252 1220 -246 1310 L-180 1310 C-176 1200 -176 1120 -180 1040 C-178 960 -170 880 -160 800Z',
      }
    : {
        girl,
        sh: 262,
        torso:
          'M0 636 L-78 632 C-130 664 -216 668 -252 712 C-240 780 -226 830 -218 868 C-206 950 -176 1030 -168 1100 C-168 1170 -178 1240 -184 1310 L0 1310Z',
        arm: 'M-236 690 C-308 694 -338 756 -332 838 C-328 920 -322 980 -324 1060 C-328 1150 -324 1240 -312 1310 L-222 1310 C-214 1210 -220 1130 -226 1060 C-224 980 -222 920 -212 846Z',
      };

function body(g: G, hero: Hero, gear: Partial<Record<Slot, Item>>) {
  const look = hero.look;
  const f = fit(look.body === 'b');
  const { girl } = f;
  const skin = look.skin;
  const suit = '#262536';
  const suitDark = '#100e1b';
  // Neck.
  cel(
    g,
    girl
      ? 'M-46 500 L-48 610 C-60 640 -90 652 -120 664 L120 664 C90 652 60 640 48 610 L46 500Z'
      : 'M-70 500 L-72 604 C-92 638 -132 648 -170 662 L170 662 C132 648 92 638 72 604 L70 500Z',
    skin,
    () => {
      const d = mix(shade(skin, 0.76), '#8a3464', 0.34);
      blot(
        g,
        girl
          ? 'M-60 500 L-50 560 C-20 600 30 610 60 640 L140 670 L140 500Z'
          : 'M-80 500 L-74 556 C-30 612 30 622 60 660 L180 670 L180 500Z',
        d,
      );
    },
  );
  both(g, (s) => {
    const lit = s === -1;
    // Arms.
    cel(g, f.arm, lit ? suit : mix(suit, suitDark, 0.4), () => {
      blot(
        g,
        girl
          ? 'M-160 690 L-206 760 C-200 900 -196 1040 -212 1310 L-150 1310Z'
          : 'M-210 690 L-276 780 C-262 900 -262 1060 -274 1310 L-200 1310Z',
        suitDark,
      );
      const x = girl ? -236 : -322;
      for (const y of [1010, 1046, 1078])
        pen(g, [x, y], [x + 40, y + 16], [x + 84, y - 4], 4, suitDark);
      if (lit) pen(g, [x + 8, 780], [x + 4, 900], [x + 8, 1010], 7, 'rgba(150,170,255,.35)');
    });
    if (gear.guantes) gauntlet(g, f, gear.guantes, lit);
  });
  const whole = new Path2D(f.torso);
  whole.addPath(new Path2D(f.torso), new DOMMatrix([-1, 0, 0, 1, 0, 0]));
  cel(g, whole, suit, () => {
    blot(g, 'M40 640 C90 800 70 1000 40 1310 L300 1310 L300 640Z', suitDark);
    pen(g, [0, 960], [-4, 1100], [0, 1300], 4, suitDark);
    both(g, () => pen(g, [-108, 960], [-70, 1100], [-120, 1250], 4, suitDark));
  });
  // Join the two halves: the outline of the clipped paths leaves a seam in the middle.
  blot(g, 'M-5 650 L5 650 L5 1310 L-5 1310Z', suit);
  if (gear.pecho) plate(g, f, gear.pecho);
  belt(g, f, gear.pecho ? paletteOf(gear.pecho) : null);
  outfit(g, hero, f);
  if (gear.pecho) both(g, (s) => pauldron(g, f, gear.pecho!, s === -1));
}

function plate(g: G, f: Fit, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const edge = r ? c.trim : mix(c.trim, '#000000', 0.2);
  both(g, (s) => {
    const lit = s === -1;
    const tone = lit ? c.plate : dusk(c.plate, 0.35);
    if (f.girl) {
      // Corset, then the cuirass over it.
      cel(
        g,
        'M0 934 L-124 916 C-116 990 -104 1030 -104 1066 L0 1096Z',
        steel(g, -120, 920, 30, 1090, c.dark),
        () => {
          for (let i = 0; i < 3; i++)
            pen(g, [-120, 968 + i * 38], [-60, 988 + i * 38], [0, 984 + i * 40], 5, INK);
        },
      );
      cel(
        g,
        'M0 712 C-40 676 -104 668 -146 694 C-168 746 -176 800 -172 846 C-170 904 -126 942 -72 936 C-34 930 -8 910 0 884Z',
        steel(g, -170, 700, -20, 930, tone),
        () => {
          blot(g, 'M-172 850 C-130 912 -60 914 0 850 L0 960 L-190 960Z', dusk(tone, 0.5));
          blot(
            g,
            'M-148 772 C-140 742 -112 726 -92 730 C-116 748 -128 776 -130 806Z',
            'rgba(255,255,255,.3)',
          );
          pen(g, [-146, 700], [-70, 742], [0, 730], 5, INK);
        },
      );
      pen(g, [-172, 850], [-130, 950], [0, 892], 9, edge, 0.4);
    } else {
      for (let i = 0; i < 3; i++) {
        const y = 946 + i * 48;
        const w = 172 - i * 8;
        cel(
          g,
          `M0 ${y} L${-w} ${y - 18} L${-w + 14} ${y + 34} L0 ${y + 56}Z`,
          steel(g, -w, y, 10, y + 60, i % 2 ? tone : c.dark),
        );
      }
      cel(
        g,
        'M0 700 L-92 672 L-206 704 C-234 760 -222 830 -196 886 L-120 944 L0 962Z',
        steel(g, -210, 690, 10, 950, tone),
        () => {
          blot(g, 'M-230 820 L-120 868 L0 850 L0 980 L-240 980Z', dusk(tone, 0.5));
          blot(g, 'M-194 734 L-150 712 L-170 800 L-196 800Z', 'rgba(255,255,255,.26)');
          pen(g, [-206, 706], [-110, 760], [0, 744], 6, INK);
        },
      );
      pen(g, [-206, 832], [-120, 886], [0, 860], 8, edge, 0.4);
    }
    if (r >= 2)
      glow(g, c.glow, 26, () => {
        const y = f.girl ? 960 : 900;
        pen(
          g,
          [-10, y - 20],
          [-70, y + 20],
          [f.girl ? -96 : -160, y - 40],
          7,
          mix(c.glow, '#ffffff', 0.35),
        );
      });
  });
  const y = f.girl ? 744 : 772;
  if (r >= 1)
    cel(
      g,
      `M0 ${y - 70} L20 ${y} L9 ${y + 190} L0 ${y + 214} L-9 ${y + 190} L-20 ${y}Z`,
      steel(g, -20, y, 20, y + 60, c.trim),
    );
  if (r >= 2)
    glow(g, c.glow, 40, () =>
      cel(g, `M0 ${y - 36} L24 ${y} L0 ${y + 42} L-24 ${y}Z`, mix(c.glow, '#ffffff', 0.3), () =>
        blot(g, `M0 ${y - 36} L-24 ${y} L0 ${y + 4}Z`, '#ffffff'),
      ),
    );
  // Gorget.
  const n = f.girl ? 62 : 90;
  cel(
    g,
    `M${-n} 604 C${-n * 0.4} 646 ${n * 0.4} 646 ${n} 604 L${n + 34} 676 C${n * 0.5} 716 ${-n * 0.5} 716 ${-n - 34} 676Z`,
    steel(g, -n, 610, n, 700, c.dark),
    () => pen(g, [-n, 616], [0, 664], [n, 616], 6, edge),
  );
}

function pauldron(g: G, f: Fit, item: Item, lit: boolean) {
  const c = paletteOf(item);
  const r = item.rank;
  const v = item.variant % 3;
  const tone = lit ? c.plate : dusk(c.plate, 0.32);
  g.save();
  // Drawn for his shoulder and brought in for hers.
  g.translate(f.girl ? -196 : -276, f.girl ? 706 : 716);
  g.scale(f.girl ? 0.72 : 1, f.girl ? 0.76 : 1);
  const layers = 1 + Math.min(3, Math.ceil(r / 1.5));
  for (let i = layers - 1; i > 0; i--)
    cel(
      g,
      `M56 ${20 + i * 42} C0 ${10 + i * 42} -56 ${22 + i * 42} -92 ${58 + i * 44} L-78 ${112 + i * 42} C-44 ${82 + i * 42} 10 ${76 + i * 42} 54 ${90 + i * 40}Z`,
      steel(g, -90, i * 42, 60, 120 + i * 42, i % 2 ? c.dark : tone),
    );
  const spikes = [0, 0, 1, 2, 2, 3][r];
  for (let i = 0; i < spikes; i++) {
    const x = -20 - i * 40;
    const y = -44 + i * 34;
    const L = 120 + r * 18 - i * 30;
    const tip: P =
      v === 1
        ? [x - L * 0.75, y - L * 0.55]
        : v === 2
          ? [x - L * 0.2, y - L]
          : [x - L * 0.5, y - L * 0.85];
    const hot = r === 5 && i === 0;
    const spike = () =>
      cel(
        g,
        `M${x - 24} ${y + 22} Q${(x + tip[0]) / 2 - 22} ${(y + tip[1]) / 2 + 8} ${tip[0]} ${tip[1]} Q${(x + tip[0]) / 2 + 26} ${(y + tip[1]) / 2 + 6} ${x + 26} ${y + 6}Z`,
        hot ? c.glow : steel(g, x - 24, y, x + 26, y + 10, c.trim),
      );
    if (hot) glow(g, c.glow, 34, spike);
    else spike();
  }
  cel(
    g,
    'M92 -52 C40 -86 -40 -74 -82 -20 C-108 20 -112 66 -100 106 C-66 60 0 44 78 62 C98 30 104 -14 92 -52Z',
    steel(g, -96, -60, 80, 80, tone),
    () => {
      blot(g, 'M-120 44 C-40 0 40 6 110 26 L110 130 L-120 130Z', dusk(tone, 0.5));
      blot(g, 'M-70 -14 C-46 -46 -10 -58 24 -56 C-10 -40 -44 -14 -58 18Z', 'rgba(255,255,255,.3)');
    },
  );
  if (r >= 1) {
    pen(g, [-100, 100], [-60, 44], [80, 58], 13, c.trim, 0.5);
    pen(g, [-100, 104], [-60, 50], [80, 64], 4, INK, 0.3);
  }
  if (r >= 3)
    glow(g, c.glow, 34, () =>
      cel(g, 'M-14 -34 L10 -6 L-14 26 L-38 -6Z', mix(c.glow, '#ffffff', 0.3), undefined, 4),
    );
  g.restore();
}

function gauntlet(g: G, f: Fit, item: Item, lit: boolean) {
  const c = paletteOf(item);
  const tone = lit ? c.plate : dusk(c.plate, 0.32);
  const [a, b] = f.girl ? [-256, -170] : [-338, -212];
  cel(
    g,
    `M${a - 4} 1104 L${(a + b) / 2} 1072 L${b + 4} 1112 L${b - 4} 1320 L${a + 6} 1320Z`,
    steel(g, a, 1090, b, 1200, tone),
    () => {
      pen(g, [a, 1190], [(a + b) / 2, 1216], [b, 1190], 7, item.rank ? c.trim : INK);
      pen(g, [a, 1250], [(a + b) / 2, 1276], [b, 1250], 5, INK);
    },
  );
  if (item.rank >= 2)
    cel(
      g,
      `M${a + 2} 1130 L${a - 52} 1050 L${a + 4} 1200Z`,
      steel(g, a - 40, 1060, a, 1160, c.trim),
    );
}

function belt(g: G, f: Fit, c: Palette | null) {
  const w = f.girl ? 112 : 172;
  const h = f.girl ? 176 : 182;
  const metal = c?.trim ?? '#b9a77c';
  if (c)
    both(g, (s) => {
      for (let i = 2; i >= 0; i--)
        cel(
          g,
          `M${-20 - i * (h / 3.4)} ${1108 - i * 5} L${-74 - i * (h / 3)} ${1100 - i * 6} L${-92 - i * (h / 2.7)} 1310 L${-14 - i * (h / 3)} 1320Z`,
          steel(
            g,
            -90 - i * 60,
            1100,
            0,
            1320,
            i % 2 ? c.dark : s === -1 ? c.plate : dusk(c.plate, 0.3),
          ),
        );
    });
  cel(
    g,
    `M${-w} 1062 C${-w * 0.4} 1092 ${w * 0.4} 1092 ${w} 1062 L${w + 8} 1106 C${w * 0.4} 1138 ${-w * 0.4} 1138 ${-w - 8} 1106Z`,
    '#3f3028',
    () => blot(g, `M20 1040 L${w + 20} 1040 L${w + 20} 1150 L40 1150Z`, '#211611'),
  );
  cel(g, 'M0 1072 L32 1106 L0 1144 L-32 1106Z', steel(g, -30, 1080, 30, 1140, metal));
}

/** What sets each class apart above the armour. */
function outfit(g: G, hero: Hero, f: Fit) {
  const a = hero.look.aura;
  const k = f.sh / 262;
  if (hero.cls === 'mago' || hero.cls === 'sanador') {
    const cloth = hero.cls === 'mago' ? '#2f2860' : '#e2e3ee';
    both(g, (s) => {
      const c = s === -1 ? cloth : dusk(cloth, hero.cls === 'mago' ? 0.4 : 0.2);
      cel(
        g,
        `M${-74 * k - 8} 612 C${-150 * k} 650 ${-230 * k} 668 ${-258 * k} 712 C${-236 * k} 860 ${-196 * k} 1000 ${-230 * k} 1310 L${-126 * k} 1310 C${-120 * k} 1080 ${-146 * k} 900 ${-126 * k} 780 C${-116 * k} 720 ${-92 * k} 680 ${-60 * k - 8} 650Z`,
        c,
        () => {
          for (const x of [150, 190, 222])
            pen(g, [-x * k, 740], [-x * k + 14, 960], [-x * k - 6, 1300], 5, dusk(c, 0.5));
        },
      );
      glow(g, a, 18, () => pen(g, [-70 * k, 664], [-168 * k, 860], [-130 * k, 1300], 8, a, 0.8));
    });
  }
  if (hero.cls === 'asesino') {
    // Long scarf, one end flying.
    const c = mix(a, '#120c22', 0.35);
    cel(
      g,
      `M60 640 C170 640 260 560 402 604 C330 620 340 660 430 690 C310 720 190 740 70 690Z`,
      dusk(c, 0.3),
      () => pen(g, [80, 676], [220, 640], [380, 640], 6, INK),
    );
    cel(
      g,
      `M${-104 * k - 14} 588 C-70 640 70 640 ${104 * k + 14} 588 C${150 * k + 10} 640 ${130 * k + 10} 700 60 716 C10 728 -60 726 ${-96 * k} 700 C${-140 * k - 6} 670 ${-140 * k - 6} 630 ${-104 * k - 14} 588Z`,
      c,
      () => {
        blot(
          g,
          'M20 640 C80 640 120 610 190 560 L190 760 L-30 760 C40 720 60 690 20 640Z',
          dusk(c, 0.5),
        );
        for (let i = 0; i < 3; i++)
          pen(
            g,
            [-116 + i * 22, 640 + i * 14],
            [-10, 690 + i * 14],
            [110 - i * 18, 634 + i * 16],
            5,
            INK,
          );
      },
    );
  }
  if (hero.cls === 'arquero' || hero.cls === 'guerrero') {
    const s = hero.cls === 'arquero' ? 1 : -1;
    g.save();
    g.scale(s, 1);
    cel(g, `M${-190 * k} 690 L${-140 * k} 672 L${166 * k} 1040 L${150 * k} 1086Z`, '#5d4128', () =>
      blot(g, `M${-190 * k} 710 L${150 * k} 1100 L${100 * k} 1100Z`, '#2f1f12'),
    );
    cel(
      g,
      `M${-30 * k} 820 L${10 * k} 800 L${40 * k} 846 L${-2 * k} 868Z`,
      steel(g, -30, 800, 40, 860, '#c9b27a'),
    );
    g.restore();
  }
  if (hero.cls === 'tanque')
    both(g, (s) =>
      cel(
        g,
        `M${-76 * k - 6} 560 L${-150 * k} 540 L${-200 * k} 664 L${-96 * k} 690Z`,
        steel(g, -200 * k, 540, -70 * k, 690, s === -1 ? '#8d93a6' : '#4a4e60'),
      ),
    );
}

function cape(g: G, f: Fit, item: Item) {
  const c = paletteOf(item);
  const w = f.sh;
  const cloth = mix(c.cloth, '#ffffff', 0.06);
  cel(
    g,
    `M${-w * 0.5} 640 C${-w * 1.2} 660 ${-w * 1.5} 800 ${-w * 1.62} 1000 C${-w * 1.74} 1130 ${-w * 1.6} 1220 ${-w * 1.9} 1320 L${w * 2} 1320 C${w * 1.5} 1200 ${w * 1.9} 1080 ${w * 1.6} 930 C${w * 1.46} 780 ${w * 1.2} 660 ${w * 0.5} 640Z`,
    cloth,
    () => {
      blot(
        g,
        `M${w * 0.7} 640 L${w * 2.4} 640 L${w * 2.4} 1320 L${w * 1.1} 1320 C${w * 1.5} 1100 ${w * 1.1} 900 ${w * 0.7} 640Z`,
        dusk(cloth, 0.5),
      );
      both(g, () => {
        for (const k of [1.2, 1.38, 1.52])
          pen(
            g,
            [-w * (k - 0.18), 740],
            [-w * (k + 0.08), 1000],
            [-w * k, 1310],
            7,
            dusk(cloth, 0.7),
            0.4,
          );
      });
    },
  );
  if (item.rank >= 2)
    glow(g, c.glow, 16, () => {
      pen(g, [-w * 1.14, 690], [-w * 1.6, 960], [-w * 1.8, 1320], 7, c.glow, 0.8);
      pen(g, [w * 1.14, 690], [w * 1.72, 900], [w * 1.84, 1320], 7, c.glow, 0.8);
    });
}

/** The weapon hangs behind the shoulder, lit by its element. */
function weapon(g: G, hero: Hero, f: Fit, item: Item) {
  const c = paletteOf(item);
  const r = item.rank;
  const el = elementOf(item);
  const fire = el ? ELEMENTS[el].color : c.glow;
  const metal = r === 5 ? '#4a4c62' : mix(c.trim, '#e8eefc', 0.6);
  g.save();
  g.translate(f.sh * 0.72, 720);
  g.rotate(0.5);
  if (f.girl) g.scale(0.88, 0.88);
  const blade = (x: number, w: number, L: number) => {
    g.save();
    g.translate(x, 0);
    glow(g, fire, el ? 60 : 0, () =>
      cel(
        g,
        `M${-w} -60 L${-w * 1.12} ${-L + w * 2.4} L${w * 0.3} ${-L} L${w} ${-L + w * 2.2} L${w} -60Z`,
        steel(g, -w, 0, w, 0, metal),
      ),
    );
    cel(
      g,
      `M${-w * 0.16} -70 L${-w * 0.16} ${-L + w * 3.2} L${w * 0.16} ${-L + w * 3} L${w * 0.16} -70Z`,
      el || r >= 3 ? mix(fire, '#ffffff', 0.4) : dusk(metal, 0.3),
      undefined,
      3,
    );
    for (let i = 0; i < Math.max(0, r - 2); i++) {
      const y = -150 - i * 90;
      cel(
        g,
        `M${-w} ${y} L${-w - 34} ${y - 50} L${-w * 1.05} ${y - 56}Z`,
        steel(g, -w - 30, y, -w, y, metal),
      );
    }
    const gw = w * 1.4 + 26;
    cel(
      g,
      `M${-gw} -76 L0 -54 L${gw} -76 L${gw * 0.7} -38 L0 -22 L${-gw * 0.7} -38Z`,
      steel(g, -gw, -80, gw, -20, c.trim),
    );
    cel(g, 'M-13 -30 L13 -30 L13 110 L-13 110Z', '#2a1c18', () => {
      for (let i = 0; i < 6; i++)
        pen(g, [-14, -10 + i * 22], [0, -2 + i * 22], [14, -18 + i * 22], 5, '#6b4a34');
    });
    g.restore();
  };
  if (hero.cls === 'guerrero') blade(0, 50, 640);
  else if (hero.cls === 'tanque') blade(0, 34, 520);
  else if (hero.cls === 'asesino') {
    blade(-10, 21, 430);
    g.restore();
    g.save();
    g.translate(-f.sh * 0.72, 720);
    g.rotate(-0.5);
    blade(10, 21, 430);
  } else if (hero.cls === 'arquero') {
    glow(g, fire, el ? 46 : 0, () =>
      cel(
        g,
        'M20 300 C-150 180 -170 40 -96 -90 C-170 -240 -140 -380 40 -520 C-60 -380 -86 -240 -30 -90 C-86 40 -70 180 20 300Z',
        steel(g, -170, -300, 20, 100, r ? c.plate : '#6b4a2e'),
      ),
    );
    g.strokeStyle = el ? mix(fire, '#ffffff', 0.5) : '#dfe6ee';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(20, 300);
    g.lineTo(40, -520);
    g.stroke();
  } else {
    cel(g, 'M-12 420 L-10 -330 L10 -330 L12 420Z', steel(g, -12, 0, 12, 0, r ? c.dark : '#5a4030'));
    cel(
      g,
      'M-14 -330 C-110 -380 -106 -480 -30 -560 C-64 -470 -50 -420 0 -392 C50 -420 64 -470 30 -560 C106 -480 110 -380 14 -330Z',
      steel(g, -100, -520, 100, -340, c.trim),
    );
    glow(g, fire, 80, () =>
      cel(g, 'M0 -560 L36 -484 L0 -410 L-36 -484Z', mix(fire, '#ffffff', 0.25), () =>
        blot(g, 'M0 -560 L-36 -484 L0 -470Z', '#ffffff'),
      ),
    );
  }
  g.restore();
}

/* ---------- whole drawing ---------- */
export function drawPortrait(
  g: G,
  hero: Hero,
  gear: Partial<Record<Slot, Item>>,
  closed = false,
  fierce = false,
) {
  const look = hero.look;
  const girl = look.body === 'b';
  const f = fit(girl);
  const head = (fn: () => void) => {
    g.save();
    g.translate(girl ? -8 : 6, girl ? 396 : 376);
    g.rotate(girl ? -0.08 : 0.055);
    g.scale(0.94, 0.94);
    fn();
    g.restore();
  };
  g.save();
  g.translate(ART_W / 2, ART_H);
  // A slight lean, answered by the head, keeps the pose from being a passport photo.
  g.rotate(girl ? 0.05 : -0.035);
  g.translate(0, -ART_H);
  g.lineCap = 'round';
  if (gear.capa) cape(g, f, gear.capa);
  if (gear.arma) weapon(g, hero, f, gear.arma);
  head(() => drawBack(g, look));
  body(g, hero, gear);
  head(() => drawHead(g, look, closed, fierce || gear.arma?.rank === 5));
  g.restore();
  // One light for the whole figure: warm from the upper left, sinking into the aura below.
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const sun = g.createRadialGradient(300, 260, 60, 300, 260, 620);
  sun.addColorStop(0, 'rgba(255,240,215,.13)');
  sun.addColorStop(1, 'rgba(255,240,215,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, ART_W, ART_H);
  const deep = g.createLinearGradient(0, 700, 0, ART_H);
  deep.addColorStop(0, 'rgba(9,7,20,0)');
  deep.addColorStop(1, alpha(mix(look.aura, '#090714', 0.86), 0.72));
  g.fillStyle = deep;
  g.fillRect(0, 700, ART_W, ART_H - 700);
  g.restore();
}
