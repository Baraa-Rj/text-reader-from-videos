import { describe, expect, it } from 'vitest';
import { isWatchPage } from './youtube-url';

describe('isWatchPage', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=abc123&t=42s',
    'https://www.youtube.com/watch?list=PL1&v=abc123',
  ])('accepts watch page %s', (href) => {
    expect(isWatchPage(new URL(href))).toBe(true);
  });

  it.each([
    ['home page', 'https://www.youtube.com/'],
    ['watch without video id', 'https://www.youtube.com/watch'],
    ['watch with empty video id', 'https://www.youtube.com/watch?v='],
    ['shorts', 'https://www.youtube.com/shorts/abc123'],
    ['embedded player', 'https://www.youtube.com/embed/abc123'],
    ['other subdomain', 'https://m.youtube.com/watch?v=abc123'],
    ['other site', 'https://example.com/watch?v=abc123'],
    ['plain http', 'http://www.youtube.com/watch?v=abc123'],
  ])('rejects %s', (_label, href) => {
    expect(isWatchPage(new URL(href))).toBe(false);
  });
});
