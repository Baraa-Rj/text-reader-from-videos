import { isReadFrameTextMessage } from '../core/messages';
import { isWatchPage } from '../core/youtube-url';
import { log, logError } from '../shared/log';
import { captureFrame } from './capture';
import { downloadFrame } from './debug-download';
import { recognizeFrame } from './ocr-client';
import { layoutForVideo, videoRectInPlayer } from './placement';
import { TextLayer } from './text-layer';

const PLAYER_SELECTOR = '#movie_player';
const PLAYER_VIDEO_SELECTOR = `${PLAYER_SELECTOR} video.html5-main-video`;

let layer: TextLayer | null = null;

function dismissLayer(): void {
  layer?.remove();
  layer = null;
}

function findPlayerVideo(): HTMLVideoElement | null {
  if (!isWatchPage(new URL(window.location.href))) return null;
  return document.querySelector<HTMLVideoElement>(PLAYER_VIDEO_SELECTOR);
}

async function readFrame(video: HTMLVideoElement): Promise<void> {
  const player = video.closest<HTMLElement>(PLAYER_SELECTOR);
  if (player === null) return;
  dismissLayer();
  const current = new TextLayer(player, dismissLayer);
  layer = current;
  current.place(videoRectInPlayer(video, player));
  current.showStatus('Reading text…');

  try {
    const started = performance.now();
    const frame = await captureFrame(video);
    if (frame === null) {
      log('No frame available to capture');
      dismissLayer();
      return;
    }
    if (__DEBUG__) await downloadFrame(frame);

    const lines = await recognizeFrame(frame.canvas);
    log(
      `OCR found ${String(lines.length)} lines in ${String(Math.round(performance.now() - started))} ms ` +
        `(${String(frame.canvas.width)}×${String(frame.canvas.height)} ${frame.geometry.kind} frame)`,
    );
    // A newer read replaced this one while OCR was running.
    if (layer !== current) return;
    if (lines.length === 0) {
      dismissLayer();
      return;
    }
    if (__DEBUG__) for (const line of lines) log(`  ${line.text}`);
    current.place(videoRectInPlayer(video, player));
    current.setLines(layoutForVideo(video, frame.geometry, lines));
    current.hideStatus();
  } catch (error) {
    if (layer === current) dismissLayer();
    throw error;
  }
}

function reportError(error: unknown): void {
  logError('Reading the frame failed:', error);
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
