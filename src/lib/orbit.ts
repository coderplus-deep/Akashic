/**
 * Runs the homepage orbit: the rings turn slowly clockwise about their centre
 * and the ball moves along the gold ring by gravity (see orbit-physics.ts).
 * Only called when motion is welcome. Rests while the hero is off screen.
 */
import { gsap } from 'gsap';
import { START, advance, goldRing, place, steadySpeed } from './orbit-physics.ts';

/** Seconds for the rings to turn once. */
const TURN = 90;

export function runOrbit(scope: HTMLElement): (() => void) | undefined {
  const spin = scope.querySelector<SVGGElement>('[data-orbit-spin]');
  const body = scope.querySelector<SVGCircleElement>('[data-orbit-ball]');
  if (!spin || !body) return;

  const ball = { u: START, v: steadySpeed(goldRing, START) };
  let turned = 0;
  let visible = true;
  let mouse: { x: number; y: number } | null = null;

  const tick = (_time: number, ms: number) => {
    if (!visible) return;
    const dt = Math.min(ms / 1000, 0.05); // a stalled tab resumes where it was
    turned = (turned + (dt * 360) / TURN) % 360;
    spin.setAttribute('transform', `rotate(${turned.toFixed(3)})`);

    // The mouse, seen from inside the turning rings.
    const toRings = mouse && (body.parentNode as SVGGElement).getScreenCTM()?.inverse();
    const pointer = mouse && toRings ? new DOMPoint(mouse.x, mouse.y).matrixTransform(toRings) : null;
    advance(goldRing, ball, dt, pointer);
    const p = place(goldRing, ball.u);
    body.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
  };
  gsap.ticker.add(tick);

  const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  watch.observe(scope);

  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }; };
  const leave = () => { mouse = null; };
  scope.addEventListener('pointermove', move);
  scope.addEventListener('pointerleave', leave);

  return () => {
    gsap.ticker.remove(tick);
    watch.disconnect();
    scope.removeEventListener('pointermove', move);
    scope.removeEventListener('pointerleave', leave);
  };
}
