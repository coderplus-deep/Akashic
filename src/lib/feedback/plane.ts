/** Plays the flight of <PaperPlane />: the plane follows its path and the dots appear behind it. Runs once, then rests. */
const SECONDS = 2.6;

export function fly(svg: SVGSVGElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const path = svg.querySelector<SVGPathElement>('[data-plane-path]')!;
  const reveal = svg.querySelector<SVGPathElement>('[data-plane-reveal]')!;
  const craft = svg.querySelector<SVGGElement>('[data-plane-craft]')!;
  const length = path.getTotalLength();

  const place = (t: number) => {
    const at = t * length;
    const p = path.getPointAtLength(at);
    const [a, b] = [path.getPointAtLength(Math.max(0, at - 2)), path.getPointAtLength(Math.min(length, at + 2))];
    const turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    craft.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${turn.toFixed(1)})`);
    reveal.setAttribute('stroke-dashoffset', (1 - t).toFixed(4));
  };
  let begun = 0;
  const frame = (now: number) => {
    begun ||= now;
    const u = Math.min(1, (now - begun) / (SECONDS * 1000));
    place(1 - (1 - u) ** 2.2); // a quick throw that slows as it glides
    if (u < 1 && svg.isConnected) requestAnimationFrame(frame);
  };
  place(0);
  requestAnimationFrame(frame);
}
