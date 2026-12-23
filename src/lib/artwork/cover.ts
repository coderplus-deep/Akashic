import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import sharp from 'sharp';
import { frame, per } from './composition.ts';
import type { Picture } from './generator.ts';
import { PALETTES, blend, isDark, toHex } from './palettes.ts';
import { ROOT } from './paths.ts';
import { Proof } from './primitives.ts';
import { stream } from './seed.ts';
import { rectPath } from './svg.ts';
import type { FormatId } from './types.ts';

/** An author's own image, fitted into every placement without stretching it or cutting its subject away. */

/** A path the way it is spelled on disk, whatever its capitals. Undefined if there is no such file. */
function spelling(folder: string, path: string): string | undefined {
  const real: string[] = [], same = (name: string) => name.normalize('NFC'), alike = (name: string) => same(name).toLowerCase();
  for (const part of path.split('/').filter(Boolean)) {
    let names: string[];
    try { names = readdirSync(join(folder, ...real)); } catch { return undefined; }
    const found = names.find((name) => same(name) === same(part)) ?? names.find((name) => alike(name) === alike(part));
    if (!found) return undefined;
    real.push(found);
  }
  return same(`/${real.join('/')}`);
}

/** Finds the file behind `cover: /images/…`. Only files inside public/ are ever opened. */
export function coverFile(cover: string): string {
  const folder = join(ROOT, 'public'), file = resolve(folder, `.${cover}`), inside = relative(folder, file);
  if (inside.startsWith('..') || inside.startsWith(sep) || !/\.(png|jpe?g|webp|avif)$/i.test(file)) throw new Error(`cover: "${cover}" must be a .png, .jpg, .webp or .avif file inside public/.`);
  const real = spelling(folder, cover);
  if (!real) throw new Error(`cover: there is no file at public${cover}. Add the image there, or remove the cover line to use the generated artwork.`);
  // A Mac opens a file whatever its capitals. A build server does not, so say it here first.
  if (real !== cover.normalize('NFC')) throw new Error(`cover: the file is called "${real}". Write it exactly like that, because capitals count on the server.`);
  return file;
}

const digests = new Map<string, { stamp: string; digest: string }>();
/** Changes when the image does, so its address does too. */
export function coverDigest(cover: string): string {
  const file = coverFile(cover), { mtimeMs, size } = statSync(file), stamp = `${mtimeMs}|${size}`, known = digests.get(file);
  if (known?.stamp === stamp) return known.digest;
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
  digests.set(file, { stamp, digest });
  return digest;
}

/** How much of an image may be cut away before it is mounted whole instead. */
const KEEP = 0.8;

export async function fitCover(cover: string, format: FormatId): Promise<Picture> {
  // Honour the photo's own rotation, and flatten transparency onto paper.
  const { data, info } = await sharp(coverFile(cover), { limitInputPixels: 80_000_000 }).rotate().flatten({ background: PALETTES['clay-and-sky'].paper }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const source = () => sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } });
  const f = frame(format), shape = info.width / info.height, wanted = f.w / f.h;
  if (Math.min(shape / wanted, wanted / shape) >= KEEP) {
    // Close enough: trim the edges, keeping the part that draws the eye.
    return { width: f.w, height: f.h, pixels: await source().resize(f.w, f.h, { fit: 'cover', position: 'attention' }).raw().toBuffer() };
  }
  // Otherwise mount it whole on paper that takes its colour from the image's own edge.
  const rim = await source().resize(24, 24, { fit: 'fill' }).raw().toBuffer(), edge: number[][] = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (!x || !y || x === 23 || y === 23) edge.push([0, 1, 2].map((k) => rim[(y * 24 + x) * 3 + k]!));
  const mean = [0, 1, 2].map((k) => edge.reduce((sum, c) => sum + c[k]!, 0) / edge.length) as [number, number, number], uneven = Math.max(...edge.map((c) => Math.max(...c.map((v, k) => Math.abs(v - mean[k]!)))));
  // An image on one flat colour simply continues to the edge of the page.
  const even = uneven < 14, own = toHex(mean), ground = even ? own : blend(own, isDark(own) ? '#17191C' : '#F1E9D8', 0.55), margin = even ? 0 : per(f, { square: 0.07, featured: 0.075, header: 0.09 }) * f.min;
  const p = new Proof(f, { paper: ground, ink: '#000000', second: ground, accent: ground }, stream(`akashic:v1|${cover}|texture`));
  p.lay(ground, undefined, { grain: even ? 0.4 : 1 });
  const k = Math.min((f.w - 2 * margin) / info.width, (f.h - 2 * margin) / info.height), w = Math.round(info.width * k), h = Math.round(info.height * k), left = Math.round((f.w - w) / 2), top = Math.round((f.h - h) / 2);
  if (!even) p.lay(own, rectPath(left, top, w, h), { shadow: 1.2 });
  const print = await source().resize(w, h, { fit: 'fill' }).raw().toBuffer(), pixels = p.pixels();
  for (let y = 0; y < h; y++) pixels.set(print.subarray(y * w * 3, (y + 1) * w * 3), ((y + top) * f.w + left) * 3);
  return { width: f.w, height: f.h, pixels };
}
