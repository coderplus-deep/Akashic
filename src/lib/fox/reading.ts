/** The reading companion in the corner of an essay: answers a click, then goes back to its page. */
const WORDS = 'Quiet! I am reading with you...';
const SECONDS = 2;

export function readAlong(root: HTMLElement) {
  if (root.dataset.bound) return;
  root.dataset.bound = '';
  const button = root.querySelector('button')!;
  const svg = root.querySelector('svg')!;
  const says = root.querySelector<HTMLElement>('[role="status"]')!;
  let show: ((mood: 'read' | 'hush') => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let speaking = false;

  button.addEventListener('click', async () => {
    clearTimeout(timer);
    speaking = true;
    says.textContent = WORDS;
    root.dataset.speaking = '';
    timer = setTimeout(() => {
      speaking = false;
      delete root.dataset.speaking;
      show?.('read');
      // Let the words fade before they go.
      timer = setTimeout(() => { says.textContent = ''; }, 300);
    }, SECONDS * 1000);
    try {
      const { act } = await import('./act');
      show ??= act(svg, 'fox-read', 'head', 'read');
      if (speaking) show('hush');
    } catch { /* The words are enough. */ }
  });

  // It keeps the reader company to the end of the essay, then leaves the footer clear.
  const essay = document.querySelector('[data-essay]');
  if (!essay) return;
  const seen = new IntersectionObserver(([entry]) => root.toggleAttribute('data-away', !entry.isIntersecting), { rootMargin: '-85% 0px 0px 0px' });
  seen.observe(essay);
  document.addEventListener('astro:before-swap', () => { seen.disconnect(); clearTimeout(timer); }, { once: true });
}
