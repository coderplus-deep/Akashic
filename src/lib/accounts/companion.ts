/** Lets the fox answer what the forms are doing. Nothing here waits for it: the page works the same if it never arrives. */
import type { Garden } from '../fox/garden';
import type { Mood } from '../fox/fox';

export interface Companion {
  /** Shows a mood, then goes back to following the reader. With no `seconds` it holds until the next change. */
  show(mood: Mood, seconds?: number): void;
  /** Goes back to following the reader. */
  follow(): void;
  /** The joyful jump. Resolves when its first leap has landed. */
  rejoice(): Promise<void>;
}

export function companion(page: HTMLElement): Companion {
  const root = page.querySelector<HTMLElement>('[data-garden]');
  let garden: Garden | undefined;
  let holding = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latest: () => void = () => {};
  const now = (act: () => void) => { latest = act; if (garden) act(); };

  /** What the focused field asks of the fox. */
  function follow() {
    clearTimeout(timer);
    timer = undefined;
    holding = false;
    const active = document.activeElement;
    const input = active?.closest('[data-field]')?.querySelector('input');
    now(() => {
      if (input?.name === 'password') garden!.feel(input.type === 'password' ? 'password' : 'reveal', { duration: 0.7 });
      else if (input?.name === 'name') garden!.feel('name');
      // It reads along as an address is typed.
      else if (input?.name === 'email') garden!.feel('email', { with: { lookX: Math.min(1.2, 0.2 + input.value.length / 26), yaw: Math.min(0.52, 0.34 + input.value.length / 130) } });
      else garden!.feel('idle');
    });
  }

  function show(mood: Mood, seconds?: number) {
    clearTimeout(timer);
    holding = true;
    now(() => garden!.feel(mood, { duration: mood === 'error' ? 0.45 : 0.6 }));
    if (seconds) timer = setTimeout(follow, seconds * 1000);
  }

  page.addEventListener('focusin', () => { if (!holding) follow(); });
  // Wait a moment: moving from one field to the next is not a reason to look away.
  page.addEventListener('focusout', () => { setTimeout(() => { if (!holding && page.isConnected && !page.querySelector('[data-field]:focus-within')) follow(); }, 60); });
  // Typing ends a passing mood such as an error, and moves the fox's eyes along an email address.
  page.addEventListener('input', (e) => { if (timer || (!holding && (e.target as HTMLInputElement).name === 'email')) follow(); });

  if (root) {
    import('../fox/garden').then(({ tend }) => { garden = tend(root); latest(); }).catch(() => { root.dataset.told = ''; });
  }

  return {
    show, follow,
    async rejoice() {
      clearTimeout(timer);
      holding = true;
      latest = () => { garden?.feel('idle'); };
      await garden?.rejoice();
    },
  };
}
