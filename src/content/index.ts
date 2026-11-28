import { isReadFrameTextMessage, type ReadMode } from '../core/messages';
import { DEFAULT_SETTINGS, parseSettings } from '../core/settings';
import { isWatchPage } from '../core/youtube-url';
import { log, logError } from '../shared/log';
import { FrameReader, PLAYER_SELECTOR } from './reader';

const PLAYER_VIDEO_SELECTOR = `${PLAYER_SELECTOR} video.html5-main-video`;

const reader = new FrameReader();
let enabled = DEFAULT_SETTINGS.enabled;
/** The shortcut pauses a playing video; the `pause` it causes should read thoroughly. */
let nextPauseMode: ReadMode = 'fast';

function findPlayerVideo(): HTMLVideoElement | null {
  if (!isWatchPage(new URL(window.location.href))) return null;
  return document.querySelector<HTMLVideoElement>(PLAYER_VIDEO_SELECTOR);
}

function isPlayerVideo(target: EventTarget | null): target is HTMLVideoElement {
  return target !== null && target === findPlayerVideo();
}

function reportError(error: unknown): void {
  logError('Reading the frame failed:', error);
}

// Media events don't bubble, so these listen in the capture phase at the document. That also
// keeps them working when YouTube's single-page navigation swaps the page or the video element:
// nothing has to be re-attached after navigation.
document.addEventListener(
  'pause',
  (event) => {
    const mode = nextPauseMode;
    nextPauseMode = 'fast';
    if (!enabled || !isPlayerVideo(event.target)) return;
    reader.read(event.target, mode).catch(reportError);
  },
  true,
);

for (const type of ['play', 'seeking'] as const) {
  document.addEventListener(
    type,
    (event) => {
      if (isPlayerVideo(event.target)) reader.dismiss();
    },
    true,
  );
}

// YouTube's own event, fired on the document after each in-app navigation.
document.addEventListener('yt-navigate-finish', () => {
  reader.dismiss();
});

chrome.runtime.onMessage.addListener((message: unknown) => {
  if (!enabled || !isReadFrameTextMessage(message)) return;
  const video = findPlayerVideo();
  if (video === null) return;
  // The shortcut reads thoroughly. Pausing fires `pause`, which then reads the frame; an
  // already paused video is read directly.
  if (video.paused) {
    reader.read(video, 'thorough').catch(reportError);
  } else {
    nextPauseMode = 'thorough';
    video.pause();
  }
});

chrome.storage.local
  .get()
  .then((stored) => {
    enabled = parseSettings(stored).enabled;
  })
  .catch(reportError);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !('enabled' in changes)) return;
  enabled = parseSettings({ enabled: changes.enabled.newValue }).enabled;
  if (!enabled) reader.dismiss();
});

log(`content script loaded (watch page: ${String(isWatchPage(new URL(window.location.href)))})`);
