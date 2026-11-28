import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimeoutError, withTimeout } from './timeout';

describe('withTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves with the value when the promise settles in time', async () => {
    await expect(withTimeout(Promise.resolve(42), 100, 'answer')).resolves.toBe(42);
  });

  it('passes through rejections', async () => {
    await expect(withTimeout(Promise.reject(new Error('boom')), 100, 'x')).rejects.toThrow('boom');
  });

  it('rejects with a TimeoutError when the promise never settles', async () => {
    const result = withTimeout(new Promise(() => undefined), 100, 'OCR');
    vi.advanceTimersByTime(100);
    await expect(result).rejects.toBeInstanceOf(TimeoutError);
    await expect(result).rejects.toThrow('OCR timed out after 100 ms');
  });

  it('clears its timer once the promise settles', async () => {
    await withTimeout(Promise.resolve(), 100, 'x');
    expect(vi.getTimerCount()).toBe(0);
  });
});
