/** How a cloth of the warriors is painted, on a sheet that hangs from its upper side. */
export interface Tissue {
  /** Colours from top to bottom. */
  fall: [number, string][];
  /** How much is missing at each place of the lower edge, from 0 (left) to 1. */
  edge: (x: number) => number;
  /** Straight strokes between how many points; many of them make a curve. */
  points?: number;
  /** Lines along the lower edge, from the outer one to the inner one: colour and width. */
  hem: [string, number][];
  /** The same lines at the sides too. */
  sides?: boolean;
  folds?: number;
  /** What is embroidered on it. */
  motif?: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}
/** Always the same number for the same place. */
export const chance = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

export const tissue =
  ({ fall, edge, points = 48, hem, sides, folds = 22, motif }: Tissue) =>
  (g: CanvasRenderingContext2D, w: number, h: number) => {
    const low = (from = 0) => {
      for (let i = points; i >= from; i--) {
        const x = i / points;
        g.lineTo(x * w, h * (1 - edge(x)));
      }
    };
    const outline = () => {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, 0);
      low();
      g.closePath();
    };
    outline();
    const paint = g.createLinearGradient(0, 0, 0, h);
    for (const [at, c] of fall) paint.addColorStop(at, c);
    g.fillStyle = paint;
    g.fill();
    g.save();
    g.clip();
    motif?.(g, w, h);
    for (let i = 0; i < folds; i++) {
      const x = ((i + 0.5) / folds) * w;
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(8,4,30,.2)';
      g.lineWidth = 4 + chance(i) * 11;
      g.beginPath();
      g.moveTo(x, h * chance(i + 7) * 0.2);
      g.quadraticCurveTo(x + 9 * Math.sin(i * 3), h / 2, x + 12 * Math.sin(i), h);
      g.stroke();
    }
    g.lineJoin = 'round';
    for (const [c, l] of hem) {
      if (sides) outline();
      else {
        g.beginPath();
        g.moveTo(w, h * (1 - edge(1)));
        low();
      }
      g.strokeStyle = c;
      g.lineWidth = l;
      g.stroke();
    }
    g.restore();
  };
/** Edge in points: how many, how deep, and how different from each other. */
export const points =
  (n: number, deep: number, rough = 0) =>
  (x: number) => {
    const i = Math.min(n - 1, Math.floor(x * n));
    const k = Math.abs((x * n - i) * 2 - 1);
    return k * deep + rough * (chance(i) * (1 - k) + chance(i + 50) * k);
  };
/** A crystal of snow with six arms. */
export function flake(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = c;
  g.lineWidth = Math.max(1.5, r * 0.09);
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath();
    g.moveTo(0, r * 0.12);
    g.lineTo(0, r);
    for (const [at, l] of [
      [0.42, 0.3],
      [0.7, 0.2],
    ])
      // prettier-ignore
      for (const s of [-1, 1]) {
        g.moveTo(0, r * at);
        g.lineTo(s * r * l, r * (at + l * 0.6));
      }
    g.stroke();
  }
  g.restore();
}
