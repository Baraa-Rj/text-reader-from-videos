import { describe, expect, it } from 'vitest';
import { extractLines, type TesseractBlockLike, type TesseractWordLike } from './ocr-lines';

function word(text: string, confidence: number, x0: number, y0: number, x1: number, y1: number) {
  return { text, confidence, bbox: { x0, y0, x1, y1 } } satisfies TesseractWordLike;
}

function block(...lines: TesseractWordLike[][]): TesseractBlockLike {
  return { paragraphs: [{ lines: lines.map((words) => ({ words })) }] };
}

describe('extractLines', () => {
  it('returns no lines for no blocks', () => {
    expect(extractLines([])).toEqual([]);
  });

  it('joins words and spans their boxes', () => {
    const [line] = extractLines([
      block([word('Hello', 95, 10, 20, 60, 40), word('World', 92, 70, 18, 130, 42)]),
    ]);
    expect(line?.text).toBe('Hello World');
    expect(line?.bbox).toEqual({ x: 10, y: 18, width: 120, height: 24 });
    expect(line?.words.map((w) => w.bbox)).toEqual([
      { x: 10, y: 20, width: 50, height: 20 },
      { x: 70, y: 18, width: 60, height: 24 },
    ]);
  });

  it('drops words below the confidence threshold and shrinks the line box', () => {
    const [line] = extractLines(
      [block([word('noise', 30, 0, 0, 5, 5), word('kept', 80, 10, 10, 30, 20)])],
      { minConfidence: 60 },
    );
    expect(line?.text).toBe('kept');
    expect(line?.bbox).toEqual({ x: 10, y: 10, width: 20, height: 10 });
  });

  it('keeps a word exactly at the threshold', () => {
    expect(
      extractLines([block([word('edge', 60, 0, 0, 10, 10)])], { minConfidence: 60 }),
    ).toHaveLength(1);
  });

  it('drops lines whose words are all filtered out', () => {
    expect(
      extractLines([block([word('a', 10, 0, 0, 1, 1)], [word('b', 90, 0, 10, 1, 11)])], {
        minConfidence: 60,
      }).map((l) => l.text),
    ).toEqual(['b']);
  });

  it('drops whitespace-only words and trims text', () => {
    expect(
      extractLines([block([word('  ', 99, 0, 0, 1, 1), word(' url ', 99, 5, 0, 9, 1)])]).map(
        (l) => l.text,
      ),
    ).toEqual(['url']);
  });

  it('uses the default threshold when none is given', () => {
    expect(extractLines([block([word('low', 59, 0, 0, 1, 1)])])).toEqual([]);
  });

  it('maps boxes from an upscaled image back to frame pixels', () => {
    const [line] = extractLines([block([word('big', 90, 20, 40, 120, 80)])], { scale: 2 });
    expect(line?.bbox).toEqual({ x: 10, y: 20, width: 50, height: 20 });
    expect(line?.words[0]?.bbox).toEqual({ x: 10, y: 20, width: 50, height: 20 });
  });

  it('keeps reading order across blocks, paragraphs, and lines', () => {
    const blocks: TesseractBlockLike[] = [
      { paragraphs: [{ lines: [{ words: [word('one', 90, 0, 0, 1, 1)] }] }] },
      {
        paragraphs: [
          { lines: [{ words: [word('two', 90, 0, 2, 1, 3)] }] },
          {
            lines: [
              { words: [word('three', 90, 0, 4, 1, 5)] },
              { words: [word('four', 90, 0, 6, 1, 7)] },
            ],
          },
        ],
      },
    ];
    expect(extractLines(blocks).map((l) => l.text)).toEqual(['one', 'two', 'three', 'four']);
  });
});
