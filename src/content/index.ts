import { isWatchPage } from '../core/youtube-url';

const watchPage = isWatchPage(new URL(window.location.href));
console.info(`[yt-text-layer] content script loaded (watch page: ${String(watchPage)})`);
