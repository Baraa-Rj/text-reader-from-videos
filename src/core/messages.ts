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

/**
 * `fast`: one pass that keeps code and terminal lines intact (used on pause).
 * `thorough`: adds a sparse-text pass for text the first pass missed (keyboard shortcut).
 */
export type ReadMode = 'fast' | 'thorough';

/** Content script → service worker: run OCR on a captured frame (PNG data URL). */
export interface RecognizeFrameRequest {
  readonly type: 'recognize-frame';
  readonly mode: ReadMode;
  readonly imageDataUrl: string;
}

/** Content script → service worker: drop this tab's pending OCR request (the video resumed). */
export interface CancelRecognitionRequest {
  readonly type: 'cancel-recognition';
}

/** Service worker → offscreen document: a tab's recognize request, relayed. */
export interface OffscreenRecognizeRequest {
  readonly type: 'offscreen-recognize';
  readonly tabId: number;
  readonly mode: ReadMode;
  readonly imageDataUrl: string;
}

/** Service worker → offscreen document: a tab's cancel request, relayed. */
export interface OffscreenCancelRequest {
  readonly type: 'offscreen-cancel';
  readonly tabId: number;
}

/** `error` of a recognize response whose request was cancelled or replaced before it ran. */
export const RECOGNITION_CANCELLED = 'cancelled';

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

function hasMode(value: object): boolean {
  return 'mode' in value && (value.mode === 'fast' || value.mode === 'thorough');
}

function hasTabId(value: object): boolean {
  return 'tabId' in value && typeof value.tabId === 'number';
}

export function isRecognizeFrameRequest(value: unknown): value is RecognizeFrameRequest {
  return hasType(value, 'recognize-frame') && hasMode(value) && hasImageDataUrl(value);
}

export function isCancelRecognitionRequest(value: unknown): value is CancelRecognitionRequest {
  return hasType(value, 'cancel-recognition');
}

export function isOffscreenRecognizeRequest(value: unknown): value is OffscreenRecognizeRequest {
  return (
    hasType(value, 'offscreen-recognize') &&
    hasMode(value) &&
    hasImageDataUrl(value) &&
    hasTabId(value)
  );
}

export function isOffscreenCancelRequest(value: unknown): value is OffscreenCancelRequest {
  return hasType(value, 'offscreen-cancel') && hasTabId(value);
}

export function isRecognizeFrameResponse(value: unknown): value is RecognizeFrameResponse {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false;
  if (value.ok === true) return 'lines' in value && Array.isArray(value.lines);
  return value.ok === false && 'error' in value && typeof value.error === 'string';
}
