const YOUTUBE_HOST = 'www.youtube.com';

/** True for a regular YouTube watch page (`/watch?v=…`); false for Shorts, embeds, and other pages. */
export function isWatchPage(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    url.hostname === YOUTUBE_HOST &&
    url.pathname === '/watch' &&
    (url.searchParams.get('v') ?? '') !== ''
  );
}
