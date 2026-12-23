/**
 * The living garden beside the account forms: the fox walks in, sits, writes
 * the line above it, and then answers whatever the reader is doing.
 *
 * The painting is markup and CSS (components/fox/Garden.astro). This file only
 * moves things, so the page is complete and usable before it arrives.
 */
import { gsap } from 'gsap';
import { Fox, MOODS, REST, type Mood, type Pose } from './fox';

export interface Garden {
  /** Changes the fox's expression. `with` adjusts the pose, for example to follow a line of typing. */
  feel(mood: Mood, options?: { duration?: number; with?: Partial<Pose> }): void;
  /** The joyful jump. Resolves once the first leap has landed, or at once if nobody can see it. */
  rejoice(): Promise<void>;
}

/* Positions are in thousandths of the painting's width. */
const HOME = 520; // where the fox settles
const SCALE = 1.5; // its size: one unit of the drawing
const STRIDE = 34 / 0.62; // ground covered by one full step cycle, in units of the drawing
const SEATED = 5.3; // seconds until the fox is sitting
const PATH: [x: number, y: number][] = [[-200, 944], [200, 942], [430, 931], [650, 903]];

/** The height of the trail under the fox. */
function ground(x: number) {
  const i = Math.max(0, PATH.findIndex((p) => x <= p[0]) - 1);
  const [a, b] = [PATH[i], PATH[i + 1]];
  return gsap.utils.mapRange(a[0], b[0], a[1], b[1], x);
}

/** The parts of the resting pose that a change of mood sets. The body's own movements are left alone. */
const CALM = Object.fromEntries(
  Object.entries(REST).filter(([k]) => !['sit', 'gait', 'phase', 'air', 'tuck', 'squash', 'lean'].includes(k)),
) as Partial<Pose>;

const gardens = new WeakMap<Element, Garden>();

