/** Brings any <Fox /> on the page to life: breathing, blinking and a slow tail. */
import { Fox, MOODS, REST, type Mood, type Pose } from './fox';

const foxes = new WeakMap<Element, (mood: Mood) => void>();

/** Changes the mood of a fox drawn by Fox.astro. */
export const moodOf = (svg: Element, mood: Mood) => foxes.get(svg)?.(mood);

function wake(svg: SVGSVGElement) {
  if (foxes.has(svg)) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fox = new Fox(svg, svg.dataset.foxId);
  let goal: Pose = { ...REST };
  const set = (mood: Mood) => {
    goal = { ...REST, ...MOODS[mood] };
    if (still) { Object.assign(fox.p, goal); fox.settle(); }
  };
  foxes.set(svg, set);
  set(svg.dataset.fox as Mood);
  Object.assign(fox.p, goal);
  fox.settle();
  if (still) return;

  let last = 0;
  let frame = 0;
  const draw = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    // Ease every number toward the mood.
    const k = 1 - Math.exp(-dt * 7);
    for (const key of Object.keys(goal) as (keyof Pose)[]) fox.p[key] += (goal[key] - fox.p[key]) * k;
    fox.step(dt);
    frame = requestAnimationFrame(draw);
  };
  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
  });
  seen.observe(svg);
  document.addEventListener('astro:before-swap', () => { seen.disconnect(); cancelAnimationFrame(frame); }, { once: true });
}

const wakeAll = () => document.querySelectorAll<SVGSVGElement>('[data-fox]').forEach(wake);
wakeAll();
document.addEventListener('astro:page-load', wakeAll);
