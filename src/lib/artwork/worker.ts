import { parentPort } from 'node:worker_threads';
import sharp from 'sharp';
import { print, sketch } from './images.ts';
import type { Order } from './pool.ts';

/** Draws one picture at a time away from the main thread. Started by pool.ts. */
sharp.concurrency(1);
parentPort?.on('message', async ({ source, format, width }: Order) => {
  let error: string | undefined, bytes: Uint8Array | undefined;
  try {
    if (width && source.recipe) bytes = await sketch(source.recipe, format, width);
    else await print(source, format);
  } catch (e) { error = (e as Error).stack ?? String(e); }
  parentPort!.postMessage({ error, bytes });
});
