const PREFIX = '[yt-text-layer]';

export function log(...args: unknown[]): void {
  console.info(PREFIX, ...args);
}

export function logError(...args: unknown[]): void {
  console.error(PREFIX, ...args);
}
