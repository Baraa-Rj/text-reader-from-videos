import type { Rect } from '../core/geometry';
import { layoutLines, type LineBox } from '../core/layout';
import { type FrameGeometry, frameToElementTransform, parseObjectFit } from '../core/mapping';
import type { OcrLine } from '../core/ocr-lines';

/** The video element's box relative to the player's padding box, in CSS pixels. */
export function videoRectInPlayer(video: HTMLVideoElement, player: HTMLElement): Rect {
  const videoRect = video.getBoundingClientRect();
  const playerRect = player.getBoundingClientRect();
  return {
    x: videoRect.left - playerRect.left - player.clientLeft,
    y: videoRect.top - playerRect.top - player.clientTop,
    width: videoRect.width,
    height: videoRect.height,
  };
}

/** Lays OCR lines out for the video element as it is currently displayed. */
export function layoutForVideo(
  video: HTMLVideoElement,
  geometry: FrameGeometry,
  lines: readonly OcrLine[],
): LineBox[] {
  const { width, height } = video.getBoundingClientRect();
  const fit = parseObjectFit(getComputedStyle(video).objectFit);
  return layoutLines(lines, frameToElementTransform(geometry, { width, height }, fit));
}
