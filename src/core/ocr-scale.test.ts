import { describe, expect, it } from 'vitest';
import { computeOcrScale } from './ocr-scale';

describe('computeOcrScale', () => {
  it.each([
    [2160, 1],
    [1080, 1],
    [720, 1],
    [480, 2],
    [360, 2],
    [240, 3],
    [144, 3],
    [0, 1],
  ])('frame height %i → scale %i', (height, scale) => {
    expect(computeOcrScale(height)).toBe(scale);
  });
});
