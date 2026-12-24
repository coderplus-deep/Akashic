/** Line drawings made only of dots, for the page that introduces RORY. A shape is a list of strokes in a 100 × 100 box. */
type Point = [x: number, y: number];
export type Ink = 'rory' | 'ink' | 'gold';
/** `r` makes a stroke's dots larger or smaller than the rest. */
interface Stroke { ink: Ink; pts: Point[]; r?: number }
export interface Dot { x: number; y: number; r: number; ink: Ink }

function arc(cx: number, cy: number, rx: number, ry = rx, from = -90, to = 270, tilt = 0): Point[] {
  const rad = Math.PI / 180, c = Math.cos(tilt * rad), s = Math.sin(tilt * rad);
  return Array.from({ length: 91 }, (_, i) => {
    const a = (from + ((to - from) * i) / 90) * rad, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
}
function bend(a: Point, b: Point, c: Point): Point[] {
  const at = (k: 0 | 1, t: number) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k];
  return Array.from({ length: 41 }, (_, i) => [at(0, i / 40), at(1, i / 40)]);
}

/** 🤓: a face, round glasses, a grin and two front teeth. */
export const NERD: Stroke[] = [
  { ink: 'rory', pts: arc(50, 50, 46) },
  { ink: 'ink', pts: arc(31.5, 42, 14.5, 14.5, 180, 540) },
  { ink: 'ink', pts: bend([46, 41], [50, 36.5], [54, 41]) },
  { ink: 'ink', pts: arc(68.5, 42, 14.5, 14.5, 180, 540) },
  { ink: 'ink', pts: [[33, 43]], r: 2.3 },
  { ink: 'ink', pts: [[67, 43]], r: 2.3 },
  { ink: 'ink', pts: bend([23, 64.5], [50, 82], [77, 64.5]) },
  { ink: 'ink', pts: [[39.5, 76.2], [39.5, 86], [60.5, 86], [60.5, 76.2]], r: 0.86 },
  { ink: 'ink', pts: [[50, 77.4], [50, 82.2]], r: 0.86 },
];
/** Astronomy: a ringed planet and two moons. */
export const SATURN: Stroke[] = [
  { ink: 'rory', pts: arc(50, 50, 25) },
  { ink: 'ink', pts: arc(50, 50, 47, 12, 196, -16, -20) },
  { ink: 'gold', pts: arc(50, 50, 18, 5, 170, 10, -20) },
  { ink: 'gold', pts: arc(88, 14, 3) },
  { ink: 'gold', pts: arc(12, 82, 2) },
];
/** Mathematics: π. */
export const PI: Stroke[] = [
  { ink: 'rory', pts: [...bend([12, 36], [18, 22], [32, 22]), [90, 22]] },
  { ink: 'rory', pts: [...bend([12, 36], [22, 32], [32, 32]), [90, 32], [90, 22]] },
  { ink: 'ink', pts: [[36, 32], ...bend([36, 50], [34, 74], [22, 86])] },
  { ink: 'ink', pts: [[45, 32], ...bend([45, 54], [43, 80], [28, 88])] },
  { ink: 'ink', pts: [[63, 32], ...bend([62, 62], [62, 88], [76, 88]), ...bend([76, 88], [84, 88], [88, 76])] },
  { ink: 'ink', pts: [[73, 32], ...bend([72, 60], [71, 80], [78, 79]), ...bend([78, 79], [82, 79], [84, 73])] },
];
/** Economics: a pair of scales. */
export const SCALES: Stroke[] = [
  { ink: 'ink', pts: [[50, 14], [50, 86]] },
  { ink: 'ink', pts: bend([30, 88], [50, 80], [70, 88]) },
  { ink: 'rory', pts: [[16, 30], [84, 18]] },
  { ink: 'gold', pts: arc(50, 10, 4) },
  { ink: 'gold', pts: [[16, 30], [4, 58]] },
  { ink: 'gold', pts: [[16, 30], [28, 58]] },
  { ink: 'rory', pts: [[2, 58], ...bend([2, 58], [16, 78], [30, 58]), [2, 58]] },
  { ink: 'gold', pts: [[84, 18], [72, 46]] },
  { ink: 'gold', pts: [[84, 18], [96, 46]] },
  { ink: 'rory', pts: [[70, 46], ...bend([70, 46], [84, 66], [98, 46]), [70, 46]] },
];

/** Evenly spaced dots along every stroke, in drawing order. */
export function dots(shape: Stroke[], gap: number): Dot[] {
  return shape.flatMap(({ pts, ink, r = 1 }) => {
    const dot = ([x, y]: Point): Dot => ({ x, y, r, ink });
    if (pts.length === 1) return [dot(pts[0])];
    const steps = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    const length = steps.reduce((a, b) => a + b, 0);
    const last = pts[pts.length - 1];
    const closed = Math.hypot(pts[0][0] - last[0], pts[0][1] - last[1]) < 0.5;
    const count = Math.max(closed ? 5 : 1, Math.round(length / gap));
    let i = 0, gone = 0;
    return Array.from({ length: closed ? count : count + 1 }, (_, n) => {
      const want = (length * n) / count;
      while (i < steps.length - 1 && gone + steps[i] < want) gone += steps[i++];
      const t = steps[i] ? Math.min(1, (want - gone) / steps[i]) : 0;
      return dot([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
    });
  });
}

/** The same drawing with exactly `n` dots. Any it has no room for share a place, so it still reads as dots and not lines. */
export function exactly(shape: Stroke[], n: number): Dot[] {
  let lo = 3.3, hi = 20;
  for (let i = 0; i < 30; i++) { const gap = (lo + hi) / 2; if (dots(shape, gap).length > n) lo = gap; else hi = gap; }
  const some = dots(shape, hi).slice(0, n);
  return Array.from({ length: n }, (_, i) => some[i] ?? some[(i * 7) % some.length]);
}
