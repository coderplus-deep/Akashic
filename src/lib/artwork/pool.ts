import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { ENGINE, type Slot, type Source, isPrinted, nameOf, print, sketch, slotsOf, stored } from './images.ts';
import { ROOT } from './paths.ts';
import type { FormatId, Recipe } from './types.ts';

/** Prints pictures on several processor cores at once, and never the same one twice. */

/** What a worker is asked for: every file of one format, or, with a width, one quick drawing that is not kept. */
export interface Order { source: Source; format: FormatId; width?: number }
interface Task { order: Order; done: (bytes?: Uint8Array) => void; failed: (e: Error) => void }
interface Pool { engine: string; idle: Worker[]; all: Set<Worker>; busy: Map<Worker, Task>; queue: Task[]; jobs: Map<string, Promise<void>>; broken: boolean }

// Astro may load this module more than once. The workers are shared all the same.
const home = globalThis as { [k: symbol]: Pool | undefined }, NAME = Symbol.for('akashic-sage.pool');
function pool(): Pool {
  const now = home[NAME];
  if (now?.engine === ENGINE) return now;
  // The drawing code was edited while running: old workers still hold the old version.
  now?.all.forEach((w) => void w.terminate());
  return (home[NAME] = { engine: ENGINE, idle: [], all: new Set(), busy: new Map(), queue: [], jobs: new Map(), broken: false });
}

const MOST = Math.max(1, Math.min(4, availableParallelism() - 1));

/** The same work on the main thread: slower, same result. */
const alone = ({ order: { source, format, width }, done, failed }: Task) => void (width && source.recipe ? sketch(source.recipe, format, width) : print(source, format)).then((bytes) => done(bytes ?? undefined), failed);

function hire(p: Pool): Worker {
  const w = new Worker(join(ROOT, 'src/lib/artwork/worker.ts'), { execArgv: ['--disable-warning=ExperimentalWarning'] });
  p.all.add(w);
  const leave = (why?: Error) => {
    const task = p.busy.get(w);
    p.busy.delete(w); p.all.delete(w); p.idle = p.idle.filter((x) => x !== w);
    // A worker that cannot start is not worth trying again.
    if (why) p.broken = true;
    if (task) alone(task);
    next(p);
  };
  w.on('message', ({ error, bytes }: { error?: string; bytes?: Uint8Array }) => {
    const task = p.busy.get(w);
    p.busy.delete(w); p.idle.push(w); w.unref();
    if (error) task?.failed(new Error(error)); else task?.done(bytes);
    next(p);
  });
  w.on('error', leave);
  w.on('exit', (code) => { if (p.all.has(w)) leave(code ? new Error(`exit ${code}`) : undefined); });
  return w;
}

function next(p: Pool): void {
  while (p.queue.length) {
    if (p.broken) { alone(p.queue.shift()!); continue; }
    const w = p.idle.pop() ?? (p.all.size < MOST ? hire(p) : undefined);
    if (!w) return;
    const task = p.queue.shift()!;
    p.busy.set(w, task); w.ref();
    w.postMessage(task.order);
  }
}

function ask(p: Pool, task: Task): void {
  // Pictures that belong to a page go ahead of drawings that are only being tried out.
  const trial = task.order.width ? -1 : p.queue.findIndex((t) => t.order.width);
  p.queue.splice(trial < 0 ? p.queue.length : trial, 0, task);
  next(p);
}

/** Makes sure every size of a source in one format exists. Asking twice costs nothing. */
export function prepare(source: Source, format: FormatId): Promise<void> {
  const p = pool(), name = `${format}|${nameOf(source, slotsOf(format)[0]!)}`, known = p.jobs.get(name);
  if (known) return known;
  if (isPrinted(source, format)) return Promise.resolve();
  const job = new Promise<void>((done, failed) => ask(p, { order: { source, format }, done: () => done(), failed }));
  p.jobs.set(name, job);
  // Forget it once it is over: afterwards the files themselves are the record.
  job.then(() => p.jobs.delete(name), () => p.jobs.delete(name));
  return job;
}

/** A small WebP of any recipe, for previews. */
export function preview(recipe: Recipe, format: FormatId, width: number): Promise<Uint8Array> {
  return new Promise((done, failed) => ask(pool(), { order: { source: { recipe }, format, width }, done: (bytes) => (bytes ? done(bytes) : failed(new Error('Nothing was drawn.'))), failed }));
}

/** Ends the workers, for a command that has finished its work. */
export function close(): void {
  pool().all.forEach((w) => void w.terminate());
  home[NAME] = undefined;
}

/** One finished file, printed now if need be. */
export async function image(source: Source, slot: Slot): Promise<Buffer> {
  const ready = await stored(source, slot);
  if (ready) return ready;
  await prepare(source, slot.format);
  const made = await stored(source, slot);
  if (!made) throw new Error(`Akashic SAGE printed ${slot.format} at ${slot.width}px and then could not find it. Is node_modules/.astro writable?`);
  return made;
}
