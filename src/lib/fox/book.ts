/**
 * RORY and his open book, on the page that introduces him. Dots lift off the
 * pages and gather into what he is learning: first the 🤓, then a planet, π
 * and a pair of scales. Clicking the book turns the page.
 *
 * The page arrives complete (pages/meet-rory.astro). This file only moves it,
 * and leaves it alone for readers who ask for less motion.
 */
import { NERD, PI, SATURN, SCALES, exactly, type Ink } from './dots';
import { Fox, MOODS, REST, type Mood, type Pose } from './fox';

const COUNT = 191; // a prime, so stepping through the dots visits each one once
const LESSONS = [{ shape: NERD, seconds: 8 }, { shape: SATURN, seconds: 4 }, { shape: PI, seconds: 4 }, { shape: SCALES, seconds: 4 }];
const TURN = 0.85; // seconds to turn a page
const keys = Object.keys(REST) as (keyof Pose)[];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function openBook(root: HTMLElement) {
  if (root.dataset.awake !== undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const canvas = $<HTMLCanvasElement>('canvas'), pen = canvas.getContext('2d');
  if (!pen) return;
  root.dataset.awake = '';
  const sky = $<HTMLElement>('[data-sky]'), desk = $<HTMLButtonElement>('[data-desk]');
  const leaf = $<SVGGElement>('[data-leaf]'), sheet = $<SVGPathElement>('[data-sheet]'), lines = $<SVGPathElement>('[data-lines]');

  const fox = new Fox($('[data-reader-fox]'), 'fox-book');
  fox.only('bust');
  let goal: Pose = { ...REST };
  const feel = (mood: Mood, extra: Partial<Pose>) => { goal = { ...REST, ...MOODS[mood], ...extra }; };

  // Dots swap places from one lesson to the next, so the swarm mixes as it changes.
  const shapes = LESSONS.map(({ shape }, k) => {
    const all = exactly(shape, COUNT);
    return k ? all.map((_, i) => all[(i * (k * 2 + 1) * 73) % COUNT]) : all;
  });
  const swarm = Array.from({ length: COUNT }, (_, i) => ({
    x: 0, y: 0, vx: 0, vy: 0, r: 1, ink: 'rory' as Ink, alpha: 0,
    /** Seconds before it leaves for its place. */
    wait: (i / COUNT) * 0.9,
    flying: false,
    seed: (i * 0.618) % 1,
  }));

  let lesson = 0;
  let since = 0; // seconds in this lesson
  let turn = -1; // 0 to 1 while a page turns
  let time = 0;

  /* ── Where things are ──────────────────────────────────────────────── */
  let width = 0, height = 0, left = 0, top = 0, scale = 1, colours: Record<Ink, string>;
  function measure() {
    const r = root.getBoundingClientRect(), s = sky.getBoundingClientRect(), d = desk.getBoundingClientRect(), density = Math.min(2, devicePixelRatio || 1);
    const size = Math.min(s.width, s.height), before = { left, top, scale };
    width = r.width; height = r.height;
    canvas.width = Math.round(width * density); canvas.height = Math.round(height * density);
    pen!.setTransform(density, 0, 0, density, 0, 0);
    left = s.left - r.left + (s.width - size) / 2; top = s.top - r.top + (s.height - size) / 2; scale = size / 100;
    swarm.forEach((p) => {
      if (p.flying) { p.x = left + ((p.x - before.left) / before.scale) * scale; p.y = top + ((p.y - before.top) / before.scale) * scale; return; }
      // Waiting on one of the two pages.
      p.x = d.left - r.left + d.width * (0.5 + (p.seed > 0.5 ? 1 : -1) * (0.05 + ((p.seed * 13) % 1) * 0.3));
      p.y = d.top - r.top + d.height * (0.74 + ((p.seed * 29) % 1) * 0.09);
    });
  }
  function ink() {
    const css = getComputedStyle(root);
    colours = { rory: css.getPropertyValue('--rory'), ink: css.getPropertyValue('--fg'), gold: css.getPropertyValue('--accent') };
  }

  /* ── The page ──────────────────────────────────────────────────────── */
  /** One leaf swinging over from right (0) to left (1). */
  function swing(u: number) {
    const c = Math.cos(u * Math.PI), up = Math.sin(u * Math.PI), y = (n: number) => n.toFixed(1), x = (n: number) => (n * c).toFixed(1);
    sheet.setAttribute('d', `M0 -24C${x(50)} ${y(-44 - 66 * up)} ${x(110)} ${y(-40 - 80 * up)} ${x(150)} ${y(-30 - 92 * up)}L${x(176)} ${y(26 - 104 * up)}C${x(124)} ${y(12 - 88 * up)} ${x(56)} ${y(10 - 70 * up)} 0 34Z`);
    lines.setAttribute('d', [0.25, 0.42, 0.59, 0.76].map((v) => `M${x(16)} ${y(lerp(-30, 26, v) - 13 * up)}C${x(60)} ${y(lerp(-42, 10, v) - 45 * up)} ${x(100)} ${y(lerp(-40, 11, v) - 74 * up)} ${x(lerp(136, 158, v))} ${y(lerp(-31, 22, v) - 91 * up)}`).join(''));
  }

  function next() {
    lesson = (lesson + 1) % LESSONS.length;
    since = 0;
    swarm.forEach((p) => { p.wait = p.seed * 0.35; });
  }

  /* ── One frame ─────────────────────────────────────────────────────── */
  let mouse: { x: number; y: number } | null = null;
  function fly(dt: number) {
    const drag = Math.exp(-dt * 8.5);
    swarm.forEach((p, i) => {
      p.wait -= dt;
      if (p.wait > 0 && !p.flying) return;
      p.flying = true;
      p.alpha = Math.min(1, p.alpha + dt * 3);
      const to = shapes[lesson][i], off = p.wait <= 0;
      const x = left + to.x * scale + Math.sin(time * 1.4 + to.x * 1.1), y = top + to.y * scale + Math.cos(time * 1.2 + to.y * 0.9);
      if (off) { p.ink = to.ink; p.r += (to.r - p.r) * Math.min(1, dt * 5); }
      const pull = off ? 34 : 5;
      let ax = (x - p.x) * pull, ay = (y - p.y) * pull;
      if (Math.hypot(x - p.x, y - p.y) > 40) ax += Math.sin(time * 3 + p.seed * 20) * 700; // the climb wavers, like smoke
      if (mouse) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 62 && d > 0.1) { ax += (dx / d) * (62 - d) * 70; ay += (dy / d) * (62 - d) * 70; }
      }
      p.vx = (p.vx + ax * dt) * drag; p.vy = (p.vy + ay * dt) * drag;
      p.x += p.vx * dt; p.y += p.vy * dt;
    });
    pen!.clearRect(0, 0, width, height);
    const r = Math.max(1.5, scale * 1.12);
    for (const p of swarm) {
      if (!p.alpha) continue;
      pen!.globalAlpha = p.alpha;
      pen!.fillStyle = colours[p.ink];
      pen!.beginPath();
      pen!.arc(p.x, p.y, r * p.r, 0, Math.PI * 2);
      pen!.fill();
    }
  }
  function read() {
    if (turn >= 0 && turn < 0.6) feel('idle', { yaw: lerp(0.4, -0.4, turn / 0.6), pitch: 0.3, lookY: 1, hy: 4 });
    else if (since < 0.9) feel('idle', { yaw: Math.sin(time * 1.6) * 0.2, pitch: 0.3, lookY: 1, smile: 0.5, hy: 4 });
    else if (lesson === 0 && since > 1.5 && since < 4.4) feel('success', { yaw: 0, pitch: -0.12, joy: 0 });
    else feel('loading', { yaw: Math.sin(time * 0.7) * 0.14, pitch: -0.26, lookX: Math.sin(time * 0.7) * 0.4, smile: 0.9 });
  }
  let frame = 0, last = 0;
  function draw(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; time += dt; since += dt;
    if (since > LESSONS[lesson].seconds && turn < 0) turn = 0;
    if (turn >= 0) {
      const was = turn;
      turn += dt / TURN;
      if (was < 0.45 && turn >= 0.45) next();
      if (turn >= 1) turn = -1; else swing(turn * turn * (3 - 2 * turn));
      leaf.toggleAttribute('data-turning', turn >= 0);
    }
    fly(dt);
    read();
    const k = 1 - Math.exp(-dt * 7);
    for (const key of keys) fox.p[key] += (goal[key] - fox.p[key]) * k;
    fox.step(dt);
    frame = requestAnimationFrame(draw);
  }

  /* ── Coming and going ──────────────────────────────────────────────── */
  const gone = new AbortController(), { signal } = gone;
  desk.addEventListener('click', () => { if (turn < 0) turn = 0; }, { signal });
  root.addEventListener('pointermove', (e) => { const r = root.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; }, { signal });
  for (const type of ['pointerleave', 'pointerup', 'pointercancel'] as const) root.addEventListener(type, (e) => { if (type === 'pointerleave' || e.pointerType !== 'mouse') mouse = null; }, { signal });

  measure();
  ink();
  const sized = new ResizeObserver(measure);
  for (const el of [root, sky, desk]) sized.observe(el);
  const themed = new MutationObserver(ink);
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  // Nothing moves while the book is out of sight.
  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
  });
  seen.observe(root);
  document.addEventListener('astro:before-swap', () => { gone.abort(); sized.disconnect(); themed.disconnect(); seen.disconnect(); cancelAnimationFrame(frame); }, { once: true });
}
