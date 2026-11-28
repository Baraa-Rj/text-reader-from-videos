import {
  isRecognizeFrameResponse,
  type OffscreenCancelRequest,
  type OffscreenRecognizeRequest,
  type ReadMode,
  type RecognizeFrameResponse,
} from '../core/messages';

const OFFSCREEN_PATH = 'offscreen/offscreen.html';

let ready: Promise<void> | null = null;

async function openOffscreenDocument(): Promise<void> {
  const existing = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
  });
  if (existing.length > 0) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: [chrome.offscreen.Reason.WORKERS],
    justification: 'Runs the local Tesseract OCR worker on paused video frames.',
  });
}

/**
 * Resolves once the offscreen document that hosts the OCR worker exists. Every caller awaits the
 * same promise, so messages to the document go out in the order requests arrived. A cancel can't
 * overtake the next recognize request from the same tab.
 */
function offscreenReady(): Promise<void> {
  ready ??= openOffscreenDocument().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

/** Runs OCR in the offscreen document. Never rejects; failures come back as `ok: false`. */
export async function recognizeInOffscreen(
  tabId: number,
  mode: ReadMode,
  imageDataUrl: string,
): Promise<RecognizeFrameResponse> {
  try {
    await offscreenReady();
    const request: OffscreenRecognizeRequest = {
      type: 'offscreen-recognize',
      tabId,
      mode,
      imageDataUrl,
    };
    const response: unknown = await chrome.runtime.sendMessage(request);
    if (!isRecognizeFrameResponse(response)) return { ok: false, error: 'Malformed OCR response' };
    return response;
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

/** Drops the tab's waiting OCR request, if the offscreen document is running. */
export async function cancelInOffscreen(tabId: number): Promise<void> {
  if (ready === null) return;
  await ready;
  const request: OffscreenCancelRequest = { type: 'offscreen-cancel', tabId };
  await chrome.runtime.sendMessage(request);
}
