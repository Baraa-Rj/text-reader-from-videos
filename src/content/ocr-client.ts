import {
  type CancelRecognitionRequest,
  isRecognizeFrameResponse,
  type ReadMode,
  RECOGNITION_CANCELLED,
  type RecognizeFrameRequest,
} from '../core/messages';
import type { OcrLine } from '../core/ocr-lines';
import { withTimeout } from '../core/timeout';

/** Upper bound for queueing, starting the worker, and recognizing; then the read is abandoned. */
const OCR_RESPONSE_TIMEOUT_MS = 60_000;

/**
 * Sends a frame to the offscreen OCR worker (via the service worker) and returns its lines, or
 * `null` if the request was cancelled before it ran.
 */
export async function recognizeFrame(
  canvas: OffscreenCanvas,
  mode: ReadMode,
): Promise<readonly OcrLine[] | null> {
  // Runtime messages are JSON-serialized, so the frame travels as a lossless PNG data URL.
  const request: RecognizeFrameRequest = {
    type: 'recognize-frame',
    mode,
    imageDataUrl: await blobToDataUrl(await canvas.convertToBlob({ type: 'image/png' })),
  };
  const response: unknown = await withTimeout(
    chrome.runtime.sendMessage(request),
    OCR_RESPONSE_TIMEOUT_MS,
    'OCR',
  );
  if (!isRecognizeFrameResponse(response)) throw new Error('Malformed OCR response');
  if (!response.ok) {
    if (response.error === RECOGNITION_CANCELLED) return null;
    throw new Error(`OCR failed: ${response.error}`);
  }
  return response.lines;
}

/** Asks the OCR worker to drop this tab's waiting request. A frame already being read finishes. */
export function cancelRecognition(): void {
  const request: CancelRecognitionRequest = { type: 'cancel-recognition' };
  chrome.runtime.sendMessage(request).catch(() => {
    // The extension was reloaded or the service worker is unavailable; nothing to cancel.
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Could not read the frame image'));
    };
    reader.readAsDataURL(blob);
  });
}
