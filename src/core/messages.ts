import type { OcrLine } from './ocr-lines';

/** Name of the keyboard command declared in manifest.json (`commands`). */
export const READ_FRAME_TEXT_COMMAND = 'read-frame-text';

/** Service worker → content script: the user asked to read the current frame. */
export interface ReadFrameTextMessage {
  readonly type: 'read-frame-text';
}

/** Content script → service worker: take a screenshot of the visible tab. */
export interface CaptureVisibleTabRequest {
  readonly type: 'capture-visible-tab';
}

export type CaptureVisibleTabResponse =
  { readonly ok: true; readonly dataUrl: string } | { readonly ok: false; readonly error: string };

/** Content script → service worker: run OCR on a captured frame (PNG data URL). */
export interface RecognizeFrameRequest {
  readonly type: 'recognize-frame';
  readonly imageDataUrl: string;
}

/** Service worker → offscreen document: the same request, relayed. */
export interface OffscreenRecognizeRequest {
  readonly type: 'offscreen-recognize';
  readonly imageDataUrl: string;
}

export type RecognizeFrameResponse =
  | { readonly ok: true; readonly lines: readonly OcrLine[] }
  | { readonly ok: false; readonly error: string };

function hasType<T extends string>(value: unknown, type: T): value is { readonly type: T } {
  return typeof value === 'object' && value !== null && 'type' in value && value.type === type;
}

export function isReadFrameTextMessage(value: unknown): value is ReadFrameTextMessage {
  return hasType(value, 'read-frame-text');
}

export function isCaptureVisibleTabRequest(value: unknown): value is CaptureVisibleTabRequest {
  return hasType(value, 'capture-visible-tab');
}

export function isCaptureVisibleTabResponse(value: unknown): value is CaptureVisibleTabResponse {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false;
  if (value.ok === true) return 'dataUrl' in value && typeof value.dataUrl === 'string';
  return value.ok === false && 'error' in value && typeof value.error === 'string';
}

function hasImageDataUrl(value: object): boolean {
  return 'imageDataUrl' in value && typeof value.imageDataUrl === 'string';
}

export function isRecognizeFrameRequest(value: unknown): value is RecognizeFrameRequest {
  return hasType(value, 'recognize-frame') && hasImageDataUrl(value);
}

export function isOffscreenRecognizeRequest(value: unknown): value is OffscreenRecognizeRequest {
  return hasType(value, 'offscreen-recognize') && hasImageDataUrl(value);
}

export function isRecognizeFrameResponse(value: unknown): value is RecognizeFrameResponse {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false;
  if (value.ok === true) return 'lines' in value && Array.isArray(value.lines);
  return value.ok === false && 'error' in value && typeof value.error === 'string';
}
