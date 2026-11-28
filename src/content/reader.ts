import type { FrameGeometry } from '../core/mapping';
import type { ReadMode } from '../core/messages';
import type { OcrLine } from '../core/ocr-lines';
import { log } from '../shared/log';
import { captureFrame } from './capture';
import { downloadFrame } from './debug-download';
import { cancelRecognition, recognizeFrame } from './ocr-client';
import { layoutForVideo, videoRectInPlayer } from './placement';
import { TextLayer } from './text-layer';

export const PLAYER_SELECTOR = '#movie_player';

const STATUS_TEXT: Record<ReadMode, string> = {
  fast: 'Reading text…',
  thorough: 'Reading all text…',
};

interface Shown {
  readonly video: HTMLVideoElement;
  readonly player: HTMLElement;
  readonly layer: TextLayer;
  readonly geometry: FrameGeometry;
  readonly lines: readonly OcrLine[];
}

/**
 * Owns the text layer's lifecycle: one read at a time, cancelled by `dismiss()`, and kept aligned
 * with the video when the player is resized (theater mode, fullscreen, window size).
 */
export class FrameReader {
  #layer: TextLayer | null = null;
  #shown: Shown | null = null;
  /** Bumped by every new read and every dismiss; an older read sees a mismatch and stops. */
  #readId = 0;
  #ocrPending = false;
  #relayoutFrame = 0;
  #lastLayoutKey = '';
  readonly #resizeObserver = new ResizeObserver(() => {
    this.#scheduleRelayout();
  });

  constructor() {
    document.addEventListener('fullscreenchange', () => {
      this.#scheduleRelayout();
    });
  }

  async read(video: HTMLVideoElement, mode: ReadMode): Promise<void> {
    const player = video.closest<HTMLElement>(PLAYER_SELECTOR);
    if (player === null) return;
    this.dismiss();
    const readId = this.#readId;
    const layer = new TextLayer(player, () => {
      this.dismiss();
    });
    this.#layer = layer;
    layer.place(videoRectInPlayer(video, player));
    layer.showStatus(STATUS_TEXT[mode]);

    try {
      const started = performance.now();
      const frame = await captureFrame(video);
      if (readId !== this.#readId) return;
      if (frame === null) {
        log('No frame available to capture');
        this.dismiss();
        return;
      }
      if (__DEBUG__) await downloadFrame(frame);

      this.#ocrPending = true;
      let lines;
      try {
        lines = await recognizeFrame(frame.canvas, mode);
      } finally {
        if (readId === this.#readId) this.#ocrPending = false;
      }
      if (readId !== this.#readId || lines === null) return;
      log(
        `OCR found ${String(lines.length)} lines in ${String(Math.round(performance.now() - started))} ms ` +
          `(${String(frame.canvas.width)}×${String(frame.canvas.height)} ${frame.geometry.kind} frame, ${mode})`,
      );
      if (lines.length === 0) {
        this.dismiss();
        return;
      }
      if (__DEBUG__) for (const line of lines) log(`  ${line.text}`);

      this.#shown = { video, player, layer, geometry: frame.geometry, lines };
      this.#relayout();
      layer.hideStatus();
      this.#resizeObserver.observe(video);
      this.#resizeObserver.observe(player);
    } catch (error) {
      if (readId === this.#readId) this.dismiss();
      throw error;
    }
  }

  /** Removes the layer and abandons any read in progress. */
  dismiss(): void {
    this.#readId++;
    if (this.#ocrPending) {
      this.#ocrPending = false;
      cancelRecognition();
    }
    this.#resizeObserver.disconnect();
    cancelAnimationFrame(this.#relayoutFrame);
    this.#layer?.remove();
    this.#layer = null;
    this.#shown = null;
    this.#lastLayoutKey = '';
  }

  /** Coalesces resize and fullscreen notifications into one layout per animation frame. */
  #scheduleRelayout(): void {
    if (this.#shown === null) return;
    cancelAnimationFrame(this.#relayoutFrame);
    this.#relayoutFrame = requestAnimationFrame(() => {
      this.#relayout();
    });
  }

  #relayout(): void {
    if (this.#shown === null) return;
    const { video, player, layer, geometry, lines } = this.#shown;
    const rect = videoRectInPlayer(video, player);
    // Rebuilding the spans would drop the user's selection, so skip layouts that change nothing.
    const key = [rect.x, rect.y, rect.width, rect.height].join(',');
    if (key === this.#lastLayoutKey) return;
    this.#lastLayoutKey = key;
    layer.place(rect);
    layer.setLines(layoutForVideo(video, geometry, lines));
  }
}
