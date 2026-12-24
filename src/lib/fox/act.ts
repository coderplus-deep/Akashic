/** Moves a small fox between two moods, and rests as soon as it is back where it started. */
import { Fox, MOODS, REST, type Mood, type Part, type Pose } from './fox';

const keys = Object.keys(REST) as (keyof Pose)[];

/** Takes over a fox drawn by `drawFox` in the mood `rest`. Returns a way to change its mood. */
export function act(svg: SVGSVGElement, ids: string, part: Part, rest: Mood) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fox = new Fox(svg, ids);
  const poseOf = (mood: Mood): Pose => ({ ...REST, ...MOODS[mood] });
  let mood = rest;
  let frame = 0;
  let last = 0;
  Object.assign(fox.p, poseOf(rest));
  fox.settle();
  fox.only(part);

  const draw = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const goal = poseOf(mood);
    const k = 1 - Math.exp(-dt * 13);
    let far = 0;
    for (const key of keys) {
      fox.p[key] += (goal[key] - fox.p[key]) * k;
      far = Math.max(far, Math.abs(goal[key] - fox.p[key]));
    }
    fox.step(dt);
    // Never rest halfway through a blink.
    frame = svg.isConnected && (mood !== rest || far > 0.01 || fox.blink > 0) ? requestAnimationFrame(draw) : 0;
  };

  return (next: Mood) => {
    mood = next;
    if (still.matches) {
      Object.assign(fox.p, poseOf(mood));
      fox.settle();
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  };
}