/** Wakes the garden, or returns it if it is already awake: it stays put between Log in and Sign up. */
export function tend(root: HTMLElement): Garden {
  const known = gardens.get(root);
  if (known) return known;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = gsap.utils.random;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const gone = new AbortController();

  const svg = $<SVGSVGElement>('[data-fox-stage]');
  const fox = new Fox(svg, 'garden-fox');
  const p = fox.p;
  const at = { x: HOME };
  const place = () => { svg.style.transform = `translate(${(at.x - 225 * SCALE) / 10}cqw, ${(ground(at.x) - 258 * SCALE) / 10}cqw)`; };

  let mood: Mood = 'idle';
  let posing: Partial<Pose> = {};
  let awake = false;
  let busy = false;
  let arriving: gsap.core.Timeline | null = null;

  /* ── The line, written letter by letter ─────────────────────────────── */

  const letters = [...root.querySelectorAll('[data-letter]')];
  const told = () => { root.dataset.told = ''; };
  function write() {
    const caret = document.createElement('u');
    const tl = gsap.timeline({ onComplete: () => { caret.remove(); told(); } });
    tl.call(() => { letters[0].before(caret); });
    let t = 0.35;
    letters.forEach((letter) => {
      t += letter.textContent!.trim() ? random(0.045, 0.08) : 0.09;
      tl.call(() => { letter.setAttribute('data-letter', 'on'); letter.after(caret); }, undefined, t);
    });
    tl.to({}, { duration: 1.8 });
  }

  /* ── Moods ──────────────────────────────────────────────────────────── */

  function feel(next: Mood, { duration = 0.6, with: extra = {} }: { duration?: number; with?: Partial<Pose> } = {}) {
    const more = next === mood; // the same mood, adjusted
    mood = next;
    posing = extra;
    if (busy || !awake) return;
    if (still) { Object.assign(p, CALM, MOODS[next], extra); fox.settle(); return; }
    if (arriving) {
      // The reader has started, so the fox hurries to its place.
      if (arriving.time() < SEATED) arriving.timeScale(2.4); else arrive();
      return;
    }
    if (next !== 'password' && !fox.blink && Math.random() < 0.7) fox.nextBlink = 0.05;
    gsap.to(p, { ...CALM, ...MOODS[next], ...extra, duration, ease: more ? 'power2.out' : 'power2.inOut', overwrite: 'auto' });
    call(next === 'email' ? [690, 668] : null);
  }

  /* ── Walking in ─────────────────────────────────────────────────────── */

  /** Ends the entrance and takes up the mood that has been waiting. */
  function arrive() {
    arriving?.kill();
    arriving = null;
    at.x = HOME;
    place();
    gsap.to(p, { squash: 0, gait: 0, sit: 1, duration: 0.3 });
    feel(mood, { with: posing });
  }

  /** Steady walking that eases to a stop over the last third. */
  const cruise = (t: number) => {
    const v = 1 / 0.85;
    return t < 0.7 ? t * v : 0.7 * v + v * (t - 0.7 - (t - 0.7) ** 2 / 0.6);
  };

  function walkIn() {
    const from = -40;
    Object.assign(p, REST, { sit: 0, gait: 1, yaw: 0.44, smile: 0.7 });
    at.x = from;
    place();
    fox.settle();
    const tl = (arriving = gsap.timeline({ onComplete: arrive }));
    tl.to(at, { x: HOME, duration: 4.2, ease: cruise, onUpdate: () => { p.phase = (at.x - from) / SCALE / STRIDE; place(); } }, 0)
      .to(p, { yaw: 0.1, pitch: 0.12, duration: 0.8, ease: 'sine.inOut' }, 1.1)
      .to(p, { yaw: 0.46, pitch: -0.08, duration: 0.8, ease: 'sine.inOut' }, 2.2)
      .to(p, { gait: 0, duration: 0.5, ease: 'sine.inOut' }, 3.8)
      .call(write, undefined, 4.2)
      .to(p, { sit: 1, duration: 0.85, ease: 'power2.inOut' }, 4.25)
      .to(p, { squash: 0.45, duration: 0.3, ease: 'sine.out' }, 4.75)
      .to(p, { squash: 0, duration: 0.6, ease: 'back.out(2.2)' }, 5.05)
      .to(p, { ...MOODS.loading, duration: 0.6, ease: 'power2.inOut' }, 5.1) // it looks up at the words
      .call(() => { if (mood !== 'idle') arrive(); }, undefined, SEATED)
      .to(p, { ...CALM, duration: 0.7, ease: 'power2.inOut' }, 6.9);
  }

  /* ── The jump ───────────────────────────────────────────────────────── */

  function rejoice(): Promise<void> {
    if (still || !seen || !awake) { feel('success'); return Promise.resolve(); }
    if (arriving) { mood = 'idle'; arriving.progress(1); }
    mood = 'success';
    busy = true;
    gsap.killTweensOf(p);
    const tl = gsap.timeline({ onComplete: () => { busy = false; if (mood !== 'success') feel(mood, { with: posing }); } });
    tl.to(p, { ...CALM, ...MOODS.success, duration: 0.3, ease: 'power2.out' }, 0);
    const leap = (t: number, height: number, up: number) => tl
      .to(p, { squash: 1, duration: 0.2, ease: 'power2.out' }, t)
      .to(p, { squash: 0, duration: 0.12 }, t + 0.2)
      .to(p, { air: -height, duration: up, ease: 'power2.out' }, t + 0.22)
      .to(p, { tuck: 0.85, sit: 0.5, lean: -6, duration: up * 0.8, ease: 'power2.out' }, t + 0.24)
      .to(p, { air: 0, duration: up * 0.92, ease: 'power2.in' }, t + 0.22 + up)
      .to(p, { tuck: 0, lean: 0, sit: 1, duration: up * 0.9, ease: 'power1.in' }, t + 0.24 + up)
      .to(p, { squash: 0.8, duration: 0.1, ease: 'power2.out' }, t + 0.2 + up * 1.92)
      .to(p, { squash: 0, duration: 0.45, ease: 'back.out(2.6)' }, t + 0.32 + up * 1.92);
    leap(0.15, 66, 0.3);
    leap(1.2, 30, 0.2);
    tl.to(p, { ...CALM, happy: 0, mouth: 0, smile: 1.1, glow: 0.7, joy: 0.35, duration: 0.8, ease: 'power2.inOut' }, 2.5);
    return new Promise((resolve) => { tl.call(() => resolve(), undefined, 1.05); });
  }

  /* ── A butterfly by day, a firefly by night ─────────────────────────── */

  /** Movements that go on by themselves, paused while nobody can see the garden. */
  const ambient = new Set<gsap.core.Tween>();
  const drift = (target: object, vars: gsap.TweenVars) => {
    const tween = gsap.to(target, { ...vars, onComplete: () => { ambient.delete(tween); vars.onComplete?.(); } });
    ambient.add(tween);
    if (!seen) tween.pause();
    return tween;
  };
  const hush = (tween: gsap.core.Tween) => { tween.kill(); ambient.delete(tween); };

  const friend = $<HTMLElement>('[data-friend]');
  const fp = { x: 300, y: 700 };
  const flyTo = () => { friend.style.transform = `translate(${fp.x / 10}cqw, ${fp.y / 10}cqw)`; };
  let flight: gsap.core.Tween[] = [];
  let called: [number, number] | null = null;
  function wander() {
    flight.forEach(hush);
    const [x, y] = called ? [called[0] + random(-14, 14), called[1] + random(-14, 14)] : [random(130, 880), random(600, 860)];
    const far = Math.hypot(x - fp.x, y - fp.y);
    const duration = called ? Math.max(0.7, far / 260) : Math.max(1.6, far / 95);
    const lift = random(10, 50) * (called ? 0.3 : 1);
    flight = [
      drift(fp, { x, duration, ease: 'sine.inOut', onUpdate: flyTo, onComplete: wander }),
      drift(fp, { keyframes: { y: [fp.y, (fp.y + y) / 2 - lift, y] }, duration, ease: 'sine.inOut' }),
    ];
  }
  /** Calls the friend over to the fox's nose, or lets it wander again. */
  function call(spot: [number, number] | null) {
    if (!!spot === !!called) return;
    called = spot;
    if (spot) wander();
  }

  /* ── Fireflies ──────────────────────────────────────────────────────── */

  const flies = [...root.querySelectorAll<HTMLElement>('[data-fly]')];
  let glowing: gsap.core.Tween[] = [];
  function fireflies(on: boolean) {
    glowing.forEach(hush);
    glowing = [];
    flies.forEach((fly, i) => {
      if (!on) { fly.style.opacity = '0'; return; }
      const o = still ? { x: 80 + ((i * 370) % 860), y: 600 + ((i * 230) % 400), a: 0.7 } : { x: random(40, 960), y: random(590, 1050), a: 0 };
      const put = () => { fly.style.transform = `translate(${o.x / 10}cqw, ${o.y / 10}cqw)`; fly.style.opacity = String(o.a); };
      put();
      if (still) return;
      let path: gsap.core.Tween | undefined;
      const go = () => {
        if (path) glowing.splice(glowing.indexOf(path), 1);
        path = drift(o, {
          x: gsap.utils.clamp(30, 970, o.x + random(-120, 120)), y: gsap.utils.clamp(580, 1060, o.y + random(-70, 70)),
          duration: random(4, 8), ease: 'sine.inOut', onUpdate: put, onComplete: go,
        });
        glowing.push(path);
      };
      go();
      glowing.push(drift(o, { a: random(0.6, 1), duration: random(1.1, 2.2), delay: i * 0.12, repeat: -1, yoyo: true, repeatDelay: random(0, 1.4), ease: 'sine.inOut' }));
    });
  }

  /* ── Day and night ──────────────────────────────────────────────────── */

  const hour = () => (document.documentElement.dataset.theme === 'dark' ? 'night' : 'day');
  /** Waits until this hour's painting can be shown in one piece. A picture that fails is simply missing. */
  const pictures = (when: 'day' | 'night') => Promise.all([...root.querySelectorAll(`.at-${when}[data-painted]`)].map((el) => {
    const src = /url\(["']?(.+?)["']?\)/.exec(getComputedStyle(el).getPropertyValue('--img'))?.[1];
    return src ? Object.assign(new Image(), { src }).decode().catch(() => {}) : undefined;
  }));
  async function turn() {
    const when = hour();
    await pictures(when);
    if (gone.signal.aborted || when !== hour() || root.dataset.light === when) return;
    const first = !root.dataset.light;
    root.dataset.art = [...new Set([...(root.dataset.art ?? '').split(' '), when])].join(' ').trim();
    if (!first) void root.offsetWidth; // the new hour starts from clear, then fades in
    root.dataset.light = when;
    fireflies(when === 'night');
  }

  /* ── Time, only while someone can see it ────────────────────────────── */

  let seen = true;
  let last = gsap.ticker.time;
  const tick = (time: number) => {
    const dt = time - last;
    last = time;
    if (seen && dt > 0) fox.step(dt);
  };
  const watch = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    root.toggleAttribute('data-asleep', !seen);
    ambient.forEach((tween) => { tween.paused(!seen); });
  });
  const theme = new MutationObserver(turn);

  // A hidden tab needs nothing here: browsers stop drawing it, and GSAP waits with them.
  document.addEventListener('astro:before-swap', (e) => {
    if (e.newDocument.querySelector('[data-garden]')) return; // the next page keeps it
    gone.abort();
    gsap.ticker.remove(tick);
    watch.disconnect();
    theme.disconnect();
    ambient.forEach((tween) => tween.kill());
    arriving?.kill();
    gsap.killTweensOf(p);
  }, { signal: gone.signal });

  const garden: Garden = { feel, rejoice };
  gardens.set(root, garden);

  place();
  flyTo();
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (still) told();
  else { gsap.ticker.add(tick); watch.observe(root); wander(); }

  const seated = still || root.dataset.garden === 'seated';
  if (seated) told();
  // Start walking once there is a garden to walk through, but never wait long for it.
  const slow = new Promise((resolve) => { setTimeout(resolve, 2500); });
  Promise.race([turn(), slow]).then(() => {
    if (gone.signal.aborted) return;
    awake = true;
    root.dataset.awake = '';
    if (!seated) walkIn();
    if (seated || mood !== 'idle') feel(mood, { with: posing });
  });
  return garden;
}
