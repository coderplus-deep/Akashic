// The ball on the homepage ring keeps to the laws it claims to follow.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Ball, advance, createOrbit, place, steadySpeed } from '../../src/lib/orbit-physics.ts';

const PERIOD = 20;
const orbit = createOrbit(255, 86, PERIOD);
const start = (u = 0): Ball => ({ u, v: steadySpeed(orbit, u) });
const near = (got: number, want: number, share: number) => assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${got} is not within ${share * 100}% of ${want}`);

/** Seconds from one pass of the near end to the next, or Infinity. */
function lap(ball: Ball, fps = 60, limit = 60) {
  let turned = 0;
  for (let f = 1; f <= limit * fps; f++) {
    const before = ball.u;
    advance(orbit, ball, 1 / fps);
    const d = ball.u - before;
    turned += d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    if (turned >= 2 * Math.PI) return f / fps;
  }
  return Infinity;
}

test('a lap takes the time Kepler gives it, at any frame rate, for many laps', () => {
  for (const fps of [30, 60, 120]) {
    const ball = start();
    for (let i = 0; i < 6; i++) near(lap(ball, fps), PERIOD, 0.02);
  }
});

test('it sweeps equal areas in equal times', () => {
  const ball = start();
  const slices: number[] = [];
  for (let s = 0; s < 10; s++) {
    let area = 0;
    for (let f = 0; f < 480; f++) {
      const p = place(orbit, ball.u);
      advance(orbit, ball, PERIOD / 4800);
      const q = place(orbit, ball.u);
      area += ((p.x - orbit.focus) * q.y - (q.x - orbit.focus) * p.y) / 2;
    }
    slices.push(area);
  }
  for (const s of slices) near(s, (Math.PI * orbit.a * orbit.b) / 10, 0.02);
});

test('it is fastest beside the mass and slowest at the far end', () => {
  const e = orbit.focus / orbit.a;
  near(steadySpeed(orbit, 0) / steadySpeed(orbit, Math.PI), (1 + e) / (1 - e), 1e-9);
});

test('the pointer attracts it, and it returns to full laps when left alone', () => {
  const pointer = { x: -150, y: 86 };
  const free = start(2.2), pulled = start(2.2);
  advance(orbit, free, 0.5);
  advance(orbit, pulled, 0.5, pointer);
  assert.ok(Math.abs(pulled.v - free.v) > 5, 'the pointer changes its speed');

  for (const u of [0.4, 1.5, 2.2, 3, 4.5]) {
    const ball = start(u);
    for (let f = 0; f < 60 * 15; f++) {
      advance(orbit, ball, 1 / 60, pointer);
      assert.ok(Number.isFinite(ball.u) && Math.abs(ball.v) < 900, `stays sane (${ball.v})`);
    }
    for (let f = 0; f < 60 * 60; f++) advance(orbit, ball, 1 / 60);
    const mirrored = { u: ball.v < 0 ? -ball.u : ball.u, v: Math.abs(ball.v) };
    near(lap(mirrored), PERIOD, 0.03);
  }
});
