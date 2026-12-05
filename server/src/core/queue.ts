// Per-call promise queue. Keyed by the normalized caller handle, because there is at most one
// open call per handle and turns arrive before the call id is known.
const tails = new Map<string, Promise<unknown>>();
let generation = 0;

export function enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
  const gen = generation;
  const prev = tails.get(key) ?? Promise.resolve();
  const run = prev.then(
    () => task(),
    () => task(),
  );
  const tail = run.catch(() => undefined);
  tails.set(key, tail);
  void tail.then(() => {
    if (gen === generation && tails.get(key) === tail) tails.delete(key);
  });
  return run;
}

/** Forget every queue (demo reset). Tasks already running finish on their own. */
export function clearQueues() {
  generation++;
  tails.clear();
}
