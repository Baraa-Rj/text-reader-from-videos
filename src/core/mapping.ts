import type { Rect, Size } from './geometry';

export type ObjectFit = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';

const OBJECT_FITS: readonly string[] = ['contain', 'cover', 'fill', 'none', 'scale-down'];

/** Reads a computed `object-fit` value; anything unexpected falls back to `contain`. */
export function parseObjectFit(value: string): ObjectFit {
  return OBJECT_FITS.includes(value) ? (value as ObjectFit) : 'contain';
}

/**
 * Where content of intrinsic size `content` is drawn inside a box, per CSS `object-fit` with the
 * default centered `object-position`. With `contain` this is the letterbox/pillarbox math:
 * scale = min(w/vw, h/vh), centered. Returned rect is relative to the box's top-left and may
 * extend past the box (`cover`, `none`).
 */
export function fitContent(box: Size, content: Size, fit: ObjectFit): Rect {
  if (content.width <= 0 || content.height <= 0 || fit === 'fill') {
    return { x: 0, y: 0, width: box.width, height: box.height };
  }
  const containScale = Math.min(box.width / content.width, box.height / content.height);
  const scaleByFit: Record<Exclude<ObjectFit, 'fill'>, number> = {
    contain: containScale,
    cover: Math.max(box.width / content.width, box.height / content.height),
    none: 1,
    'scale-down': Math.min(1, containScale),
  };
  const scale = scaleByFit[fit];
  const width = content.width * scale;
  const height = content.height * scale;
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
}

/** How a captured frame's pixels relate to the video element it came from. */
export type FrameGeometry =
  | {
      /** The decoded frame; it fills the element according to `object-fit`. */
      readonly kind: 'video';
      readonly size: Size;
    }
  | {
      /** A screenshot crop showing `region` of an element that was `element` CSS pixels big. */
      readonly kind: 'tab';
      readonly size: Size;
      readonly region: Rect;
      readonly element: Size;
    };

/** Maps frame pixels to CSS pixels relative to the element's top-left: `x' = x·scaleX + offsetX`. */
export interface Transform {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/** Transform from frame pixels to the element's current box (`element`, in CSS pixels). */
export function frameToElementTransform(
  frame: FrameGeometry,
  element: Size,
  fit: ObjectFit,
): Transform {
  let target: Rect;
  if (frame.kind === 'video') {
    target = fitContent(element, frame.size, fit);
  } else {
    // The element may have been resized since the screenshot; scale the region with it.
    const sx = element.width / frame.element.width;
    const sy = element.height / frame.element.height;
    target = {
      x: frame.region.x * sx,
      y: frame.region.y * sy,
      width: frame.region.width * sx,
      height: frame.region.height * sy,
    };
  }
  return {
    scaleX: target.width / frame.size.width,
    scaleY: target.height / frame.size.height,
    offsetX: target.x,
    offsetY: target.y,
  };
}

export function applyTransform(transform: Transform, rect: Rect): Rect {
  return {
    x: rect.x * transform.scaleX + transform.offsetX,
    y: rect.y * transform.scaleY + transform.offsetY,
    width: rect.width * transform.scaleX,
    height: rect.height * transform.scaleY,
  };
}
