import { describe, expect, it } from 'vitest';
import { computeTabCrop, intersectRects, unionRects } from './geometry';

describe('intersectRects', () => {
  it('returns the overlapping area', () => {
    expect(
      intersectRects({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 2, width: 10, height: 4 }),
    ).toEqual({ x: 5, y: 2, width: 5, height: 4 });
  });

  it('returns null for rectangles that only touch', () => {
    expect(
      intersectRects({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 5, height: 5 }),
    ).toBeNull();
  });

  it('returns null for disjoint rectangles', () => {
    expect(
      intersectRects({ x: 0, y: 0, width: 1, height: 1 }, { x: 5, y: 5, width: 1, height: 1 }),
    ).toBeNull();
  });
});

describe('computeTabCrop', () => {
  const viewport = { width: 1280, height: 720 };

  it('maps a fully visible element at 1x density', () => {
    expect(computeTabCrop({ x: 24, y: 80, width: 854, height: 480 }, viewport, viewport)).toEqual({
      crop: { x: 24, y: 80, width: 854, height: 480 },
      region: { x: 0, y: 0, width: 854, height: 480 },
    });
  });

  it('scales to a HiDPI screenshot', () => {
    expect(
      computeTabCrop({ x: 24, y: 80, width: 854, height: 480 }, viewport, {
        width: 2560,
        height: 1440,
      }),
    ).toEqual({
      crop: { x: 48, y: 160, width: 1708, height: 960 },
      region: { x: 0, y: 0, width: 854, height: 480 },
    });
  });

  it('rounds fractional device pixel ratios to whole pixels', () => {
    const result = computeTabCrop({ x: 10.5, y: 20.25, width: 100.4, height: 50 }, viewport, {
      width: 1600,
      height: 900,
    });
    expect(result?.crop).toEqual({ x: 13, y: 25, width: 126, height: 63 });
  });

  it('keeps only the visible part of an element scrolled partly above the viewport', () => {
    expect(computeTabCrop({ x: 0, y: -200, width: 1280, height: 720 }, viewport, viewport)).toEqual(
      {
        crop: { x: 0, y: 0, width: 1280, height: 520 },
        region: { x: 0, y: 200, width: 1280, height: 520 },
      },
    );
  });

  it('returns null for an element entirely outside the viewport', () => {
    expect(
      computeTabCrop({ x: 0, y: 800, width: 640, height: 360 }, viewport, viewport),
    ).toBeNull();
  });

  it('returns null when the visible part rounds to zero pixels', () => {
    expect(
      computeTabCrop({ x: 100, y: 719.9, width: 50, height: 50 }, viewport, viewport),
    ).toBeNull();
  });
});

describe('unionRects', () => {
  it('returns null for no rectangles', () => {
    expect(unionRects([])).toBeNull();
  });

  it('returns a single rectangle unchanged', () => {
    expect(unionRects([{ x: 1, y: 2, width: 3, height: 4 }])).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
    });
  });

  it('spans all rectangles', () => {
    expect(
      unionRects([
        { x: 10, y: 5, width: 20, height: 10 },
        { x: 40, y: 2, width: 10, height: 20 },
      ]),
    ).toEqual({ x: 10, y: 2, width: 40, height: 20 });
  });
});
