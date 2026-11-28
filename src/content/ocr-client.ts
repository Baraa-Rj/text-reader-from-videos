import { isRecognizeFrameResponse, type RecognizeFrameRequest } from '../core/messages';
import type { OcrLine } from '../core/ocr-lines';

/** Sends a frame to the offscreen OCR worker (via the service worker) and returns its lines. */
export async function recognizeFrame(canvas: OffscreenCanvas): Promise<readonly OcrLine[]> {
  // Runtime messages are JSON-serialized, so the frame travels as a lossless PNG data URL.
  const request: RecognizeFrameRequest = {
    type: 'recognize-frame',
    imageDataUrl: await blobToDataUrl(await canvas.convertToBlob({ type: 'image/png' })),
  };
  const response: unknown = await chrome.runtime.sendMessage(request);
  if (!isRecognizeFrameResponse(response)) throw new Error('Malformed OCR response');
  if (!response.ok) throw new Error(`OCR failed: ${response.error}`);
  return response.lines;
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
