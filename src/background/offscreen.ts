import {
  type OffscreenRecognizeRequest,
  isRecognizeFrameResponse,
  type RecognizeFrameResponse,
} from '../core/messages';

const OFFSCREEN_PATH = 'offscreen/offscreen.html';

let creating: Promise<void> | null = null;

/** Creates the offscreen document that hosts the OCR worker, unless it already exists. */
async function ensureOffscreenDocument(): Promise<void> {
  const existing = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
  });
  if (existing.length > 0) return;
  // Concurrent requests share one creation; creating a second document would throw.
  creating ??= chrome.offscreen
    .createDocument({
      url: OFFSCREEN_PATH,
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Runs the local Tesseract OCR worker on paused video frames.',
    })
    .finally(() => {
      creating = null;
    });
  await creating;
}

/** Runs OCR in the offscreen document. Never rejects; failures come back as `ok: false`. */
export async function recognizeInOffscreen(imageDataUrl: string): Promise<RecognizeFrameResponse> {
  try {
    await ensureOffscreenDocument();
    const request: OffscreenRecognizeRequest = { type: 'offscreen-recognize', imageDataUrl };
    const response: unknown = await chrome.runtime.sendMessage(request);
    if (!isRecognizeFrameResponse(response)) return { ok: false, error: 'Malformed OCR response' };
    return response;
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}
