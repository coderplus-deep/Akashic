/**
 * The ball on the homepage's gold ring, moved by gravity.
 *
 * The ring is an ellipse with a mass at one focus, as in Kepler's first law. The
 * ball is held to the ring like a bead on a wire and feels an inverse-square
 * pull along it, so it lingers at the far end and whips round the near one,
 * sweeping equal areas in equal times. A second mass, the reader's pointer, can
 * pull it off its timetable. Once let go, its energy drifts back to that of the
 * steady orbit, so it always finds its way back into a full lap.
 *
 * Lengths are SVG units from the ring's centre with x along its long axis and y
 * down, so a growing angle is clockwise. No DOM in here: see orbit.ts.
 */
export interface Orbit {
  a: number;
  b: number;
  /** Distance from the centre to the mass, along +x. */
  focus: number;
  /** Strength of the mass: G × M. */
  mu: number;
}
export interface Ball {
  /** Eccentric angle: the ball is at (a cos u, b sin u). */
  u: number;
  /** Speed along the ring, clockwise positive. */
  v: number;
}
export interface Point { x: number; y: number }

const STEP = 1 / 480;
/** Seconds for a disturbed ball to recover most of its energy. */
const RECOVERY = 2.5;
/** The pointer's mass as a share of the central one, softened so it never flings. */
const POINTER_MASS = 0.6;
const POINTER_SOFT = 45;

/** An orbit of semi-axes a and b that takes `period` seconds. Kepler's third law gives the mass. */
export function createOrbit(a: number, b: number, period: number): Orbit {
  return { a, b, focus: Math.sqrt(a * a - b * b), mu: ((2 * Math.PI) / period) ** 2 * a ** 3 };
}

/** The gold ring in the hero: one lap every 20 seconds. */
export const goldRing = createOrbit(255, 86, 20);
/** Where the ball begins: on its way in, about three seconds from the near end. */
export const START = -1.9;

export const place = (o: Orbit, u: number): Point => ({ x: o.a * Math.cos(u), y: o.b * Math.sin(u) });

/** Speed at a point of the steady orbit (the vis-viva equation). */
export function steadySpeed(o: Orbit, u: number): number {
  const r = o.a - o.focus * Math.cos(u);
  return Math.sqrt(o.mu * (2 / r - 1 / o.a));
}

/** Move the ball on by `dt` seconds, in place. */
export function advance(o: Orbit, ball: Ball, dt: number, pointer: Point | null = null): void {
  const steps = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / steps;
  const { a, b, focus, mu } = o;
  const energy = -mu / (2 * a);

  /** Length of ring per radian, and the pull along the ring. */
  const sense = (u: number) => {
    const c = Math.cos(u), s = Math.sin(u);
    const x = a * c, y = b * s;
    const stretch = Math.hypot(a * s, b * c);
    const tx = (-a * s) / stretch, ty = (b * c) / stretch;
    const r = a - focus * c; // distance to a focus
    let pull = (-mu * ((x - focus) * tx + y * ty)) / r ** 3;
    if (pointer) {
      const dx = pointer.x - x, dy = pointer.y - y;
      pull += (POINTER_MASS * mu * (dx * tx + dy * ty)) / (dx * dx + dy * dy + POINTER_SOFT ** 2) ** 1.5;
    }
    return { stretch, pull, r };
  };

  for (let i = 0; i < steps; i++) {
    // Leapfrog: half a kick, a drift, half a kick. It does not leak energy.
    ball.v += (sense(ball.u).pull * h) / 2;
    const mid = ball.u + (ball.v * h) / 2 / sense(ball.u).stretch;
    ball.u += (ball.v * h) / sense(mid).stretch;
    const now = sense(ball.u);
    ball.v += (now.pull * h) / 2;

    const surplus = ball.v ** 2 / 2 - mu / now.r - energy;
    ball.v -= ((surplus * ball.v) / (ball.v ** 2 + 400)) * (h / RECOVERY);
  }
  ball.u %= 2 * Math.PI;
}
