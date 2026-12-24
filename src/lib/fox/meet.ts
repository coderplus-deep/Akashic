/** The fox inside a "Meet RORY" link: rises and smiles while the link is hovered or focused. The drawing code loads the first time. */
export function greet(link: HTMLElement) {
  if (link.dataset.bound) return;
  link.dataset.bound = '';
  const svg = link.querySelector<SVGSVGElement>('svg')!;
  let show: ((mood: 'meet' | 'cheer') => void) | undefined;
  let loading = false;
  const look = async () => {
    try {
      if (!show && !loading) {
        loading = true;
        const { act } = await import('./act');
        show = act(svg, svg.dataset.foxId!, 'head', 'meet');
      }
      show?.(link.matches(':hover, :focus-visible') ? 'cheer' : 'meet');
    } catch { loading = false; }
  };
  for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) link.addEventListener(type, () => requestAnimationFrame(look));
}
