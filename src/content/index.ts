import { isReadFrameTextMessage } from '../core/messages';
import { isWatchPage } from '../core/youtube-url';
import { log, logError } from '../shared/log';
import { captureFrame } from './capture';
import { downloadFrame } from './debug-download';

const PLAYER_VIDEO_SELECTOR = '#movie_player video.html5-main-video';

function findPlayerVideo(): HTMLVideoElement | null {
  if (!isWatchPage(new URL(window.location.href))) return null;
  return document.querySelector<HTMLVideoElement>(PLAYER_VIDEO_SELECTOR);
}

async function readFrame(video: HTMLVideoElement): Promise<void> {
  const started = performance.now();
  const frame = await captureFrame(video);
  if (frame === null) {
    log('No frame available to capture');
    return;
  }
  const elapsed = Math.round(performance.now() - started);
  log(
    `Captured ${String(frame.canvas.width)}×${String(frame.canvas.height)} frame ` +
      `(source: ${frame.source}) in ${String(elapsed)} ms`,
  );
  if (__DEBUG__) await downloadFrame(frame);
}

function reportError(error: unknown): void {
  logError('Frame capture failed:', error);
}

// `pause` does not bubble, so listen in the capture phase at the document. This keeps working
// when YouTube's single-page navigation swaps the page content.
document.addEventListener(
  'pause',
  (event) => {
    const video = findPlayerVideo();
    if (video === null || event.target !== video) return;
    readFrame(video).catch(reportError);
  },
  true,
);

chrome.runtime.onMessage.addListener((message: unknown) => {
  if (!isReadFrameTextMessage(message)) return;
  const video = findPlayerVideo();
  if (video === null) return;
  // Pausing fires `pause`, which reads the frame; an already paused video is read directly.
  if (video.paused) readFrame(video).catch(reportError);
  else video.pause();
});

log(`content script loaded (watch page: ${String(isWatchPage(new URL(window.location.href)))})`);
