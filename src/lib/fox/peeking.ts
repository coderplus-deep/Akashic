/**
 * The smile of the fox behind the header buttons. The drawing code loads the
 * first time a reader reaches for a button (on touch screens, once the page is
 * idle, because a tap leaves no time) and it only runs while the fox is out, so
 * pages stay still and light.
 */
import type { Pose } from './fox';

const BUTTONS = '.acct__btn';
const bound = new WeakSet<Element>();

export function hide(svg: SVGSVGElement) {
  const home = svg.closest<HTMLElement>('.acct__visitor');
  if (!home || bound.has(svg)) return;
  bound.add(svg);

  let out = false;
  let play: (() => void) | undefined;
  let loading = false;
  let touch: ReturnType<typeof setTimeout> | undefined;

  async function load() {
    loading = true;
    const { Fox, MOODS, REST } = await import('./fox');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const fox = new Fox(svg, 'fox-peek');
    Object.assign(fox.p, MOODS.sneak);
    fox.settle();
    fox.bust();
    const keys = Object.keys(REST) as (keyof Pose)[];
    let frame = 0;
    let last = 0;

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const goal: Pose = { ...REST, ...(out ? MOODS.beam : MOODS.sneak) };
      const k = 1 - Math.exp(-dt * 13);
      let far = 0;
      for (const key of keys) {
        fox.p[key] += (goal[key] - fox.p[key]) * k;
        far = Math.max(far, Math.abs(goal[key] - fox.p[key]));
      }
      fox.step(dt);
      // Back behind the button and calm again: rest until next time.
      frame = svg.isConnected && (out || far > 0.01) ? requestAnimationFrame(draw) : 0;
    };
    play = () => {
      if (still.matches) {
        Object.assign(fox.p, REST, out ? MOODS.beam : MOODS.sneak);
        fox.settle();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    play();
  }

  const start = () => { if (!loading) load().catch(() => { loading = false; }); };

  // The same moments as the CSS that slides the fox out.
  const look = () => {
    const now = 'out' in home.dataset || [...home.querySelectorAll(BUTTONS)].some((b) => b.matches(':hover, :focus-visible, :active'));
    if (now === out) return;
    out = now;
    if (play) play();
    else start();
  };
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) home.addEventListener(type, () => requestAnimationFrame(look));

  // A finger has no hover: come out as it lands, and stay while the next page opens.
  const hold = (on: boolean) => { clearTimeout(touch); home.toggleAttribute('data-out', on); look(); };
  home.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && (e.target as Element).closest(BUTTONS)) hold(true); });
  home.addEventListener('pointerup', () => { clearTimeout(touch); touch = setTimeout(hold, 1200, false); });
  home.addEventListener('pointercancel', () => hold(false));
  if (matchMedia('(hover: none)').matches && home.checkVisibility()) (window.requestIdleCallback ?? setTimeout)(start);
}
