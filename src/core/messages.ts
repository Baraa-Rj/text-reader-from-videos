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

function hasType(value: unknown, type: string): boolean {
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
