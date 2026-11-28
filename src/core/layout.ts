import { type Rect, unionRects } from './geometry';
import { applyTransform, type Transform } from './mapping';
import type { OcrLine, OcrWord } from './ocr-lines';

/** A gap wider than this many word heights splits a line (columns, stray symbols). */
export const GAP_SPLIT_FACTOR = 2;

/** One positioned run of text in the layer, in CSS pixels relative to the video element. */
export interface LineBox {
  readonly text: string;
  readonly box: Rect;
}

/** Splits a line wherever the horizontal gap between neighbouring words is unusually wide. */
export function splitAtGaps(line: OcrLine, factor: number = GAP_SPLIT_FACTOR): OcrLine[] {
  const groups: OcrWord[][] = [];
  let current: OcrWord[] = [];
  let previous: OcrWord | undefined;
  for (const word of line.words) {
    if (previous !== undefined) {
      const gap = word.bbox.x - (previous.bbox.x + previous.bbox.width);
      if (gap > factor * Math.max(previous.bbox.height, word.bbox.height)) {
        groups.push(current);
        current = [];
      }
    }
    current.push(word);
    previous = word;
  }
  if (current.length > 0) groups.push(current);
  if (groups.length <= 1) return [line];
  return groups.map((words) => ({
    text: words.map((word) => word.text).join(' '),
    bbox: unionRects(words.map((word) => word.bbox)) ?? line.bbox,
    words,
  }));
}

/** Splits lines at wide gaps and maps them from frame pixels into the element's CSS pixels. */
export function layoutLines(lines: readonly OcrLine[], transform: Transform): LineBox[] {
  return lines
    .flatMap((line) => splitAtGaps(line))
    .map((line) => ({ text: line.text, box: applyTransform(transform, line.bbox) }))
    .filter(({ box }) => box.width > 0 && box.height > 0);
}

/** Horizontal scale that stretches text of `measuredWidth` to `targetWidth`. */
export function computeScaleX(targetWidth: number, measuredWidth: number): number {
  return measuredWidth > 0 ? targetWidth / measuredWidth : 1;
}
