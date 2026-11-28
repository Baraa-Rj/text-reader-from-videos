import { dataUrlToBlob } from '../core/data-url';
import { computeTabCrop } from '../core/geometry';
import type { FrameGeometry } from '../core/mapping';
import { type CaptureVisibleTabRequest, isCaptureVisibleTabResponse } from '../core/messages';
import { log } from '../shared/log';

/**
 * A still image of the paused video and how its pixels map onto the video element.
 * `geometry.kind` is `video` for the decoded frame at native resolution, or `tab` for the
 * fallback screenshot of the element as displayed.
 */
export interface CapturedFrame {
  readonly canvas: OffscreenCanvas;
  readonly geometry: FrameGeometry;
}

/** Captures the current frame, or returns `null` when the video has no frame to show yet. */
export async function captureFrame(video: HTMLVideoElement): Promise<CapturedFrame | null> {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
    return null;
  }
  try {
    return captureFromVideo(video);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
    log('Video frame is cross-origin (tainted canvas); falling back to a tab screenshot');
    return captureFromTab(video);
  }
}

function captureFromVideo(video: HTMLVideoElement): CapturedFrame {
  const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);
  const context = get2dContext(canvas);
  context.drawImage(video, 0, 0);
  // Reading a single pixel is enough to make a tainted canvas throw a SecurityError.
  context.getImageData(0, 0, 1, 1);
  return {
    canvas,
    geometry: { kind: 'video', size: { width: canvas.width, height: canvas.height } },
  };
}

async function captureFromTab(video: HTMLVideoElement): Promise<CapturedFrame | null> {
  const element = video.getBoundingClientRect();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const request: CaptureVisibleTabRequest = { type: 'capture-visible-tab' };
  const response: unknown = await chrome.runtime.sendMessage(request);
  if (!isCaptureVisibleTabResponse(response) || !response.ok) {
    log('Tab screenshot unavailable:', response);
    return null;
  }

  const screenshot = await createImageBitmap(dataUrlToBlob(response.dataUrl));
  try {
    const placement = computeTabCrop(element, viewport, screenshot);
    if (placement === null) return null;
    const { crop, region } = placement;
    const canvas = new OffscreenCanvas(crop.width, crop.height);
    get2dContext(canvas).drawImage(
      screenshot,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      crop.width,
      crop.height,
    );
    return {
      canvas,
      geometry: {
        kind: 'tab',
        size: { width: canvas.width, height: canvas.height },
        region,
        element: { width: element.width, height: element.height },
      },
    };
  } finally {
    screenshot.close();
  }
}

function get2dContext(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('2D canvas context unavailable');
  return context;
}
