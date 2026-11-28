import { intersectRects, type Rect, unionRects } from './geometry';
import type { OcrLine, OcrWord } from './ocr-lines';

/** An extra line must have at least this many letters or digits (drops stray-symbol noise). */
export const MIN_EXTRA_ALPHANUMERICS = 3;

function area(rect: Rect): number {
  return rect.width * rect.height;
}

function overlap(a: Rect, b: Rect): number {
  const intersection = intersectRects(a, b);
  return intersection === null ? 0 : area(intersection);
}

/** Area of `rect` covered by `words` (word boxes on one line rarely overlap each other). */
function coveredBy(rect: Rect, words: readonly OcrWord[]): number {
  return words.reduce((sum, word) => sum + overlap(rect, word.bbox), 0);
}

function alphanumericCount(text: string): number {
  return text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
}

/** Reading order: lines sharing a row (overlapping by half the shorter height) go left to right. */
function readsBefore(a: Rect, b: Rect): boolean {
  const shared = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (shared >= Math.min(a.height, b.height) / 2) return a.x < b.x;
  return a.y + a.height / 2 < b.y + b.height / 2;
}

function toLine(words: readonly OcrWord[]): OcrLine | null {
  const bbox = unionRects(words.map((word) => word.bbox));
  if (bbox === null) return null;
  return { text: words.map((word) => word.text).join(' '), bbox, words };
}

/**
 * Combines a primary OCR pass with an extra pass of the same image, comparing word boxes ("covers"
 * means overlapping at least half of a word's area):
 * 1. Extra words that primary words cover are dropped; the primary reading is preferred.
 * 2. What is left of an extra line is added if it has at least `MIN_EXTRA_ALPHANUMERICS` letters
 *    or digits.
 * 3. Primary words that the added words cover are dropped as misreads of the same text.
 * Added lines are inserted into the primary lines in reading order.
 */
export function mergeLines(primary: readonly OcrLine[], extra: readonly OcrLine[]): OcrLine[] {
  let primaryWords = primary.map((line) => [...line.words]);
  const added: OcrLine[] = [];

  for (const line of extra) {
    const allPrimary = primaryWords.flat();
    const addedLine = toLine(
      line.words.filter((word) => coveredBy(word.bbox, allPrimary) < area(word.bbox) / 2),
    );
    if (addedLine === null || alphanumericCount(addedLine.text) < MIN_EXTRA_ALPHANUMERICS) continue;
    primaryWords = primaryWords.map((words) =>
      words.filter((word) => coveredBy(word.bbox, addedLine.words) < area(word.bbox) / 2),
    );
    added.push(addedLine);
  }

  const merged = primaryWords.map(toLine).filter((line): line is OcrLine => line !== null);
  for (const line of added) {
    const index = merged.findIndex((other) => readsBefore(line.bbox, other.bbox));
    merged.splice(index === -1 ? merged.length : index, 0, line);
  }
  return merged;
}
