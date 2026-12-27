// Long jobs cut into short ones, so that no picture has to wait for them.
/** Things that take a while to make, each known by a name and made a little at a time. */
export class Slowly<T> {
  private begun = new Map<string, Generator<void, T>>();
  /** Carry on with one of them. It comes back when it is finished, or not at all if the time runs out first. */
  make(name: string, start: () => Generator<void, T>, until: number): T | null {
    const job = this.begun.get(name) ?? start(); this.begun.set(name, job);
    do { const step = job.next(); if (step.done) { this.begun.delete(name); return step.value; } } while (performance.now() < until); return null;
  }
  /** Give up the jobs that nobody waits for any more. */
  keep(wanted: Set<string>) { for (const k of [...this.begun.keys()]) if (!wanted.has(k)) this.begun.delete(k); }
}
/** The pieces of ground that a view takes in, nearest to a spot first. How far it reaches to either side of its middle is asked for each row, because a view is wider the further off it looks. */
export function pieces(size: number, y0: number, y1: number, sides: (y: number) => [number, number], x: number, y: number, on: (i: number, j: number) => boolean): string[] {
  const out: { k: string; off: number }[] = []; for (let j = Math.floor(y0 / size); j * size < y1; j++) { const [x0, x1] = sides(Math.max(y0, j * size)); for (let i = Math.floor(x0 / size); i * size < x1; i++) if (on(i, j)) out.push({ k: `${i},${j}`, off: Math.hypot((i + 0.5) * size - x, (j + 0.5) * size - y) }); }
  return out.sort((a, b) => a.off - b.off).map((q) => q.k);
}
