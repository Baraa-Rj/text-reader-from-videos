export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Overlap of two rectangles, or `null` when they do not overlap by a positive area. */
export function intersectRects(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}

export interface TabCrop {
  /** Region of the screenshot to keep, in whole screenshot pixels. */
  readonly crop: Rect;
  /** The part of the element that the crop shows, in CSS pixels relative to the element's top-left. */
  readonly region: Rect;
}

/**
 * Where an element (given in viewport CSS pixels) lies in a screenshot of the visible viewport.
 * The screenshot's pixel density is derived from its size rather than `devicePixelRatio`, so page
 * zoom and HiDPI screens are handled the same way. Returns `null` when the element is off-screen.
 */
export function computeTabCrop(element: Rect, viewport: Size, screenshot: Size): TabCrop | null {
  const visible = intersectRects(element, { x: 0, y: 0, ...viewport });
  if (visible === null) return null;

  const scaleX = screenshot.width / viewport.width;
  const scaleY = screenshot.height / viewport.height;
  const left = Math.max(0, Math.round(visible.x * scaleX));
  const top = Math.max(0, Math.round(visible.y * scaleY));
  const right = Math.min(screenshot.width, Math.round((visible.x + visible.width) * scaleX));
  const bottom = Math.min(screenshot.height, Math.round((visible.y + visible.height) * scaleY));
  if (right <= left || bottom <= top) return null;

  return {
    crop: { x: left, y: top, width: right - left, height: bottom - top },
    region: {
      x: visible.x - element.x,
      y: visible.y - element.y,
      width: visible.width,
      height: visible.height,
    },
  };
}

/** Smallest rectangle containing all of `rects`, or `null` for an empty list. */
export function unionRects(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
