import { describe, expect, it } from 'vitest';
import {
  isCaptureVisibleTabRequest,
  isCaptureVisibleTabResponse,
  isReadFrameTextMessage,
} from './messages';

describe('message guards', () => {
  it('recognizes each request type only by its own tag', () => {
    expect(isReadFrameTextMessage({ type: 'read-frame-text' })).toBe(true);
    expect(isReadFrameTextMessage({ type: 'capture-visible-tab' })).toBe(false);
    expect(isCaptureVisibleTabRequest({ type: 'capture-visible-tab' })).toBe(true);
    expect(isCaptureVisibleTabRequest({ type: 'read-frame-text' })).toBe(false);
  });

  it.each([null, undefined, 'read-frame-text', 42, {}, { kind: 'read-frame-text' }])(
    'rejects malformed message %j',
    (value) => {
      expect(isReadFrameTextMessage(value)).toBe(false);
      expect(isCaptureVisibleTabRequest(value)).toBe(false);
    },
  );

  it('accepts well-formed capture responses', () => {
    expect(isCaptureVisibleTabResponse({ ok: true, dataUrl: 'data:image/png;base64,' })).toBe(true);
    expect(isCaptureVisibleTabResponse({ ok: false, error: 'denied' })).toBe(true);
  });

  it.each([
    undefined,
    { ok: true },
    { ok: true, dataUrl: 5 },
    { ok: false },
    { ok: 'yes', dataUrl: 'x' },
  ])('rejects malformed capture response %j', (value) => {
    expect(isCaptureVisibleTabResponse(value)).toBe(false);
  });
});
