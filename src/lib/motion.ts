/**
 * Site motion, built on GSAP.
 *
 * - Homepage hero: the orbit draws itself, the headline rises word by word,
 *   then the rest follows. The rings turn and the ball orbits (orbit.ts).
 *   Scrolling away eases the hero out.
 * - Scroll reveals: anything marked `data-reveal` fades up as it enters the
 *   viewport, in staggered batches. `data-reveal-clip` wipes in from the left.
 *
 * Everything runs inside gsap.matchMedia, so people who ask for reduced motion
 * see the finished state at once, and it is all reverted before Astro's client
 * router swaps the page.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { runOrbit } from './orbit';

gsap.registerPlugin(ScrollTrigger, SplitText);

const EASE = 'power3.out';
let mm: gsap.MatchMedia | null = null;

function hero(scope: HTMLElement) {
  const art = scope.querySelector<HTMLElement>('[data-hero-art]');
  const svg = scope.querySelector<SVGSVGElement>('[data-hero-art] svg');
  const content = scope.querySelector<HTMLElement>('[data-hero-content]');
  const title = scope.querySelector<HTMLElement>('[data-hero-title]');
  const items = scope.querySelectorAll<HTMLElement>('[data-hero-item]:not([data-hero-title])');
  if (!svg || !content || !title) return;

  const lines = svg.querySelectorAll('ellipse, path');
  const body = svg.querySelector('.orbit-body');

  const tl = gsap.timeline({ defaults: { ease: EASE } });

  // 1. Orbit lines draw, outer rings slightly behind the inner ones.
  tl.to(lines, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', stagger: 0.14 }, 0);
  tl.fromTo(svg, { scale: 0.94, rotation: -3 }, { scale: 1, rotation: 0, duration: 2.6, ease: 'power2.out' }, 0);
  if (body) tl.to(body, { opacity: 1, duration: 0.8 }, 1.4);

  // 2. Headline: each word rises out of its own mask.
  gsap.set(title, { autoAlpha: 1 });
  SplitText.create(title, {
    type: 'words',
    mask: 'words',
    autoSplit: true,
    onSplit(self) {
      return tl.from(self.words, { yPercent: 110, duration: 1.1, stagger: 0.07, ease: 'expo.out' }, 0.25);
    },
  });

  // 3. Kicker, standfirst and links follow.
  tl.fromTo(items, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.12 }, 0.55);

  // On scroll: the text lifts and fades, the orbit turns and widens behind it.
  const out = { trigger: scope, start: 'top top', end: 'bottom top', scrub: 0.6 };
  gsap.to(content, { y: -90, opacity: 0, ease: 'none', scrollTrigger: out });
  gsap.to(svg, { scale: 1.18, rotation: 6, opacity: 0.35, ease: 'none', scrollTrigger: { ...out } });

  // The rings turn and the ball falls round its orbit.
  const stopOrbit = runOrbit(scope);

  // A small pull toward the pointer, only where there is a fine pointer.
  if (art && matchMedia('(pointer: fine)').matches) {
    const x = gsap.quickTo(art, 'x', { duration: 1.2, ease: 'power3' });
    const y = gsap.quickTo(art, 'y', { duration: 1.2, ease: 'power3' });
    const move = (e: PointerEvent) => {
      const r = scope.getBoundingClientRect();
      x(((e.clientX - r.left) / r.width - 0.5) * 24);
      y(((e.clientY - r.top) / r.height - 0.5) * 16);
    };
    scope.addEventListener('pointermove', move);
    return () => { stopOrbit?.(); scope.removeEventListener('pointermove', move); };
  }
  return stopOrbit;
}

function reveals() {
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 92%',
    once: true,
    onEnter: (els) =>
      gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.09, overwrite: true }),
  });

  gsap.utils.toArray<HTMLElement>('[data-reveal-clip]').forEach((el) => {
    gsap.to(el, {
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: 1.3,
      ease: 'expo.inOut',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });
}

/** Show everything in its final state, with no movement. */
function still() {
  gsap.set('[data-reveal]', { opacity: 1, y: 0 });
  gsap.set('[data-reveal-clip]', { clipPath: 'none' });
  gsap.set('[data-hero-item]', { autoAlpha: 1 });
  gsap.set('[data-hero-art] ellipse, [data-hero-art] path', { strokeDashoffset: 0 });
  gsap.set('[data-hero-art] .orbit-body', { opacity: 1 });
}

export function initMotion() {
  mm?.revert();
  mm = gsap.matchMedia();
  mm.add(
    { motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' },
    (ctx) => {
      if (ctx.conditions?.reduce) return still();
      const scope = document.querySelector<HTMLElement>('[data-hero]');
      const cleanup = scope ? hero(scope) : undefined;
      reveals();
      return cleanup;
    },
  );
}

export function destroyMotion() {
  mm?.revert();
  mm = null;
}
