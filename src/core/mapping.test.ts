import { describe, expect, it } from 'vitest';
import {
  applyTransform,
  fitContent,
  type FrameGeometry,
  frameToElementTransform,
  parseObjectFit,
} from './mapping';

const hd = { width: 1920, height: 1080 };

describe('fitContent', () => {
  it('fills an element with the same aspect ratio exactly', () => {
    expect(fitContent({ width: 960, height: 540 }, hd, 'contain')).toEqual({
      x: 0,
      y: 0,
      width: 960,
      height: 540,
    });
  });

  it('letterboxes 16:9 content in a taller box (bars top and bottom)', () => {
    expect(fitContent({ width: 800, height: 600 }, hd, 'contain')).toEqual({
      x: 0,
      y: 75,
      width: 800,
      height: 450,
    });
  });

  it('pillarboxes 4:3 content in a wide box (bars left and right)', () => {
    expect(
      fitContent({ width: 1280, height: 720 }, { width: 640, height: 480 }, 'contain'),
    ).toEqual({ x: 160, y: 0, width: 960, height: 720 });
  });

  it('pillarboxes vertical 9:16 content in a 16:9 fullscreen box', () => {
    const rect = fitContent(
      { width: 1920, height: 1080 },
      { width: 1080, height: 1920 },
      'contain',
    );
    expect(rect.height).toBe(1080);
    expect(rect.width).toBeCloseTo(607.5);
    expect(rect.x).toBeCloseTo(656.25);
    expect(rect.y).toBe(0);
  });

  it('cover crops instead of adding bars', () => {
    const rect = fitContent({ width: 800, height: 600 }, hd, 'cover');
    expect(rect.x).toBeCloseTo(-133.333);
    expect(rect.y).toBe(0);
    expect(rect.width).toBeCloseTo(1066.667);
    expect(rect.height).toBe(600);
  });

  it('fill stretches to the box', () => {
    expect(fitContent({ width: 800, height: 600 }, hd, 'fill')).toEqual({
      x: 0,
      y: 0,
      width: 800,
      height: 600,
    });
  });

  it('none keeps intrinsic size, centered', () => {
    expect(fitContent({ width: 800, height: 600 }, { width: 400, height: 200 }, 'none')).toEqual({
      x: 200,
      y: 200,
      width: 400,
      height: 200,
    });
  });

  it('scale-down never enlarges', () => {
    expect(
      fitContent({ width: 800, height: 600 }, { width: 400, height: 200 }, 'scale-down'),
    ).toEqual({ x: 200, y: 200, width: 400, height: 200 });
    expect(fitContent({ width: 800, height: 600 }, hd, 'scale-down')).toEqual(
      fitContent({ width: 800, height: 600 }, hd, 'contain'),
    );
  });

  it('treats empty content as filling the box', () => {
    expect(fitContent({ width: 10, height: 10 }, { width: 0, height: 0 }, 'contain')).toEqual({
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });
  });
});

describe('parseObjectFit', () => {
  it.each(['contain', 'cover', 'fill', 'none', 'scale-down'])('accepts %s', (value) => {
    expect(parseObjectFit(value)).toBe(value);
  });

  it('falls back to contain', () => {
    expect(parseObjectFit('')).toBe('contain');
    expect(parseObjectFit('inherit')).toBe('contain');
  });
});

describe('frameToElementTransform', () => {
  const videoFrame: FrameGeometry = { kind: 'video', size: hd };

  it('maps frame pixels into a letterboxed element', () => {
    const t = frameToElementTransform(videoFrame, { width: 800, height: 600 }, 'contain');
    expect(applyTransform(t, { x: 960, y: 540, width: 192, height: 108 })).toEqual({
      x: 400,
      y: 300,
      width: 80,
      height: 45,
    });
  });

  it('maps frame pixels into a pillarboxed element', () => {
    const t = frameToElementTransform(
      { kind: 'video', size: { width: 640, height: 480 } },
      { width: 1280, height: 720 },
      'contain',
    );
    expect(applyTransform(t, { x: 0, y: 0, width: 640, height: 480 })).toEqual({
      x: 160,
      y: 0,
      width: 960,
      height: 720,
    });
  });

  it('follows the element when it is resized (default → theater → fullscreen)', () => {
    const word = { x: 192, y: 108, width: 384, height: 54 };
    const sizes = [
      { width: 640, height: 360 },
      { width: 1280, height: 720 },
      { width: 1920, height: 1080 },
    ];
    expect(
      sizes.map((size) =>
        applyTransform(frameToElementTransform(videoFrame, size, 'contain'), word),
      ),
    ).toEqual([
      { x: 64, y: 36, width: 128, height: 18 },
      { x: 128, y: 72, width: 256, height: 36 },
      { x: 192, y: 108, width: 384, height: 54 },
    ]);
  });

  it('keeps proportions when a 16:9 frame is shown in a 4:3 fullscreen element', () => {
    const t = frameToElementTransform(videoFrame, { width: 1024, height: 768 }, 'contain');
    expect(t.scaleX).toBeCloseTo(t.scaleY);
    expect(t.offsetX).toBe(0);
    expect(t.offsetY).toBe(96);
  });

  it('maps a screenshot crop to its region of the element', () => {
    const tab: FrameGeometry = {
      kind: 'tab',
      size: { width: 1280, height: 720 },
      region: { x: 0, y: 0, width: 640, height: 360 },
      element: { width: 640, height: 360 },
    };
    expect(
      applyTransform(frameToElementTransform(tab, { width: 640, height: 360 }, 'contain'), {
        x: 100,
        y: 50,
        width: 200,
        height: 40,
      }),
    ).toEqual({ x: 50, y: 25, width: 100, height: 20 });
  });

  it('scales a screenshot crop when the element is resized after capture', () => {
    const tab: FrameGeometry = {
      kind: 'tab',
      size: { width: 640, height: 260 },
      region: { x: 0, y: 100, width: 640, height: 260 },
      element: { width: 640, height: 360 },
    };
    const t = frameToElementTransform(tab, { width: 1280, height: 720 }, 'contain');
    expect(applyTransform(t, { x: 0, y: 0, width: 640, height: 260 })).toEqual({
      x: 0,
      y: 200,
      width: 1280,
      height: 520,
    });
  });
});
