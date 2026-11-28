import { createWorker, OEM, type Worker } from 'tesseract.js';
import { isOffscreenRecognizeRequest, type RecognizeFrameResponse } from '../core/messages';
import { extractLines } from '../core/ocr-lines';
import { prepareForOcr } from './preprocess';

let workerPromise: Promise<Worker> | null = null;

/** One Tesseract worker, created on first use and kept alive for later frames. */
function getWorker(): Promise<Worker> {
  workerPromise ??= createWorker('eng', OEM.LSTM_ONLY, {
    // Paths match the files copied by scripts/build.ts.
    workerPath: chrome.runtime.getURL('tesseract/worker.min.js'),
    corePath: chrome.runtime.getURL('tesseract/core/'),
    langPath: chrome.runtime.getURL('tesseract/lang/'),
    // The extension CSP only allows scripts from the package, so no blob: worker.
    workerBlobURL: false,
    // The language data ships with the extension; an IndexedDB copy would only duplicate it.
    cacheMethod: 'none',
  }).catch((error: unknown) => {
    workerPromise = null;
    throw error;
  });
  return workerPromise;
}

async function recognize(imageDataUrl: string): Promise<RecognizeFrameResponse> {
  try {
    const [worker, image] = await Promise.all([getWorker(), prepareForOcr(imageDataUrl)]);
    const { data } = await worker.recognize(image.canvas, {}, { blocks: true, text: false });
    return { ok: true, lines: extractLines(data.blocks ?? [], { scale: image.scale }) };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isOffscreenRecognizeRequest(message)) return false;
  void recognize(message.imageDataUrl).then(sendResponse);
  return true;
});
