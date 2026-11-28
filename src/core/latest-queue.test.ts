import { describe, expect, it } from 'vitest';
import { LatestOnlyQueue, SKIPPED } from './latest-queue';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('LatestOnlyQueue', () => {
  it('runs a single task', async () => {
    const queue = new LatestOnlyQueue<number>();
    await expect(queue.run(1, () => Promise.resolve('a'))).resolves.toBe('a');
  });

  it('runs tasks one at a time, in order', async () => {
    const queue = new LatestOnlyQueue<number>();
    const order: string[] = [];
    const gate = deferred<undefined>();
    const first = queue.run(1, async () => {
      order.push('first start');
      await gate.promise;
      order.push('first end');
    });
    const second = queue.run(2, () => {
      order.push('second');
      return Promise.resolve();
    });
    await Promise.resolve();
    gate.resolve(undefined);
    await Promise.all([first, second]);
    expect(order).toEqual(['first start', 'first end', 'second']);
  });

  it('skips a waiting task when the same key queues a newer one', async () => {
    const queue = new LatestOnlyQueue<number>();
    const gate = deferred<string>();
    const busy = queue.run(2, () => gate.promise);
    const older = queue.run(1, () => Promise.resolve('older'));
    const newer = queue.run(1, () => Promise.resolve('newer'));
    gate.resolve('busy');
    await expect(busy).resolves.toBe('busy');
    await expect(older).resolves.toBe(SKIPPED);
    await expect(newer).resolves.toBe('newer');
  });

  it('keeps other keys independent', async () => {
    const queue = new LatestOnlyQueue<number>();
    const a = queue.run(1, () => Promise.resolve('tab 1'));
    const b = queue.run(2, () => Promise.resolve('tab 2'));
    await expect(Promise.all([a, b])).resolves.toEqual(['tab 1', 'tab 2']);
  });

  it('skips a waiting task after cancel', async () => {
    const queue = new LatestOnlyQueue<number>();
    const gate = deferred<string>();
    const busy = queue.run(2, () => gate.promise);
    const waiting = queue.run(1, () => Promise.resolve('ran'));
    queue.cancel(1);
    gate.resolve('busy');
    await busy;
    await expect(waiting).resolves.toBe(SKIPPED);
  });

  it('lets a running task finish even if cancelled', async () => {
    const queue = new LatestOnlyQueue<number>();
    const gate = deferred<string>();
    const running = queue.run(1, () => gate.promise);
    await Promise.resolve();
    queue.cancel(1);
    gate.resolve('done');
    await expect(running).resolves.toBe('done');
  });

  it('keeps going after a task fails', async () => {
    const queue = new LatestOnlyQueue<number>();
    const failing = queue.run(1, () => Promise.reject(new Error('boom')));
    const next = queue.run(2, () => Promise.resolve('next'));
    await expect(failing).rejects.toThrow('boom');
    await expect(next).resolves.toBe('next');
  });
});
