import { describe, expect, it } from 'vitest';
import { mergeLines } from './merge-lines';
import type { OcrLine, OcrWord } from './ocr-lines';

function word(text: string, x: number, y: number, width: number, height = 20): OcrWord {
  return { text, confidence: 90, bbox: { x, y, width, height } };
}

function line(...words: OcrWord[]): OcrLine {
  const left = Math.min(...words.map((w) => w.bbox.x));
  const top = Math.min(...words.map((w) => w.bbox.y));
  const right = Math.max(...words.map((w) => w.bbox.x + w.bbox.width));
  const bottom = Math.max(...words.map((w) => w.bbox.y + w.bbox.height));
  return {
    text: words.map((w) => w.text).join(' '),
    bbox: { x: left, y: top, width: right - left, height: bottom - top },
    words,
  };
}

const texts = (lines: readonly OcrLine[]) => lines.map((l) => l.text);

describe('mergeLines', () => {
  it('returns the primary lines when there is nothing extra', () => {
    const primary = [line(word('Hello', 0, 0, 50))];
    expect(mergeLines(primary, [])).toEqual(primary);
  });

  it('skips extra lines the primary pass already read', () => {
    const primary = [line(word('Hello', 0, 0, 50), word('World', 60, 0, 50))];
    expect(
      texts(mergeLines(primary, [line(word('Hello', 0, 0, 50), word('World', 60, 0, 50))])),
    ).toEqual(['Hello World']);
  });

  it('adds an extra line where the primary pass found nothing, in reading order', () => {
    const primary = [line(word('Title', 0, 0, 100)), line(word('Footer', 0, 200, 100))];
    const extra = [line(word('cs.stanford.edu/demo', 0, 100, 300))];
    expect(texts(mergeLines(primary, extra))).toEqual(['Title', 'cs.stanford.edu/demo', 'Footer']);
  });

  it('orders lines that share a row from left to right', () => {
    const primary = [line(word('right', 400, 0, 100, 40))];
    expect(texts(mergeLines(primary, [line(word('left', 0, 10, 100))]))).toEqual(['left', 'right']);
  });

  it('appends extra lines below everything else at the end', () => {
    const primary = [line(word('Top', 0, 0, 100))];
    expect(texts(mergeLines(primary, [line(word('Bottom', 0, 300, 100))]))).toEqual([
      'Top',
      'Bottom',
    ]);
  });

  it('replaces primary words that misread the same text', () => {
    // The primary pass merged a small URL with a big formula on the same row; only the URL's
    // tail ("html)") and the formula survived the confidence filter.
    const primary = [line(word('html)', 280, 100, 40), word('L(W)', 600, 80, 80, 60))];
    const extra = [line(word('cs.stanford.edu/demo/classify2d.htm', 0, 100, 330))];
    const merged = mergeLines(primary, extra);
    expect(texts(merged)).toEqual(['cs.stanford.edu/demo/classify2d.htm', 'L(W)']);
    expect(merged[1]?.bbox).toEqual({ x: 600, y: 80, width: 80, height: 60 });
  });

  it('does not repeat words that the primary pass read better', () => {
    // Primary: "y Ground: https://playground.tensorflow.org/" (the start was misread).
    // Extra: "TensorFlow Play Ground: https:" (the URL was cut short).
    const primary = [
      line(
        word('y', 140, 0, 10),
        word('Ground:', 160, 0, 70),
        word('https://playground.tensorflow.org/', 240, 0, 330),
      ),
    ];
    const extra = [
      line(
        word('TensorFlow', 0, 0, 100),
        word('Play', 110, 0, 40),
        word('Ground:', 160, 0, 70),
        word('https:', 240, 0, 50),
      ),
    ];
    expect(texts(mergeLines(primary, extra))).toEqual([
      'TensorFlow Play',
      'Ground: https://playground.tensorflow.org/',
    ]);
  });

  it('keeps a primary word that falls between far-apart extra words', () => {
    const primary = [line(word('https://example.com/a', 0, 0, 300))];
    const extra = [line(word('https:', 0, 0, 50), word('footer', 600, 0, 60))];
    expect(texts(mergeLines(primary, extra))).toEqual(['https://example.com/a', 'footer']);
  });

  it('skips an extra line left with only noise after trimming', () => {
    const primary = [line(word('https://example.com/a', 0, 0, 300))];
    const extra = [line(word('https:', 0, 0, 50), word('x', 600, 0, 60))];
    expect(texts(mergeLines(primary, extra))).toEqual(['https://example.com/a']);
  });

  it('drops primary lines left without words', () => {
    const primary = [line(word('Gh', 10, 100, 30))];
    const extra = [line(word('github.com', 0, 100, 200))];
    expect(texts(mergeLines(primary, extra))).toEqual(['github.com']);
  });

  it.each(['|', '—~', '3', '(+', 'a.'])('ignores short noise line %j', (noise) => {
    expect(mergeLines([], [line(word(noise, 0, 0, 10))])).toEqual([]);
  });

  it('accepts short real text with three alphanumerics', () => {
    expect(texts(mergeLines([], [line(word('src', 0, 0, 30))]))).toEqual(['src']);
  });
});
