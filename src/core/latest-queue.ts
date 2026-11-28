/** Returned instead of running a task that was superseded or cancelled while it waited. */
export const SKIPPED = Symbol('skipped');

/**
 * Runs tasks one at a time, in order. For each key (a browser tab), only the most recently
 * queued task runs: older ones still waiting are skipped, and `cancel(key)` skips the one that
 * is waiting. A task that has already started always finishes.
 */
export class LatestOnlyQueue<Key> {
  #tail: Promise<unknown> = Promise.resolve();
  readonly #latest = new Map<Key, number>();
  #nextToken = 0;

  run<T>(key: Key, task: () => Promise<T>): Promise<T | typeof SKIPPED> {
    const token = ++this.#nextToken;
    this.#latest.set(key, token);
    const result = this.#tail.then(async () => {
      if (this.#latest.get(key) !== token) return SKIPPED;
      try {
        return await task();
      } finally {
        if (this.#latest.get(key) === token) this.#latest.delete(key);
      }
    });
    this.#tail = result.catch(() => undefined);
    return result;
  }

  cancel(key: Key): void {
    this.#latest.delete(key);
  }
}
