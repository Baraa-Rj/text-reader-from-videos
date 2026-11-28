import { type Rect, unionRects } from './geometry';

/** Words below this Tesseract confidence (0–100) are dropped. */
export const DEFAULT_MIN_WORD_CONFIDENCE = 60;

/** The subset of Tesseract.js's `blocks` output that line extraction reads. */
export interface TesseractBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface TesseractWordLike {
  readonly text: string;
  readonly confidence: number;
  readonly bbox: TesseractBox;
}

export interface TesseractBlockLike {
  readonly paragraphs: readonly {
    readonly lines: readonly { readonly words: readonly TesseractWordLike[] }[];
  }[];
}

export interface OcrWord {
  readonly text: string;
  readonly confidence: number;
  /** In image pixels. */
  readonly bbox: Rect;
}

export interface OcrLine {
  /** The kept words, joined by single spaces. */
  readonly text: string;
  /** Bounding box of the kept words, in image pixels. */
  readonly bbox: Rect;
  readonly words: readonly OcrWord[];
}

export interface ExtractOptions {
  /** Drop words below this confidence (0–100). */
  readonly minConfidence?: number;
  /** The image was upscaled by this factor before OCR; boxes are divided by it. */
  readonly scale?: number;
}

/**
 * Flattens Tesseract blocks → paragraphs → lines → words into lines, keeping only words with
 * text and a confidence of at least `minConfidence`. Lines left with no words are dropped.
 */
export function extractLines(
  blocks: readonly TesseractBlockLike[],
  { minConfidence = DEFAULT_MIN_WORD_CONFIDENCE, scale = 1 }: ExtractOptions = {},
): OcrLine[] {
  const lines: OcrLine[] = [];
  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        const words = line.words
          .map((word) => ({ ...word, text: word.text.trim() }))
          .filter((word) => word.text !== '' && word.confidence >= minConfidence)
          .map((word) => toOcrWord(word, scale));
        const bbox = unionRects(words.map((word) => word.bbox));
        if (bbox === null) continue;
        lines.push({ text: words.map((word) => word.text).join(' '), bbox, words });
      }
    }
  }
  return lines;
}

function toOcrWord(word: TesseractWordLike, scale: number): OcrWord {
  const { x0, y0, x1, y1 } = word.bbox;
  return {
    text: word.text,
    confidence: word.confidence,
    bbox: { x: x0 / scale, y: y0 / scale, width: (x1 - x0) / scale, height: (y1 - y0) / scale },
  };
}
