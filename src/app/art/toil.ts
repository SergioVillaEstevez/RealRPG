import { Rig } from './kit';

/** Heavy things made a little in each frame, so that none of them stops the game. */
export class Toil {
  private readonly jobs: Generator<void>[] = [];
  get busy() {
    return this.jobs.length > 0;
  }
  add(job: Generator<void>) {
    this.jobs.push(job);
  }
  /** Works for `ms`, or until everything is done. */
  run(ms: number) {
    const end = performance.now() + ms;
    while (this.jobs.length && performance.now() < end)
      if (this.jobs[0].next().done) this.jobs.shift();
  }
}
/** Calls `make` so that the rigs it creates wait to be worked on with `toil`. */
export function patiently<T>(make: () => T): T {
  Rig.patient = true;
  try {
    return make();
  } finally {
    Rig.patient = false;
  }
}
