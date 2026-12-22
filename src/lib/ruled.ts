/**
 * The engraver's ruled ground behind the open book. `open` runs from 0, where
 * the lines lie almost flat, to 1, where they swell around the book. The page is
 * built with them fully open; scrolling plays the swell (see about.astro).
 */
export const RULED_LINES = 58;

export function ruledLine(i: number, open: number): string {
  const y0 = 8 + i * 14;
  let d = '';
  for (let x = 0; x <= 1440; x += 36) {
    const near = Math.exp(-(((x - 400) / 300) ** 2) - (((y0 - 400) / 210) ** 2));
    const far = Math.exp(-(((x - 1180) / 420) ** 2) - (((y0 - 700) / 200) ** 2));
    const y = y0 + open * ((y0 - 400) * 0.55 * near - 46 * far) + 5 * Math.sin(x / 170 + i * 0.22);
    d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
  }
  return d;
}
