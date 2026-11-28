import { describe, expect, it } from 'vitest';
import { computeScaleX, layoutLines, splitAtGaps } from './layout';
import type { OcrLine, OcrWord } from './ocr-lines';

function word(text: string, x: number, width: number, height = 20): OcrWord {
  return { text, confidence: 90, bbox: { x, y: 100, width, height } };
}

function line(...words: OcrWord[]): OcrLine {
  const left = Math.min(...words.map((w) => w.bbox.x));
  const right = Math.max(...words.map((w) => w.bbox.x + w.bbox.width));
  return {
    text: words.map((w) => w.text).join(' '),
    bbox: { x: left, y: 100, width: right - left, height: 20 },
    words,
  };
}

const identity = { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };

describe('splitAtGaps', () => {
  it('keeps a line with normal word spacing whole', () => {
    const input = line(word('Hello', 10, 50), word('World', 70, 50));
    expect(splitAtGaps(input)).toEqual([input]);
  });

  it('splits at a gap wider than twice the word height', () => {
    const parts = splitAtGaps(
      line(word('Hello', 10, 50), word('World', 70, 50), word('4', 600, 10)),
    );
    expect(parts.map((p) => p.text)).toEqual(['Hello World', '4']);
    expect(parts.map((p) => p.bbox)).toEqual([
      { x: 10, y: 100, width: 110, height: 20 },
      { x: 600, y: 100, width: 10, height: 20 },
    ]);
  });

  it('does not split at a gap of exactly the threshold', () => {
    expect(splitAtGaps(line(word('a', 0, 10), word('b', 50, 10)))).toHaveLength(1);
  });

  it('splits into several columns', () => {
    expect(
      splitAtGaps(line(word('a', 0, 10), word('b', 100, 10), word('c', 200, 10))).map(
        (p) => p.text,
      ),
    ).toEqual(['a', 'b', 'c']);
  });
});

describe('layoutLines', () => {
  it('maps boxes through the transform', () => {
    expect(
      layoutLines([line(word('Hi', 100, 40))], {
        scaleX: 0.5,
        scaleY: 0.5,
        offsetX: 10,
        offsetY: 20,
      }),
    ).toEqual([{ text: 'Hi', box: { x: 60, y: 70, width: 20, height: 10 } }]);
  });

  it('splits lines before mapping and keeps reading order', () => {
    expect(
      layoutLines(
        [line(word('left', 0, 40), word('right', 400, 40)), line(word('next', 0, 40))],
        identity,
      ).map((l) => l.text),
    ).toEqual(['left', 'right', 'next']);
  });

  it('drops boxes that collapse to zero size', () => {
    expect(layoutLines([line(word('x', 0, 0))], identity)).toEqual([]);
  });
});

describe('computeScaleX', () => {
  it('stretches or squeezes text to the target width', () => {
    expect(computeScaleX(200, 100)).toBe(2);
    expect(computeScaleX(50, 100)).toBe(0.5);
  });

  it('returns 1 when nothing was measured', () => {
    expect(computeScaleX(100, 0)).toBe(1);
  });
});
