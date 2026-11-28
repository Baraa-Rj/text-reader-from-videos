import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import { LatestOnlyQueue, SKIPPED } from '../core/latest-queue';
import { mergeLines } from '../core/merge-lines';
import {
  isOffscreenCancelRequest,
  isOffscreenRecognizeRequest,
  type ReadMode,
  RECOGNITION_CANCELLED,
  type RecognizeFrameResponse,
} from '../core/messages';
import { extractLines, type OcrLine } from '../core/ocr-lines';
import { TimeoutError, withTimeout } from '../core/timeout';
import { prepareForOcr } from './preprocess';

const WORKER_START_TIMEOUT_MS = 20_000;
const RECOGNIZE_TIMEOUT_MS = 20_000;

let workerPromise: Promise<Worker> | null = null;

/** One worker for every tab, run one frame at a time; each tab's newest frame wins. */
const queue = new LatestOnlyQueue<number>();

/** One Tesseract worker, created on first use and kept alive for later frames. */
function getWorker(): Promise<Worker> {
  workerPromise ??= withTimeout(
    createWorker('eng', OEM.LSTM_ONLY, {
      // Paths match the files copied by scripts/build.ts.
      workerPath: chrome.runtime.getURL('tesseract/worker.min.js'),
      corePath: chrome.runtime.getURL('tesseract/core/'),
      langPath: chrome.runtime.getURL('tesseract/lang/'),
      // The extension CSP only allows scripts from the package, so no blob: worker.
      workerBlobURL: false,
      // The language data ships with the extension; an IndexedDB copy would only duplicate it.
      cacheMethod: 'none',
    }),
    WORKER_START_TIMEOUT_MS,
    'Starting the OCR worker',
  ).catch((error: unknown) => {
    workerPromise = null;
    throw error;
  });
  return workerPromise;
}

async function recognizeNow(imageDataUrl: string, mode: ReadMode): Promise<readonly OcrLine[]> {
  const [worker, image] = await Promise.all([getWorker(), prepareForOcr(imageDataUrl)]);
  const pass = async (pageSegMode: PSM): Promise<OcrLine[]> => {
    await worker.setParameters({ tessedit_pageseg_mode: pageSegMode });
    const { data } = await withTimeout(
      worker.recognize(image.canvas, {}, { blocks: true, text: false }),
      RECOGNIZE_TIMEOUT_MS,
      'OCR',
    );
    return extractLines(data.blocks ?? [], { scale: image.scale });
  };
  try {
    // Single block keeps code and terminal lines whole (see docs/ocr.md). Sparse text finds
    // text the single-block pass merged into its neighbours or skipped, such as slide titles.
    const primary = await pass(PSM.SINGLE_BLOCK);
    if (mode === 'fast') return primary;
    return mergeLines(primary, await pass(PSM.SPARSE_TEXT));
  } catch (error) {
    // A worker that stopped answering would block every later frame: replace it.
    if (error instanceof TimeoutError) {
      workerPromise = null;
      void worker.terminate().catch(() => undefined);
    }
    throw error;
  }
}

async function recognize(
  tabId: number,
  mode: ReadMode,
  imageDataUrl: string,
): Promise<RecognizeFrameResponse> {
  try {
    const lines = await queue.run(tabId, () => recognizeNow(imageDataUrl, mode));
    if (lines === SKIPPED) return { ok: false, error: RECOGNITION_CANCELLED };
    return { ok: true, lines };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (isOffscreenCancelRequest(message)) {
    queue.cancel(message.tabId);
    return false;
  }
  if (!isOffscreenRecognizeRequest(message)) return false;
  void recognize(message.tabId, message.mode, message.imageDataUrl).then(sendResponse);
  return true;
});
